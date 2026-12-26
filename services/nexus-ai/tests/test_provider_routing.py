from dataclasses import replace

from app.config import Settings


def configured_settings(**changes) -> Settings:
    base = Settings(
        api_token="x" * 32,
        gemini_api_key="gemini-test-key",
        gemini_model="gemini-2.5-flash",
        ollama_base_url="https://relay.example",
        ollama_model="qwen3.5:4b",
        ollama_api_key="y" * 32,
        openai_api_key="openai-test-key",
        supervisor_model="gpt-6.2-sol",
        openai_qa_model="gpt-6.2-sol",
        database_url="",
        github_token="",
        github_repository="Astrix2815/ASTRIX-Pocket-Worlds",
        github_base_branch="main",
        github_write_enabled=False,
        agent_max_turns=8,
        task_timeout_seconds=720,
    )
    return replace(base, **changes)


def test_three_providers_route_to_distinct_specialist_roles():
    settings = configured_settings()

    assert settings.gemini_enabled is True
    assert settings.ollama_enabled is True
    assert settings.openai_qa_enabled is True
    assert settings.effective_supervisor_model == "gemini/gemini-2.5-flash"
    assert settings.effective_qa_reviewer_model == "openai/gpt-6.2-sol"


def test_qa_uses_qwen_fallback_when_openai_key_is_missing():
    settings = configured_settings(openai_api_key="")

    assert settings.openai_qa_enabled is False
    assert settings.effective_supervisor_model == "gemini/gemini-2.5-flash"
    assert settings.effective_qa_reviewer_model == "ollama_chat/qwen3.5:4b"


def test_openai_can_supervise_when_gemini_is_not_configured():
    settings = configured_settings(gemini_api_key="")

    assert settings.effective_supervisor_model == "openai/gpt-6.2-sol"
    assert settings.effective_qa_reviewer_model == "openai/gpt-6.2-sol"


def test_qa_falls_back_to_gemini_when_qwen_is_unavailable():
    settings = configured_settings(
        openai_api_key="",
        ollama_base_url="",
    )

    assert settings.ollama_enabled is False
    assert settings.effective_qa_reviewer_model == "gemini/gemini-2.5-flash"


def test_no_configured_provider_reports_unavailable():
    settings = configured_settings(
        gemini_api_key="",
        ollama_base_url="",
        openai_api_key="",
    )

    assert settings.effective_supervisor_model == "unavailable"
    assert settings.effective_qa_reviewer_model == "unavailable"
