import asyncio
from dataclasses import replace

import pytest

from app.config import Settings
from app.github_tools import GitHubClient, build_github_tools, valid_ai_branch, valid_base_branch, valid_write_path


def settings(**changes):
    base = Settings(
        api_token="x" * 32,
        gemini_api_key="gemini",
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


def test_github_tools_are_not_exposed_without_a_token():
    assert build_github_tools(settings()) == []


def test_read_only_github_token_does_not_expose_write_tools():
    tools = build_github_tools(settings(github_token="test-token"))
    names = {tool.name for tool in tools}
    assert {"github_search_code", "github_read_file", "github_pull_request_status"} <= names
    assert "github_create_branch" not in names
    assert "github_commit_file" not in names
    assert "github_open_pull_request" not in names


def test_write_tools_are_enabled_only_by_explicit_flag():
    tools = build_github_tools(settings(github_token="test-token", github_write_enabled=True))
    assert {"github_create_branch", "github_commit_file", "github_open_pull_request"} <= {tool.name for tool in tools}


def test_agent_branch_policy_is_strict():
    assert valid_ai_branch("ai/npc-memory-audit")
    assert valid_ai_branch("ai/fix/pathing-issue")
    assert not valid_ai_branch("main")
    assert not valid_ai_branch("feat/unapproved")
    assert not valid_ai_branch("ai/../main")
    assert not valid_ai_branch("ai/unsafe/")


def test_base_branch_policy_allows_main_and_feature_branches_only():
    assert valid_base_branch("main")
    assert valid_base_branch("feat/nexus-city-map-polish-20261224")
    assert valid_base_branch("feat/fix/pathing")
    assert not valid_base_branch("ai/another-agent-branch")
    assert not valid_base_branch("release/v1")
    assert not valid_base_branch("feat/../main")
    assert not valid_base_branch("feat/unsafe/")
    assert not valid_base_branch("feat//unsafe")


def test_repository_write_scope_excludes_secrets_and_infrastructure():
    assert valid_write_path("frontend/src/game/npc.ts")
    assert valid_write_path("backend/neon-function/src/nexus-ai-api.js")
    assert valid_write_path("backend/neon-function/nexus-ai-api.test.js")
    assert valid_write_path("services/nexus-ai/tests/test_api.py")
    assert valid_write_path("server/cloudflare/room.test.js")
    assert valid_write_path("server/voice/server.js")
    assert not valid_write_path(".github/workflows/ci.yml")
    assert not valid_write_path("backend/migrations/0008_new_schema.sql")
    assert not valid_write_path("server/cloudflare/wrangler.toml")
    assert not valid_write_path("server/cloudflare/wrangler.jsonc")
    assert not valid_write_path("server/cloudflare/package.json")
    assert not valid_write_path("server/voice/Dockerfile")
    assert not valid_write_path("services/nexus-ai/requirements.txt")
    assert not valid_write_path(".env")


def test_github_mutation_checkpoint_is_durable_before_remote_post():
    events = []
    async def checkpoint(operation):
        events.append(("checkpoint", operation))
    client = GitHubClient(
        settings(github_token="test-token", github_write_enabled=True),
        before_external_action=checkpoint,
    )
    async def request(method, _path, **_kwargs):
        events.append(("request", method))
        return {"object": {"sha": "base-sha"}}
    client.request = request

    asyncio.run(client.create_branch("ai/checkpoint-test", "main"))
    assert events == [
        ("request", "GET"),
        ("checkpoint", "create_branch"),
        ("request", "POST"),
    ]


def test_failed_checkpoint_prevents_github_write():
    events = []
    async def checkpoint(_operation):
        events.append("checkpoint")
        raise RuntimeError("lease lost")
    client = GitHubClient(
        settings(github_token="test-token", github_write_enabled=True),
        before_external_action=checkpoint,
    )
    async def request(method, _path, **_kwargs):
        events.append(method)
        return {"object": {"sha": "base-sha"}}
    client.request = request

    with pytest.raises(RuntimeError, match="lease lost"):
        asyncio.run(client.create_branch("ai/checkpoint-test", "main"))
    assert events == ["GET", "checkpoint"]
