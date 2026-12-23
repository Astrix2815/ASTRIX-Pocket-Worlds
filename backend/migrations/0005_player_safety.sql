-- Account-owned player blocks and privacy-scoped moderation reports.
-- Reports are private to the moderation backend; end users can only create them.
BEGIN;

CREATE TABLE IF NOT EXISTS public.pocket_player_blocks (
  owner_id text NOT NULL CHECK (length(owner_id) BETWEEN 1 AND 200),
  blocked_user_id text NOT NULL CHECK (length(blocked_user_id) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, blocked_user_id),
  CONSTRAINT pocket_player_blocks_no_self CHECK (owner_id <> blocked_user_id)
);

CREATE INDEX IF NOT EXISTS pocket_player_blocks_blocked_user_idx
  ON public.pocket_player_blocks (blocked_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.pocket_player_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id text NOT NULL CHECK (length(reporter_user_id) BETWEEN 1 AND 200),
  reported_user_id text NOT NULL CHECK (length(reported_user_id) BETWEEN 1 AND 200),
  reason_code text NOT NULL CHECK (reason_code IN (
    'harassment', 'spam', 'inappropriate_content', 'impersonation', 'cheating', 'other'
  )),
  details text NOT NULL DEFAULT '' CHECK (length(details) <= 1000),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  report_day date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pocket_player_reports_no_self CHECK (reporter_user_id <> reported_user_id),
  CONSTRAINT pocket_player_reports_daily_dedup
    UNIQUE (reporter_user_id, reported_user_id, reason_code, report_day)
);

CREATE INDEX IF NOT EXISTS pocket_player_reports_pending_idx
  ON public.pocket_player_reports (created_at ASC)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS pocket_player_reports_reporter_day_idx
  ON public.pocket_player_reports (reporter_user_id, report_day);

GRANT SELECT, INSERT, DELETE ON public.pocket_player_blocks TO pocket_worlds_api;
GRANT SELECT, INSERT ON public.pocket_player_reports TO pocket_worlds_api;

COMMIT;
