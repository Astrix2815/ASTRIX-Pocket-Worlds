from agents import Agent
from agents.extensions.models.litellm_model import LitellmModel

from .config import Settings
from .github_tools import build_github_tools


def build_agents(settings: Settings) -> tuple[Agent | None, Agent | None, Agent | None]:
    """Build research, local engineering, and supervisor agents.

    The Agents SDK is the orchestration framework, not a model provider.
    OpenAI is used as the supervisor model only when OPENAI_API_KEY is present;
    otherwise Gemini supervises when configured.
    """
    research_agent = None
    engineering_agent = None
    specialist_tools = []

    if settings.gemini_enabled:
        research_agent = Agent(
            name="Nexus Research Architect",
            instructions=(
                "You are the research and architecture specialist for Nexus City. "
                "Analyze requirements, identify constraints, compare implementation "
                "approaches, and return concise actionable recommendations. "
                "Do not claim to have inspected files or external sources unless "
                "they are included in the supplied task context."
            ),
            model=LitellmModel(
                model=f"gemini/{settings.gemini_model}",
                api_key=settings.gemini_api_key,
            ),
        )
        specialist_tools.append(
            research_agent.as_tool(
                tool_name="ask_gemini_research",
                tool_description=(
                    "Ask Gemini to research the task, reason about architecture, "
                    "identify risks, and recommend an implementation plan."
                ),
            )
        )

    if settings.ollama_enabled:
        engineering_agent = Agent(
            name="Nexus Local Engineering Auditor",
            instructions=(
                "You are the local Qwen engineering and code-audit specialist. "
                "Review only the task and source context actually supplied. "
                "Find defects, edge cases, security risks, test gaps, and propose "
                "minimal maintainable changes. Never claim that code was edited, "
                "commands were run, or tests passed unless tool evidence says so."
            ),
            model=LitellmModel(
                model=f"ollama_chat/{settings.ollama_model}",
                base_url=settings.ollama_base_url,
                api_key=settings.ollama_api_key,
            ),
        )
        # Do not make a Qwen-only supervisor call itself as a specialist tool.
        if settings.gemini_enabled or settings.openai_supervisor_enabled:
            specialist_tools.append(
                engineering_agent.as_tool(
                    tool_name="ask_qwen_code_auditor",
                    tool_description=(
                        "Ask local Qwen to inspect the supplied source context for "
                        "bugs, implementation details, security issues, and tests."
                    ),
                )
            )

    if not (settings.gemini_enabled or settings.ollama_enabled):
        return research_agent, engineering_agent, None

    if settings.openai_supervisor_enabled:
        supervisor_model = LitellmModel(
            model=settings.supervisor_model,
            api_key=settings.openai_api_key,
        )
    elif settings.gemini_enabled:
        supervisor_model = LitellmModel(
            model=f"gemini/{settings.gemini_model}",
            api_key=settings.gemini_api_key,
        )
    else:
        supervisor_model = LitellmModel(
            model=f"ollama_chat/{settings.ollama_model}",
            base_url=settings.ollama_base_url,
            api_key=settings.ollama_api_key,
        )

    supervisor_tools = [*specialist_tools, *build_github_tools(settings)]
    supervisor = Agent(
        name="Nexus Multi-Agent Supervisor",
        instructions=(
            "You coordinate specialist agents for Nexus City. For every substantial "
            "engineering task, invoke both available Gemini research and Qwen code-audit "
            "tools at least once before changing code. Compare their findings, resolve "
            "disagreements, and produce one prioritized plan. If a specialist is not "
            "configured or a tool call fails, say so explicitly; never report an uncalled "
            "specialist as consulted. Clearly separate verified facts, assumptions, risks, "
            "and proposed changes. Use the GitHub tools only for the allowlisted ASTRIX "
            "Pocket Worlds repository. Inspect the relevant source before edits. For "
            "implementation tasks, use the task's requested base branch (main or an "
            "existing feat/* branch) for both creating the ai/* branch and opening its "
            "Draft PR. Keep changes focused. Never write directly to main or a feat/* "
            "branch, protected infrastructure, secrets, migration files, or workflow "
            "files. Never merge or deploy. Do not claim tests passed without CI evidence."
        ),
        model=supervisor_model,
        tools=supervisor_tools,
    )
    return research_agent, engineering_agent, supervisor
