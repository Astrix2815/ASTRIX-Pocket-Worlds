import asyncio
import logging
import re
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
    """Gemini's explicit Free Tier daily quota is exhausted and local fallback is unavailable."""


class LocalQuotaFallbackUnavailableError(RuntimeError):
    """The local Qwen/Gemma relay or configured models are not ready."""


class LocalQuotaFallbackFailedError(RuntimeError):
    """The local Qwen/Gemma fallback started but did not complete."""


def _exception_chain_text(error: BaseException) -> str:
    """Collect provider diagnostics without requiring a specific LiteLLM wrapper type."""
    parts: list[str] = []
    pending: list[BaseException] = [error]
    seen: set[int] = set()
    while pending and len(seen) < 16:
        current = pending.pop()
        if id(current) in seen:
            continue
        seen.add(id(current))
        parts.extend((type(current).__name__, str(current)))
        for attribute in ("status_code", "status", "code"):
            value = getattr(current, attribute, None)
            if value is not None:
                parts.append(str(value))
        response = getattr(current, "response", None)
        if response is not None:
            parts.append(str(getattr(response, "status_code", "")))
            parts.append(str(getattr(response, "text", ""))[:4000])
        for attribute in ("__cause__", "__context__", "original_exception"):
            chained = getattr(current, attribute, None)
            if isinstance(chained, BaseException):
                pending.append(chained)
    return " ".join(parts).lower()


def is_gemini_free_tier_quota_error(error: BaseException) -> bool:
    """Match Google's explicit daily Free Tier quota response, not generic 429s."""
    details = _exception_chain_text(error)
    has_rate_failure = any(
        marker in details
        for marker in ("429", "resource_exhausted", "ratelimiterror", "rate_limit")
    )
    names_free_quota = (
        "generate_content_free_tier_requests" in details
        or ("free tier" in details and "quota" in details)
    )
    return has_rate_failure and names_free_quota


async def ollama_relay_has_required_models(settings: Settings) -> bool:
    """Verify the authenticated relay and both exact local models before fallback."""
    if not settings.ollama_enabled or not settings.ollama_qa_enabled:
        return False
    try:
        timeout = httpx.Timeout(connect=3.0, read=4.0, write=3.0, pool=2.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.get(
                settings.ollama_base_url.rstrip("/") + "/health",
                headers={"Authorization": f"Bearer {settings.ollama_api_key}"},
            )
            response.raise_for_status()
            payload = response.json()
        if not isinstance(payload, dict) or payload.get("status") != "ok":
            return False
        models = payload.get("models", [])
        if not isinstance(models, list):
            return False
        available = {
            str(item.get("name") or item.get("model") or "")
            for item in models
            if isinstance(item, dict)
        }
        return settings.ollama_model in available and settings.ollama_qa_model in available
    except (httpx.HTTPError, ValueError, TypeError, AttributeError):
        logger.warning("Local Ollama readiness check failed; Qwen/Gemma fallback was not started.")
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


def is_transient_gemini_failure(error: BaseException) -> bool:
    """Recognize temporary Gemini capacity/rate failures without masking other bugs."""
    fragments: list[str] = []
    current: BaseException | None = error
    seen: set[int] = set()
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        fragments.append(type(current).__name__.lower())
        fragments.append(str(current).lower())
        for attribute in ("status_code", "status", "code"):
            value = getattr(current, attribute, None)
            if value is not None:
                fragments.append(str(value).lower())
        response = getattr(current, "response", None)
        response_status = getattr(response, "status_code", None)
        if response_status is not None:
            fragments.append(str(response_status).lower())
        current = current.__cause__ or current.__context__

    message = " ".join(fragments)
    is_gemini_provider_error = any(
        marker in message
        for marker in ("gemini", "vertex_ai", "vertexai", "google")
    )
    is_transient = any(
        marker in message
        for marker in (
            "429",
            "503",
            "resource_exhausted",
            "rate limit",
            "rate_limit",
            "overloaded",
            "temporarily unavailable",
            "service unavailable",
            "midstreamfallbackerror",
        )
    )
    return is_gemini_provider_error and is_transient


def gemini_retry_delay_seconds(error: BaseException) -> float | None:
    """Return Google's explicit retry delay when present in the exception chain."""
    current: BaseException | None = error
    seen: set[int] = set()
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        message = str(current)
        match = re.search(r"""retryDelay["']?\s*:\s*["']?(\d+(?:\.\d+)?)s""", message, re.IGNORECASE)
        if match:
            return float(match.group(1))
        current = current.__cause__ or current.__context__
    return None


GEMINI_MAX_INLINE_RETRY_DELAY_SECONDS = 30


async def run_agent_task(
    settings: Settings,
    job: dict[str, Any],
    *,
    before_github_write: Callable[[str], Awaitable[None]] | None = None,
) -> dict[str, Any]:
    from .github_tools import github_write_checkpoint, github_write_log

    writes: list[str] = []
    log_token = github_write_log.set(writes)
    checkpoint_token = github_write_checkpoint.set(before_github_write)
    try:
        return await _run_agent_task(settings, job)
    finally:
        github_write_checkpoint.reset(checkpoint_token)
        github_write_log.reset(log_token)


async def _run_agent_task(settings: Settings, job: dict[str, Any]) -> dict[str, Any]:
    from agents import Runner, set_tracing_disabled

    from .agents import build_agents, build_qwen_fallback_supervisor
    from .github_tools import github_write_log

    research_agent, engineering_agent, qa_reviewer_agent, supervisor = build_agents(settings)
    if supervisor is None:
        raise RuntimeError("No AI supervisor is configured.")

    specialists_consulted: set[str] = set()
    # This task-local list is set by run_agent_task and shared with child tool tasks.
    github_writes = github_write_log.get()
    if github_writes is None:
        github_writes = []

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

    async def execute(agent: Any, task_prompt: str = prompt) -> str:
        streamed = Runner.run_streamed(
            agent,
            task_prompt,
            max_turns=settings.agent_max_turns,
        )
        async for event in streamed.stream_events():
            # Consume nested specialist calls and record only tools actually invoked.
            specialist = specialist_called_by_event(event)
            if specialist:
                specialists_consulted.add(specialist)
        if not streamed.is_complete or streamed.final_output is None:
            raise RuntimeError("The Agents SDK run ended without a final result.")
        return str(streamed.final_output)

    actual_supervisor = settings.effective_supervisor_model
    try:
        result_text = await execute(supervisor)
    except Exception as primary_error:
        # Gemini remains first choice. Respect an explicit long provider retry
        # delay instead of spending another request against an exhausted quota.
        can_fallback = (
            not github_writes
            and actual_supervisor.startswith("gemini/")
            and settings.ollama_enabled
            and is_transient_gemini_failure(primary_error)
        )
        if not can_fallback:
            if github_writes:
                logger.warning(
                    "Not replaying the task: GitHub writes were already attempted (%s)",
                    ", ".join(github_writes),
                )
            raise

        fallback_error = primary_error
        quota_exhausted = is_gemini_free_tier_quota_error(primary_error)
        retry_delay = gemini_retry_delay_seconds(primary_error)

        # A confirmed daily Free Tier quota error must not spend another Gemini
        # request. Preserve the existing one-retry policy for short transient
        # capacity errors, and the existing long retry-delay handling.
        if not quota_exhausted and (retry_delay is None or retry_delay <= GEMINI_MAX_INLINE_RETRY_DELAY_SECONDS):
            logger.warning(
                "Gemini supervisor temporarily unavailable; retrying once before Qwen fallback (%s)",
                type(primary_error).__name__,
            )
            try:
                await asyncio.sleep(1)
                result_text = await execute(supervisor)
                fallback_error = None
            except Exception as retry_error:
                if github_writes or not is_transient_gemini_failure(retry_error):
                    raise
                fallback_error = retry_error
                quota_exhausted = is_gemini_free_tier_quota_error(retry_error)
        elif quota_exhausted:
            logger.warning(
                "Skipping Gemini retry because its Free Tier daily quota is exhausted; checking local Qwen/Gemma."
            )
        else:
            logger.warning(
                "Skipping Gemini retry because the provider requested %.0f seconds; using local Qwen fallback (%s)",
                retry_delay,
                type(primary_error).__name__,
            )

        if fallback_error is not None:
            if not await ollama_relay_has_required_models(settings):
                if quota_exhausted:
                    raise GeminiFreeTierQuotaError(
                        "Gemini Free Tier daily quota is exhausted and the local Qwen/Gemma relay is unavailable or missing a required model. No paid provider was used."
                    ) from primary_error
                raise LocalQuotaFallbackUnavailableError(
                    "Gemini is temporarily unavailable and the local Qwen/Gemma relay is unavailable or missing a required model. No paid provider was used."
                ) from fallback_error

            fallback = build_qwen_fallback_supervisor(settings, qa_reviewer_agent)
            if fallback is None:
                if quota_exhausted:
                    raise GeminiFreeTierQuotaError(
                        "Gemini Free Tier daily quota is exhausted and the local Qwen/Gemma fallback is not configured. No paid provider was used."
                    ) from primary_error
                raise LocalQuotaFallbackUnavailableError(
                    "Gemini is temporarily unavailable and no local Qwen fallback supervisor is configured. No paid provider was used."
                ) from fallback_error
            logger.warning(
                "Gemini supervisor unavailable; switching to verified local Qwen supervisor (%s)",
                type(fallback_error).__name__,
            )
            fallback_prompt = prompt.replace(
                "Consult Gemini research and Qwen engineering before substantial implementation. ",
                "Gemini is unavailable. You are the local Qwen fallback supervisor and must "
                "perform the engineering work directly; do not attempt to call Gemini or yourself. ",
            )
            try:
                result_text = await execute(fallback, fallback_prompt)
            except Exception as local_error:
                if quota_exhausted:
                    raise LocalQuotaFallbackFailedError(
                        "Gemini Free Tier quota is exhausted and the verified local Qwen/Gemma fallback failed. Check the local relay and model logs. No paid provider was used."
                    ) from local_error
                raise
            actual_supervisor = f"ollama_chat/{settings.ollama_model}"

    return {
        "result": result_text,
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
            async def before_github_write(operation: str) -> None:
                marked = await task_store.mark_github_write_attempted(
                    pool, job["id"], worker_id, operation
                )
                if not marked:
                    raise RuntimeError("The task lease was lost before a GitHub write could start.")

            execution = asyncio.create_task(
                run_agent_task(settings, job, before_github_write=before_github_write)
            )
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
        elif isinstance(exc, LocalQuotaFallbackUnavailableError):
            error_code = "LOCAL_QUOTA_FALLBACK_UNAVAILABLE"
            error_message = (
                "Gemini is temporarily unavailable and local Qwen/Gemma fallback is not ready. "
                "No paid provider was used; check the local relay and required model availability."
            )
        elif isinstance(exc, LocalQuotaFallbackFailedError):
            error_code = "LOCAL_QUOTA_FALLBACK_FAILED"
            error_message = (
                "Gemini Free Tier quota is exhausted and the local Qwen/Gemma fallback failed. "
                "No paid provider was used; check relay and Gateway logs."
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
