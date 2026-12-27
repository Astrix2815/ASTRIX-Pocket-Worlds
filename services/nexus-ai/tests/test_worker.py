import asyncio
from dataclasses import replace
from types import SimpleNamespace

import pytest
from agents import Runner

from app import worker
from app.config import Settings
from app.github_tools import GitHubClient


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



def test_run_agent_task_falls_back_to_qwen_after_transient_gemini_failures(monkeypatch):
    calls = {"supervisors": [], "prompts": []}

    class FallbackResult:
        is_complete = True
        final_output = "Qwen completed the task and Gemma reviewed it."

        async def stream_events(self):
            yield SimpleNamespace(
                type="run_item_stream_event",
                name="tool_called",
                item=SimpleNamespace(raw_item=SimpleNamespace(name="ask_independent_qa_review")),
            )

    def fake_run_streamed(supervisor, _prompt, *, max_turns):
        calls["supervisors"].append(supervisor)
        calls["prompts"].append(_prompt)
        if supervisor == "gemini-supervisor":
            raise RuntimeError("Gemini HTTP 503 service unavailable")
        return FallbackResult()

    async def no_sleep(_seconds):
        return None

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(fake_run_streamed))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (object(), object(), object(), "gemini-supervisor"),
    )
    monkeypatch.setattr(
        "app.agents.build_qwen_fallback_supervisor",
        lambda _settings, _qa: "qwen-fallback-supervisor",
    )
    monkeypatch.setattr(worker.asyncio, "sleep", no_sleep)

    result = asyncio.run(worker.run_agent_task(
        settings(),
        {"task": "Improve NPC schedules", "context": "Relevant source"},
    ))

    assert calls["supervisors"] == [
        "gemini-supervisor",
        "gemini-supervisor",
        "qwen-fallback-supervisor",
    ]
    assert result["supervisor"] == "ollama_chat/qwen3.5:4b"
    assert result["specialists_consulted"] == ["independent_qa_review"]
    assert "Gemini is unavailable" in calls["prompts"][2]
    assert "do not attempt to call Gemini or yourself" in calls["prompts"][2]


def test_run_agent_task_does_not_fallback_for_non_transient_gemini_error(monkeypatch):
    calls = []

    def fake_run_streamed(supervisor, _prompt, *, max_turns):
        calls.append(supervisor)
        raise RuntimeError("Invalid task configuration")

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(fake_run_streamed))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (object(), object(), object(), "gemini-supervisor"),
    )
    monkeypatch.setattr(
        "app.agents.build_qwen_fallback_supervisor",
        lambda *_args: pytest.fail("Qwen fallback must not mask non-transient errors"),
    )

    with pytest.raises(RuntimeError, match="Invalid task configuration"):
        asyncio.run(worker.run_agent_task(
            settings(),
            {"task": "Review config", "context": ""},
        ))

    assert calls == ["gemini-supervisor"]



def test_transient_gemini_failure_detects_midstream_exception_class():
    class MidStreamFallbackError(Exception):
        pass

    assert worker.is_transient_gemini_failure(MidStreamFallbackError("Vertex_ai_betaException HTTP 503 provider fallback"))
    assert worker.is_transient_gemini_failure(RuntimeError("Vertex_ai_betaException HTTP 503 overloaded"))
    assert not worker.is_transient_gemini_failure(RuntimeError("invalid task input"))
    assert not worker.is_transient_gemini_failure(RuntimeError("Ollama HTTP 503 unavailable"))


def run_with_failing_gemini(monkeypatch, writes_on_attempt):
    """Run a task whose Gemini supervisor always 503s, writing on the given attempt."""
    attempts = []
    client = GitHubClient(settings(github_token="test-token", github_write_enabled=True))

    async def fake_request(method, path, **_kwargs):
        if method == "GET":
            return {"object": {"sha": "abc"}}
        # A write whose response is lost may still have applied on GitHub.
        raise RuntimeError("connection lost")

    client.request = fake_request

    class Result:
        is_complete = True
        final_output = "done"

        def __init__(self, supervisor):
            self.supervisor = supervisor

        async def stream_events(self):
            if self.supervisor != "gemini-supervisor":
                return
            if len(attempts) == writes_on_attempt:
                # Tools execute in child tasks, as in the Agents SDK.
                with pytest.raises(RuntimeError, match="connection lost"):
                    await asyncio.create_task(client.create_branch("ai/example", "main"))
            raise RuntimeError("Gemini HTTP 503 service unavailable")
            yield

    def fake_run_streamed(supervisor, _prompt, *, max_turns):
        attempts.append(supervisor)
        return Result(supervisor)

    async def no_sleep(_seconds):
        return None

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(fake_run_streamed))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (object(), object(), object(), "gemini-supervisor"),
    )
    monkeypatch.setattr(
        "app.agents.build_qwen_fallback_supervisor",
        lambda _settings, _qa: "qwen-fallback-supervisor",
    )
    monkeypatch.setattr(worker.asyncio, "sleep", no_sleep)

    async def run():
        return await worker.run_agent_task(settings(), {"task": "Fix", "context": ""})

    return attempts, run


@pytest.mark.parametrize("writes_on_attempt", [1, 2])
def test_run_agent_task_never_replays_after_a_github_write(monkeypatch, writes_on_attempt):
    attempts, run = run_with_failing_gemini(monkeypatch, writes_on_attempt)

    with pytest.raises(RuntimeError, match="503"):
        asyncio.run(run())

    assert attempts == ["gemini-supervisor"] * writes_on_attempt


def test_github_writes_of_one_task_do_not_block_the_next(monkeypatch):
    attempts, run = run_with_failing_gemini(monkeypatch, writes_on_attempt=1)
    with pytest.raises(RuntimeError, match="503"):
        asyncio.run(run())

    attempts, run = run_with_failing_gemini(monkeypatch, writes_on_attempt=0)
    result = asyncio.run(run())

    assert attempts[-1] == "qwen-fallback-supervisor"
    assert result["result"] == "done"



def test_run_agent_task_persists_write_checkpoint_before_child_tool_write(monkeypatch):
    from app.github_tools import GitHubClient

    events = []
    client = GitHubClient(settings(github_token="test-token", github_write_enabled=True))

    async def fake_request(method, _path, **_kwargs):
        events.append(("request", method))
        if method == "GET":
            return {"object": {"sha": "base-sha"}}
        return {"object": {"sha": "new-sha"}}

    client.request = fake_request

    class Result:
        is_complete = True
        final_output = "Branch created."

        async def stream_events(self):
            await asyncio.create_task(client.create_branch("ai/checkpoint-test", "main"))
            yield SimpleNamespace(type="raw_response_event", data=object())

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(lambda *_args, **_kwargs: Result()))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (object(), object(), object(), "supervisor"),
    )

    async def checkpoint(operation):
        events.append(("checkpoint", operation))

    result = asyncio.run(
        worker.run_agent_task(
            settings(github_token="test-token", github_write_enabled=True),
            {"task": "Create a safe branch", "context": ""},
            before_github_write=checkpoint,
        )
    )

    assert result["result"] == "Branch created."
    assert events == [
        ("request", "GET"),
        ("checkpoint", "create_branch"),
        ("request", "POST"),
    ]


def test_gemini_retry_delay_seconds_extracts_google_retry_info():
    error = RuntimeError('Vertex_ai_betaException HTTP 429 {"retryDelay": "13764s"}')
    assert worker.gemini_retry_delay_seconds(error) == 13764.0
    assert worker.gemini_retry_delay_seconds(RuntimeError("Gemini HTTP 429")) is None


def test_run_agent_task_skips_gemini_retry_when_provider_retry_delay_exceeds_inline_window(monkeypatch):
    calls = []

    class FallbackResult:
        is_complete = True
        final_output = "Qwen completed the task."

        async def stream_events(self):
            yield SimpleNamespace(type="raw_response_event", data=object())

    def fake_run_streamed(supervisor, _prompt, *, max_turns):
        calls.append(supervisor)
        if supervisor == "gemini-supervisor":
            raise RuntimeError('Vertex_ai_betaException HTTP 429 {"retryDelay": "13764s"}')
        return FallbackResult()

    async def unexpected_sleep(_seconds):
        raise AssertionError("A long Google retry delay must skip the immediate Gemini retry.")

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(fake_run_streamed))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (object(), object(), object(), "gemini-supervisor"),
    )
    monkeypatch.setattr(
        "app.agents.build_qwen_fallback_supervisor",
        lambda _settings, _qa: "qwen-fallback-supervisor",
    )
    monkeypatch.setattr(worker.asyncio, "sleep", unexpected_sleep)

    result = asyncio.run(worker.run_agent_task(
        settings(),
        {"task": "Inspect Gemini quota fallback", "context": "Daily free-tier quota exhausted."},
    ))

    assert calls == ["gemini-supervisor", "qwen-fallback-supervisor"]
    assert result["supervisor"] == "ollama_chat/qwen3.5:4b"
    assert result["specialists_consulted"] == []
