import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MIGRATION_NAME = /^(\d{4})_([a-z0-9]+(?:_[a-z0-9]+)*)\.sql$/;
const MIGRATIONS_DIRECTORY = fileURLToPath(new URL(".", import.meta.url));

function removeLeadingSqlComments(source) {
  return source.replace(/^\uFEFF/, "").replace(/^(?:\s*--[^\r\n]*(?:\r?\n|$))+/, "").trimStart();
}
function hasTransactionEnvelope(source) {
  const body = removeLeadingSqlComments(source);
  if (!/^BEGIN\s*;/i.test(body)) return false;
  return /COMMIT\s*;\s*(?:--[^\r\n]*(?:\r?\n|$)\s*)*$/i.test(body);
}
function hasRestrictedModerationGrants(source) {
  const normalized = source.replace(/\s+/g, " ");
  const required = [
    /REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public\.pocket_player_reports FROM pocket_worlds_api;/i,
    /REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public\.pocket_player_moderation_audit FROM pocket_worlds_api;/i,
    /GRANT UPDATE \(status, reviewed_by_user_id, reviewed_at\) ON public\.pocket_player_reports TO pocket_worlds_api;/i,
    /GRANT SELECT, INSERT ON public\.pocket_player_moderation_audit TO pocket_worlds_api;/i
  ];
  return required.every((pattern) => pattern.test(normalized));
}
function hasLeastPrivilegeMuseumIdentityGrant(source) {
  const normalized = source.replace(/\s+/g, " ");
  return /GRANT USAGE ON SCHEMA neon_auth TO pocket_worlds_api;/i.test(normalized) &&
    /GRANT SELECT \("accountId", "providerId", "userId"\) ON TABLE neon_auth\.account TO pocket_worlds_api;/i.test(normalized) &&
    !/GRANT SELECT ON TABLE neon_auth\.account TO pocket_worlds_api;/i.test(normalized);
}
function hasLeastPrivilegeMuseumPublicSharesGrant(source) {
  const normalized = source.replace(/\s+/g, " ");
  return /CREATE TABLE IF NOT EXISTS public\.pocket_museum_public_shares/i.test(normalized) &&
    /token_hash text NOT NULL UNIQUE/i.test(normalized) &&
    /token_hash[\s\S]{0,120}64/i.test(normalized) &&
    /REVOKE ALL ON TABLE public\.pocket_museum_public_shares FROM PUBLIC;/i.test(normalized) &&
    /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.pocket_museum_public_shares TO pocket_worlds_api;/i.test(normalized);
}

/** Static, read-only migration validation. It never connects to or modifies a database. */
export function verifyMigrations(directory = MIGRATIONS_DIRECTORY) {
  const entries = readdirSync(directory, { withFileTypes: true });
  const sqlEntries = entries.filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".sql"));
  const invalidSqlNames = sqlEntries.filter((entry) => !MIGRATION_NAME.test(entry.name));
  if (invalidSqlNames.length > 0) {
    throw new Error("Migration filenames must use NNNN_lowercase_description.sql: " +
      invalidSqlNames.map((entry) => entry.name).join(", "));
  }
  const migrations = sqlEntries.map((entry) => {
    const match = entry.name.match(MIGRATION_NAME);
    return { filename: entry.name, version: Number(match[1]) };
  }).sort((left, right) => left.version - right.version);

  if (migrations.length === 0) throw new Error("No SQL migrations were found.");
  for (let index = 0; index < migrations.length; index += 1) {
    const expected = index + 1;
    if (migrations[index].version !== expected) {
      throw new Error("Migration sequence must be contiguous: expected " +
        String(expected).padStart(4, "0") + " but found " + migrations[index].filename + ".");
    }
    const source = readFileSync(path.join(directory, migrations[index].filename), "utf8");
    if (!source.trim()) throw new Error("Migration is empty: " + migrations[index].filename);
    if (!hasTransactionEnvelope(source)) {
      throw new Error(migrations[index].filename + " must begin with BEGIN; and end with COMMIT;.");
    }
    if (migrations[index].filename === "0006_moderation_review.sql" && !hasRestrictedModerationGrants(source)) {
      throw new Error("0006_moderation_review.sql must revoke broad API-role privileges and limit report updates to review columns.");
    }
    if (migrations[index].filename === "0008_astrix_museum_identity.sql" && !hasLeastPrivilegeMuseumIdentityGrant(source)) {
      throw new Error("0008_astrix_museum_identity.sql must grant only the Discord identity columns required by the Museum bridge.");
    }
    if (migrations[index].filename === "0009_museum_public_shares.sql" && !hasLeastPrivilegeMuseumPublicSharesGrant(source)) {
      throw new Error("0009_museum_public_shares.sql must keep visitor token hashes and restrict table grants to the Museum API role.");
    }
  }
  return {
    directory: path.resolve(directory),
    versions: migrations.map((migration) => migration.version),
    files: migrations.map((migration) => migration.filename)
  };
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  try {
    const result = verifyMigrations();
    console.log("Verified " + result.files.length + " ordered, transactional SQL migrations:");
    for (const filename of result.files) console.log("  " + filename);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
