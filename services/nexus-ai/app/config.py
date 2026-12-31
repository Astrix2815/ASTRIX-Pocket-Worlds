from dataclasses import dataclass
from functools import lru_cache
import os


@dataclass(frozen=True)
class Settings:
    api_token: str
    gemini_api_key: str
    gemini_model: str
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
    def effective_supervisor_model(self) -> str:
        return f"gemini/{self.gemini_model}" if self.gemini_enabled else "unavailable"

    @property
    def effective_qa_reviewer_model(self) -> str:
        # The QA role may use Gemini, but is not an independent provider.
        return f"gemini/{self.gemini_model}" if self.gemini_enabled else "unavailable"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings(
        api_token=os.getenv("NEXUS_AI_API_TOKEN", "").strip(),
        gemini_api_key=(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip(),
        database_url=os.getenv("NEXUS_AI_DATABASE_URL", "").strip(),
        github_token=os.getenv("GITHUB_TOKEN", "").strip(),
        github_repository=os.getenv("GITHUB_REPOSITORY", "Astrix2815/ASTRIX-Pocket-Worlds").strip(),
        github_base_branch=os.getenv("GITHUB_BASE_BRANCH", "main").strip(),
        github_write_enabled=os.getenv("GITHUB_WRITE_ENABLED", "false").strip().lower() in {"1", "true", "yes"},
        agent_max_turns=max(1, min(int(os.getenv("NEXUS_AI_AGENT_MAX_TURNS", "8")), 20)),
        task_timeout_seconds=max(60, min(int(os.getenv("NEXUS_AI_TASK_TIMEOUT_SECONDS", "720")), 1200)),
        manus_api_key=os.getenv("MANUS_API_KEY", "").strip(),
        openhands_api_key=os.getenv("OPENHAND_API_KEY", "").strip(),
        manus_agent_profile=(os.getenv("MANUS_AGENT_PROFILE", "lite").strip().lower() if os.getenv("MANUS_AGENT_PROFILE", "lite").strip().lower() in {"lite", "standard", "max", "max-medium", "max-high", "max-extra", "max-ultra", "flex"} else "lite"),
        remote_agent_timeout_seconds=max(30, min(int(os.getenv("NEXUS_AI_REMOTE_AGENT_TIMEOUT_SECONDS", "240")), 600)),
        remote_agent_poll_interval_seconds=max(2, min(int(os.getenv("NEXUS_AI_REMOTE_AGENT_POLL_INTERVAL_SECONDS", "8")), 20)),
    )
