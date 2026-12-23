-- Add moderator review metadata and an append-only audit trail.
BEGIN;

ALTER TABLE public.pocket_player_reports
  ADD COLUMN IF NOT EXISTS reviewed_by_user_id text,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

CREATE TABLE IF NOT EXISTS public.pocket_player_moderation_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.pocket_player_reports(id) ON DELETE RESTRICT,
  moderator_user_id text NOT NULL CHECK (length(moderator_user_id) BETWEEN 1 AND 200),
  previous_status text NOT NULL CHECK (previous_status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  new_status text NOT NULL CHECK (new_status IN ('reviewing', 'resolved', 'dismissed')),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pocket_player_moderation_audit_report_idx
  ON public.pocket_player_moderation_audit (report_id, created_at DESC);

CREATE INDEX IF NOT EXISTS pocket_player_moderation_audit_moderator_idx
  ON public.pocket_player_moderation_audit (moderator_user_id, created_at DESC);

REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.pocket_player_reports FROM pocket_worlds_api;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.pocket_player_moderation_audit FROM pocket_worlds_api;

GRANT SELECT ON public.pocket_player_reports TO pocket_worlds_api;
GRANT UPDATE (status, reviewed_by_user_id, reviewed_at)
  ON public.pocket_player_reports TO pocket_worlds_api;
GRANT SELECT, INSERT ON public.pocket_player_moderation_audit TO pocket_worlds_api;

COMMIT;
