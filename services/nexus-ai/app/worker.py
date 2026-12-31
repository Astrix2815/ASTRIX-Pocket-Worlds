import asyncio
import logging
import socket
import uuid
from collections.abc import Awaitable, Callable
from typing import Any

from . import task_store
from .config import Settings

logger = logging.getLogger("nexus-ai.worker")
HEARTBEAT_SECONDS = 30
SPECIALIST_TOOL_NAMES = {
    "ask_gemini_research": "gemini_research",
    "ask_manus_specialist": "manus_remote_specialist",
    "ask_openhands_specialist": "openhands_remote_specialist",
    "ask_gemini_qa_review": "gemini_qa_review",
}
SPECIALIST_ORDER = (
    "gemini_research",
    "manus_remote_specialist",
    "openhands_remote_specialist",
    "gemini_qa_review",
)


class GeminiProviderFailure(RuntimeError):
    """Sanitized provider failure safe to persist for the task owner."""

    def __init__(self, error_code: str, user_message: str):
        super().__init__(user_message)
        self.error_code = error_code
        self.user_message = user_message


class ExternalActionCheckpointError(RuntimeError):
    """The task lease was no longer valid, so the external action was not sent."""


def _exception_chain(error: BaseException):
    seen: set[int] = set()
    current: BaseException | None = error
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        yield current
        current = getattr(current, "__cause__", None) or getattr(current, "__context__", None)


def gemini_failure(error: BaseException) -> tuple[str, str] | None:
    """Classify common Gemini HTTP/API errors without exposing provider details or secrets."""
    statuses: list[int] = []
    fragments: list[str] = []
    for item in _exception_chain(error):
        for candidate in (
            getattr(item, "status_code", None),
            getattr(getattr(item, "response", None), "status_code", None),
        ):
            try:
                if candidate is not None:
                    statuses.append(int(candidate))
            except (TypeError, ValueError):
                pass
        fragments.append(f"{type(item).__name__} {item}".lower())
    text = " ".join(fragments)
    if 429 in statuses or any(marker in text for marker in (
        "resource_exhausted", "quota exceeded", "quota_exceeded", "rate limit",
        "too many requests", "http 429", "status code 429",
    )):
        return (
            "GEMINI_QUOTA_OR_RATE_LIMIT",
            "Gemini is rate-limited or its available quota is exhausted. Wait and try again later; this task was not automatically switched to another provider.",
        )
    if any(status in {401, 403} for status in statuses):
        return (
            "GEMINI_AUTHENTICATION_FAILED",
            "Gemini rejected the Gateway credentials or permissions. Contact the service owner to check the Gemini configuration.",
        )
    if any(status >= 500 for status in statuses) or any(marker in text for marker in (
        "service unavailable", "http 503", "status code 503", "internal server error",
    )):
        return (
            "GEMINI_TEMPORARILY_UNAVAILABLE",
            "Gemini is temporarily unavailable. Try again later; no alternate model provider was used.",
        )
    return None


def specialist_called_by_event(event: Any) -> str | None:
    """Return a specialist role only when its function tool was actually called."""
    if getattr(event, "type", None) != "run_item_stream_event":
        return None
    if getattr(event, "name", None) != "tool_called":
        return None
    item = getattr(event, "item", None)
    raw_item = getattr(item, "raw_item", None)
    tool_name = getattr(raw_item, "name", None)
    if tool_name is None and isinstance(raw_item, dict):
        tool_name = raw_item.get("name")
    if not isinstance(tool_name, str):
        return None
    return SPECIALIST_TOOL_NAMES.get(tool_name)


async def run_agent_task(
    settings: Settings,
    job: dict[str, Any],
    before_external_action: Callable[[str], Awaitable[None]] | None = None,
) -> dict[str, Any]:
    from agents import Runner, set_tracing_disabled

    if not settings.gemini_enabled:
        raise GeminiProviderFailure(
            "GEMINI_NOT_CONFIGURED",
            "Gemini is not configured for this Gateway. Contact the service owner; no local or alternate-provider fallback is available.",
        )

    from .agents import build_agents

    _research_agent, _engineering_agent, _qa_reviewer_agent, supervisor = build_agents(
        settings, before_external_action=before_external_action
    )
    if supervisor is None:
        raise GeminiProviderFailure(
            "GEMINI_NOT_CONFIGURED",
            "Gemini is not configured for this Gateway. Contact the service owner; no local or alternate-provider fallback is available.",
        )

    specialists_consulted: set[str] = set()
    prompt = (
        "USER TASK:\n" + job["task"]
        + "\n\nSUPPLIED SOURCE / PROJECT CONTEXT:\n"
        + (job["context"] or "(No source context supplied.)")
        + "\n\nUse the configured Gemini model as the only LLM/model provider. Manus and OpenHands are direct-API read-only agent tools, not model-provider fallbacks. For substantial work, inspect relevant "
        "repository files using available read tools and consult Gemini research. Call both configured "
        "Manus/OpenHands specialist tools in parallel in the same turn (issue both tool calls before "
        "awaiting either); do not serialize independent reviews. Ask each for a proposed unified diff "
        "when the supplied source context "
        "is sufficient; require them to label it NOT APPLIED and never claim they changed files or ran tests. "
        "Compare proposals with the exact current branch files, reject invented context and unsafe paths, "
        "resolve conflicts, then apply only the reviewed changes through restricted GitHub writer tools on "
        "an ai/* branch. Write a regression test first when practical and rely on exact-head CI before "
        "claiming a change works. Wait for both agents' outcomes; disclose unavailable, waiting, failed, "
        "or timed-out specialists. Keep private "
        "records, secrets, tokens, database dumps and player saves out of external context. "
        "GitHub mutations are checkpointed external actions: do not repeat a mutation if its "
        "result is uncertain. Never use a local model or paid OpenAI as a fallback. "
        "Never merge or deploy. After implementation, ask the Gemini QA role to review actual "
        "changes and supplied test evidence, but do not call the same-provider Gemini QA pass an independent review. "
        "Never claim tests passed without actual evidence."
    )

    set_tracing_disabled(True)
    try:
        streamed = Runner.run_streamed(supervisor, prompt, max_turns=settings.agent_max_turns)
        async for event in streamed.stream_events():
            specialist = specialist_called_by_event(event)
            if specialist:
                specialists_consulted.add(specialist)
    except GeminiProviderFailure:
        raise
    except Exception as exc:
        classified = gemini_failure(exc)
        if classified:
            raise GeminiProviderFailure(*classified) from exc
        raise

    if not streamed.is_complete or streamed.final_output is None:
        raise RuntimeError("The Agents SDK run ended without a final result.")

    return {
        "result": str(streamed.final_output),
        "supervisor": settings.effective_supervisor_model,
        "specialists_consulted": [
            specialist for specialist in SPECIALIST_ORDER if specialist in specialists_consulted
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
    heartbeat_task = asyncio.create_task(_heartbeat(pool, job["id"], worker_id, lost_lease))
    external_actions_started: list[str] = []

    async def checkpoint_external_action(operation: str) -> None:
        marked = await task_store.mark_external_action_started(
            pool, job["id"], worker_id, operation
        )
        if not marked:
            raise ExternalActionCheckpointError(
                "The task lease is no longer valid; the GitHub action was not sent."
            )
        external_actions_started.append(operation)

    async def fail(error_code: str, error_message: str) -> None:
        await task_store.fail_task(
            pool,
            task_id=job["id"],
            worker_id=worker_id,
            error_code=error_code,
            error_message=error_message,
        )

    try:
        async with asyncio.timeout(settings.task_timeout_seconds):
            execution = asyncio.create_task(
                run_agent_task(settings, job, before_external_action=checkpoint_external_action)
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
        await fail("TASK_TIMEOUT", "The AI task exceeded the configured execution deadline. If a GitHub action may have started, inspect repository state before retrying.")
    except GeminiProviderFailure as exc:
        message = exc.user_message
        if external_actions_started:
            message += " A GitHub action may already have started; inspect repository state before manually resubmitting."
        await fail(exc.error_code, message)
    except ExternalActionCheckpointError:
        await fail(
            "EXTERNAL_ACTION_CHECKPOINT_FAILED",
            "The Gateway could not confirm task ownership before a GitHub action, so it did not send the action. Check task and repository status before retrying.",
        )
    except Exception as exc:
        # Do not log exception text/tracebacks: upstream errors can contain request details.
        logger.error("Nexus AI task %s failed safely (exception_class=%s)", job["id"], type(exc).__name__)
        await fail(
            "AI_TASK_FAILED",
            "The Gemini task could not be completed. Check the Gateway's sanitized logs; if a GitHub action may have started, inspect repository state before retrying.",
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
