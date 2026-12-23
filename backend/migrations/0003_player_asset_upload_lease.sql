-- Distinguish an active object PUT from a completed-but-recoverable upload.
-- This prevents deleting a pending record while its PUT is still in flight.
BEGIN;

ALTER TABLE public.pocket_player_assets
  DROP CONSTRAINT IF EXISTS pocket_player_assets_status_check;

ALTER TABLE public.pocket_player_assets
  ADD CONSTRAINT pocket_player_assets_status_check
  CHECK (status IN ('uploading', 'pending', 'ready', 'deleting'));

COMMIT;
