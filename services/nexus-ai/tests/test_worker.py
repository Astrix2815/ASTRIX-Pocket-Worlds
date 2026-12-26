import asyncio
from dataclasses import replace

import pytest
from agents import Runner

from app import worker
from app.config import Settings


def settings(**changes):
    base = Settings(
        api_token="x" * 32,
        gemini_api_key="gemini",
        gemini_model="gemini-2.5-flash",
        ollama_base_url="https://relay.example",
        ollama_model="qwen3.5:4b",
        ollama_api_key="y" * 32,
        openai_api_key="",
        supervisor_model="gpt-4.1-mini",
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
            yield object()
            yield object()

    def fake_run_streamed(supervisor, prompt, *, max_turns):
        calls["supervisor"] = supervisor
        calls["prompt"] = prompt
        calls["max_turns"] = max_turns
        return FakeStreamingResult()

    monkeypatch.setattr(Runner, "run_streamed", staticmethod(fake_run_streamed))
    monkeypatch.setattr("agents.set_tracing_disabled", lambda _disabled: None)
    monkeypatch.setattr(
        "app.agents.build_agents",
        lambda _settings: (object(), object(), "supervisor"),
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
    ]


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
        lambda _settings: (None, None, "supervisor"),
    )

    async def run():
        await worker.run_agent_task(
            settings(),
            {"task": "Review the networking layer", "context": ""},
        )

    with pytest.raises(RuntimeError, match="without a final result"):
        asyncio.run(run())
