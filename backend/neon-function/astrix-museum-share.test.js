import test from "node:test";
import assert from "node:assert/strict";
import { handleAstrixMuseumApi } from "./src/astrix-museum-api.js";

const USER_ID = "8d4f4a6e-4a4b-4ea2-8a22-bf1f0c1223a1";
const DISCORD_ID = "916666884201189376";
const SECRET = "museum-share-test-secret-with-at-least-32-random-characters";
const env = {
  DATABASE_URL: "postgres://owner:secret@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/.well-known/jwks.json",
  NEON_AUTH_ISSUER: "https://auth.example",
  ASTRIX_BOT_INTERNAL_URL: "https://astrix-bot.example",
  POCKET_WORLDS_BRIDGE_TOKEN: SECRET
};
const verifyToken = async (token) => token === "managed-token" ? ({ sub: USER_ID }) : null;
function stable(value) {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}
async function signedSnapshot() {
  const unsigned = {
    schemaVersion: 1,
    source: "astrix-bot-museum",
    accountLinkId: "abcdef0123456789abcdef01",
    snapshotId: "snapshot-share-test-0001",
    generatedAt: "2026-12-29T00:00:00.000Z",
    catalogRevision: "astrix-main-curio-30",
    ownedItems: [
      { id: "CUR-001", canonicalId: "ASTRIX:CUR-001", name: "The Atlas of Dying Stars", kind: "curio", game: "ASTRIX", category: "The Starbound Atlas", description: "An old atlas.", quantity: 1 },
      { id: "CUR-002", canonicalId: "ASTRIX:CUR-002", name: "The Quiet Meridian", kind: "curio", game: "ASTRIX", category: "The Starbound Atlas", description: "A quiet relic.", quantity: 1 }
    ]
  };
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(stable(unsigned)));
  const hex = [...new Uint8Array(signature)].map((v) => v.toString(16).padStart(2, "0")).join("");
  return { ...unsigned, signature: hex };
}
function createSqlRouter({ shareRows = [], createdRow = null, listedRows = [], deletedRows = [], revokeRows = [] } = {}) {
  const statements = [];
  const sql = (strings, ...values) => {
    const text = Array.from(strings).join("?");
    statements.push({ text, values });
    if (text.includes("neon_auth.account")) return Promise.resolve([{ discord_user_id: DISCORD_ID }]);
    if (text.includes("INSERT INTO public.pocket_museum_public_shares")) return Promise.resolve(createdRow ? [createdRow] : []);
    if (text.includes("SELECT share_id, created_at, expires_at, revoked_at")) return Promise.resolve(listedRows);
    if (text.includes("UPDATE public.pocket_museum_public_shares") && text.includes("share_id =")) return Promise.resolve(deletedRows);
    if (text.includes("UPDATE public.pocket_museum_public_shares") && text.includes("owner_id =")) return Promise.resolve(revokeRows);
    if (text.includes("SELECT snapshot, expires_at")) return Promise.resolve(shareRows);
    return Promise.resolve([]);
  };
  return { sql, statements };
}
function request(path, method = "GET", body, headers = {}) {
  return new Request("https://api.example" + path, {
    method,
    headers: {
      ...(method !== "GET" ? { "content-type": "application/json" } : {}),
      ...(method !== "GET" || path.includes("/shares") ? { authorization: "Bearer managed-token" } : {}),
      ...headers
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
}
const validPlacement = [{ canonicalId: "ASTRIX:CUR-001", galleryId: "starbound-atlas", pedestalIndex: 0 }];

test("creates a seven-day public visitor link from a currently signed Bot snapshot", async () => {
  const database = createSqlRouter({
    createdRow: { share_id: "4d692c5a-09df-45b7-9f33-09f21f18b0b7", created_at: "2026-12-29T00:00:00Z", expires_at: "2027-01-05T00:00:00Z" }
  });
  const botSnapshot = await signedSnapshot();
  const response = await handleAstrixMuseumApi(
    request("/api/pocket-worlds/museum/share", "POST", { placements: validPlacement }), env,
    {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async (url, init) => {
        assert.equal(url, "https://astrix-bot.example/v1/pocket-worlds/museum/snapshot");
        assert.equal(init.headers["X-ASTRIX-Discord-User"], DISCORD_ID);
        return new Response(JSON.stringify(botSnapshot), { status: 200 });
      },
      now: () => new Date("2026-12-29T00:00:00.000Z")
    }
  );
  assert.equal(response.status, 201);
  const result = await response.json();
  assert.equal(result.ok, true);
  assert.match(result.token, /^[a-f0-9]{64}$/);
  assert.equal(result.shareId, "4d692c5a-09df-45b7-9f33-09f21f18b0b7");
  const insert = database.statements.find((statement) => statement.text.includes("INSERT INTO"));
  assert.ok(insert);
  assert.match(insert.text, /WITH owner_lock AS MATERIALIZED/);
  assert.match(insert.text, /pg_advisory_xact_lock\(hashtextextended/);
  assert.match(insert.text, /active_shares AS MATERIALIZED/);
  assert.deepEqual(insert.values.slice(0, 2), [USER_ID, USER_ID]);
  assert.equal(insert.values[3], USER_ID);
  assert.match(insert.values[4], /^[a-f0-9]{64}$/);
  assert.notEqual(insert.values[4], result.token);
  const expectedHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(result.token));
  assert.equal(insert.values[4], [...new Uint8Array(expectedHash)].map((v) => v.toString(16).padStart(2, "0")).join(""));
  const publicSnapshot = JSON.parse(insert.values[5]);
  assert.equal(publicSnapshot.source, "astrix-museum-public-view");
  assert.equal(publicSnapshot.galleries.length, 6);
  assert.equal(publicSnapshot.galleries[0].items[0].id, "CUR-001");
  assert.equal("accountLinkId" in publicSnapshot, false);
  assert.equal("ownedItems" in publicSnapshot, false);
  assert.equal(JSON.stringify(publicSnapshot).includes(DISCORD_ID), false);
});

test("rejects malformed placement shape and duplicate Curios or pedestals", async () => {
  const database = createSqlRouter();
  const malformedBodies = [
    { placements: [{ canonicalId: "ASTRIX:CUR-001", galleryId: "starbound-atlas", pedestalIndex: 0, displayName: "spoofed" }] },
    { placements: [{ canonicalId: "ASTRIX:CUR-001", galleryId: "starbound-atlas", pedestalIndex: 5 }] },
    { placements: [validPlacement[0], validPlacement[0]] },
    { placements: [
      { canonicalId: "ASTRIX:CUR-001", galleryId: "starbound-atlas", pedestalIndex: 0 },
      { canonicalId: "ASTRIX:CUR-002", galleryId: "starbound-atlas", pedestalIndex: 0 }
    ] }
  ];
  for (const body of malformedBodies) {
    const response = await handleAstrixMuseumApi(
      request("/api/pocket-worlds/museum/share", "POST", body), env,
      { verifyToken, createSql: () => database.sql, fetcher: async () => new Response(JSON.stringify(await signedSnapshot())) }
    );
    assert.equal(response.status, 400);
  }
  assert.equal(database.statements.length, 0);
});

test("rejects Curios that are not owned or are placed in the wrong gallery", async () => {
  const database = createSqlRouter();
  for (const placement of [
    { canonicalId: "ASTRIX:CUR-999", galleryId: "starbound-atlas", pedestalIndex: 0 },
    { canonicalId: "ASTRIX:CUR-001", galleryId: "chronicles-beyond-time", pedestalIndex: 0 }
  ]) {
    const response = await handleAstrixMuseumApi(
      request("/api/pocket-worlds/museum/share", "POST", { placements: [placement] }), env,
      { verifyToken, createSql: () => database.sql, fetcher: async () => new Response(JSON.stringify(await signedSnapshot())) }
    );
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, "MUSEUM_OWNERSHIP_CHANGED");
  }
});

test("enforces the active public share limit", async () => {
  const database = createSqlRouter({ createdRow: null });
  const response = await handleAstrixMuseumApi(
    request("/api/pocket-worlds/museum/share", "POST", { placements: validPlacement }), env,
    { verifyToken, createSql: () => database.sql, fetcher: async () => new Response(JSON.stringify(await signedSnapshot())) }
  );
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "MUSEUM_SHARE_LIMIT");
});

test("lists and revokes shares only for the authenticated owner", async () => {
  const listedRows = [{ share_id: "4d692c5a-09df-45b7-9f33-09f21f18b0b7", created_at: "2026-12-29T00:00:00Z", expires_at: "2027-01-05T00:00:00Z", revoked_at: null }];
  const revokedAt = "2026-12-29T01:00:00Z";
  const database = createSqlRouter({
    listedRows,
    deletedRows: [{ share_id: listedRows[0].share_id, revoked_at: revokedAt }],
    revokeRows: [{ share_id: listedRows[0].share_id }]
  });
  const list = await handleAstrixMuseumApi(request("/api/pocket-worlds/museum/shares"), env, { verifyToken, createSql: () => database.sql });
  assert.equal(list.status, 200);
  assert.deepEqual((await list.json()).shares[0], {
    shareId: listedRows[0].share_id, createdAt: listedRows[0].created_at,
    expiresAt: listedRows[0].expires_at, revokedAt: null
  });
  const revoke = await handleAstrixMuseumApi(request("/api/pocket-worlds/museum/shares/" + listedRows[0].share_id, "DELETE"), env, { verifyToken, createSql: () => database.sql });
  assert.equal(revoke.status, 200);
  assert.equal((await revoke.json()).ok, true);
  const statement = database.statements.find((item) => item.text.includes("share_id ="));
  assert.deepEqual(statement.values, [listedRows[0].share_id, USER_ID]);
  const revokeAll = await handleAstrixMuseumApi(request("/api/pocket-worlds/museum/shares/revoke-all", "POST", {}), env, { verifyToken, createSql: () => database.sql });
  assert.equal(revokeAll.status, 200);
  assert.equal((await revokeAll.json()).revokedCount, 1);
});

test("public visitor requests return only live snapshots and reject invalid or revoked tokens", async () => {
  const token = "a".repeat(64);
  const snapshot = {
    schemaVersion: 1, source: "astrix-museum-public-view", title: "ASTRIX Curio Museum",
    createdAt: "2026-12-29T00:00:00Z", expiresAt: "2027-01-05T00:00:00Z",
    galleries: [{ id: "starbound-atlas", title: "The Starbound Atlas", items: [{ id: "CUR-001", name: "The Atlas of Dying Stars", description: "A relic.", pedestalIndex: 0 }] }]
  };
  const database = createSqlRouter({ shareRows: [{ snapshot, expires_at: snapshot.expiresAt }] });
  const ok = await handleAstrixMuseumApi(new Request("https://api.example/api/pocket-worlds/museum/visitor", { headers: { authorization: "Bearer " + token } }), env,
    { createSql: () => database.sql });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), snapshot);
  const lookup = database.statements.find((item) => item.text.includes("SELECT snapshot"));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  assert.equal(lookup.values[0], [...new Uint8Array(digest)].map((v) => v.toString(16).padStart(2, "0")).join(""));
  const invalid = await handleAstrixMuseumApi(new Request("https://api.example/api/pocket-worlds/museum/visitor", { headers: { authorization: "Bearer not-a-token" } }), env, { createSql: () => database.sql });
  assert.equal(invalid.status, 404);
  const revoked = await handleAstrixMuseumApi(new Request("https://api.example/api/pocket-worlds/museum/visitor", { headers: { authorization: "Bearer " + token } }), env,
    { createSql: () => fakeNoRowsSql() });
  assert.equal(revoked.status, 404);
});
function fakeNoRowsSql() { return () => Promise.resolve([]); }

test("public visitor links never expose a Discord identity or private share owner", async () => {
  const token = "b".repeat(64);
  const publicSnapshot = {
    schemaVersion: 1, source: "astrix-museum-public-view", title: "ASTRIX Curio Museum",
    createdAt: "2026-12-29T00:00:00Z", expiresAt: "2027-01-05T00:00:00Z",
    galleries: []
  };
  const response = await handleAstrixMuseumApi(new Request("https://api.example/api/pocket-worlds/museum/visitor", { headers: { authorization: "Bearer " + token } }), env,
    { createSql: () => () => Promise.resolve([{ snapshot: publicSnapshot }]) });
  const payload = await response.json();
  assert.equal("ownerId" in payload, false);
  assert.equal("accountLinkId" in payload, false);
  assert.equal(JSON.stringify(payload).includes(DISCORD_ID), false);
});
