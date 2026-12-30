import asyncio
import hmac
import logging
from contextlib import asynccontextmanager
from typing import Annotated
from uuid import UUID

from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field

from .config import get_settings
from .task_store import enqueue_task, get_task, open_pool
from .worker import task_worker_loop
from .remote_agents import (
    RemoteAgentError,
    get_manus_task,
    get_openhands_task,
    remote_agent_status,
    start_remote_smoke_tests,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nexus-ai")


class TaskRequest(BaseModel):
    task: str = Field(min_length=5, max_length=12_000)
    context: str = Field(default="", max_length=20_000)


class TaskAcceptedResponse(BaseModel):
    id: UUID
    status: str
    created_at: str
    status_url: str
    reused: bool


class TaskStatusResponse(BaseModel):
    id: UUID
    status: str
    progress: str
    result: str | None = None
    supervisor: str | None = None
    specialists_consulted: list[str] = Field(default_factory=list)
    error_code: str | None = None
    error_message: str | None = None
    attempts: int
    created_at: str
    updated_at: str
    started_at: str | None = None
    completed_at: str | None = None


@asynccontextmanager
async def lifespan(application: FastAPI):
    settings = get_settings()
    application.state.db_pool = None
    application.state.worker_stop = asyncio.Event()
    application.state.worker_task = None

    if settings.database_url:
        try:
            pool = await open_pool(settings.database_url)
            application.state.db_pool = pool
            application.state.worker_task = asyncio.create_task(
                task_worker_loop(pool, settings, application.state.worker_stop)
            )
            logger.info("Nexus AI durable task queue connected.")
        except Exception:
            logger.exception("Nexus AI database connection failed; task endpoints remain unavailable.")
    else:
        logger.warning("NEXUS_AI_DATABASE_URL is not configured; task endpoints remain unavailable.")

    yield

    application.state.worker_stop.set()
    if application.state.worker_task:
        application.state.worker_task.cancel()
        try:
            await application.state.worker_task
        except asyncio.CancelledError:
            pass
    if application.state.db_pool:
        await application.state.db_pool.close()


app = FastAPI(
    title="Nexus AI Gateway",
    version="0.2.0",
    description="Private multi-agent orchestration gateway with durable background tasks.",
    lifespan=lifespan,
)


def require_api_token(
    authorization: Annotated[str | None, Header()] = None,
) -> None:
    expected = get_settings().api_token
    if len(expected) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Nexus AI API authentication is not configured.",
        )
    scheme, _, supplied = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not supplied or not hmac.compare_digest(
        supplied, expected
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )


def require_requester_id(value: str | None) -> str:
    requester_id = (value or "").strip()
    if not 1 <= len(requester_id) <= 200:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A verified requester ID is required.",
        )
    return requester_id


def require_task_pool() -> object:
    pool = getattr(app.state, "db_pool", None)
    if pool is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The durable task queue is not configured.",
        )
    return pool


@app.get("/health")
async def health() -> dict[str, str]:
    settings = get_settings()
    return {
        "status": "ok",
        "service": "nexus-ai",
        "task_queue": "ready" if getattr(app.state, "db_pool", None) else "not_configured",
        "gemini": "configured" if settings.gemini_enabled else "not_configured",
        "ollama": "configured" if settings.ollama_enabled else "not_configured",
        "ollama_gemma_qa_reviewer": "configured" if settings.effective_qa_reviewer_model == f"ollama_chat/{settings.ollama_qa_model}" else "not_configured",
        "openai_qa_reviewer": "configured" if settings.openai_qa_enabled else "disabled_by_default",
        "manus": "configured" if settings.manus_api_key else "not_configured",
        "openhands": "configured" if settings.openhands_api_key else "not_configured",
        "supervisor_model": settings.effective_supervisor_model,
        "github_read": "enabled" if settings.github_enabled else "not_configured",
        "github_write": (
            "enabled" if settings.github_enabled and settings.github_write_enabled else "disabled"
        ),
    }


@app.get("/v1/agents/status", dependencies=[Depends(require_api_token)])
async def agents_status() -> dict[str, object]:
    settings = get_settings()
    return {
        "orchestrator": "openai-agents-sdk",
        "supervisor_model": settings.effective_supervisor_model,
        "task_queue": "ready" if getattr(app.state, "db_pool", None) else "not_configured",
        "github": {
            "read": settings.github_enabled,
            "write": settings.github_enabled and settings.github_write_enabled,
            "repository": settings.github_repository if settings.github_enabled else None,
        },
        "agents": {
            "gemini_research": settings.gemini_enabled,
            "ollama_qwen_engineering": settings.ollama_enabled,
            "ollama_gemma_qa_reviewer": settings.effective_qa_reviewer_model == f"ollama_chat/{settings.ollama_qa_model}",
            "independent_qa_reviewer": (
                settings.effective_qa_reviewer_model != "unavailable"
                or bool(settings.manus_api_key)
                or bool(settings.openhands_api_key)
            ),
            "qa_reviewer_model": settings.effective_qa_reviewer_model,
            "independent_qa_review_channels": [
                *([settings.effective_qa_reviewer_model] if settings.effective_qa_reviewer_model != "unavailable" else []),
                *(["manus"] if settings.manus_api_key else []),
                *(["openhands"] if settings.openhands_api_key else []),
            ],
            "openai_qa_reviewer": settings.openai_qa_enabled,
            "paid_openai_enabled": settings.allow_paid_openai and bool(settings.openai_api_key),
            "openai_supervisor_model": settings.effective_supervisor_model.startswith("openai/"),
            "manus_remote_agent": bool(settings.manus_api_key),
            "openhands_remote_agent": bool(settings.openhands_api_key),
            "remote_agents_read_only": True,
            "manus_agent_profile": settings.manus_agent_profile,
        },
        "note": (
            "Gemini supervises and delegates to configured remote Manus/OpenHands read-only specialists. "
            "A distinct QA model is reported only when configured; otherwise the remote specialists "
            "provide independent advisory QA. Qwen/Gemma are optional and require a secure Ollama relay. "
            "Paid OpenAI calls remain disabled unless NEXUS_AI_ALLOW_PAID_OPENAI=true."
        ),
    }


@app.get("/v1/agents/remote/status", dependencies=[Depends(require_api_token)])
async def remote_agents_status() -> dict[str, object]:
    return remote_agent_status(get_settings())


@app.post("/v1/agents/remote/smoke-test", dependencies=[Depends(require_api_token)])
async def remote_agents_smoke_test() -> dict[str, object]:
    # This submits one minimal, read-only confirmation task to each configured
    # provider. It does not clone the repository or change any files.
    results = await start_remote_smoke_tests(get_settings())
    return results


@app.get(
    "/v1/agents/remote/tasks/{provider}/{task_id:path}",
    dependencies=[Depends(require_api_token)],
)
async def remote_agent_task_status(provider: str, task_id: str) -> dict[str, object]:
    settings = get_settings()
    try:
        if provider == "manus":
            return await get_manus_task(settings, task_id)
        if provider == "openhands":
            return await get_openhands_task(settings, task_id)
    except RemoteAgentError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    raise HTTPException(status_code=404, detail="Unknown remote agent provider.")


@app.post(
    "/v1/tasks",
    response_model=TaskAcceptedResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(require_api_token)],
)
async def create_task(
    request: TaskRequest,
    requester_header: Annotated[str | None, Header(alias="X-Requester-ID")] = None,
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> TaskAcceptedResponse:
    # Let FastAPI validate the task body before reporting a missing queue.
    pool = require_task_pool()
    requester_id = require_requester_id(requester_header)
    key = (idempotency_key or "").strip() or None
    if key is not None and len(key) > 128:
        raise HTTPException(status_code=400, detail="Idempotency-Key is too long.")

    try:
        job, created = await enqueue_task(
            pool,
            requester_id=requester_id,
            task=request.task.strip(),
            context=request.context,
            idempotency_key=key,
        )
    except Exception as exc:
        logger.exception("Could not enqueue Nexus AI task")
        raise HTTPException(
            status_code=503,
            detail="The task queue could not accept the request.",
        ) from exc

    return TaskAcceptedResponse(
        id=job["id"],
        status=job["status"],
        created_at=job["created_at"].isoformat(),
        status_url=f"/v1/tasks/{job['id']}",
        reused=not created,
    )


@app.get(
    "/v1/tasks/{task_id}",
    response_model=TaskStatusResponse,
    dependencies=[Depends(require_api_token)],
)
async def read_task(
    task_id: UUID,
    pool: Annotated[object, Depends(require_task_pool)],
    requester_header: Annotated[str | None, Header(alias="X-Requester-ID")] = None,
) -> TaskStatusResponse:
    requester_id = require_requester_id(requester_header)
    job = await get_task(pool, task_id, requester_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Task not found.")
    return TaskStatusResponse(
        id=job["id"],
        status=job["status"],
        progress=job["progress"],
        result=job.get("result"),
        supervisor=job.get("supervisor"),
        specialists_consulted=job.get("specialists_consulted", []),
        error_code=job.get("error_code"),
        error_message=job.get("error_message"),
        attempts=job["attempts"],
        created_at=job["created_at"].isoformat(),
        updated_at=job["updated_at"].isoformat(),
        started_at=job["started_at"].isoformat() if job.get("started_at") else None,
        completed_at=job["completed_at"].isoformat() if job.get("completed_at") else None,
    )
