-- One private, account-owned player save per Neon Auth subject.
-- This is intentionally separate from world documents and world revisions.
BEGIN;

CREATE TABLE IF NOT EXISTS public.pocket_player_saves (
  owner_id text PRIMARY KEY CHECK (length(owner_id) BETWEEN 1 AND 200),
  document jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pocket_player_saves_document_is_object
    CHECK (jsonb_typeof(document) = 'object'),
  CONSTRAINT pocket_player_saves_document_size
    CHECK (octet_length(document::text) <= 1048576)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pocket_player_saves TO pocket_worlds_api;

COMMIT;
