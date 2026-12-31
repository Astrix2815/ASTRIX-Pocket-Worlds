import asyncio
import hmac
import logging
from contextlib import asynccontextmanager
from typing import Annotated, cast
from uuid import UUID

import asyncpg
from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field

from .config import get_settings
from .task_store import enqueue_task, get_task, open_pool
from .worker import task_worker_loop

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


def require_task_pool() -> asyncpg.Pool:
    pool = getattr(app.state, "db_pool", None)
    if pool is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The durable task queue is not configured.",
        )
    return cast(asyncpg.Pool, pool)


@app.get("/health")
async def health() -> dict[str, str]:
    settings = get_settings()
    return {
        "status": "ok",
        "service": "nexus-ai",
        "task_queue": "ready" if getattr(app.state, "db_pool", None) else "not_configured",
        "gemini": "configured" if settings.gemini_enabled else "not_configured",
        "ollama": "disabled",
        "ollama_gemma_qa_reviewer": "disabled",
        "openai_qa_reviewer": "disabled",
        "manus": "disabled",
        "openhands": "disabled",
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
            "gemini_qa_reviewer": settings.gemini_enabled,
            "ollama_qwen_engineering": False,
            "ollama_gemma_qa_reviewer": False,
            "independent_qa_reviewer": False,
            "qa_reviewer_model": settings.effective_qa_reviewer_model,
            "independent_qa_review_channels": [],
            "openai_qa_reviewer": False,
            "paid_openai_enabled": False,
            "openai_supervisor_model": False,
            "manus_remote_agent": False,
            "openhands_remote_agent": False,
            "remote_agents_read_only": False,
        },
        "note": (
            "Gemini is the only model provider. Research and QA roles use the configured Gemini model; "
            "the QA role is not an independent-provider review. Other provider integrations are disabled."
        ),
    }


@app.get("/v1/agents/remote/status", dependencies=[Depends(require_api_token)])
async def remote_agents_status() -> dict[str, object]:
    return {
        "available": False,
        "provider_policy": "gemini_only",
        "message": "Remote agent providers are disabled; this Gateway uses Gemini only.",
    }


@app.post("/v1/agents/remote/smoke-test", dependencies=[Depends(require_api_token)])
async def remote_agents_smoke_test() -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Remote agent providers are disabled; this Gateway uses Gemini only.",
    )


@app.get(
    "/v1/agents/remote/tasks/{provider}/{task_id:path}",
    dependencies=[Depends(require_api_token)],
)
async def remote_agent_task_status(provider: str, task_id: str) -> dict[str, object]:
    del provider, task_id
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Remote agent providers are disabled; this Gateway uses Gemini only.",
    )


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
    pool: Annotated[asyncpg.Pool, Depends(require_task_pool)],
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
