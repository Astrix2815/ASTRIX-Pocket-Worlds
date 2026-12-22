-- ASTRIX Pocket Worlds: cloud world ownership, sharing and revision history.
-- Authentication is provided by the application identity layer. owner_id/user_id
-- store the stable subject returned by that provider; never accept these values
-- from an unauthenticated client request.
BEGIN;

CREATE TABLE IF NOT EXISTS pocket_worlds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL CHECK (length(owner_id) BETWEEN 1 AND 200),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 64),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  visibility text NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'unlisted', 'public')),
  document jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  deleted_at timestamptz,
  CONSTRAINT pocket_world_document_is_object
    CHECK (jsonb_typeof(document) = 'object'),
  CONSTRAINT pocket_world_document_size
    CHECK (octet_length(document::text) <= 5242880)
);

CREATE INDEX IF NOT EXISTS pocket_worlds_owner_updated_idx
  ON pocket_worlds (owner_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS pocket_worlds_public_discovery_idx
  ON pocket_worlds (updated_at DESC)
  WHERE visibility = 'public' AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS pocket_world_members (
  world_id uuid NOT NULL REFERENCES pocket_worlds(id) ON DELETE CASCADE,
  user_id text NOT NULL CHECK (length(user_id) BETWEEN 1 AND 200),
  role text NOT NULL CHECK (role IN ('owner', 'editor', 'visitor')),
  added_by text NOT NULL CHECK (length(added_by) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (world_id, user_id)
);

CREATE INDEX IF NOT EXISTS pocket_world_members_user_idx
  ON pocket_world_members (user_id, created_at DESC);

-- Immutable snapshots make optimistic concurrency and rollback possible.
CREATE TABLE IF NOT EXISTS pocket_world_revisions (
  world_id uuid NOT NULL REFERENCES pocket_worlds(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object'),
  created_by text NOT NULL CHECK (length(created_by) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (world_id, version),
  CHECK (octet_length(document::text) <= 5242880)
);

CREATE TABLE IF NOT EXISTS pocket_world_visits (
  world_id uuid NOT NULL REFERENCES pocket_worlds(id) ON DELETE CASCADE,
  visitor_id text NOT NULL CHECK (length(visitor_id) BETWEEN 1 AND 200),
  first_visited_at timestamptz NOT NULL DEFAULT now(),
  last_visited_at timestamptz NOT NULL DEFAULT now(),
  visit_count bigint NOT NULL DEFAULT 1 CHECK (visit_count >= 1),
  PRIMARY KEY (world_id, visitor_id)
);

CREATE INDEX IF NOT EXISTS pocket_world_visits_recent_idx
  ON pocket_world_visits (world_id, last_visited_at DESC);

-- Keep updated_at monotonic for normal updates. Version changes are performed
-- explicitly by the API in the same transaction as the revision insert.
CREATE OR REPLACE FUNCTION pocket_worlds_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := GREATEST(clock_timestamp(), OLD.updated_at + interval '1 microsecond');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pocket_worlds_touch_updated_at_trigger ON pocket_worlds;
CREATE TRIGGER pocket_worlds_touch_updated_at_trigger
BEFORE UPDATE ON pocket_worlds
FOR EACH ROW EXECUTE FUNCTION pocket_worlds_touch_updated_at();

COMMIT;
