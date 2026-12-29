import asyncio
import logging
import socket
import uuid

import httpx
from collections.abc import Awaitable, Callable
from typing import Any

from . import task_store
from .config import Settings

logger = logging.getLogger("nexus-ai.worker")
HEARTBEAT_SECONDS = 30

SPECIALIST_TOOL_NAMES = {
    "ask_gemini_research": "gemini_research",
    "ask_qwen_code_auditor": "ollama_qwen_engineering",
    "ask_independent_qa_review": "independent_qa_review",
}
SPECIALIST_ORDER = (
    "gemini_research",
    "ollama_qwen_engineering",
    "independent_qa_review",
)


class GeminiFreeTierQuotaError(RuntimeError):
    """Gemini's free-tier daily request quota is exhausted."""


class LocalQuotaFallbackError(RuntimeError):
    """Gemini quota is exhausted and the local Qwen/Gemma fallback failed."""


class AgentStreamError(RuntimeError):
    """A streamed run failed after recording whether any tool had started."""

    def __init__(self, message: str, *, tools_called: bool):
        super().__init__(message)
        self.tools_called = tools_called


def _exception_chain_text(error: BaseException) -> str:
    parts: list[str] = []
    pending: list[BaseException] = [error]
    seen: set[int] = set()
    while pending and len(seen) < 12:
        current = pending.pop()
        if id(current) in seen:
            continue
        seen.add(id(current))
        parts.append(f"{type(current).__name__}: {current}")
        for attr in ("__cause__", "__context__", "original_exception"):
            chained = getattr(current, attr, None)
            if isinstance(chained, BaseException):
                pending.append(chained)
    return " ".join(parts).lower()


def is_gemini_free_tier_quota_error(error: BaseException) -> bool:
    """Match Google's explicit per-day Free Tier quota response, not any 429."""
    details = _exception_chain_text(error)
    return (
        ("429" in details or "resource_exhausted" in details or "ratelimiterror" in details)
        and (
            "generate_content_free_tier_requests" in details
            or ("free tier" in details and "quota" in details)
        )
    )


async def ollama_relay_has_required_models(settings: Settings) -> bool:
    """Check relay reachability and both model names before attempting fallback."""
    if not settings.ollama_enabled or not settings.ollama_qa_enabled:
        return False
    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(connect=3.0, read=4.0, write=3.0, pool=2.0)
        ) as client:
            response = await client.get(
                settings.ollama_base_url.rstrip("/") + "/health",
                headers={"Authorization": f"Bearer {settings.ollama_api_key}"},
            )
            response.raise_for_status()
            payload = response.json()
        if payload.get("status") != "ok":
            return False
        models = payload.get("models")
        if not isinstance(models, list):
            return False
        available = {
            name.strip()
            for item in models
            if isinstance(item, dict)
            for name in [item.get("name") or item.get("model")]
            if isinstance(name, str) and name.strip()
        }
        return (
            settings.ollama_model.strip() in available
            and settings.ollama_qa_model.strip() in available
        )
    except (httpx.HTTPError, ValueError, TypeError, AttributeError):
        logger.warning("Local Ollama relay readiness check failed; quota fallback was not started.")
        return False


def specialist_called_by_event(event: Any) -> str | None:
    """Return a configured specialist only when its function tool was actually called."""
    if getattr(event, "type", None) != "run_item_stream_event":
        return None
    if getattr(event, "name", None) != "tool_called":
        return None
    item = getattr(event, "item", None)
    raw_item = getattr(item, "raw_item", None)
    tool_name = getattr(raw_item, "name", None)
    if tool_name is None and isinstance(raw_item, dict):
        tool_name = raw_item.get("name")
    return SPECIALIST_TOOL_NAMES.get(tool_name)


async def _run_streamed_agent(
    supervisor: Any, prompt: str, max_turns: int
) -> tuple[str, set[str]]:
    from agents import Runner

    streamed = Runner.run_streamed(supervisor, prompt, max_turns=max_turns)
    specialists_consulted: set[str] = set()
    tools_called = False
    try:
        async for event in streamed.stream_events():
            # Any tool call may have an external side effect (for example a GitHub
            # write). A failed run after this point must not be replayed wholesale
            # through the fallback supervisor.
            if (
                getattr(event, "type", None) == "run_item_stream_event"
                and getattr(event, "name", None) == "tool_called"
            ):
                tools_called = True
            specialist = specialist_called_by_event(event)
            if specialist:
                specialists_consulted.add(specialist)
    except Exception as exc:
        raise AgentStreamError(
            "The streamed agent failed while consuming events.",
            tools_called=tools_called,
        ) from exc
    if not streamed.is_complete or streamed.final_output is None:
        raise RuntimeError("The Agents SDK run ended without a final result.")
    return str(streamed.final_output), specialists_consulted


async def run_agent_task(settings: Settings, job: dict[str, Any]) -> dict[str, Any]:
    from agents import set_tracing_disabled

    from .agents import build_agents, build_local_quota_fallback_supervisor

    _research_agent, _engineering_agent, _qa_reviewer_agent, supervisor = build_agents(settings)
    if supervisor is None:
        raise RuntimeError("No AI supervisor is configured.")

    prompt = (
        "USER TASK:\n"
        + job["task"]
        + "\n\nSUPPLIED SOURCE / PROJECT CONTEXT:\n"
        + (job["context"] or "(No source context supplied.)")
        + "\n\nConsult Gemini research and Qwen engineering before substantial implementation. "
        "For implementation tasks, inspect the repository using the available "
        "GitHub tools before proposing edits. Make changes only on a new ai/* "
        "branch from the task's requested main or feat/* base branch, commit there, and open a draft pull request against that same base. Never merge, deploy, "
        "edit main, or claim tests passed without CI evidence. "
        "After implementation, ask the independent QA reviewer to inspect the actual changes and available validation evidence. "
        "If the reviewer is unavailable or not called, disclose it. Return: executive summary, files inspected or changed, "
        "specialist findings, QA review, PR link if created, risks, and validation still required."
    )

    set_tracing_disabled(True)
    try:
        final_output, specialists_consulted = await _run_streamed_agent(
            supervisor, prompt, settings.agent_max_turns
        )
        actual_supervisor = settings.effective_supervisor_model
    except Exception as primary_error:
        if (
            not settings.effective_supervisor_model.startswith("gemini/")
            or not is_gemini_free_tier_quota_error(primary_error)
        ):
            raise

        if isinstance(primary_error, AgentStreamError) and primary_error.tools_called:
            raise GeminiFreeTierQuotaError(
                "Gemini Free Tier quota was exhausted after a tool call had started. "
                "Automatic local fallback was refused to prevent replaying possible external side effects. "
                "Inspect the task and repository state before retrying."
            ) from primary_error

        logger.warning(
            "Gemini Free Tier daily request quota exhausted; checking local Qwen/Gemma fallback."
        )
        if not await ollama_relay_has_required_models(settings):
            raise GeminiFreeTierQuotaError(
                "Gemini Free Tier daily request quota is exhausted and the local Qwen/Gemma relay is not reachable with both required models. No paid provider was used."
            ) from primary_error

        fallback_supervisor = build_local_quota_fallback_supervisor(settings)
        if fallback_supervisor is None:
            raise GeminiFreeTierQuotaError(
                "Gemini Free Tier daily request quota is exhausted and a local Qwen/Gemma fallback is not configured. No paid provider was used."
            ) from primary_error

        fallback_prompt = (
            prompt
            + "\n\nFALLBACK MODE: Gemini is unavailable because its Free Tier daily request quota "
            "was exhausted. You are the local Qwen supervisor. Do not call Gemini or any paid provider. "
            "Use the configured local Gemma reviewer for independent QA."
        )
        try:
            final_output, specialists_consulted = await _run_streamed_agent(
                fallback_supervisor, fallback_prompt, settings.agent_max_turns
            )
        except Exception as fallback_error:
            raise LocalQuotaFallbackError(
                "Gemini Free Tier quota is exhausted and the local Qwen/Gemma fallback failed. Check the local relay, model availability and Gateway logs. No paid provider was used."
            ) from fallback_error
        if "independent_qa_review" not in specialists_consulted:
            raise LocalQuotaFallbackError(
                "Local Qwen produced an output but the independent Gemma QA tool was not observed. "
                "The fallback result is not being reported as complete."
            )
        actual_supervisor = f"ollama_chat/{settings.ollama_model} (local quota fallback)"

    return {
        "result": final_output,
        "supervisor": actual_supervisor,
        "specialists_consulted": [
            specialist for specialist in SPECIALIST_ORDER
            if specialist in specialists_consulted
        ],
    }


async def _heartbeat(
    pool: Any, task_id: str, worker_id: str, lost_lease: asyncio.Event
) -> None:
    while True:
        await asyncio.sleep(HEARTBEAT_SECONDS)
        if not await task_store.renew_lease(pool, task_id, worker_id):
            lost_lease.set()
            logger.error("Lost lease for Nexus AI task %s", task_id)
            return


async def process_job(
    pool: Any, settings: Settings, job: dict[str, Any], worker_id: str
) -> None:
    lost_lease = asyncio.Event()
    heartbeat_task = asyncio.create_task(
        _heartbeat(pool, job["id"], worker_id, lost_lease)
    )
    try:
        async with asyncio.timeout(settings.task_timeout_seconds):
            execution = asyncio.create_task(run_agent_task(settings, job))
            lease_watch = asyncio.create_task(lost_lease.wait())
            done, pending = await asyncio.wait(
                {execution, lease_watch}, return_when=asyncio.FIRST_COMPLETED
            )
            for pending_task in pending:
                pending_task.cancel()
            if lease_watch in done and lost_lease.is_set():
                execution.cancel()
                raise RuntimeError("Task lease was lost; execution was stopped.")
            outcome = await execution
        updated = await task_store.complete_task(
            pool,
            task_id=job["id"],
            worker_id=worker_id,
            result=outcome["result"],
            supervisor=outcome["supervisor"],
            specialists_consulted=outcome["specialists_consulted"],
        )
        if not updated:
            logger.warning("Task %s completed after its lease was lost", job["id"])
    except asyncio.CancelledError:
        raise
    except TimeoutError:
        await task_store.fail_task(
            pool,
            task_id=job["id"],
            worker_id=worker_id,
            error_code="TASK_TIMEOUT",
            error_message="The AI task exceeded the configured execution deadline.",
        )
    except Exception as exc:
        logger.exception("Nexus AI task %s failed", job["id"])
        if isinstance(exc, GeminiFreeTierQuotaError):
            error_code = "GEMINI_FREE_TIER_QUOTA_EXHAUSTED"
            error_message = (
                "Gemini Free Tier daily quota is exhausted and local Qwen/Gemma fallback is unavailable. "
                "No paid provider was used; retry after quota reset or when the local relay is online."
            )
        elif isinstance(exc, LocalQuotaFallbackError):
            error_code = "LOCAL_QUOTA_FALLBACK_FAILED"
            error_message = (
                "Gemini Free Tier quota is exhausted and the local Qwen/Gemma fallback failed. "
                "No paid provider was used; check the relay and model logs."
            )
        else:
            error_code = type(exc).__name__
            error_message = "The AI task failed. Check the Gateway logs for the sanitized failure class."
        await task_store.fail_task(
            pool,
            task_id=job["id"],
            worker_id=worker_id,
            error_code=error_code,
            error_message=error_message,
        )
    finally:
        heartbeat_task.cancel()
        try:
            await heartbeat_task
        except asyncio.CancelledError:
            pass


async def task_worker_loop(
    pool: Any, settings: Settings, stop_event: asyncio.Event
) -> None:
    worker_id = f"{socket.gethostname()}-{uuid.uuid4()}"
    last_prune = 0.0
    while not stop_event.is_set():
        try:
            now = asyncio.get_running_loop().time()
            if now - last_prune >= 3600:
                await task_store.prune_old_tasks(pool)
                last_prune = now
            job = await task_store.claim_next_task(pool, worker_id)
            if job:
                await process_job(pool, settings, job, worker_id)
                continue
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Nexus AI task worker loop failed")
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=2)
        except TimeoutError:
            pass
