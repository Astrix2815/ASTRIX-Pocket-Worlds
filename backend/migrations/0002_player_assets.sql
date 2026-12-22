-- Private, account-owned Character Studio assets in Neon Object Storage.
-- The object bucket is private; only this server API may use its S3 credentials.
BEGIN;

CREATE TABLE IF NOT EXISTS pocket_player_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL CHECK (length(owner_id) BETWEEN 1 AND 200),
  object_key text NOT NULL UNIQUE CHECK (length(object_key) BETWEEN 1 AND 128),
  content_type text NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  byte_size integer NOT NULL CHECK (byte_size BETWEEN 1 AND 8388608),
  width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
  height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'deleting')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (width::bigint * height::bigint <= 16777216)
);

CREATE INDEX IF NOT EXISTS pocket_player_assets_owner_created_idx
  ON pocket_player_assets (owner_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON pocket_player_assets TO pocket_worlds_api;

COMMIT;
