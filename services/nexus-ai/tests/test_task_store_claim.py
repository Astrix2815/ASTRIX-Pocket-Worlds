import asyncio

from app import task_store


def test_claim_query_uses_postgres_limit_before_skip_locked():
    class FakePool:
        def __init__(self):
            self.execute_sql = None
            self.fetch_sql = None

        async def execute(self, query, *_args):
            self.execute_sql = query

        async def fetchrow(self, query, *_args):
            self.fetch_sql = query
            return None

    pool = FakePool()
    asyncio.run(task_store.claim_next_task(pool, "worker-test"))

    assert "ORDER BY created_at ASC\n            LIMIT 1\n            FOR UPDATE SKIP LOCKED" in pool.fetch_sql
    assert "attempts < $2" in pool.fetch_sql
    assert "lease_expires_at < now()" in pool.fetch_sql
    assert "attempts >= $1" in pool.execute_sql
