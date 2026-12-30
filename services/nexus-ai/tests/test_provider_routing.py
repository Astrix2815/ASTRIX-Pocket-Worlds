from dataclasses import replace

from app.config import Settings


def configured_settings(**changes) -> Settings:
    base = Settings(
        api_token="x" * 32,
        gemini_api_key="gemini-test-key",
        gemini_model="gemini-3.8-flash",
        ollama_base_url="https://relay.example",
        ollama_model="qwen3.5:4b",
        ollama_qa_model="gemma3:4b",
        ollama_api_key="y" * 32,
        openai_api_key="openai-test-key",
        allow_paid_openai=False,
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


def test_free_three_model_setup_routes_to_distinct_roles():
    settings = configured_settings()

    assert settings.gemini_enabled is True
    assert settings.ollama_enabled is True
    assert settings.ollama_qa_enabled is True
    assert settings.effective_supervisor_model == "gemini/gemini-3.8-flash"
    assert settings.effective_qa_reviewer_model == "ollama_chat/gemma3:4b"
    assert settings.openai_qa_enabled is False
    assert settings.openai_supervisor_enabled is False


def test_openai_key_alone_never_enables_paid_calls():
    settings = configured_settings(openai_api_key="openai-test-key")

    assert settings.allow_paid_openai is False
    assert settings.openai_qa_enabled is False
    assert settings.openai_supervisor_enabled is False
    assert settings.effective_qa_reviewer_model == "ollama_chat/gemma3:4b"


def test_paid_openai_requires_explicit_opt_in():
    settings = configured_settings(allow_paid_openai=True)

    assert settings.openai_qa_enabled is True
    assert settings.effective_qa_reviewer_model == "openai/gpt-6.2-sol"


def test_qa_falls_back_to_distinct_qwen_when_local_gemma_is_unavailable():
    settings = configured_settings(ollama_qa_model="")

    assert settings.ollama_enabled is True
    assert settings.ollama_qa_enabled is False
    assert settings.effective_qa_reviewer_model == "ollama_chat/qwen3.5:4b"


def test_supervisor_uses_local_qwen_when_gemini_and_paid_openai_are_disabled():
    settings = configured_settings(gemini_api_key="")

    assert settings.openai_supervisor_enabled is False
    assert settings.effective_supervisor_model == "ollama_chat/qwen3.5:4b"
    assert settings.effective_qa_reviewer_model == "ollama_chat/gemma3:4b"


def test_paid_openai_supervisor_requires_explicit_opt_in():
    settings = configured_settings(gemini_api_key="", allow_paid_openai=True)

    assert settings.openai_supervisor_enabled is True
    assert settings.effective_supervisor_model == "openai/gpt-6.2-sol"


def test_no_configured_provider_reports_unavailable():
    settings = configured_settings(
        gemini_api_key="",
        ollama_base_url="",
        openai_api_key="",
    )

    assert settings.effective_supervisor_model == "unavailable"
    assert settings.effective_qa_reviewer_model == "unavailable"
