from fastapi.testclient import TestClient

from app.agents import build_agents
from app.config import get_settings
from app.main import app

client = TestClient(app)
TOKEN = "x" * 40


def auth():
    return {"Authorization": f"Bearer {TOKEN}"}


def setup_function() -> None:
    get_settings.cache_clear()


def test_remote_status_reports_only_configured_agent_presence(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-test-secret")
    monkeypatch.setenv("MANUS_API_KEY", "manus-test-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-test-secret")
    get_settings.cache_clear()

    response = client.get("/v1/agents/remote/status", headers=auth())

    assert response.status_code == 200
    body = response.json()
    assert body["manus"]["configured"] is True
    assert body["manus"]["available_to_supervisor"] is True
    assert body["openhands"]["configured"] is True
    assert body["openhands"]["available_to_supervisor"] is True
    assert "manus-test-secret" not in response.text
    assert "openhands-test-secret" not in response.text


def test_status_keeps_gemini_as_only_model_but_enables_read_only_remote_agents(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-test-secret")
    monkeypatch.setenv("MANUS_API_KEY", "manus-test-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-test-secret")
    monkeypatch.setenv("OLLAMA_MODEL", "must-stay-disabled")
    monkeypatch.setenv("OPENAI_API_KEY", "must-stay-disabled")
    get_settings.cache_clear()

    response = client.get("/v1/agents/status", headers=auth())

    assert response.status_code == 200
    body = response.json()
    assert body["supervisor_model"] == "gemini/gemini-3.8-flash"
    agents = body["agents"]
    assert agents["manus_remote_agent"] is True
    assert agents["openhands_remote_agent"] is True
    assert agents["remote_agents_read_only"] is True
    assert agents["paid_openai_enabled"] is False
    assert agents["ollama_qwen_engineering"] is False
    assert agents["ollama_gemma_qa_reviewer"] is False
    assert "gemini-test-secret" not in response.text
    assert "manus-test-secret" not in response.text
    assert "openhands-test-secret" not in response.text


def test_remote_smoke_and_task_routes_require_bearer_token(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.setenv("MANUS_API_KEY", "manus-test-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-test-secret")
    get_settings.cache_clear()

    assert client.post("/v1/agents/remote/smoke-test").status_code == 401
    assert client.get("/v1/agents/remote/tasks/manus/task-123").status_code == 401
    assert client.get("/v1/agents/remote/tasks/openhands/conversation:123").status_code == 401


def test_remote_smoke_endpoint_returns_provider_specific_submission_results(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.setenv("MANUS_API_KEY", "manus-test-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-test-secret")
    get_settings.cache_clear()

    async def fake_start_remote_smoke_tests(_settings):
        return {
            "submitted": 2,
            "results": {
                "manus": {"provider": "manus", "status": "submitted", "task_id": "manus-task"},
                "openhands": {"provider": "openhands", "status": "submitted", "task_id": "openhands-task"},
            },
        }

    monkeypatch.setattr("app.main.start_remote_smoke_tests", fake_start_remote_smoke_tests, raising=False)
    response = client.post("/v1/agents/remote/smoke-test", headers=auth())

    assert response.status_code == 200
    assert response.json()["submitted"] == 2
    assert response.json()["results"]["manus"]["task_id"] == "manus-task"
    assert response.json()["results"]["openhands"]["task_id"] == "openhands-task"


def test_remote_task_routes_dispatch_by_provider_and_reject_unknown_providers(monkeypatch):
    monkeypatch.setenv("NEXUS_AI_API_TOKEN", TOKEN)
    monkeypatch.setenv("MANUS_API_KEY", "manus-test-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-test-secret")
    get_settings.cache_clear()

    async def fake_manus(_settings, task_id):
        return {"provider": "manus", "task_id": task_id, "status": "stopped"}

    async def fake_openhands(_settings, task_id):
        return {"provider": "openhands", "task_id": task_id, "status": "finished"}

    monkeypatch.setattr("app.main.get_manus_task", fake_manus, raising=False)
    monkeypatch.setattr("app.main.get_openhands_task", fake_openhands, raising=False)

    manus = client.get("/v1/agents/remote/tasks/manus/task-123", headers=auth())
    openhands = client.get("/v1/agents/remote/tasks/openhands/conversation:123", headers=auth())
    unknown = client.get("/v1/agents/remote/tasks/unknown/task-123", headers=auth())

    assert manus.status_code == 200
    assert manus.json()["provider"] == "manus"
    assert openhands.status_code == 200
    assert openhands.json()["provider"] == "openhands"
    assert unknown.status_code == 404


def test_configured_manus_and_openhands_tools_are_added_to_gemini_supervisor(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-test-secret")
    monkeypatch.setenv("MANUS_API_KEY", "manus-test-secret")
    monkeypatch.setenv("OPENHAND_API_KEY", "openhands-test-secret")
    get_settings.cache_clear()

    settings = get_settings()
    research, engineering, qa, supervisor = build_agents(settings)
    tool_names = {tool.name for tool in supervisor.tools}

    assert research.model.model == "gemini/gemini-3.8-flash"
    assert engineering is None
    assert qa.model.model == "gemini/gemini-3.8-flash"
    assert supervisor.model.model == "gemini/gemini-3.8-flash"
    assert "ask_manus_specialist" in tool_names
    assert "ask_openhands_specialist" in tool_names
    assert "ask_qwen_code_auditor" not in tool_names
    assert "ask_independent_qa_review" not in tool_names
