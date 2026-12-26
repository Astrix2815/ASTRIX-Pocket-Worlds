from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app

client = TestClient(app)


def setup_function() -> None:
    get_settings.cache_clear()


def test_health_does_not_expose_secrets(monkeypatch) -> None:
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "test-secret")
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-secret")
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
    get_settings.cache_clear()

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert "gemini-secret" not in response.text
    assert "test-secret" not in response.text


def test_protected_status_requires_bearer_token(monkeypatch) -> None:
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "test-secret")
    get_settings.cache_clear()

    assert client.get("/v1/agents/status").status_code == 401
    response = client.get(
        "/v1/agents/status",
        headers={"Authorization": "Bearer test-secret"},
    )
    assert response.status_code == 200
    assert response.json()["orchestrator"] == "openai-agents-sdk"


def test_missing_api_token_fails_closed(monkeypatch) -> None:
    monkeypatch.delenv("NEXUS_AI_API_TOKEN", raising=False)
    get_settings.cache_clear()

    response = client.get("/v1/agents/status")

    assert response.status_code == 503


def test_task_validation_rejects_too_short_task(monkeypatch) -> None:
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "test-secret")
    get_settings.cache_clear()

    response = client.post(
        "/v1/tasks",
        headers={"Authorization": "Bearer test-secret"},
        json={"task": "no"},
    )

    assert response.status_code == 422
