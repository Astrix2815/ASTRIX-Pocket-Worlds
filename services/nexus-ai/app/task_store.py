import json
from typing import Any
from uuid import UUID

import asyncpg


MAX_ATTEMPTS = 3


async def open_pool(database_url: str) -> asyncpg.Pool:
    return await asyncpg.create_pool(
        dsn=database_url,
        min_size=1,
        max_size=5,
        command_timeout=30,
        statement_cache_size=0,
        server_settings={"application_name": "nexus-ai-gateway"},
    )


def _decode_specialists(value: Any) -> list[str]:
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except json.JSONDecodeError:
            return []
    return value if isinstance(value, list) else []


def _decode_write_operations(value: Any) -> list[str]:
    return [
        item[:80]
        for item in _decode_specialists(value)
        if isinstance(item, str)
    ][:32]


def task_record_to_dict(row: asyncpg.Record | dict[str, Any]) -> dict[str, Any]:
    item = dict(row)
    item["specialists_consulted"] = _decode_specialists(item.get("specialists_consulted", []))
    item["github_write_operations"] = _decode_write_operations(item.get("github_write_operations", []))
    item["id"] = str(item["id"])
    return item


async def enqueue_task(
    pool: asyncpg.Pool,
    *,
    requester_id: str,
    task: str,
    context: str,
    idempotency_key: str | None,
) -> tuple[dict[str, Any], bool]:
    inserted = await pool.fetchrow(
        """
        INSERT INTO public.nexus_ai_tasks
            (requester_id, task, context, idempotency_key)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (requester_id, idempotency_key)
            WHERE idempotency_key IS NOT NULL
        DO NOTHING
        RETURNING *
        """,
        requester_id,
        task,
        context,
        idempotency_key,
    )
    if inserted is not None:
        return task_record_to_dict(inserted), True

    if idempotency_key is None:
        raise RuntimeError("Task insert did not return a row.")

    existing = await pool.fetchrow(
        """
        SELECT * FROM public.nexus_ai_tasks
        WHERE requester_id = $1 AND idempotency_key = $2
        """,
        requester_id,
        idempotency_key,
    )
    if existing is None:
        raise RuntimeError("Idempotent task could not be reloaded.")
    return task_record_to_dict(existing), False


async def get_task(
    pool: asyncpg.Pool, task_id: UUID, requester_id: str
) -> dict[str, Any] | None:
    row = await pool.fetchrow(
        """
        SELECT id, requester_id, status, progress, result, supervisor,
               specialists_consulted, error_code, error_message,
               attempts, created_at, updated_at, started_at, completed_at
        FROM public.nexus_ai_tasks
        WHERE id = $1 AND requester_id = $2
        """,
        task_id,
        requester_id,
    )
    return task_record_to_dict(row) if row else None


async def mark_github_write_attempted(
    pool: asyncpg.Pool, task_id: str, worker_id: str, operation: str
) -> bool:
    """Persist a write-intent checkpoint before sending a GitHub mutation."""
    row = await pool.fetchrow(
        """
        UPDATE public.nexus_ai_tasks
        SET github_write_attempted_at = COALESCE(github_write_attempted_at, now()),
            github_write_operations = CASE
                WHEN jsonb_array_length(github_write_operations) < 32
                THEN github_write_operations || jsonb_build_array($3::text)
                ELSE github_write_operations
            END,
            updated_at = now()
        WHERE id = $1 AND status = 'running' AND lease_owner = $2
        RETURNING id
        """,
        UUID(task_id),
        worker_id,
        operation[:80],
    )
    return row is not None


async def claim_next_task(
    pool: asyncpg.Pool, worker_id: str
) -> dict[str, Any] | None:
    # A task with a durable GitHub-write marker is never automatically replayed.
    # The first write may have succeeded even if the worker died before receiving
    # its response or before it could mark the task complete.
    await pool.execute(
        """
        UPDATE public.nexus_ai_tasks
        SET status = 'failed',
            progress = 'Manual inspection required after a GitHub write attempt',
            error_code = 'GITHUB_WRITE_RECOVERY_REQUIRED',
            error_message = 'A worker stopped after a GitHub write attempt. Inspect the ai/* branch, commit and draft PR before manually retrying.',
            completed_at = now(),
            updated_at = now(),
            lease_owner = NULL,
            lease_expires_at = NULL
        WHERE status = 'running'
          AND lease_expires_at < now()
          AND github_write_attempted_at IS NOT NULL
        """
    )
    await pool.execute(
        """
        UPDATE public.nexus_ai_tasks
        SET status = 'failed',
            progress = 'Failed after the worker lease expired too many times',
            error_code = 'WORKER_LEASE_EXHAUSTED',
            error_message = 'The task could not be recovered after repeated worker interruptions.',
            completed_at = now(),
            updated_at = now(),
            lease_owner = NULL,
            lease_expires_at = NULL
        WHERE status = 'running'
          AND lease_expires_at < now()
          AND attempts >= $1
          AND github_write_attempted_at IS NULL
        """,
        MAX_ATTEMPTS,
    )
    row = await pool.fetchrow(
        """
        WITH candidate AS (
            SELECT id
            FROM public.nexus_ai_tasks
            WHERE attempts < $2
              AND github_write_attempted_at IS NULL
              AND (
                status = 'queued'
                OR (status = 'running' AND lease_expires_at < now())
              )
            ORDER BY created_at ASC
            LIMIT 1
            FOR UPDATE SKIP LOCKED
        )
        UPDATE public.nexus_ai_tasks AS job
        SET status = 'running',
            progress = 'AI agents are working',
            attempts = job.attempts + 1,
            lease_owner = $1,
            lease_expires_at = now() + interval '15 minutes',
            started_at = COALESCE(job.started_at, now()),
            updated_at = now()
        FROM candidate
        WHERE job.id = candidate.id
        RETURNING job.*
        """,
        worker_id,
        MAX_ATTEMPTS,
    )
    return task_record_to_dict(row) if row else None


async def renew_lease(pool: asyncpg.Pool, task_id: str, worker_id: str) -> bool:
    result = await pool.execute(
        """
        UPDATE public.nexus_ai_tasks
        SET lease_expires_at = now() + interval '15 minutes',
            updated_at = now()
        WHERE id = $1 AND status = 'running' AND lease_owner = $2
        """,
        UUID(task_id),
        worker_id,
    )
    return result.endswith(" 1")


async def complete_task(
    pool: asyncpg.Pool,
    *,
    task_id: str,
    worker_id: str,
    result: str,
    supervisor: str,
    specialists_consulted: list[str],
) -> bool:
    response = await pool.execute(
        """
        UPDATE public.nexus_ai_tasks
        SET status = 'completed',
            progress = 'Completed',
            result = $3,
            supervisor = $4,
            specialists_consulted = $5::jsonb,
            error_code = NULL,
            error_message = NULL,
            lease_owner = NULL,
            lease_expires_at = NULL,
            completed_at = now(),
            updated_at = now()
        WHERE id = $1 AND status = 'running' AND lease_owner = $2
        """,
        UUID(task_id),
        worker_id,
        result,
        supervisor,
        json.dumps(specialists_consulted),
    )
    return response.endswith(" 1")


async def fail_task(
    pool: asyncpg.Pool,
    *,
    task_id: str,
    worker_id: str,
    error_code: str,
    error_message: str,
) -> bool:
    response = await pool.execute(
        """
        UPDATE public.nexus_ai_tasks
        SET status = 'failed',
            progress = CASE
                WHEN github_write_attempted_at IS NULL THEN 'Failed'
                ELSE 'Manual inspection required after a GitHub write attempt'
            END,
            error_code = CASE
                WHEN github_write_attempted_at IS NULL THEN $3
                ELSE 'GITHUB_WRITE_RECOVERY_REQUIRED'
            END,
            error_message = CASE
                WHEN github_write_attempted_at IS NULL THEN $4
                ELSE 'The task stopped after a GitHub write attempt. Inspect the ai/* branch, commit and draft PR before manually retrying.'
            END,
            lease_owner = NULL,
            lease_expires_at = NULL,
            completed_at = now(),
            updated_at = now()
        WHERE id = $1 AND status = 'running' AND lease_owner = $2
        """,
        UUID(task_id),
        worker_id,
        error_code[:80],
        error_message[:1000],
    )
    return response.endswith(" 1")


async def prune_old_tasks(pool: asyncpg.Pool) -> None:
    await pool.execute(
        """
        DELETE FROM public.nexus_ai_tasks
        WHERE status IN ('completed', 'failed', 'cancelled')
          AND completed_at < now() - interval '30 days'
        """
    )
