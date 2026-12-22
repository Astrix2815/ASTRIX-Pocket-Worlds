import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldName, validateWorldDocument, handleWorldApi, withRestrictedRole, run, checkDatabaseReady } from "./src/worlds-api.js";

test("database readiness uses a restricted-role transaction", async () => {
  const transactions = [];
  const rawSql = (strings, ...values) => ({
    text: Array.from(strings).join("?"),
    values
  });
  rawSql.transaction = async (queries) => {
    transactions.push(queries);
    return queries.map((query, index) => index === 1 ? [{ ready: 1 }] : []);
  };
  const createSql = (url) => {
    assert.equal(url, "postgres://restricted-user@db.example/pocket_worlds");
    return rawSql;
  };

  assert.equal(await checkDatabaseReady(
    "postgres://restricted-user@db.example/pocket_worlds",
    createSql
  ), true);
  assert.equal(transactions.length, 1);
  assert.match(transactions[0][0].text, /SET LOCAL ROLE pocket_worlds_api/);
  assert.match(transactions[0][1].text, /SELECT 1 AS ready/);
});

test("validates world names and JSON documents before writing", () => {
  assert.equal(normalizeWorldName("  Mira's meadow  "), "Mira's meadow");
  assert.equal(normalizeWorldName("<bad>"), "bad");
  assert.equal(normalizeWorldName("  "), null);
  assert.equal(normalizeWorldName("x".repeat(65)), null);
  assert.equal(validateWorldDocument({ schemaVersion: 1, tiles: [] }).ok, true);
  assert.equal(validateWorldDocument([]).ok, false);
  assert.equal(validateWorldDocument(null).ok, false);
});

test("rejects oversized world documents at the 5 MiB boundary", () => {
  const result = validateWorldDocument({ description: "x".repeat(5 * 1024 * 1024) });
  assert.equal(result.ok, false);
  assert.match(result.message, /5 MiB/);
});

test("world API requires a valid session and configured cloud database", async () => {
  const noToken = new Request("https://worker.example/api/worlds");
  const unauthorized = await handleWorldApi(noToken, {
    DATABASE_URL: "postgres://not-used",
    NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
    NEON_AUTH_ISSUER: "https://auth.example"
  });
  assert.equal(unauthorized.status, 401);
  assert.equal((await unauthorized.json()).code, "AUTH_REQUIRED");

  const noConfig = await handleWorldApi(new Request("https://worker.example/api/worlds"), {});
  assert.equal(noConfig.status, 503);
  assert.equal((await noConfig.json()).code, "CLOUD_NOT_CONFIGURED");
});

function fakeDatabase(responses) {
  const statements = [];
  const sql = (strings, ...values) => {
    const text = Array.from(strings).join("?");
    statements.push({ text, values });
    return Promise.resolve(responses.shift() ?? []);
  };
  sql.transaction = async (queries) => Promise.all(queries);
  return { sql, statements, createSql: (url) => {
    assert.equal(url, "postgres://restricted-user@db.example/pocket_worlds");
    return sql;
  } };
}

const env = {
  DATABASE_URL: "postgres://restricted-user@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
  NEON_AUTH_ISSUER: "https://auth.example"
};

const signedIn = async () => ({ sub: "verified-user-42", role: "authenticated" });

test("lists only worlds owned by or shared with the verified user", async () => {
  const database = fakeDatabase([[
    {
      id: "a2a9a4bf-88bf-4b94-904b-03b6fe2737ca",
      owner_id: "verified-user-42",
      name: "Little Meadow",
      description: "",
      visibility: "private",
      version: 3,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-02T00:00:00.000Z",
      published_at: null,
      member_role: "owner"
    }
  ]]);
  const response = await handleWorldApi(
    new Request("https://worker.example/api/worlds", {
      headers: { authorization: "Bearer signed-token" }
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.worlds[0].id, "a2a9a4bf-88bf-4b94-904b-03b6fe2737ca");
  assert.equal(body.worlds[0].role, "owner");
  assert.equal("document" in body.worlds[0], false);
  assert.ok(database.statements[0].values.every((value) => value === "verified-user-42"));
});

test("creates a private cloud world under the verified identity, never a client-supplied owner id", async () => {
  const database = fakeDatabase([[
    {
      id: "b2a9a4bf-88bf-4b94-904b-03b6fe2737ca",
      owner_id: "verified-user-42",
      name: "Aster Garden",
      description: "My first shared world",
      visibility: "private",
      version: 1,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
      published_at: null
    }
  ], [], []]);
  const document = { schemaVersion: 1, worlds: [{ id: "local-world" }] };
  const response = await handleWorldApi(
    new Request("https://worker.example/api/worlds", {
      method: "POST",
      headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
      body: JSON.stringify({
        ownerId: "attacker-controlled-owner",
        name: "Aster Garden",
        description: "My first shared world",
        visibility: "private",
        document
      })
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.world.ownerId, "verified-user-42");
  assert.deepEqual(body.world.document, document);
  assert.equal(database.statements.length, 3);
  assert.equal(database.statements[0].values[1], "verified-user-42");
  assert.equal(database.statements[1].values[2], "verified-user-42");
  assert.equal(database.statements[2].values[1], "verified-user-42");
});

test("returns a version conflict instead of overwriting another editor's save", async () => {
  const database = fakeDatabase([
    [{
      id: "c2a9a4bf-88bf-4b94-904b-03b6fe2737ca",
      owner_id: "owner-7",
      name: "Shared Meadow",
      description: "",
      visibility: "private",
      document: { schemaVersion: 1 },
      version: 9,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-02T00:00:00.000Z",
      published_at: null,
      member_role: "editor"
    }],
    [],
    [{
      id: "c2a9a4bf-88bf-4b94-904b-03b6fe2737ca",
      owner_id: "owner-7",
      name: "Shared Meadow",
      description: "",
      visibility: "private",
      document: { schemaVersion: 1 },
      version: 10,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-02T00:00:00.000Z",
      published_at: null,
      member_role: "editor"
    }]
  ]);
  const response = await handleWorldApi(
    new Request("https://worker.example/api/worlds/c2a9a4bf-88bf-4b94-904b-03b6fe2737ca", {
      method: "PUT",
      headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
      body: JSON.stringify({ baseVersion: 8, document: { schemaVersion: 1, changed: true } })
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );
  assert.equal(response.status, 409);
  const body = await response.json();
  assert.equal(body.code, "VERSION_CONFLICT");
  assert.equal(body.currentVersion, 10);
  assert.equal(database.statements.length, 3);
  assert.ok(database.statements[1].values.includes("verified-user-42"));
});
test("uses the Neon tagged-template API to bind query parameters", async () => {
  const calls = [];
  const fakeSql = (strings, ...values) => {
    calls.push({ strings: [...strings], raw: strings.raw, values });
    return Promise.resolve([{ ok: true }]);
  };

  const rows = await run(
    fakeSql,
    "SELECT id FROM pocket_worlds WHERE owner_id = ? AND name = ?",
    ["user-1", "Mira's meadow"]
  );

  assert.deepEqual(rows, [{ ok: true }]);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].strings, [
    "SELECT id FROM pocket_worlds WHERE owner_id = ",
    " AND name = ",
    ""
  ]);
  assert.deepEqual(calls[0].raw, calls[0].strings);
  assert.deepEqual(calls[0].values, ["user-1", "Mira's meadow"]);
});

test("executes reads under the restricted role and keeps multi-write saves in one transaction", async () => {
  const transactions = [];
  const rawSql = (strings, ...values) => ({
    text: Array.from(strings).join("?"),
    values
  });
  rawSql.transaction = async (queries) => {
    transactions.push(queries);
    return queries.map((query, index) => [{ index, text: query.text }]);
  };

  const sql = withRestrictedRole(rawSql);
  const read = await sql.execute(rawSql`SELECT current_user`);
  assert.equal(read[0].index, 1);
  assert.match(transactions[0][0].text, /SET LOCAL ROLE pocket_worlds_api/);
  assert.match(transactions[0][1].text, /SELECT current_user/);

  const writes = await sql.transaction([
    rawSql`INSERT INTO pocket_worlds (name) VALUES ('test')`,
    rawSql`INSERT INTO pocket_world_revisions (version) VALUES (1)`
  ]);
  assert.equal(transactions.length, 2);
  assert.equal(transactions[1].length, 3);
  assert.match(transactions[1][0].text, /SET LOCAL ROLE pocket_worlds_api/);
  assert.equal(writes.length, 2);
  assert.equal(writes[0][0].index, 1);
  assert.equal(writes[1][0].index, 2);
});

test("rechecks editor membership inside the restore update to prevent revoked-editor races", async () => {
  const worldId = "d2a9a4bf-88bf-4b94-904b-03b6fe2737ca";
  const current = {
    id: worldId,
    owner_id: "owner-9",
    name: "Shared Meadow",
    description: "",
    visibility: "public",
    document: { schemaVersion: 1 },
    version: 4,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    published_at: null
  };
  const database = fakeDatabase([
    [{ ...current, member_role: "editor" }],
    [],
    [{ ...current, member_role: null }]
  ]);
  const response = await handleWorldApi(
    new Request(`https://worker.example/api/worlds/${worldId}/restore`, {
      method: "POST",
      headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
      body: JSON.stringify({ baseVersion: 4, targetVersion: 2 })
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );

  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /no longer have permission/);
  assert.equal(database.statements.length, 3);
  const update = database.statements[1];
  assert.match(update.text, /owner_id = \?/);
  assert.match(update.text, /role = 'editor'/);
  assert.ok(update.values.includes("verified-user-42"));
});
