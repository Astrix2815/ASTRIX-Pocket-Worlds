import hmac
import logging
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field

from .agents import build_agents
from .config import get_settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nexus-ai")

app = FastAPI(
    title="Nexus AI Gateway",
    version="0.1.0",
    description="Private multi-agent orchestration gateway for Nexus City.",
)


class TaskRequest(BaseModel):
    task: str = Field(min_length=5, max_length=12_000)
    context: str = Field(default="", max_length=60_000)


class TaskResponse(BaseModel):
    status: str
    supervisor: str
    specialists_consulted: list[str]
    result: str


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


@app.get("/health")
async def health() -> dict[str, str]:
    settings = get_settings()
    return {
        "status": "ok",
        "service": "nexus-ai",
        "gemini": "configured" if settings.gemini_enabled else "not_configured",
        "ollama": "configured" if settings.ollama_enabled else "not_configured",
        "openai_supervisor": (
            "configured" if settings.openai_supervisor_enabled else "not_configured"
        ),
    }


@app.get("/v1/agents/status", dependencies=[Depends(require_api_token)])
async def agents_status() -> dict[str, object]:
    settings = get_settings()
    return {
        "orchestrator": "openai-agents-sdk",
        "supervisor_model": settings.effective_supervisor_model,
        "agents": {
            "gemini_research": settings.gemini_enabled,
            "ollama_qwen_engineering": settings.ollama_enabled,
            "openai_supervisor_model": settings.openai_supervisor_enabled,
        },
        "note": (
            "OpenAI Agents SDK is the orchestration framework. "
            "Without OPENAI_API_KEY, Gemini supervises the agents."
        ),
    }


@app.post(
    "/v1/tasks",
    response_model=TaskResponse,
    dependencies=[Depends(require_api_token)],
)
async def run_task(request: TaskRequest) -> TaskResponse:
    settings = get_settings()
    research_agent, engineering_agent, supervisor = build_agents(settings)
    if supervisor is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No AI provider is configured. Configure Gemini or Ollama.",
        )

    specialists: list[str] = []
    if research_agent:
        specialists.append("gemini_research")
    if engineering_agent:
        specialists.append("ollama_qwen_engineering")

    prompt = (
        "USER TASK:\n"
        + request.task
        + "\n\nSUPPLIED SOURCE / PROJECT CONTEXT:\n"
        + (request.context or "(No source context supplied.)")
        + "\n\nConsult the available specialists when useful. "
        "Return: executive summary, findings by specialist, disagreements, "
        "recommended steps, risks, and validation still required."
    )

    try:
        from agents import Runner, set_tracing_disabled

        set_tracing_disabled(True)
        result = await Runner.run(supervisor, prompt)
    except Exception as exc:  # provider/network errors must not leak credentials
        logger.exception("Nexus AI task failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI provider request failed ({type(exc).__name__}).",
        ) from exc

    return TaskResponse(
        status="completed",
        supervisor=settings.effective_supervisor_model,
        specialists_consulted=specialists,
        result=str(result.final_output),
    )
