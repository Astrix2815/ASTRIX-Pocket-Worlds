import asyncio

from app import task_store


def test_claim_query_excludes_expired_tasks_with_external_action_marker():
    class FakePool:
        def __init__(self):
            self.execute_sql = []
            self.fetch_sql = None
        async def execute(self, query, *_args):
            self.execute_sql.append(query)
        async def fetchrow(self, query, *_args):
            self.fetch_sql = query
            return None

    pool = FakePool()
    asyncio.run(task_store.claim_next_task(pool, "worker-test"))
    assert "ORDER BY created_at ASC\n            LIMIT 1\n            FOR UPDATE SKIP LOCKED" in pool.fetch_sql
    assert "attempts < $2" in pool.fetch_sql
    assert "lease_expires_at < now()" in pool.fetch_sql
    assert "progress NOT LIKE 'External action started:%'" in pool.fetch_sql
    assert "progress LIKE 'External action started:%'" in pool.execute_sql[0]
    assert "EXTERNAL_ACTION_RECOVERY_REQUIRED" in pool.execute_sql[0]
    assert "attempts >= $1" in pool.execute_sql[1]


def test_write_checkpoint_is_owner_scoped_and_rejects_unknown_action():
    class FakePool:
        def __init__(self, result):
            self.result = result
            self.query = None
            self.args = None
        async def execute(self, query, *args):
            self.query, self.args = query, args
            return self.result

    pool = FakePool("UPDATE 1")
    marked = asyncio.run(task_store.mark_external_action_started(
        pool, "00000000-0000-0000-0000-000000000001", "worker", "commit_file"
    ))
    assert marked is True
    assert pool.args[-1] == "commit_file"
    assert "lease_owner = $2" in pool.query
    assert "lease_expires_at > now()" in pool.query
    assert "External action started:" in pool.query

    not_owner = FakePool("UPDATE 0")
    assert asyncio.run(task_store.mark_external_action_started(
        not_owner, "00000000-0000-0000-0000-000000000001", "stale-worker", "open_pull_request"
    )) is False
    try:
        asyncio.run(task_store.mark_external_action_started(
            FakePool("UPDATE 1"), "00000000-0000-0000-0000-000000000001", "worker", "delete_database"
        ))
    except ValueError as exc:
        assert "Unknown external action" in str(exc)
    else:
        raise AssertionError("expected unknown operation rejection")
