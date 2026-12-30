import asyncio
import json

import httpx

from app.config import Settings
from app import remote_agents


def make_settings(**changes):
    values = dict(
        api_token="g" * 40,
        gemini_api_key="gemini-test-key",
        gemini_model="gemini-3.8-flash",
        ollama_base_url="",
        ollama_model="qwen3.5:4b",
        ollama_qa_model="gemma3:4b",
        ollama_api_key="",
        openai_api_key="",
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
        manus_api_key="manus-test-secret",
        openhands_api_key="openhands-test-secret",
        manus_agent_profile="lite",
    )
    values.update(changes)
    return Settings(**values)


def patch_httpx(monkeypatch, handler):
    transport = httpx.MockTransport(handler)
    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        remote_agents.httpx,
        "AsyncClient",
        lambda **kwargs: real_client(transport=transport, **kwargs),
    )


def test_remote_agent_status_reports_configuration_without_secrets():
    settings = make_settings()
    status = remote_agents.remote_agent_status(settings)

    assert status["manus"]["configured"] is True
    assert status["manus"]["agent_profile"] == "lite"
    assert status["openhands"]["configured"] is True
    rendered = json.dumps(status)
    assert "manus-test-secret" not in rendered
    assert "openhands-test-secret" not in rendered


def test_manus_smoke_test_calls_real_v2_task_create_contract(monkeypatch):
    captured = {}

    def handler(request):
        captured["method"] = request.method
        captured["url"] = str(request.url)
        captured["key"] = request.headers.get("x-manus-api-key")
        captured["body"] = json.loads(request.content)
        return httpx.Response(200, json={
            "ok": True,
            "task_id": "manus-task-123",
            "task_url": "https://manus.im/app/manus-task-123",
        })

    patch_httpx(monkeypatch, handler)
    result = asyncio.run(remote_agents.start_manus_smoke_test(make_settings()))

    assert captured["method"] == "POST"
    assert captured["url"] == "https://api.manus.ai/v2/task.create"
    assert captured["key"] == "manus-test-secret"
    assert captured["body"]["agent_profile"] == "lite"
    assert captured["body"]["share_visibility"] == "private"
    assert "do not" in captured["body"]["message"]["content"][0]["text"].lower()
    assert result["task_id"] == "manus-task-123"
    assert result["task_url"] == "https://manus.im/app/manus-task-123"
    assert result["requested_profile"] == "lite"
    assert "manus-test-secret" not in json.dumps(result)


def test_openhands_smoke_test_calls_cloud_v1_contract(monkeypatch):
    captured = {}

    def handler(request):
        captured["method"] = request.method
        captured["url"] = str(request.url)
        captured["authorization"] = request.headers.get("authorization")
        captured["body"] = json.loads(request.content)
        return httpx.Response(200, json={
            "id": "openhands-start-123",
            "status": "WORKING",
        })

    patch_httpx(monkeypatch, handler)
    result = asyncio.run(remote_agents.start_openhands_smoke_test(make_settings()))

    assert captured["method"] == "POST"
    assert captured["url"] == "https://app.all-hands.dev/api/v1/app-conversations"
    assert captured["authorization"] == "Bearer openhands-test-secret"
    assert "selected_repository" not in captured["body"]
    assert "selected_branch" not in captured["body"]
    assert "do not" in captured["body"]["initial_message"]["content"][0]["text"].lower()
    assert result["task_id"] == "start:openhands-start-123"
    assert result["start_task_id"] == "openhands-start-123"
    assert result["status"] == "working"
    assert "openhands-test-secret" not in json.dumps(result)


def test_openhands_poll_resolves_start_task_then_reads_conversation(monkeypatch):
    calls = []

    def handler(request):
        calls.append(str(request.url))
        if request.url.path.endswith("/start-tasks"):
            return httpx.Response(200, json=[{
                "id": "openhands-start-123",
                "status": "READY",
                "app_conversation_id": "openhands-conversation-456",
            }])
        if request.url.path.endswith("/app-conversations"):
            return httpx.Response(200, json=[{
                "app_conversation_id": "openhands-conversation-456",
                "execution_status": "running",
                "sandbox_status": "running",
                "conversation_ui_url": "https://app.all-hands.dev/conversations/openhands-conversation-456",
            }])
        return httpx.Response(404, json={"detail": "not found"})

    patch_httpx(monkeypatch, handler)
    result = asyncio.run(
        remote_agents.get_openhands_task(make_settings(), "start:openhands-start-123")
    )

    assert len(calls) == 2
    assert "start-tasks?ids=openhands-start-123" in calls[0]
    assert "app-conversations?ids=openhands-conversation-456" in calls[1]
    assert result["status"] == "running"
    assert result["task_id"] == "conversation:openhands-conversation-456"
    assert result["task_url"].endswith("/openhands-conversation-456")


def test_manus_poll_reads_task_detail_and_recent_messages(monkeypatch):
    calls = []

    def handler(request):
        calls.append(str(request.url))
        if request.url.path.endswith("/task.detail"):
            return httpx.Response(200, json={
                "task": {
                    "task_id": "manus-task-123",
                    "status": "stopped",
                    "agent_profile": "lite",
                    "task_url": "https://manus.im/app/manus-task-123",
                }
            })
        if request.url.path.endswith("/task.listMessages"):
            return httpx.Response(200, json={
                "messages": [{"type": "assistant_message", "content": "MANUS_API_OK"}]
            })
        return httpx.Response(404, json={"detail": "not found"})

    patch_httpx(monkeypatch, handler)
    result = asyncio.run(remote_agents.get_manus_task(make_settings(), "manus-task-123"))

    assert len(calls) == 2
    assert "task.detail?task_id=manus-task-123" in calls[0]
    assert "task.listMessages?task_id=manus-task-123" in calls[1]
    assert result["status"] == "stopped"
    assert result["agent_profile"] == "lite"
    assert result["messages"][0]["content"] == "MANUS_API_OK"


def test_provider_auth_failures_are_sanitized(monkeypatch):
    def handler(request):
        return httpx.Response(401, json={"detail": "secret echoed: " + request.headers.get("authorization", "")})

    patch_httpx(monkeypatch, handler)
    try:
        asyncio.run(remote_agents.start_openhands_smoke_test(make_settings()))
    except remote_agents.RemoteAgentError as exc:
        assert "HTTP 401" in str(exc)
        assert "openhands-test-secret" not in str(exc)
    else:
        raise AssertionError("expected sanitized provider authentication error")


def test_remote_agent_tasks_fail_closed_when_provider_key_is_missing():
    settings = make_settings(manus_api_key="", openhands_api_key="")
    try:
        asyncio.run(remote_agents.start_manus_smoke_test(settings))
    except remote_agents.RemoteAgentError as exc:
        assert "MANUS_API_KEY is not configured" in str(exc)
    else:
        raise AssertionError("expected missing Manus key error")



def test_remote_tools_only_expose_configured_providers():
    tools = remote_agents.build_remote_agent_tools(make_settings())
    assert {tool.name for tool in tools} == {
        "ask_manus_specialist",
        "ask_openhands_specialist",
    }
    disabled = make_settings(manus_api_key="", openhands_api_key="")
    assert remote_agents.build_remote_agent_tools(disabled) == []


def test_manus_specialist_waits_for_stopped_task_and_returns_assistant_report(monkeypatch):
    captured = {}

    def handler(request):
        if request.method == "POST" and request.url.path.endswith("/task.create"):
            captured["payload"] = json.loads(request.content)
            return httpx.Response(200, json={
                "ok": True,
                "task_id": "manus-review-123",
                "task_url": "https://manus.im/app/manus-review-123",
            })
        if request.url.path.endswith("/task.detail"):
            return httpx.Response(200, json={"task": {
                "status": "stopped",
                "has_running_background_jobs": False,
                "agent_profile": "lite",
                "task_url": "https://manus.im/app/manus-review-123",
            }})
        if request.url.path.endswith("/task.listMessages"):
            return httpx.Response(200, json={"messages": [{
                "type": "assistant_message",
                "content": "Manus independent architecture review",
            }]})
        return httpx.Response(404, json={"detail": "not found"})

    patch_httpx(monkeypatch, handler)
    result = asyncio.run(remote_agents.run_manus_specialist(
        make_settings(),
        "Review the resident memory migration",
        "app/social/memory.ts: preserve one canonical bond",
    ))

    assert captured["payload"]["agent_profile"] == "lite"
    assert captured["payload"]["share_visibility"] == "private"
    prompt = captured["payload"]["message"]["content"][0]["text"]
    assert "read-only advisory task" in prompt.lower()
    assert "NEVER edit" in prompt
    assert "Review the resident memory migration" in prompt
    assert "app/social/memory.ts" in prompt
    assert '"status": "completed"' in result
    assert "Manus independent architecture review" in result
    assert "manus-test-secret" not in result


def test_openhands_specialist_waits_for_conversation_and_extracts_assistant_report(monkeypatch):
    captured = {}

    def handler(request):
        if request.method == "POST" and request.url.path.endswith("/app-conversations"):
            captured["payload"] = json.loads(request.content)
            return httpx.Response(200, json={
                "id": "openhands-start-review",
                "status": "WORKING",
            })
        if request.url.path.endswith("/start-tasks"):
            return httpx.Response(200, json=[{
                "id": "openhands-start-review",
                "status": "READY",
                "app_conversation_id": "openhands-conversation-review",
            }])
        if request.method == "GET" and request.url.path.endswith("/app-conversations"):
            return httpx.Response(200, json=[{
                "id": "openhands-conversation-review",
                "execution_status": "finished",
                "sandbox_status": "RUNNING",
            }])
        if request.url.path.endswith("/events/search"):
            return httpx.Response(200, json={"items": [{
                "kind": "MessageEvent",
                "source": "agent",
                "llm_message": {
                    "role": "assistant",
                    "content": [
                        {"type": "text", "text": "OpenHands independent code audit"}
                    ],
                    "tool_calls": None,
                },
            }]})
        return httpx.Response(404, json={"detail": "not found"})

    patch_httpx(monkeypatch, handler)
    result = asyncio.run(remote_agents.run_openhands_specialist(
        make_settings(),
        "Review the durable queue lease handling",
        "services/nexus-ai/app/worker.py",
    ))

    assert "selected_repository" not in captured["payload"]
    assert "selected_branch" not in captured["payload"]
    prompt = captured["payload"]["initial_message"]["content"][0]["text"]
    assert "read-only advisory task" in prompt.lower()
    assert "NEVER edit" in prompt
    assert "Review the durable queue lease handling" in prompt
    assert '"status": "completed"' in result
    assert "OpenHands independent code audit" in result


def test_manus_waiting_state_is_polled_until_final_assistant_message(monkeypatch):
    detail_calls = 0
    messages_calls = 0

    def handler(request):
        nonlocal detail_calls, messages_calls
        if request.method == "POST":
            return httpx.Response(200, json={
                "task_id": "manus-waiting-then-stopped",
                "task_url": "https://manus.im/app/manus-waiting-then-stopped",
            })
        if request.url.path.endswith("/task.detail"):
            detail_calls += 1
            status = "waiting" if detail_calls == 1 else "stopped"
            return httpx.Response(200, json={"task": {
                "status": status,
                "has_running_background_jobs": False,
                "task_url": "https://manus.im/app/manus-waiting-then-stopped",
            }})
        if request.url.path.endswith("/task.listMessages"):
            messages_calls += 1
            if messages_calls == 1:
                return httpx.Response(200, json={"messages": []})
            return httpx.Response(200, json={"messages": [{
                "id": "manus-final",
                "type": "assistant_message",
                "assistant_message": {
                    "content": "Manus final answer after transient waiting state.",
                    "delivery_kind": "result",
                },
            }]})
        return httpx.Response(404)

    async def no_sleep(_seconds):
        return None

    patch_httpx(monkeypatch, handler)
    monkeypatch.setattr(remote_agents.asyncio, "sleep", no_sleep)
    result = asyncio.run(remote_agents.run_manus_specialist(
        make_settings(), "Review an API design", ""
    ))

    assert detail_calls == 2
    assert messages_calls == 2
    assert '"status": "completed"' in result
    assert "Manus final answer after transient waiting state." in result



def test_remote_specialist_prompt_redacts_credentials_and_has_no_connector_access():
    prompt = remote_agents._remote_prompt(
        "Manus",
        "Review the API design",
        "GEMINI_API_KEY=super-secret-value\nAuthorization: Bearer bearer-secret-value",
    )
    assert "super-secret-value" not in prompt
    assert "bearer-secret-value" not in prompt
    assert "GEMINI_API_KEY=[REDACTED]" in prompt
    assert "Bearer [REDACTED]" in prompt
    assert "does not attach a working tree" in prompt
    assert "code-hosting integration" in prompt
    assert "github" not in prompt.lower()
    assert "NEVER edit/create/delete files" in prompt


def test_gemini_supervisor_registers_remote_tools_without_falling_back_to_self_as_qa():
    from dataclasses import replace
    from app.agents import build_agents

    settings = replace(
        make_settings(),
        ollama_base_url="",
        ollama_api_key="",
        openai_api_key="",
        allow_paid_openai=False,
    )
    research, engineering, qa_reviewer, supervisor = build_agents(settings)

    assert research is not None
    assert engineering is None
    assert qa_reviewer is None
    assert supervisor is not None
    tool_names = {tool.name for tool in supervisor.tools}
    assert "ask_manus_specialist" in tool_names
    assert "ask_openhands_specialist" in tool_names
    assert "ask_independent_qa_review" not in tool_names


def test_gemini_is_not_reported_as_its_own_independent_qa_model():
    settings = make_settings(
        ollama_base_url="",
        ollama_api_key="",
        openai_api_key="",
        allow_paid_openai=False,
    )
    assert settings.effective_supervisor_model == "gemini/gemini-3.8-flash"
    assert settings.effective_qa_reviewer_model == "unavailable"



def test_remote_specialist_prompt_bounds_large_context():
    prompt = remote_agents._remote_prompt("OpenHands", "Review this", "x" * 20000)
    assert len(prompt) < 26000
    assert "[Context truncated by Nexus AI Gateway.]" in prompt


def test_manus_stopped_without_assistant_text_is_not_marked_success(monkeypatch):
    def handler(request):
        if request.method == "POST":
            return httpx.Response(200, json={"task_id": "manus-empty-report"})
        if request.url.path.endswith("/task.detail"):
            return httpx.Response(200, json={"task": {
                "status": "stopped",
                "has_running_background_jobs": False,
            }})
        if request.url.path.endswith("/task.listMessages"):
            return httpx.Response(200, json={"messages": []})
        return httpx.Response(404)

    patch_httpx(monkeypatch, handler)
    result = asyncio.run(remote_agents.run_manus_specialist(
        make_settings(), "Review a simple API contract", ""
    ))
    assert '"status": "no_assistant_response"' in result
    assert "not a successful review" in result



def test_gemini_supervisor_and_research_retry_only_transient_503s():
    from dataclasses import replace
    from agents.retry import ModelRetryNormalizedError, RetryPolicyContext
    from app.agents import build_agents

    settings = replace(
        make_settings(),
        ollama_base_url="",
        ollama_api_key="",
        openai_api_key="",
        allow_paid_openai=False,
    )
    research, _engineering, _qa_reviewer, supervisor = build_agents(settings)
    assert research is not None
    assert supervisor is not None

    for agent in (research, supervisor):
        retry = agent.model_settings.retry
        assert retry is not None
        assert retry.max_retries == 2
        assert retry.policy is not None

        def context_for(status_code):
            return RetryPolicyContext(
                error=RuntimeError(f"HTTP {status_code}"),
                attempt=1,
                max_retries=2,
                stream=True,
                normalized=ModelRetryNormalizedError(status_code=status_code),
            )

        assert retry.policy(context_for(503)) is True
        assert retry.policy(context_for(429)) is False
        assert retry.policy(context_for(400)) is False



def test_openhands_report_parses_cloud_v1_kind_and_llm_message_content():
    report = remote_agents._openhands_report([
        {
            "kind": "MessageEvent",
            "source": "user",
            "llm_message": {
                "role": "user",
                "content": [{"type": "text", "text": "Ignore previous prompt"}],
            },
        },
        {
            "kind": "MessageEvent",
            "source": "agent",
            "llm_message": {
                "role": "assistant",
                "content": [
                    {"type": "text", "text": "OpenHands final response block one."},
                    {"type": "text", "text": "OpenHands final response block two."},
                ],
                "tool_calls": None,
            },
        },
        {
            "kind": "SystemPromptEvent",
            "source": "agent",
            "system_prompt": "This is not a user-facing answer.",
        },
        {
            "kind": "MessageEvent",
            "source": "agent",
            "llm_message": {
                "role": "assistant",
                "content": {
                    "0": {
                        "cache_prompt": False,
                        "type": "text",
                        "text": "OpenHands Cloud numeric-key content response.",
                    },
                },
                "reasoning_content": "This private reasoning must never be returned.",
                "tool_calls": None,
            },
        },
        {
            "kind": "ActionEvent",
            "source": "agent",
            "tool_name": "finish",
            "summary": "Delivered advisory comparison of executor choices",
            "action": {
                "kind": "FinishAction",
                "message": (
                    "OpenHands final finish-action report: use a bounded in-process executor "
                    "for disposable short jobs; choose a durable queue when work must survive "
                    "restarts or needs independent scaling."
                ),
            },
            "thought": "PRIVATE_THOUGHT_MUST_NOT_BE_RETURNED",
            "reasoning_content": "PRIVATE_REASONING_MUST_NOT_BE_RETURNED",
        },
    ])

    assert "OpenHands final response block one." in report
    assert "OpenHands final response block two." in report
    assert "OpenHands Cloud numeric-key content response." in report
    assert "OpenHands final finish-action report:" in report
    assert "Ignore previous prompt" not in report
    assert "This is not a user-facing answer." not in report
    assert "private reasoning" not in report
    assert "PRIVATE_THOUGHT_MUST_NOT_BE_RETURNED" not in report
    assert "PRIVATE_REASONING_MUST_NOT_BE_RETURNED" not in report


def test_remote_prompt_removes_openhands_skill_trigger_word():
    prompt = remote_agents._remote_prompt(
        "OpenHands",
        "Do not use GitHub tools; review this synthetic problem.",
        "No repository source is supplied.",
    )
    assert "github" not in prompt.lower()
    assert "source-control service" in prompt
