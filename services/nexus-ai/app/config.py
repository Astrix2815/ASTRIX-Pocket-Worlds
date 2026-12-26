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
    ollama_api_key: str
    openai_api_key: str
    supervisor_model: str

    @property
    def gemini_enabled(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def ollama_enabled(self) -> bool:
        if not self.ollama_base_url or not self.ollama_model:
            return False
        try:
            parsed = urlparse(self.ollama_base_url)
        except ValueError:
            return False
        if parsed.scheme == "https" and parsed.hostname and len(self.ollama_api_key) >= 32:
            return True
        return parsed.scheme == "http" and parsed.hostname in {"127.0.0.1", "localhost", "::1"}

    @property
    def openai_supervisor_enabled(self) -> bool:
        return bool(self.openai_api_key)

    @property
    def effective_supervisor_model(self) -> str:
        if self.openai_supervisor_enabled:
            return self.supervisor_model
        if self.gemini_enabled:
            return f"gemini/{self.gemini_model}"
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
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip(),
        # Require an explicit URL. Railway's localhost is not the user's PC.
        ollama_base_url=os.getenv("OLLAMA_BASE_URL", "").strip().rstrip("/"),
        ollama_model=os.getenv("OLLAMA_MODEL", "qwen3.5:4b").strip(),
        ollama_api_key=os.getenv("OLLAMA_API_KEY", "ollama").strip(),
        openai_api_key=os.getenv("OPENAI_API_KEY", "").strip(),
        supervisor_model=os.getenv("OPENAI_SUPERVISOR_MODEL", "gpt-4.1-mini").strip(),
    )
