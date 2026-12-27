-- Durable write-intent checkpoints prevent automatic replay after a worker crash.
BEGIN;

ALTER TABLE public.nexus_ai_tasks
    ADD COLUMN github_write_attempted_at timestamptz,
    ADD COLUMN github_write_operations jsonb NOT NULL DEFAULT '[]'::jsonb,
    ADD CONSTRAINT nexus_ai_tasks_github_write_operations_array_check
        CHECK (
            jsonb_typeof(github_write_operations) = 'array'
            AND jsonb_array_length(github_write_operations) <= 32
        );

CREATE INDEX nexus_ai_tasks_write_recovery_idx
    ON public.nexus_ai_tasks (lease_expires_at)
    WHERE status = 'running' AND github_write_attempted_at IS NOT NULL;

COMMENT ON COLUMN public.nexus_ai_tasks.github_write_attempted_at IS
    'First time this task durably recorded intent to mutate GitHub; expired leases must not be automatically retried.';
COMMENT ON COLUMN public.nexus_ai_tasks.github_write_operations IS
    'Bounded names of GitHub mutations attempted by this task, for operator recovery review.';

COMMIT;
