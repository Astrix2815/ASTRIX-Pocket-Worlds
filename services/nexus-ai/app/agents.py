from collections.abc import Awaitable, Callable

from agents import Agent, ModelRetrySettings, ModelSettings, retry_policies
from agents.extensions.models.litellm_model import LitellmModel

from .config import Settings
from .github_tools import build_github_tools
from .remote_agents import build_remote_agent_tools

BeforeExternalAction = Callable[[str], Awaitable[None]]


def _gemini_model(settings: Settings) -> LitellmModel:
    return LitellmModel(model=f"gemini/{settings.gemini_model}", api_key=settings.gemini_api_key)


def _gemini_model_settings() -> ModelSettings:
    """At most two retries for transient 503 overload; quota/auth errors are not retried."""
    return ModelSettings(
        retry=ModelRetrySettings(
            max_retries=2,
            backoff={"initial_delay": 1.0, "max_delay": 4.0, "multiplier": 2.0, "jitter": False},
            policy=retry_policies.http_status([503]),
        )
    )


def build_agents(
    settings: Settings,
    before_external_action: BeforeExternalAction | None = None,
) -> tuple[Agent | None, Agent | None, Agent | None, Agent | None]:
    """Build all model roles on the one configured Gemini provider."""
    if not settings.gemini_enabled:
        return None, None, None, None

    model = _gemini_model(settings)
    model_settings = _gemini_model_settings()
    research_agent = Agent(
        name="Nexus Gemini Research Architect",
        instructions=(
            "Analyze the supplied requirements and source context, identify constraints and risks, "
            "and return concise actionable recommendations. Do not claim to inspect files or "
            "sources unless they are in the supplied context."
        ),
        model=model,
        model_settings=model_settings,
    )
    qa_reviewer_agent = Agent(
        name="Nexus Gemini QA Reviewer",
        instructions=(
            "Review the supplied implementation summary, actual diff/source excerpts, test results, "
            "and CI evidence. Identify regressions, edge cases, security/data-integrity risks, and "
            "release blockers. Separate verified defects from likely risks and unverified items. "
            "This is a same-provider QA pass, not an independent provider review. Never claim to "
            "have run tests or inspected files that were not supplied."
        ),
        model=model,
        model_settings=model_settings,
    )
    remote_specialist_tools = build_remote_agent_tools(settings)
    tools = [
        research_agent.as_tool(
            tool_name="ask_gemini_research",
            tool_description="Ask the configured Gemini model to analyze architecture, risks, and options.",
        ),
        qa_reviewer_agent.as_tool(
            tool_name="ask_gemini_qa_review",
            tool_description="Ask the configured Gemini model to review actual changes and supplied validation evidence.",
        ),
        *remote_specialist_tools,
        *build_github_tools(settings, before_external_action=before_external_action),
    ]
    supervisor = Agent(
        name="Nexus Gemini Supervisor",
        instructions=(
            "You are the ASTRIX Pocket Worlds Nexus AI Gateway. Gemini is the only LLM/model provider. "
            "Never use a local model or OpenAI as a model fallback. Manus and OpenHands are optional "
            "direct-API remote agent services, not model-provider fallbacks; they are available only "
            "through bounded read-only specialist tools configured by the service owner. For substantial "
            "tasks, inspect the exact current branch snapshots with read-only GitHub tools and "
            "consult Gemini research. Call both configured Manus/OpenHands specialists in parallel "
            "in the same turn (issue both tool calls before awaiting either); do not serialize independent "
            "reviews. Ask each specialist for a proposed unified diff when supplied source context is sufficient; "
            "their patch is advisory and not applied. Compare both proposals against the exact current "
            "file contents, reject invented context or unsafe paths, reconcile conflicts, and explain "
            "which recommendations are accepted or rejected. For implementation, write a regression "
            "test first where practical, then apply only the reviewed patch through the restricted "
            "GitHub writer on an ai/* branch and open a Draft PR. Never copy a remote patch blindly. "
            "Wait for all outcomes, and disclose unavailable, waiting, timed-out, or failed agents. "
            "Never claim a specialist was consulted unless its tool was actually called. Redact secrets, "
            "credentials, private player records, personal data, and unrelated content from summaries. Never send raw "
            "environment files, tokens, database dumps, or player saves. For code changes, use only "
            "the restricted ai/* branch and Draft PR tools; never merge or deploy. A GitHub write is "
            "an external side effect: do not repeat a mutation if its result is uncertain. After "
            "implementation, ask the Gemini QA role to inspect the actual diff and supplied test/CI "
            "evidence, but do not describe it as an independent-provider review. Never claim tests "
            "passed without actual evidence."
        ),
        model=model,
        model_settings=model_settings,
        tools=tools,
    )
    return research_agent, None, qa_reviewer_agent, supervisor
