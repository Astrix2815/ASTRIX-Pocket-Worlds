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
        gemini_api_key="gemini-test-key",
        gemini_model="gemini-3.8-flash",
        database_url="",
        github_token="",
        github_repository="Astrix2815/ASTRIX-Pocket-Worlds",
        github_base_branch="main",
        github_write_enabled=False,
        agent_max_turns=8,
        task_timeout_seconds=720,
    )
    return replace(base, **changes)


def tool_event(name):
    return SimpleNamespace(
        type="run_item_stream_event",
        name="tool_called",
        item=SimpleNamespace(raw_item=SimpleNamespace(name=name)),
    )


def test_run_agent_task_records_only_specialists_that_were_actually_called(monkeypatch):
    calls = {}

    class FakeStreamingResult:
        is_complete = True
        final_output = "Gemini completed the task."

        async def stream_events(self):
            yield tool_event("ask_gemini_research")
            yield tool_event("ask_manus_specialist")
            yield tool_event("ask_openhands_specialist")
            yield tool_event("ask_gemini_qa_review")
            yield tool_event("ask_gemini_research")
            yield tool_event("github_commit_file")

    def fake_run_streamed(supervisor, prompt, *, max_turns):
        calls.update(supervisor=supervisor, prompt=prompt, max_turns=max_turns)
        return FakeStreamingResult()

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(fake_run_streamed))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings, **_kwargs: (object(), None, object(), "gemini-supervisor"),
    )

    result = asyncio.run(worker.run_agent_task(
        settings(agent_max_turns=6),
        {"task": "Audit NPC schedules", "context": "Relevant source context"},
    ))

    assert calls["supervisor"] == "gemini-supervisor"
    assert calls["max_turns"] == 6
    assert "Audit NPC schedules" in calls["prompt"]
    assert "proposed unified diff" in calls["prompt"].lower()
    assert "in parallel" in calls["prompt"].lower()
    assert "same turn" in calls["prompt"].lower()
    assert result["result"] == "Gemini completed the task."
    assert result["supervisor"] == "gemini/gemini-3.8-flash"
    assert result["specialists_consulted"] == [
        "gemini_research",
        "manus_remote_specialist",
        "openhands_remote_specialist",
        "gemini_qa_review",
    ]


def test_run_agent_task_does_not_claim_uncalled_gemini_roles(monkeypatch):
    class NoToolCallsResult:
        is_complete = True
        final_output = "Answered without delegation."

        async def stream_events(self):
            yield SimpleNamespace(type="raw_response_event", data=object())

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(lambda *_args, **_kwargs: NoToolCallsResult()))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings, **_kwargs: (None, None, None, "supervisor"),
    )
    result = asyncio.run(worker.run_agent_task(settings(), {"task": "Review a copy edit", "context": ""}))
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
        lambda _settings, **_kwargs: (None, None, None, "supervisor"),
    )
    with pytest.raises(RuntimeError, match="without a final result"):
        asyncio.run(worker.run_agent_task(settings(), {"task": "Review networking", "context": ""}))


def test_missing_gemini_key_produces_clear_failure_without_runner_call(monkeypatch):
    monkeypatch.setattr(Runner, "run_streamed", staticmethod(lambda *_args, **_kwargs: pytest.fail("must not call model")))
    with pytest.raises(worker.GeminiProviderFailure) as exc:
        asyncio.run(worker.run_agent_task(
            settings(gemini_api_key=""), {"task": "Review this", "context": ""}
        ))
    assert exc.value.error_code == "GEMINI_NOT_CONFIGURED"
    assert "no local or alternate-provider fallback" in exc.value.user_message


@pytest.mark.parametrize(
    ("error", "code", "phrase"),
    [
        (RuntimeError("429 RESOURCE_EXHAUSTED quota exceeded"), "GEMINI_QUOTA_OR_RATE_LIMIT", "quota is exhausted"),
        (SimpleNamespace(status_code=429), "GEMINI_QUOTA_OR_RATE_LIMIT", "quota is exhausted"),
        (SimpleNamespace(status_code=403), "GEMINI_AUTHENTICATION_FAILED", "credentials or permissions"),
        (SimpleNamespace(status_code=503), "GEMINI_TEMPORARILY_UNAVAILABLE", "temporarily unavailable"),
    ],
)
def test_gemini_errors_are_safely_classified(error, code, phrase):
    classified = worker.gemini_failure(error)
    assert classified is not None
    assert classified[0] == code
    assert phrase in classified[1]
    assert "API_KEY" not in classified[1]


def test_unclassified_non_provider_error_is_not_misreported_as_quota():
    assert worker.gemini_failure(RuntimeError("github mutation rejected")) is None


def test_gemini_429_becomes_sanitized_user_facing_task_failure(monkeypatch):
    async def fail_task(_pool, **kwargs):
        calls.update(kwargs)

    calls = {}
    async def fake_run(*_args, **_kwargs):
        raise worker.GeminiProviderFailure(
            "GEMINI_QUOTA_OR_RATE_LIMIT",
            "Gemini is rate-limited or its available quota is exhausted. Wait and try again later; this task was not automatically switched to another provider.",
        )

    async def renew(*_args):
        return True

    monkeypatch.setattr(worker, "run_agent_task", fake_run)
    monkeypatch.setattr(worker.task_store, "fail_task", fail_task)
    monkeypatch.setattr(worker.task_store, "renew_lease", renew)
    pool = object()
    asyncio.run(worker.process_job(
        pool,
        settings(),
        {"id": "00000000-0000-0000-0000-000000000001"},
        "worker-test",
    ))
    assert calls["error_code"] == "GEMINI_QUOTA_OR_RATE_LIMIT"
    assert "try again later" in calls["error_message"]
    assert "another provider" in calls["error_message"]


def test_side_effect_checkpoint_is_passed_to_agent_assembly(monkeypatch):
    checkpoint = object()
    captured = {}

    class Result:
        is_complete = True
        final_output = "done"
        async def stream_events(self):
            if False:
                yield None

    def build(_settings, *, before_external_action):
        captured["checkpoint"] = before_external_action
        return None, None, None, "supervisor"

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(lambda *_args, **_kwargs: Result()))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr("app.agents.build_agents", build)
    asyncio.run(worker.run_agent_task(
        settings(), {"task": "Check code", "context": ""}, before_external_action=checkpoint
    ))
    assert captured["checkpoint"] is checkpoint
