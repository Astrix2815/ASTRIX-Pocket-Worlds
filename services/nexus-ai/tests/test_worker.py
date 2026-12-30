import asyncio
from dataclasses import replace
from types import SimpleNamespace

import pytest
from agents import Runner

from app import worker
from app.config import Settings


def settings(**changes):
    base = Settings(
        api_token="x" * 32,
        gemini_api_key="gemini",
        gemini_model="gemini-3.8-flash",
        ollama_base_url="https://relay.example",
        ollama_model="qwen3.5:4b",
        ollama_qa_model="gemma3:4b",
        ollama_api_key="y" * 32,
        openai_api_key="",
        allow_paid_openai=False,
        supervisor_model="gpt-4.1-mini",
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


def test_gemini_free_tier_quota_detection_is_specific():
    quota_error = RuntimeError(
        "MidStreamFallbackError: RateLimitError 429 RESOURCE_EXHAUSTED "
        "GenerateRequestsPerDayPerProjectPerModel-FreeTier "
        "generate_content_free_tier_requests"
    )
    transient_error = RuntimeError("429 Too Many Requests: temporary overload")

    assert worker.is_gemini_free_tier_quota_error(quota_error) is True
    assert worker.is_gemini_free_tier_quota_error(transient_error) is False


def test_run_agent_task_falls_back_to_local_qwen_and_gemma_after_gemini_quota(monkeypatch):
    calls = []
    class FailedGeminiStream:
        async def stream_events(self):
            raise RuntimeError(
                "MidStreamFallbackError 429 RESOURCE_EXHAUSTED "
                "generate_content_free_tier_requests Free Tier quota"
            )
            yield None

    class SuccessfulLocalStream:
        is_complete = True
        final_output = "Qwen completed the audit and Gemma reviewed the supplied evidence."

        async def stream_events(self):
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="tool_called",
                item=SimpleNamespace(raw_item=SimpleNamespace(name="ask_independent_qa_review")),
            )

    primary = object()
    fallback = object()
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (None, object(), object(), primary),
    )
    monkeypatch.setattr(
        "app.agents.build_local_quota_fallback_supervisor",
        lambda _settings: fallback,
    )
    monkeypatch.setattr(worker, "ollama_relay_has_required_models", lambda _settings: _ready())
    def fake_runner(supervisor, prompt, *, max_turns):
        calls.append((supervisor, prompt, max_turns))
        if supervisor is primary:
            return FailedGeminiStream()
        return SuccessfulLocalStream()
    monkeypatch.setattr(Runner, "run_streamed", staticmethod(fake_runner))

    async def _ready():
        return True

    result = asyncio.run(worker.run_agent_task(
        settings(),
        {"task": "Audit Nexus City", "context": "Read-only source review"},
    ))

    assert [item[0] for item in calls] == [primary, fallback]
    assert "local Qwen supervisor" in calls[1][1]
    assert result["supervisor"] == "ollama_chat/qwen3.5:4b (local quota fallback)"
    assert result["specialists_consulted"] == ["independent_qa_review"]


def test_run_agent_task_reports_gemini_quota_when_local_relay_is_unavailable(monkeypatch):
    class FailedGeminiStream:
        async def stream_events(self):
            raise RuntimeError(
                "MidStreamFallbackError 429 RESOURCE_EXHAUSTED "
                "generate_content_free_tier_requests Free Tier quota"
            )
            yield None

    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (None, object(), object(), object()),
    )
    async def _not_ready(_settings):
        return False
    monkeypatch.setattr(worker, "ollama_relay_has_required_models", _not_ready)
    monkeypatch.setattr(Runner, "run_streamed", staticmethod(lambda *_args, **_kwargs: FailedGeminiStream()))

    with pytest.raises(worker.GeminiFreeTierQuotaError, match="local Qwen/Gemma relay is not reachable"):
        asyncio.run(worker.run_agent_task(
            settings(),
            {"task": "Audit Nexus City", "context": ""},
        ))


def test_run_agent_task_uses_non_awaitable_streamed_runner(monkeypatch):
    calls = {}

    class FakeStreamingResult:
        is_complete = True
        final_output = "Gemini and Qwen reviewed the task."

        async def stream_events(self):
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="tool_called",
                item=SimpleNamespace(raw_item=SimpleNamespace(name="ask_gemini_research")),
            )
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="tool_called",
                item=SimpleNamespace(raw_item=SimpleNamespace(name="ask_manus_specialist")),
            )
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="tool_called",
                item=SimpleNamespace(raw_item=SimpleNamespace(name="ask_openhands_specialist")),
            )
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="tool_called",
                item=SimpleNamespace(raw_item={"name": "ask_qwen_code_auditor"}),
            )
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="tool_called",
                item=SimpleNamespace(raw_item=SimpleNamespace(name="ask_independent_qa_review")),
            )
            # A duplicate tool call still represents one consulted specialist.
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="tool_called",
                item=SimpleNamespace(raw_item=SimpleNamespace(name="ask_gemini_research")),
            )

    def fake_run_streamed(supervisor, prompt, *, max_turns):
        calls["supervisor"] = supervisor
        calls["prompt"] = prompt
        calls["max_turns"] = max_turns
        return FakeStreamingResult()

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(fake_run_streamed))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (object(), object(), object(), "supervisor"),
    )

    result = asyncio.run(worker.run_agent_task(
        settings(agent_max_turns=6),
        {"task": "Audit NPC schedules", "context": "Relevant source context"},
    ))

    assert calls["supervisor"] == "supervisor"
    assert calls["max_turns"] == 6
    assert "Audit NPC schedules" in calls["prompt"]
    assert result["result"] == "Gemini and Qwen reviewed the task."
    assert result["specialists_consulted"] == [
        "gemini_research",
        "manus_remote_specialist",
        "openhands_remote_specialist",
        "ollama_qwen_engineering",
        "independent_qa_review",
    ]


def test_run_agent_task_does_not_claim_configured_but_uncalled_specialists(monkeypatch):
    class NoToolCallsResult:
        is_complete = True
        final_output = "The task was answered without specialist delegation."

        async def stream_events(self):
            yield SimpleNamespace(type="raw_response_event", data=object())
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="message_output_created",
                item=object(),
            )

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(lambda *_args, **_kwargs: NoToolCallsResult()))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (object(), object(), object(), "supervisor"),
    )

    result = asyncio.run(worker.run_agent_task(
        settings(),
        {"task": "Review an isolated copy edit", "context": ""},
    ))

    assert result["specialists_consulted"] == []


def test_run_agent_task_rejects_incomplete_stream(monkeypatch):
    class IncompleteResult:
        is_complete = False
        final_output = None

        async def stream_events(self):
            if False:
                yield None

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(lambda *_args, **_kwargs: IncompleteResult()))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (None, None, None, "supervisor"),
    )

    async def run():
        await worker.run_agent_task(
            settings(),
            {"task": "Review the networking layer", "context": ""},
        )

    with pytest.raises(RuntimeError, match="without a final result"):
        asyncio.run(run())
