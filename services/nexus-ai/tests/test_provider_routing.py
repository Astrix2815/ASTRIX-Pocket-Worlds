from dataclasses import replace
from types import SimpleNamespace

from app.agents import _gemini_model_settings, build_agents
from app.config import Settings, get_settings


def configured_settings(**changes) -> Settings:
    base = Settings(
        api_token="x" * 32,
        gemini_api_key="gemini-test-key",
        gemini_model="gemini-3.8-flash",
        database_url="",
        github_token="",
        github_repository="Astrix2815/ASTRIX-Pocket-Worlds",
        github_base_branch="main",
        github_write_enabled=False,
        agent_max_turns=8,
        task_timeout_seconds=720,
    )
    return replace(base, **changes)


def test_configured_supervisor_and_qa_roles_use_only_gemini():
    settings = configured_settings()
    assert settings.gemini_enabled is True
    assert settings.effective_supervisor_model == "gemini/gemini-3.8-flash"
    assert settings.effective_qa_reviewer_model == "gemini/gemini-3.8-flash"


def test_missing_gemini_key_fails_closed_without_an_alternate_provider():
    settings = configured_settings(gemini_api_key="")
    assert settings.effective_supervisor_model == "unavailable"
    assert settings.effective_qa_reviewer_model == "unavailable"


def test_all_constructed_model_roles_use_the_configured_gemini_model():
    research, engineering, qa, supervisor = build_agents(configured_settings())
    assert research.model.model == "gemini/gemini-3.8-flash"
    assert engineering is None
    assert qa.model.model == "gemini/gemini-3.8-flash"
    assert supervisor.model.model == "gemini/gemini-3.8-flash"


def test_retry_policy_is_bounded_and_retries_only_http_503():
    retry = _gemini_model_settings().retry
    assert retry.max_retries == 2
    assert retry.backoff.initial_delay == 1.0
    assert retry.backoff.multiplier == 2.0
    assert retry.backoff.max_delay == 4.0
    assert retry.policy(SimpleNamespace(normalized=SimpleNamespace(status_code=503))) is True
    assert retry.policy(SimpleNamespace(normalized=SimpleNamespace(status_code=429))) is False
    assert retry.policy(SimpleNamespace(normalized=SimpleNamespace(status_code=401))) is False


def test_local_and_openai_model_routes_stay_disabled_but_remote_agents_configure(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GOOGLE_API_KEY", "")
    monkeypatch.setenv("OLLAMA_BASE_URL", "https://legacy-relay.example")
    monkeypatch.setenv("OLLAMA_MODEL", "legacy-local-model")
    monkeypatch.setenv("OLLAMA_QA_MODEL", "legacy-local-reviewer")
    monkeypatch.setenv("OPENAI_API_KEY", "legacy-paid-key")
    monkeypatch.setenv("NEXUS_AI_ALLOW_PAID_OPENAI", "true")
    monkeypatch.setenv("MANUS_API_KEY", "legacy-remote-key")
    monkeypatch.setenv("OPENHAND_API_KEY", "legacy-remote-key")
    get_settings.cache_clear()
    settings = get_settings()
    assert settings.gemini_enabled is False
    assert settings.effective_supervisor_model == "unavailable"
    assert not hasattr(settings, "ollama_enabled")
    assert not hasattr(settings, "openai_supervisor_enabled")
    assert settings.manus_api_key == "legacy-remote-key"
    assert settings.openhands_api_key == "legacy-remote-key"
    assert settings.effective_qa_reviewer_model == "unavailable"
    get_settings.cache_clear()
