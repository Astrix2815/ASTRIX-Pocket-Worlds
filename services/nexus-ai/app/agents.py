from agents import Agent
from agents.extensions.models.litellm_model import LitellmModel

from .config import Settings
from .github_tools import build_github_tools


def build_agents(settings: Settings) -> tuple[Agent | None, Agent | None, Agent | None, Agent | None]:
    """Build Gemini research/orchestration, Qwen engineering, and Gemma QA agents.

    The OpenAI Agents SDK coordinates the workflow; it is not itself a model provider.
    In the free configuration, Gemini supervises/researches, local Qwen handles
    engineering, and a distinct local Gemma model performs the independent QA gate.
    Paid OpenAI QA remains opt-in through NEXUS_AI_ALLOW_PAID_OPENAI=true.
    """
    research_agent = None
    engineering_agent = None
    qa_reviewer_agent = None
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

    qa_model_name = settings.effective_qa_reviewer_model
    if qa_model_name.startswith("gemini/"):
        qa_model = LitellmModel(
            model=qa_model_name,
            api_key=settings.gemini_api_key,
        )
    elif qa_model_name.startswith("ollama_chat/"):
        qa_model = LitellmModel(
            model=qa_model_name,
            base_url=settings.ollama_base_url,
            api_key=settings.ollama_api_key,
        )
    elif qa_model_name.startswith("openai/"):
        # This branch is unreachable unless the paid-provider opt-in is enabled.
        qa_model = LitellmModel(
            model=qa_model_name,
            api_key=settings.openai_api_key,
        )
    else:
        qa_model = None

    if qa_model is not None:
        qa_reviewer_agent = Agent(
            name=(
                "Nexus Local Gemma QA Reviewer"
                if qa_model_name == f"ollama_chat/{settings.ollama_qa_model}"
                else "Nexus Independent QA Reviewer"
            ),
            instructions=(
                "You are the independent QA and release-gate reviewer for ASTRIX Pocket Worlds. "
                "Review the supplied implementation summary, actual diff/source excerpts, test "
                "results, and CI evidence. Look for regressions, unhandled edge cases, security "
                "or data-integrity risks, compatibility problems, missing desktop/mobile coverage, "
                "and release blockers. Challenge unsupported claims. Separate verified defects, "
                "likely risks, and unverified items. Never claim to have run tests or inspected "
                "files that were not supplied. Return a prioritized review with concrete file "
                "references when available and explicit pass/fail criteria."
            ),
            model=qa_model,
        )
        specialist_tools.append(
            qa_reviewer_agent.as_tool(
                tool_name="ask_independent_qa_review",
                tool_description=(
                    "Independently review the implementation, actual changes, available test evidence, "
                    "and release risks. Use after implementation before reporting completion."
                ),
            )
        )

    if not (settings.gemini_enabled or settings.ollama_enabled or settings.openai_supervisor_enabled):
        return research_agent, engineering_agent, qa_reviewer_agent, None

    supervisor_model_name = settings.effective_supervisor_model
    if supervisor_model_name.startswith("gemini/"):
        supervisor_model = LitellmModel(
            model=supervisor_model_name,
            api_key=settings.gemini_api_key,
        )
    elif supervisor_model_name.startswith("openai/"):
        supervisor_model = LitellmModel(
            model=supervisor_model_name,
            api_key=settings.openai_api_key,
        )
    elif supervisor_model_name.startswith("ollama_chat/"):
        supervisor_model = LitellmModel(
            model=supervisor_model_name,
            base_url=settings.ollama_base_url,
            api_key=settings.ollama_api_key,
        )
    else:
        return research_agent, engineering_agent, qa_reviewer_agent, None

    supervisor_tools = [*specialist_tools, *build_github_tools(settings)]
    supervisor = Agent(
        name="Nexus Multi-Agent Supervisor",
        instructions=(
            "You coordinate the ASTRIX Pocket Worlds engineering team. For substantial "
            "engineering tasks, call the available Gemini research and Qwen engineering "
            "tools before implementation, compare their findings, resolve disagreements, "
            "and produce one prioritized plan. If either specialist is unavailable or a "
            "tool call fails, disclose it; never report an uncalled specialist as consulted. "
            "For the independent QA gate, prefer the distinct Gemma local model when it is "
            "configured; disclose its actual model and never claim paid GPT was used in free mode. "
            "For implementation tasks, inspect source first. Use the task's requested "
            "main or feat/* base for both creating the ai/* branch and opening its Draft PR. "
            "After changes are prepared, call ask_independent_qa_review with the actual "
            "change summary, relevant source, and test/CI evidence before reporting completion. "
            "Disclose the QA model provider when reporting the review. The default free "
            "configuration uses Gemma locally; paid OpenAI is unavailable unless "
            "NEXUS_AI_ALLOW_PAID_OPENAI=true is deliberately set. Never claim a provider "
            "was consulted unless its tool was actually called. Never write directly to main "
            "or feat/*, protected infrastructure, secrets, migrations or workflows. Never "
            "merge or deploy. Never claim tests passed without CI evidence."
        ),
        model=supervisor_model,
        tools=supervisor_tools,
    )
    return research_agent, engineering_agent, qa_reviewer_agent, supervisor


def build_local_quota_fallback_supervisor(settings: Settings) -> Agent | None:
    """Build a Qwen supervisor with a distinct local Gemma QA gate.

    This path is used only after a Gemini free-tier quota error and only after
    the authenticated Ollama relay confirms both configured models are present.
    It deliberately never constructs a paid OpenAI model.
    """
    if not settings.ollama_enabled or not settings.ollama_qa_enabled:
        return None

    gemma_reviewer = Agent(
        name="Nexus Local Gemma QA Reviewer",
        instructions=(
            "You are the independent QA and release-gate reviewer for ASTRIX Pocket Worlds. "
            "Review actual source excerpts, diffs, test results and CI evidence supplied to you. "
            "Identify regressions, missing tests, security and data-integrity risks. "
            "Separate verified defects from likely risks and unverified items. "
            "Never claim that you ran tests or inspected files that were not supplied."
        ),
        model=LitellmModel(
            model=f"ollama_chat/{settings.ollama_qa_model}",
            base_url=settings.ollama_base_url,
            api_key=settings.ollama_api_key,
        ),
    )
    tools = [
        gemma_reviewer.as_tool(
            tool_name="ask_independent_qa_review",
            tool_description=(
                "Independently review actual implementation evidence, changes, tests and release risks. "
                "Use before reporting completion."
            ),
        ),
        *build_github_tools(settings),
    ]
    return Agent(
        name="Nexus Local Qwen Quota-Fallback Supervisor",
        instructions=(
            "You are the local Qwen supervisor for ASTRIX Pocket Worlds. Gemini is unavailable "
            "because its free-tier request quota was exhausted. Do not call Gemini or any paid "
            "provider. Use the supplied GitHub tools to inspect the requested repository and "
            "perform only the actions allowed by the user's task. Preserve player data, stable "
            "IDs and existing artwork. For implementation tasks use a new ai/* branch from the "
            "requested main or feat/* base and open a draft PR; never merge or deploy. "
            "Before completion call ask_independent_qa_review with the actual changes and "
            "available test/CI evidence. Disclose every agent that was not actually called. "
            "Never claim that tests passed without CI evidence."
        ),
        model=LitellmModel(
            model=f"ollama_chat/{settings.ollama_model}",
            base_url=settings.ollama_base_url,
            api_key=settings.ollama_api_key,
        ),
        tools=tools,
    )
