import asyncio

from app import task_store


def test_claim_query_uses_postgres_limit_before_skip_locked():
    class FakePool:
        def __init__(self):
            self.execute_sqls = []
            self.fetch_sql = None

        async def execute(self, query, *_args):
            self.execute_sqls.append(query)

        async def fetchrow(self, query, *_args):
            self.fetch_sql = query
            return None

    pool = FakePool()
    asyncio.run(task_store.claim_next_task(pool, "worker-test"))

    assert "ORDER BY created_at ASC\n            LIMIT 1\n            FOR UPDATE SKIP LOCKED" in pool.fetch_sql
    assert "attempts < $2" in pool.fetch_sql
    assert "lease_expires_at < now()" in pool.fetch_sql
    assert "attempts >= $1" in pool.execute_sqls[1]
    assert "github_write_attempted_at IS NOT NULL" in pool.execute_sqls[0]
    assert "github_write_attempted_at IS NULL" in pool.execute_sqls[1]
    assert "github_write_attempted_at IS NULL" in pool.fetch_sql



def test_write_attempt_checkpoint_is_bound_to_the_active_task_lease():
    class FakePool:
        query = None
        args = None

        async def fetchrow(self, query, *args):
            self.query = query
            self.args = args
            return {"id": args[0]}

    pool = FakePool()
    result = asyncio.run(
        task_store.mark_github_write_attempted(
            pool, "00000000-0000-0000-0000-000000000001", "worker-1", "create_branch"
        )
    )
    assert result is True
    assert "status = 'running' AND lease_owner = $2" in pool.query
    assert "github_write_attempted_at = COALESCE" in pool.query
    assert pool.args[1:] == ("worker-1", "create_branch")
