-- Read-only recovery verification for a restored Pocket Worlds Neon branch.
-- Run this as the database owner on the NEW restore branch, before any traffic switch.
-- It returns schema/permission facts only; it does not expose player content or mutate rows.

SELECT
  to_regclass('public.pocket_worlds') IS NOT NULL AS worlds_table_present,
  to_regclass('public.pocket_world_members') IS NOT NULL AS world_members_table_present,
  to_regclass('public.pocket_world_revisions') IS NOT NULL AS world_revisions_table_present,
  to_regclass('public.pocket_world_visits') IS NOT NULL AS world_visits_table_present,
  to_regclass('public.pocket_player_saves') IS NOT NULL AS player_saves_table_present,
  to_regclass('public.pocket_player_assets') IS NOT NULL AS player_assets_table_present,
  to_regclass('public.pocket_player_public_ids') IS NOT NULL AS public_player_ids_table_present,
  to_regclass('public.pocket_player_blocks') IS NOT NULL AS player_blocks_table_present,
  to_regclass('public.pocket_player_reports') IS NOT NULL AS player_reports_table_present,
  to_regclass('public.pocket_player_moderation_audit') IS NOT NULL AS moderation_audit_table_present,
  to_regclass('neon_auth.user') IS NOT NULL AS neon_auth_user_table_present,
  to_regclass('neon_auth.session') IS NOT NULL AS neon_auth_session_table_present;

SELECT
  has_schema_privilege('pocket_worlds_api', 'public', 'USAGE') AS api_can_use_public,
  NOT has_schema_privilege('pocket_worlds_api', 'neon_auth', 'USAGE') AS api_cannot_use_neon_auth,
  has_table_privilege('pocket_worlds_api', 'public.pocket_player_saves', 'SELECT') AS api_can_read_player_saves,
  has_table_privilege('pocket_worlds_api', 'public.pocket_player_saves', 'INSERT') AS api_can_insert_player_saves,
  has_table_privilege('pocket_worlds_api', 'public.pocket_player_saves', 'UPDATE') AS api_can_update_player_saves,
  NOT has_table_privilege('pocket_worlds_api', 'public.pocket_player_moderation_audit', 'UPDATE') AS api_cannot_update_audit,
  NOT has_table_privilege('pocket_worlds_api', 'public.pocket_player_moderation_audit', 'DELETE') AS api_cannot_delete_audit,
  has_column_privilege('pocket_worlds_api', 'public.pocket_player_reports', 'status', 'UPDATE') AS api_can_update_report_status,
  has_column_privilege('pocket_worlds_api', 'public.pocket_player_reports', 'reviewed_by_user_id', 'UPDATE') AS api_can_update_report_reviewer,
  has_column_privilege('pocket_worlds_api', 'public.pocket_player_reports', 'reviewed_at', 'UPDATE') AS api_can_update_report_timestamp,
  NOT has_column_privilege('pocket_worlds_api', 'public.pocket_player_reports', 'details', 'UPDATE') AS api_cannot_edit_report_details;

-- Aggregate counts only. Compare expected counts with the source branch when
-- there is real player data. Do not export SELECT * from player/auth tables.
SELECT
  (SELECT count(*) FROM public.pocket_worlds) AS worlds,
  (SELECT count(*) FROM public.pocket_world_members) AS world_members,
  (SELECT count(*) FROM public.pocket_world_revisions) AS world_revisions,
  (SELECT count(*) FROM public.pocket_player_saves) AS player_saves,
  (SELECT count(*) FROM public.pocket_player_assets) AS player_asset_records,
  (SELECT count(*) FROM public.pocket_player_blocks) AS player_blocks,
  (SELECT count(*) FROM public.pocket_player_reports) AS player_reports,
  (SELECT count(*) FROM public.pocket_player_moderation_audit) AS moderation_audit_rows;
