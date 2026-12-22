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

function worldDocument(id = "local-world", overrides = {}) {
  return {
    schemaVersion: 1,
    id,
    name: "Little Meadow",
    width: 2,
    height: 2,
    tiles: [["grass", "water"], ["stone", "sand"]],
    decorations: [],
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides
  };
}

function workspaceDocument(worlds = [worldDocument()]) {
  return {
    schemaVersion: 1,
    activeWorldId: worlds[0]?.id ?? "",
    worlds,
    updatedAt: "2026-01-01T00:00:00.000Z"
  };
}

test("validates world names, supported world schemas and complete workspace backups", () => {
  assert.equal(normalizeWorldName("  Mira's meadow  "), "Mira's meadow");
  assert.equal(normalizeWorldName("<bad>"), "bad");
  assert.equal(normalizeWorldName("  "), null);
  assert.equal(normalizeWorldName("x".repeat(65)), null);

  assert.equal(validateWorldDocument(worldDocument()).ok, true);
  assert.equal(validateWorldDocument(workspaceDocument()).ok, true);
  assert.equal(validateWorldDocument([]).ok, false);
  assert.equal(validateWorldDocument(null).ok, false);
  assert.equal(validateWorldDocument({ schemaVersion: 1, tiles: [] }).ok, false);
  assert.equal(validateWorldDocument(worldDocument("bad", { schemaVersion: 2 })).ok, false);
  assert.equal(validateWorldDocument(worldDocument("bad", { width: 129 })).ok, false);
  assert.equal(validateWorldDocument(worldDocument("bad", { tiles: [["grass"]] })).ok, false);
  assert.equal(validateWorldDocument(worldDocument("bad", {
    decorations: [{ id: "tree-1", type: "tree", x: 2, y: 0, rotation: 0, scale: 1 }]
  })).ok, false);
  assert.equal(validateWorldDocument(worldDocument("bad", {
    decorations: [{ id: "npc-1", type: "npc_not_registered", x: 0, y: 0, rotation: 0, scale: 1 }]
  })).ok, false);
  assert.equal(validateWorldDocument(workspaceDocument([
    worldDocument("same"), worldDocument("same")
  ])).ok, false);
  assert.equal(validateWorldDocument({
    ...workspaceDocument(),
    activeWorldId: "missing-world"
  }).ok, false);
});

test("rejects oversized world documents at the 5 MiB boundary", () => {
  const result = validateWorldDocument({ description: "x".repeat(5 * 1024 * 1024) });
  assert.equal(result.ok, false);
  assert.match(result.message, /5 MiB/);
});

test("cancels streamed API request bodies as soon as they exceed the size limit", async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(5 * 1024 * 1024 + 32_769));
    },
    cancel() {
      cancelled = true;
    }
  });
  const database = fakeDatabase([]);
  const response = await handleWorldApi(
    new Request("https://worker.example/api/worlds", {
      method: "POST",
      headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
      body: stream,
      duplex: "half"
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /too large/);
  assert.equal(cancelled, true);
  assert.equal(database.statements.length, 0);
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

test("visitors cannot save, restore, share or delete cloud worlds", async () => {
  const worldId = "a3a9a4bf-88bf-4b94-904b-03b6fe2737ca";
  const world = {
    id: worldId,
    owner_id: "owner-9",
    name: "Shared Meadow",
    description: "",
    visibility: "private",
    document: worldDocument(),
    version: 3,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    published_at: null,
    member_role: "visitor"
  };
  const requests = [
    ["PUT", `/api/worlds/${worldId}`, { baseVersion: 3, document: worldDocument() }],
    ["POST", `/api/worlds/${worldId}/restore`, { baseVersion: 3, targetVersion: 2 }],
    ["POST", `/api/worlds/${worldId}/members`, { userId: "other-user", role: "editor" }],
    ["DELETE", `/api/worlds/${worldId}`, undefined]
  ];

  for (const [method, path, body] of requests) {
    const database = fakeDatabase([[world]]);
    const response = await handleWorldApi(
      new Request(`https://worker.example${path}`, {
        method,
        headers: {
          authorization: "Bearer signed-token",
          ...(body ? { "content-type": "application/json" } : {})
        },
        body: body ? JSON.stringify(body) : undefined
      }),
      env,
      { verifyToken: signedIn, createSql: database.createSql }
    );

    assert.equal(response.status, 403, `visitor must be denied ${method} ${path}`);
    assert.equal(database.statements.length, 1, "a denied visitor action must not issue a write query");
  }
});

test("editors can save world contents but cannot publish or delete an owner's world", async () => {
  const worldId = "b3a9a4bf-88bf-4b94-904b-03b6fe2737ca";
  const current = {
    id: worldId,
    owner_id: "owner-9",
    name: "Shared Meadow",
    description: "",
    visibility: "private",
    document: worldDocument(),
    version: 3,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    published_at: null,
    member_role: "editor"
  };
  const saved = { ...current, version: 4 };
  const database = fakeDatabase([[current], [saved]]);
  const response = await handleWorldApi(
    new Request(`https://worker.example/api/worlds/${worldId}`, {
      method: "PUT",
      headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
      body: JSON.stringify({
        baseVersion: 3,
        document: worldDocument("local-world", { name: "Edited Meadow" }),
        visibility: "public"
      })
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );

  assert.equal(response.status, 200);
  assert.equal(database.statements[1].values[2], "private");
  assert.equal(database.statements[1].values[3], "private");

  const deleteDatabase = fakeDatabase([[current]]);
  const deleteResponse = await handleWorldApi(
    new Request(`https://worker.example/api/worlds/${worldId}`, {
      method: "DELETE",
      headers: { authorization: "Bearer signed-token" }
    }),
    env,
    { verifyToken: signedIn, createSql: deleteDatabase.createSql }
  );
  assert.equal(deleteResponse.status, 403);
  assert.equal(deleteDatabase.statements.length, 1);
});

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
  const document = workspaceDocument();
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
  assert.equal(database.statements.length, 1);
  const create = database.statements[0];
  assert.match(create.text, /pg_advisory_xact_lock\(hashtextextended/);
  assert.match(create.text, /count\(\*\)::int AS world_count/);
  assert.match(create.text, /world_count < \?/);
  assert.match(create.text, /INSERT INTO pocket_world_revisions/);
  assert.match(create.text, /INSERT INTO pocket_world_members/);
  assert.equal(create.values[0], "verified-user-42");
  assert.equal(create.values[1], "verified-user-42");
  assert.equal(create.values[3], "verified-user-42");
  assert.equal(create.values[11], "verified-user-42");
});

test("rejects new cloud worlds after the per-owner quota without inserting orphan rows", async () => {
  const database = fakeDatabase([[]]);
  const response = await handleWorldApi(
    new Request("https://worker.example/api/worlds", {
      method: "POST",
      headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
      body: JSON.stringify({
        name: "One Too Many",
        visibility: "private",
        document: workspaceDocument()
      })
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );

  assert.equal(response.status, 409);
  const body = await response.json();
  assert.equal(body.code, "WORLD_LIMIT_REACHED");
  assert.equal(body.limit, 100);
  assert.equal(database.statements.length, 1);
  assert.match(database.statements[0].text, /pg_advisory_xact_lock/);
  assert.match(database.statements[0].text, /INSERT INTO pocket_world_revisions/);
  assert.match(database.statements[0].text, /INSERT INTO pocket_world_members/);
});

test("permanently deletes a cloud world only for its owner and cascades related records", async () => {
  const worldId = "f2a9a4bf-88bf-4b94-904b-03b6fe2737ca";
  const current = {
    id: worldId,
    owner_id: "verified-user-42",
    name: "Temporary Meadow",
    description: "",
    visibility: "private",
    document: worldDocument(),
    version: 3,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    published_at: null,
    member_role: "owner"
  };
  const database = fakeDatabase([[current], [{ id: worldId }]]);
  const response = await handleWorldApi(
    new Request(`https://worker.example/api/worlds/${worldId}`, {
      method: "DELETE",
      headers: { authorization: "Bearer signed-token" }
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(database.statements.length, 2);
  assert.match(database.statements[1].text, /DELETE FROM pocket_worlds WHERE id = \?::uuid AND owner_id = \?/);
  assert.doesNotMatch(database.statements[1].text, /UPDATE pocket_worlds SET deleted_at/);
  assert.deepEqual(database.statements[1].values, [worldId, "verified-user-42"]);
});

test("returns a version conflict instead of overwriting another editor's save", async () => {
  const database = fakeDatabase([
    [{
      id: "c2a9a4bf-88bf-4b94-904b-03b6fe2737ca",
      owner_id: "owner-7",
      name: "Shared Meadow",
      description: "",
      visibility: "private",
      document: worldDocument(),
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
      document: worldDocument(),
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
      body: JSON.stringify({ baseVersion: 8, document: worldDocument("local-world", { name: "Changed Meadow" }) })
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

test("routes production queries through the restricted-role adapter and defers batch writes", async () => {
  const transactions = [];
  const rawSql = (strings, ...values) => ({
    text: Array.from(strings).join("?"),
    values
  });
  rawSql.transaction = async (queries) => {
    transactions.push(queries);
    return queries.map((query, index) => index === 0 ? [] : [{ text: query.text }]);
  };

  const restrictedSql = withRestrictedRole(rawSql);
  const rows = await run(
    restrictedSql,
    "SELECT current_user WHERE user_id = ?",
    ["user-42"]
  );
  assert.deepEqual(rows, [{ text: "SELECT current_user WHERE user_id = ?" }]);
  assert.equal(transactions.length, 1);
  assert.match(transactions[0][0].text, /SET LOCAL ROLE pocket_worlds_api/);
  assert.match(transactions[0][1].text, /SELECT current_user/);
  assert.deepEqual(transactions[0][1].values, ["user-42"]);

  const deferred = run(
    restrictedSql,
    "INSERT INTO pocket_worlds (name) VALUES (?)",
    ["Mira's Meadow"],
    true
  );
  assert.equal(transactions.length, 1, "deferred query must not execute before its transaction");
  const inserted = await restrictedSql.transaction([deferred]);
  assert.deepEqual(inserted, [[{ text: "INSERT INTO pocket_worlds (name) VALUES (?)" }]]);
  assert.equal(transactions.length, 2);
  assert.match(transactions[1][0].text, /SET LOCAL ROLE pocket_worlds_api/);
  assert.deepEqual(transactions[1][1].values, ["Mira's Meadow"]);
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

test("keeps at most 50 snapshots after a save by retaining 49 old revisions plus the new one", async () => {
  const worldId = "e2a9a4bf-88bf-4b94-904b-03b6fe2737ca";
  const current = {
    id: worldId,
    owner_id: "owner-9",
    name: "Shared Meadow",
    description: "",
    visibility: "private",
    document: worldDocument(),
    version: 50,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    published_at: null,
    member_role: "editor"
  };
  const saved = {
    ...current,
    version: 51,
    document: worldDocument("local-world", { name: "Shared Meadow v51" })
  };
  const database = fakeDatabase([[current], [saved]]);
  const response = await handleWorldApi(
    new Request(`https://worker.example/api/worlds/${worldId}`, {
      method: "PUT",
      headers: { authorization: "Bearer signed-token", "content-type": "application/json" },
      body: JSON.stringify({ baseVersion: 50, document: saved.document, visibility: "public" })
    }),
    env,
    { verifyToken: signedIn, createSql: database.createSql }
  );

  assert.equal(response.status, 200);
  assert.equal((await response.json()).world.version, 51);
  assert.equal(database.statements.length, 2);
  const save = database.statements[1].text;
  assert.match(save, /INSERT INTO pocket_world_revisions/);
  assert.match(save, /DELETE FROM pocket_world_revisions AS old_revision/);
  assert.match(save, /ORDER BY version DESC LIMIT 49/);
  assert.match(save, /RETURNING world_id, version/);
  assert.match(save, /pruned_revision_count/);
  assert.equal(database.statements[1].values[2], "private", "an editor cannot change world visibility");
  assert.equal(database.statements[1].values[3], "private");
  assert.ok(database.statements[1].values.includes("verified-user-42"));
});

test("rechecks editor membership inside the restore update to prevent revoked-editor races", async () => {
  const worldId = "d2a9a4bf-88bf-4b94-904b-03b6fe2737ca";
  const current = {
    id: worldId,
    owner_id: "owner-9",
    name: "Shared Meadow",
    description: "",
    visibility: "public",
    document: worldDocument(),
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
