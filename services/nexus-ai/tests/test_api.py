from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app

client = TestClient(app)
TOKEN = "x" * 40


def setup_function() -> None:
    get_settings.cache_clear()


def auth():
    return {"Authorization": f"Bearer {TOKEN}"}


def test_health_does_not_expose_secrets_and_marks_other_providers_disabled(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-secret")
    monkeypatch.setenv("MANUS_API_KEY", "manus-health-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-health-secret")
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
    monkeypatch.setenv("OPENAI_API_KEY", "leftover-paid-key")
    get_settings.cache_clear()
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["gemini"] == "configured"
    assert body["manus"] == "configured"
    assert body["openhands"] == "configured"
    assert body["ollama"] == "disabled"
    assert body["openai_qa_reviewer"] == "disabled"
    assert "gemini-secret" not in response.text
    assert "manus-health-secret" not in response.text
    assert "openhands-health-secret" not in response.text
    assert "leftover-paid-key" not in response.text
    assert TOKEN not in response.text


def test_protected_status_requires_bearer_token(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    get_settings.cache_clear()
    assert client.get("/v1/agents/status").status_code == 401
    response = client.get("/v1/agents/status", headers=auth())
    assert response.status_code == 200
    assert response.json()["orchestrator"] == "openai-agents-sdk"


def test_status_is_gemini_only_even_when_legacy_provider_keys_are_set(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-test-key")
    monkeypatch.setenv("OLLAMA_BASE_URL", "https://legacy-relay.example")
    monkeypatch.setenv("OLLAMA_API_KEY", "y" * 40)
    monkeypatch.setenv("OLLAMA_MODEL", "legacy-local-model")
    monkeypatch.setenv("OLLAMA_QA_MODEL", "legacy-local-reviewer")
    monkeypatch.setenv("OPENAI_API_KEY", "legacy-paid-key")
    monkeypatch.setenv("NEXUS_AI_ALLOW_PAID_OPENAI", "true")
    monkeypatch.setenv("MANUS_API_KEY", "legacy-remote-key")
    monkeypatch.setenv("OPENHAND_API_KEY", "legacy-remote-key")
    get_settings.cache_clear()
    response = client.get("/v1/agents/status", headers=auth())
    assert response.status_code == 200
    data = response.json()
    assert data["supervisor_model"] == "gemini/gemini-3.8-flash"
    agents = data["agents"]
    assert agents["gemini_research"] is True
    assert agents["gemini_qa_reviewer"] is True
    assert agents["ollama_qwen_engineering"] is False
    assert agents["ollama_gemma_qa_reviewer"] is False
    assert agents["openai_qa_reviewer"] is False
    assert agents["paid_openai_enabled"] is False
    assert agents["manus_remote_agent"] is True
    assert agents["openhands_remote_agent"] is True
    assert agents["remote_agents_read_only"] is True
    assert agents["independent_qa_reviewer"] is True
    assert agents["independent_qa_review_channels"] == ["manus", "openhands"]
    assert "only LLM/model provider" in data["note"]
    assert "legacy-paid-key" not in response.text


def test_status_without_gemini_key_reports_unavailable_not_an_alternate(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setenv("OPENAI_API_KEY", "leftover-paid-key")
    monkeypatch.setenv("OLLAMA_MODEL", "leftover-local-model")
    get_settings.cache_clear()
    response = client.get("/v1/agents/status", headers=auth())
    assert response.status_code == 200
    assert response.json()["supervisor_model"] == "unavailable"
    assert response.json()["agents"]["gemini_research"] is False
    assert response.json()["agents"]["paid_openai_enabled"] is False


def test_missing_api_token_fails_closed(monkeypatch):
    monkeypatch.delenv("NEXUS_AI_API_TOKEN", raising=False)
    get_settings.cache_clear()
    assert client.get("/v1/agents/status").status_code == 503


def test_gateway_rejects_short_api_token(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", "too-short")
    get_settings.cache_clear()
    assert client.get("/v1/agents/status").status_code == 503


def test_remote_provider_routes_are_active_and_do_not_expose_secrets(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.setenv("MANUS_API_KEY", "must-not-be-returned")
    monkeypatch.setenv("OPENHAND_API_KEY", "must-not-be-returned")
    get_settings.cache_clear()
    status_response = client.get("/v1/agents/remote/status", headers=auth())
    assert status_response.status_code == 200
    assert status_response.json()["manus"]["configured"] is True
    assert status_response.json()["openhands"]["configured"] is True
    assert "must-not-be-returned" not in status_response.text


def test_remote_provider_compatibility_routes_still_require_token(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    get_settings.cache_clear()
    assert client.get("/v1/agents/remote/status").status_code == 401
    assert client.post("/v1/agents/remote/smoke-test").status_code == 401


def test_task_validation_rejects_too_short_task(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    get_settings.cache_clear()
    response = client.post("/v1/tasks", headers=auth(), json={"task": "no"})
    assert response.status_code == 422


def test_task_submission_requires_database_queue(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    get_settings.cache_clear()
    response = client.post(
        "/v1/tasks",
        headers={**auth(), "X-Requester-ID": "verified-owner"},
        json={"task": "Review the NPC memory architecture"},
    )
    assert response.status_code == 503
    assert "task queue" in response.json()["detail"].lower()


def test_task_status_requires_requester_identity(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    get_settings.cache_clear()
    response = client.get(
        "/v1/tasks/00000000-0000-0000-0000-000000000001", headers=auth()
    )
    assert response.status_code in {400, 503}
