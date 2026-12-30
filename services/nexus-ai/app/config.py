from functools import lru_cache
import os
from dataclasses import dataclass
from urllib.parse import urlparse


@dataclass(frozen=True)
class Settings:
    api_token: str
    gemini_api_key: str
    gemini_model: str
    ollama_base_url: str
    ollama_model: str
    ollama_qa_model: str
    ollama_api_key: str
    openai_api_key: str
    allow_paid_openai: bool
    supervisor_model: str
    openai_qa_model: str
    database_url: str
    github_token: str
    github_repository: str
    github_base_branch: str
    github_write_enabled: bool
    agent_max_turns: int
    task_timeout_seconds: int
    manus_api_key: str = ""
    openhands_api_key: str = ""
    manus_agent_profile: str = "lite"
    remote_agent_timeout_seconds: int = 240
    remote_agent_poll_interval_seconds: int = 8

    @property
    def github_enabled(self) -> bool:
        return bool(self.github_token) and self.github_repository == "Astrix2815/ASTRIX-Pocket-Worlds"

    @property
    def gemini_enabled(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def ollama_transport_enabled(self) -> bool:
        """Validate the shared authenticated Ollama relay independently of model names."""
        if not self.ollama_base_url:
            return False
        try:
            parsed = urlparse(self.ollama_base_url)
        except ValueError:
            return False
        if parsed.scheme == "https" and parsed.hostname and len(self.ollama_api_key) >= 32:
            return True
        return parsed.scheme == "http" and parsed.hostname in {"127.0.0.1", "localhost", "::1"}

    @property
    def ollama_enabled(self) -> bool:
        return self.ollama_transport_enabled and bool(self.ollama_model)

    @property
    def ollama_qa_enabled(self) -> bool:
        return self.ollama_transport_enabled and bool(self.ollama_qa_model)

    @property
    def openai_supervisor_enabled(self) -> bool:
        # Paid OpenAI calls are opt-in; a leftover key must never trigger billing.
        return self.allow_paid_openai and bool(self.openai_api_key)

    @property
    def openai_qa_enabled(self) -> bool:
        return self.allow_paid_openai and bool(self.openai_api_key) and bool(self.openai_qa_model)

    @property
    def effective_qa_reviewer_model(self) -> str:
        """Prefer free local Gemma QA; paid OpenAI is disabled unless explicitly opted in."""
        if self.openai_qa_enabled:
            return f"openai/{self.openai_qa_model}"
        if self.ollama_qa_enabled:
            return f"ollama_chat/{self.ollama_qa_model}"
        if self.gemini_enabled:
            return f"gemini/{self.gemini_model}"
        if self.ollama_enabled:
            return f"ollama_chat/{self.ollama_model}"
        return "unavailable"

    @property
    def effective_supervisor_model(self) -> str:
        if self.gemini_enabled:
            return f"gemini/{self.gemini_model}"
        if self.openai_supervisor_enabled:
            return f"openai/{self.supervisor_model}"
        if self.ollama_enabled:
            return f"ollama_chat/{self.ollama_model}"
        return "unavailable"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings(
        api_token=os.getenv("NEXUS_AI_API_TOKEN", "").strip(),
        gemini_api_key=(
            os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or ""
        ).strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip(),
        # Require an explicit URL. Railway's localhost is not the user's PC.
        ollama_base_url=os.getenv("OLLAMA_BASE_URL", "").strip().rstrip("/"),
        ollama_model=os.getenv("OLLAMA_MODEL", "qwen3.5:4b").strip(),
        ollama_qa_model=os.getenv("OLLAMA_QA_MODEL", "gemma3:4b").strip(),
        ollama_api_key=os.getenv("OLLAMA_API_KEY", "ollama").strip(),
        openai_api_key=os.getenv("OPENAI_API_KEY", "").strip(),
        allow_paid_openai=os.getenv("NEXUS_AI_ALLOW_PAID_OPENAI", "false").strip().lower() in {"1", "true", "yes"},
        supervisor_model=os.getenv("OPENAI_SUPERVISOR_MODEL", "gpt-6.2-sol").strip(),
        openai_qa_model=os.getenv("OPENAI_QA_MODEL", "gpt-6.2-sol").strip(),
        database_url=os.getenv("NEXUS_AI_DATABASE_URL", "").strip(),
        github_token=os.getenv("GITHUB_TOKEN", "").strip(),
        github_repository=os.getenv("GITHUB_REPOSITORY", "Astrix2815/ASTRIX-Pocket-Worlds").strip(),
        github_base_branch=os.getenv("GITHUB_BASE_BRANCH", "main").strip(),
        github_write_enabled=os.getenv("GITHUB_WRITE_ENABLED", "false").strip().lower() in {"1", "true", "yes"},
        agent_max_turns=max(1, min(int(os.getenv("NEXUS_AI_AGENT_MAX_TURNS", "8")), 20)),
        task_timeout_seconds=max(60, min(int(os.getenv("NEXUS_AI_TASK_TIMEOUT_SECONDS", "720")), 1200)),
        manus_api_key=os.getenv("MANUS_API_KEY", "").strip(),
        openhands_api_key=os.getenv("OPENHAND_API_KEY", "").strip(),
        manus_agent_profile=(
            os.getenv("MANUS_AGENT_PROFILE", "lite").strip().lower()
            if os.getenv("MANUS_AGENT_PROFILE", "lite").strip().lower()
            in {"lite", "standard", "max", "flex", "max-medium", "max-high", "max-extra", "max-ultra"}
            else "lite"
        ),
        remote_agent_timeout_seconds=max(30, min(int(os.getenv("NEXUS_AI_REMOTE_AGENT_TIMEOUT_SECONDS", "240")), 600)),
        remote_agent_poll_interval_seconds=max(2, min(int(os.getenv("NEXUS_AI_REMOTE_AGENT_POLL_INTERVAL_SECONDS", "8")), 20)),
    )
