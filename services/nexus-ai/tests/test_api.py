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
