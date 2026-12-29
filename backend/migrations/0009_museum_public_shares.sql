-- Expiring bearer links for read-only Curio Museum visitor views.
-- Store only a SHA-256 token hash; the raw visitor token is returned once to the owner.
BEGIN;

CREATE TABLE IF NOT EXISTS public.pocket_museum_public_shares (
  share_id uuid PRIMARY KEY,
  owner_id text NOT NULL CHECK (length(owner_id) BETWEEN 1 AND 200),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CONSTRAINT pocket_museum_public_shares_expiry_after_creation
    CHECK (expires_at > created_at),
  CONSTRAINT pocket_museum_public_shares_revoke_after_creation
    CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE INDEX IF NOT EXISTS pocket_museum_public_shares_owner_created_idx
  ON public.pocket_museum_public_shares (owner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS pocket_museum_public_shares_active_expiry_idx
  ON public.pocket_museum_public_shares (expires_at)
  WHERE revoked_at IS NULL;

REVOKE ALL ON TABLE public.pocket_museum_public_shares FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.pocket_museum_public_shares TO pocket_worlds_api;

COMMIT;
