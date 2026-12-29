BEGIN;

-- Public Museum links are single-owner, replaceable capabilities. Only the
-- SHA-256 token hash is stored; raw visitor tokens are returned once to the
-- owner. Deleting the row revokes every previously issued URL.
CREATE TABLE IF NOT EXISTS public.pocket_museum_public_shares (
  owner_id text PRIMARY KEY
    REFERENCES public.pocket_player_saves(owner_id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE
    CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  account_link_id text NOT NULL
    CHECK (account_link_id ~ '^[a-f0-9]{24}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS pocket_museum_public_shares_expiry_idx
  ON public.pocket_museum_public_shares (expires_at);

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.pocket_museum_public_shares TO pocket_worlds_api;

COMMIT;
