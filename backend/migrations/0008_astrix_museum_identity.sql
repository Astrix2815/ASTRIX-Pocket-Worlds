BEGIN;

-- Permit Pocket Worlds' restricted API role to resolve only the Discord
-- provider identity for the already-authenticated Neon user. Do not grant
-- table-wide SELECT: that would expose OAuth access and refresh tokens.
GRANT USAGE ON SCHEMA neon_auth TO pocket_worlds_api;
GRANT SELECT ("accountId", "providerId", "userId")
  ON TABLE neon_auth.account TO pocket_worlds_api;

COMMIT;
