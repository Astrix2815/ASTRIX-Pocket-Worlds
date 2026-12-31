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



def test_successful_branch_creation_is_cached_instead_of_replayed():
    events = []

    async def checkpoint(operation):
        events.append(("checkpoint", operation))

    client = GitHubClient(
        settings(github_token="test-token", github_write_enabled=True),
        before_external_action=checkpoint,
    )

    async def request(method, _path, **_kwargs):
        events.append(("request", method))
        if method == "GET":
            return {"object": {"sha": "base-sha"}}
        return {"object": {"sha": "created-sha"}}

    client.request = request

    async def run():
        first = await client.create_branch("ai/no-replay-test", "main")
        second = await client.create_branch("ai/no-replay-test", "main")
        return first, second

    first, second = asyncio.run(run())
    assert first == second
    assert events.count(("request", "POST")) == 1
    assert events.count(("checkpoint", "create_branch")) == 1


def test_uncertain_github_mutation_blocks_replay_and_all_later_writes():
    events = []

    async def checkpoint(operation):
        events.append(("checkpoint", operation))

    client = GitHubClient(
        settings(github_token="test-token", github_write_enabled=True),
        before_external_action=checkpoint,
    )

    async def request(method, _path, **_kwargs):
        events.append(("request", method))
        if method == "GET":
            return {"object": {"sha": "base-sha"}}
        if method == "POST":
            raise TimeoutError("connection dropped after request dispatch")
        raise AssertionError("No later mutation should be sent.")

    client.request = request

    async def run():
        with pytest.raises(RuntimeError, match="outcome is uncertain"):
            await client.create_branch("ai/uncertain-write-test", "main")
        with pytest.raises(RuntimeError, match="previous GitHub mutation"):
            await client.create_branch("ai/uncertain-write-test", "main")
        with pytest.raises(RuntimeError, match="previous GitHub mutation"):
            await client.commit_file(
                "ai/uncertain-write-test",
                "services/nexus-ai/app/example.py",
                "print('not sent')",
                "must remain blocked",
            )

    asyncio.run(run())
    assert events.count(("request", "POST")) == 1
    assert events.count(("request", "PUT")) == 0


def test_sequential_distinct_file_updates_are_allowed_but_duplicate_content_is_cached():
    events = []
    current_sha = {"value": "initial-sha"}
    put_count = {"value": 0}

    async def checkpoint(operation):
        events.append(("checkpoint", operation))

    client = GitHubClient(
        settings(github_token="test-token", github_write_enabled=True),
        before_external_action=checkpoint,
    )

    async def request(method, _path, **_kwargs):
        if method == "GET":
            return {"sha": current_sha["value"]}
        if method == "PUT":
            put_count["value"] += 1
            current_sha["value"] = f"updated-sha-{put_count['value']}"
            return {
                "commit": {
                    "sha": f"commit-{put_count['value']}",
                    "html_url": f"https://github.com/example/commit-{put_count['value']}",
                }
            }
        raise AssertionError(f"Unexpected request method: {method}")

    client.request = request

    async def run():
        first = await client.commit_file(
            "ai/file-update-test", "services/nexus-ai/app/example.py",
            "version one", "write version one",
        )
        duplicate = await client.commit_file(
            "ai/file-update-test", "services/nexus-ai/app/example.py",
            "version one", "retry version one",
        )
        second = await client.commit_file(
            "ai/file-update-test", "services/nexus-ai/app/example.py",
            "version two", "write version two",
        )
        return first, duplicate, second

    first, duplicate, second = asyncio.run(run())
    assert first == duplicate
    assert first != second
    assert put_count["value"] == 2
    assert events.count(("checkpoint", "commit_file")) == 2


def test_create_branch_refuses_mutation_when_write_flag_is_disabled():
    client = GitHubClient(settings(github_token="test-token", github_write_enabled=False))
    with pytest.raises(RuntimeError, match="write tools are disabled"):
        asyncio.run(client.create_branch("ai/disabled-write-test", "main"))
