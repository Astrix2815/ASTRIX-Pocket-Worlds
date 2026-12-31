import json
from typing import Any
from uuid import UUID

import asyncpg


MAX_ATTEMPTS = 3
EXTERNAL_ACTION_PREFIX = "External action started:"
EXTERNAL_ACTIONS = {"create_branch", "commit_file", "open_pull_request"}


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


def task_record_to_dict(row: asyncpg.Record | dict[str, Any]) -> dict[str, Any]:
    item = dict(row)
    item["specialists_consulted"] = _decode_specialists(item.get("specialists_consulted", []))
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


async def claim_next_task(
    pool: asyncpg.Pool, worker_id: str
) -> dict[str, Any] | None:
    await pool.execute(
        """
        UPDATE public.nexus_ai_tasks
        SET status = 'failed',
            progress = 'Failed: external action may have started; inspect before retrying',
            error_code = 'EXTERNAL_ACTION_RECOVERY_REQUIRED',
            error_message = 'A GitHub action may have started before the worker stopped. Inspect repository state before submitting a new task.',
            completed_at = now(),
            updated_at = now(),
            lease_owner = NULL,
            lease_expires_at = NULL
        WHERE status = 'running'
          AND lease_expires_at < now()
          AND progress LIKE 'External action started:%'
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
        """,
        MAX_ATTEMPTS,
    )
    row = await pool.fetchrow(
        """
        WITH candidate AS (
            SELECT id
            FROM public.nexus_ai_tasks
            WHERE attempts < $2
              AND (
                status = 'queued'
                OR (
                    status = 'running'
                    AND lease_expires_at < now()
                    AND progress NOT LIKE 'External action started:%'
                )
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


async def mark_external_action_started(
    pool: asyncpg.Pool,
    task_id: str,
    worker_id: str,
    operation: str,
) -> bool:
    """Persist write intent before a GitHub mutation; conservatively blocks replay."""
    if operation not in EXTERNAL_ACTIONS:
        raise ValueError("Unknown external action checkpoint.")
    response = await pool.execute(
        """
        UPDATE public.nexus_ai_tasks
        SET progress = CASE
                WHEN progress LIKE 'External action started:%'
                    THEN left(progress || ',' || $3, 200)
                ELSE 'External action started:' || $3
            END,
            updated_at = now()
        WHERE id = $1 AND status = 'running' AND lease_owner = $2
          AND lease_expires_at > now()
        """,
        UUID(task_id),
        worker_id,
        operation,
    )
    return response.endswith(" 1")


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
            progress = 'Failed',
            error_code = $3,
            error_message = $4,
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
