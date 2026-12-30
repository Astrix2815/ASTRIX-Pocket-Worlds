from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app

client = TestClient(app)


def setup_function() -> None:
    get_settings.cache_clear()


def test_health_does_not_expose_secrets(monkeypatch) -> None:
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-secret")
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
    get_settings.cache_clear()

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert "gemini-secret" not in response.text
    assert "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" not in response.text


def test_protected_status_requires_bearer_token(monkeypatch) -> None:
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
    get_settings.cache_clear()

    assert client.get("/v1/agents/status").status_code == 401
    response = client.get(
        "/v1/agents/status",
        headers={"Authorization": "Bearer xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"},
    )
    assert response.status_code == 200
    assert response.json()["orchestrator"] == "openai-agents-sdk"



def test_remote_agent_status_exposes_configuration_flags_not_credentials(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "x" * 40)
    monkeypatch.setenv("MANUS_API_KEY", "manus-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-secret")
    get_settings.cache_clear()

    response = client.get(
        "/v1/agents/remote/status",
        headers={"Authorization": "Bearer " + "x" * 40},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["manus"]["configured"] is True
    assert data["manus"]["agent_profile"] == "lite"
    assert data["openhands"]["configured"] is True
    assert "manus-secret" not in response.text
    assert "openhands-secret" not in response.text


def test_remote_agent_status_requires_gateway_bearer_token(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "x" * 40)
    get_settings.cache_clear()

    assert client.get("/v1/agents/remote/status").status_code == 401


def test_remote_smoke_endpoint_requires_gateway_bearer_token(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "x" * 40)
    get_settings.cache_clear()

    response = client.post("/v1/agents/remote/smoke-test")

    assert response.status_code == 401


def test_remote_smoke_endpoint_calls_both_providers(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "x" * 40)
    monkeypatch.setenv("MANUS_API_KEY", "manus-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-secret")
    get_settings.cache_clear()

    async def fake_smoke(_settings):
        return {
            "submitted": 2,
            "results": {
                "manus": {"provider": "manus", "status": "submitted", "task_id": "manus-123"},
                "openhands": {"provider": "openhands", "status": "working", "task_id": "start:openhands-123"},
            },
        }

    monkeypatch.setattr("app.main.start_remote_smoke_tests", fake_smoke)
    response = client.post(
        "/v1/agents/remote/smoke-test",
        headers={"Authorization": "Bearer " + "x" * 40},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["submitted"] == 2
    assert data["results"]["manus"]["task_id"] == "manus-123"
    assert data["results"]["openhands"]["task_id"] == "start:openhands-123"


def test_free_agent_status_uses_gemma_and_ignores_openai_key_by_default(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "x" * 40)
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-test-key")
    monkeypatch.setenv("OLLAMA_BASE_URL", "https://relay.example")
    monkeypatch.setenv("OLLAMA_API_KEY", "y" * 40)
    monkeypatch.setenv("OLLAMA_MODEL", "qwen3.5:4b")
    monkeypatch.setenv("OLLAMA_QA_MODEL", "gemma3:4b")
    monkeypatch.setenv("OPENAI_API_KEY", "leftover-key-must-not-be-used")
    monkeypatch.delenv("NEXUS_AI_ALLOW_PAID_OPENAI", raising=False)
    get_settings.cache_clear()

    response = client.get(
        "/v1/agents/status",
        headers={"Authorization": "Bearer " + "x" * 40},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["supervisor_model"] == "gemini/gemini-3.8-flash"
    assert data["agents"]["gemini_research"] is True
    assert data["agents"]["ollama_qwen_engineering"] is True
    assert data["agents"]["ollama_gemma_qa_reviewer"] is True
    assert data["agents"]["qa_reviewer_model"] == "ollama_chat/gemma3:4b"
    assert data["agents"]["openai_qa_reviewer"] is False
    assert data["agents"]["paid_openai_enabled"] is False


def test_remote_specialists_are_qa_channels_when_no_local_models_are_configured(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "x" * 40)
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-test-key")
    monkeypatch.setenv("MANUS_API_KEY", "manus-test-key")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-test-key")
    monkeypatch.delenv("OLLAMA_BASE_URL", raising=False)
    monkeypatch.delenv("OLLAMA_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("NEXUS_AI_ALLOW_PAID_OPENAI", raising=False)
    get_settings.cache_clear()

    response = client.get(
        "/v1/agents/status",
        headers={"Authorization": "Bearer " + "x" * 40},
    )

    assert response.status_code == 200
    agents = response.json()["agents"]
    assert agents["gemini_research"] is True
    assert agents["ollama_qwen_engineering"] is False
    assert agents["ollama_gemma_qa_reviewer"] is False
    assert agents["qa_reviewer_model"] == "unavailable"
    assert agents["independent_qa_reviewer"] is True
    assert agents["independent_qa_review_channels"] == ["manus", "openhands"]
    assert agents["manus_remote_agent"] is True
    assert agents["openhands_remote_agent"] is True
    assert agents["remote_agents_read_only"] is True
    assert agents["paid_openai_enabled"] is False


def test_missing_api_token_fails_closed(monkeypatch) -> None:
    monkeypatch.delenv("NEXUS_AI_API_TOKEN", raising=False)
    get_settings.cache_clear()

    response = client.get("/v1/agents/status")

    assert response.status_code == 503


def test_task_validation_rejects_too_short_task(monkeypatch) -> None:
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
    get_settings.cache_clear()

    response = client.post(
        "/v1/tasks",
        headers={"Authorization": "Bearer xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"},
        json={"task": "no"},
    )

    assert response.status_code == 422


def test_remote_ollama_requires_https_and_a_strong_token(monkeypatch) -> None:
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://remote.example")
    monkeypatch.setenv("OLLAMA_MODEL", "qwen3.5:4b")
    monkeypatch.setenv("OLLAMA_API_KEY", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
    get_settings.cache_clear()
    response = client.get(
        "/v1/agents/status",
        headers={"Authorization": "Bearer xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"},
    )
    assert response.status_code == 200
    assert response.json()["agents"]["ollama_qwen_engineering"] is False

    monkeypatch.setenv("OLLAMA_BASE_URL", "https://relay.example")
    monkeypatch.setenv("OLLAMA_API_KEY", "short")
    get_settings.cache_clear()
    response = client.get(
        "/v1/agents/status",
        headers={"Authorization": "Bearer xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"},
    )
    assert response.status_code == 200
    assert response.json()["agents"]["ollama_qwen_engineering"] is False

    monkeypatch.setenv("OLLAMA_API_KEY", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")
    get_settings.cache_clear()
    response = client.get(
        "/v1/agents/status",
        headers={"Authorization": "Bearer xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"},
    )
    assert response.status_code == 200
    assert response.json()["agents"]["ollama_qwen_engineering"] is True


def test_gateway_rejects_short_api_token(monkeypatch) -> None:
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "too-short")
    get_settings.cache_clear()
    response = client.get("/v1/agents/status")
    assert response.status_code == 503


def test_task_submission_requires_database_queue(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "x" * 32)
    get_settings.cache_clear()
    response = client.post(
        "/v1/tasks",
        headers={
            "Authorization": "Bearer " + "x" * 32,
            "X-Requester-ID": "verified-owner",
        },
        json={"task": "Review the NPC memory architecture"},
    )
    assert response.status_code == 503
    assert "task queue" in response.json()["detail"].lower()


def test_task_status_requires_requester_identity(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "x" * 32)
    get_settings.cache_clear()
    response = client.get(
        "/v1/tasks/00000000-0000-0000-0000-000000000001",
        headers={"Authorization": "Bearer " + "x" * 32},
    )
    assert response.status_code in {400, 503}
