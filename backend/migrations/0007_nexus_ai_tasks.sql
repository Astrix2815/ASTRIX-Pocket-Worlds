-- Durable task queue for Nexus AI. Only the dedicated Gateway role receives access.
BEGIN;

CREATE TABLE public.nexus_ai_tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id text NOT NULL,
    idempotency_key text,
    task text NOT NULL,
    context text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
    progress text NOT NULL DEFAULT 'Queued',
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    lease_owner text,
    lease_expires_at timestamptz,
    result text,
    supervisor text,
    specialists_consulted jsonb NOT NULL DEFAULT '[]'::jsonb,
    error_code text,
    error_message text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    started_at timestamptz,
    completed_at timestamptz,
    CHECK (idempotency_key IS NULL OR length(idempotency_key) BETWEEN 1 AND 128)
);

CREATE UNIQUE INDEX nexus_ai_tasks_requester_idempotency_idx
    ON public.nexus_ai_tasks (requester_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE INDEX nexus_ai_tasks_queue_idx
    ON public.nexus_ai_tasks (created_at, id)
    WHERE status = 'queued';

CREATE INDEX nexus_ai_tasks_lease_idx
    ON public.nexus_ai_tasks (lease_expires_at)
    WHERE status = 'running';

CREATE INDEX nexus_ai_tasks_requester_created_idx
    ON public.nexus_ai_tasks (requester_id, created_at DESC);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_ai_worker') THEN
        CREATE ROLE nexus_ai_worker NOLOGIN NOINHERIT;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO nexus_ai_worker;
REVOKE ALL ON TABLE public.nexus_ai_tasks FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.nexus_ai_tasks TO nexus_ai_worker;

COMMIT;
