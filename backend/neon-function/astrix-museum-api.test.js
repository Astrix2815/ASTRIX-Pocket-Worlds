import test from "node:test";
import assert from "node:assert/strict";
import { handleAstrixMuseumApi, verifyAstrixMuseumSnapshot } from "./src/astrix-museum-api.js";

const USER_ID = "8d4f4a6e-4a4b-4ea2-8a22-bf1f0c1223a1";
const SECRET = "test-only-museum-bridge-secret-with-at-least-32-characters";
const env = {
  DATABASE_URL: "postgres://owner:secret@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/.well-known/jwks.json",
  NEON_AUTH_ISSUER: "https://auth.example",
  ASTRIX_BOT_INTERNAL_URL: "https://astrix-bot.example",
  POCKET_WORLDS_BRIDGE_TOKEN: SECRET
};

function signedSnapshot(overrides = {}) {
  return {
    schemaVersion: 1,
    source: "astrix-bot-museum",
    accountLinkId: "abcdef0123456789abcdef01",
    snapshotId: "snapshot-test-0001",
    generatedAt: "2026-12-29T00:00:00.000Z",
    catalogRevision: "astrix-main-curio-30",
    ownedItems: [{
      id: "CUR-001", canonicalId: "ASTRIX:CUR-001", name: "The Atlas of Dying Stars",
      kind: "curio", game: "ASTRIX", category: "The Starbound Atlas", quantity: 1
    }],
    ...overrides
  };
}
function stable(value) {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}
async function sign(payload, secret = SECRET) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(stable(payload)));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function responseFor(payload, secret = SECRET) {
  const unsigned = { ...payload };
  delete unsigned.signature;
  return { ...unsigned, signature: await sign(unsigned, secret) };
}
function fakeSql(rows, statements = []) {
  const sql = (strings, ...values) => {
    statements.push({ text: Array.from(strings).join("?"), values });
    return Promise.resolve(rows);
  };
  return { sql, statements };
}
const verifyToken = async () => ({ sub: USER_ID });
function routedSql(handler) {
  const statements = [];
  const sql = (strings, ...values) => {
    const statement = Array.from(strings).join("?");
    statements.push({ statement, values });
    return Promise.resolve(handler(statement, values));
  };
  return { sql, statements };
}
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
const SHARE_ID = "4f2c7aa8-60f4-4c48-9a2d-5b7d2ef9b991";
const SHARE_CREATED = "2026-12-29T00:00:00.000Z";
const SHARE_EXPIRES = "2027-01-05T00:00:00.000Z";
function publicMuseumSnapshot() {
  return {
    schemaVersion: 1,
    source: "astrix-museum-public-view",
    title: "ASTRIX Curio Museum",
    createdAt: SHARE_CREATED,
    expiresAt: SHARE_EXPIRES,
    galleries: [{
      id: "starbound-atlas", title: "The Starbound Atlas",
      items: [{ id: "CUR-001", name: "The Atlas of Dying Stars", description: "A quiet map.", pedestalIndex: 0 }]
    }, ...[
      ["chronicles-beyond-time", "Chronicles Beyond Time"],
      ["relics-of-the-abyss", "Relics of the Abyss"],
      ["echoes-of-eternity", "Echoes of Eternity"],
      ["genesis-remnants", "Genesis Remnants"],
      ["heirlooms-of-the-firmament", "Heirlooms of the Firmament"]
    ].map(([id, title]) => ({ id, title, items: [] }))]
  };
}


test("requires an authenticated Managed Auth session", async () => {
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/snapshot"), env);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "AUTH_REQUIRED");
});

test("returns a link-required response when the signed-in user has no Discord account", async () => {
  const database = fakeSql([]);
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/snapshot", {
      headers: { authorization: "Bearer managed-token" }
    }), env, { verifyToken, createSql: () => database.sql });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "DISCORD_ACCOUNT_REQUIRED");
  assert.match(database.statements[0].text, /neon_auth\.account/);
  assert.deepEqual(database.statements[0].values, [USER_ID, "discord"]);
});

test("derives Discord ID from Neon Auth and verifies the upstream HMAC", async () => {
  const database = fakeSql([{ discord_user_id: "916666884201189376" }]);
  const payload = await responseFor(signedSnapshot());
  let outbound;
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/snapshot", {
      headers: { authorization: "Bearer managed-token" }
    }), env, {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async (url, init) => {
        outbound = { url, init };
        return new Response(JSON.stringify(payload), { status: 200 });
      }
    });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal((await response.json()).ownedItems[0].id, "CUR-001");
  assert.equal(outbound.url, "https://astrix-bot.example/v1/pocket-worlds/museum/snapshot");
  assert.equal(outbound.init.headers["X-ASTRIX-Discord-User"], "916666884201189376");
  assert.equal(outbound.init.headers.authorization, "Bearer " + SECRET);
  assert.match(database.statements[0].text, /"accountId" AS discord_user_id/);
});

test("rejects invalid signatures and snapshots containing non-Curio items", async () => {
  const database = fakeSql([{ discord_user_id: "916666884201189376" }]);
  const invalidSignature = await responseFor(signedSnapshot(), "different-secret");
  const badKind = await responseFor(signedSnapshot({
    ownedItems: [{
      id: "CUR-001", canonicalId: "ASTRIX:CUR-001", name: "Robin",
      kind: "character", game: "HSR", category: "Characters", quantity: 1
    }]
  }));
  for (const payload of [invalidSignature, badKind]) {
    const response = await handleAstrixMuseumApi(
      new Request("https://api.example/api/pocket-worlds/museum/snapshot", {
        headers: { authorization: "Bearer managed-token" }
      }), env, {
        verifyToken,
        createSql: () => database.sql,
        fetcher: async () => new Response(JSON.stringify(payload), { status: 200 })
      });
    assert.equal(response.status, 502);
    assert.equal((await response.json()).code, "MUSEUM_BRIDGE_INVALID_SIGNATURE");
  }
});

test("rejects ambiguous Discord identities and insecure upstream URLs", async () => {
  const database = fakeSql([
    { discord_user_id: "916666884201189376" }, { discord_user_id: "123456789012345678" }
  ]);
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/snapshot", {
      headers: { authorization: "Bearer managed-token" }
    }), env, { verifyToken, createSql: () => database.sql });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "DISCORD_ACCOUNT_INVALID");

  const misconfigured = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/snapshot", {
      headers: { authorization: "Bearer managed-token" }
    }), { ...env, ASTRIX_BOT_INTERNAL_URL: "http://untrusted.example" },
    { verifyToken, createSql: () => database.sql });
  assert.equal(misconfigured.status, 503);
});

test("accepts only GET on the Museum snapshot endpoint", async () => {
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/snapshot", {
      method: "POST", headers: { authorization: "Bearer managed-token" }
    }), env);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET");
});

test("matches the canonical HMAC signature format emitted by the Bot", async () => {
  const payload = await responseFor(signedSnapshot());
  assert.equal(await verifyAstrixMuseumSnapshot(payload, SECRET), true);
  assert.equal(await verifyAstrixMuseumSnapshot(payload, "wrong-secret-with-at-least-32-characters"), false);
});

test("creates a seven-day visitor link with a hashed token and a Curio-only snapshot", async () => {
  const database = routedSql((statement) => {
    if (statement.includes("neon_auth.account")) return [{ discord_user_id: "916666884201189376" }];
    if (statement.includes("INSERT INTO public.pocket_museum_public_shares")) {
      return [{ share_id: SHARE_ID, created_at: SHARE_CREATED, expires_at: SHARE_EXPIRES }];
    }
    return [];
  });
  const snapshot = await responseFor(signedSnapshot());
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/share", {
      method: "POST",
      headers: { authorization: "Bearer managed-token", "content-type": "application/json" },
      body: JSON.stringify({
        placements: [{ canonicalId: "ASTRIX:CUR-001", galleryId: "starbound-atlas", pedestalIndex: 0 }]
      })
    }),
    env,
    {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async () => new Response(JSON.stringify(snapshot), { status: 200 })
    }
  );
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.equal(created.ok, true);
  assert.equal(created.shareId, SHARE_ID);
  assert.match(created.token, /^[a-f0-9]{64}$/);
  assert.equal(created.maxActiveShares, 5);
  const lifetime = Date.parse(created.expiresAt) - Date.parse(created.createdAt);
  assert.ok(lifetime >= 7 * 24 * 60 * 60 * 1000 && lifetime < 7 * 24 * 60 * 60 * 1000 + 1000);
  const insert = database.statements.find((entry) => entry.statement.includes("INSERT INTO public.pocket_museum_public_shares"));
  assert.ok(insert);
  assert.equal(insert.values[4], await sha256Hex(created.token));
  assert.equal(JSON.stringify(insert.values).includes(created.token), false);
  const stored = JSON.parse(insert.values[5]);
  assert.equal(stored.source, "astrix-museum-public-view");
  assert.deepEqual(stored.galleries[0].items.map((item) => item.id), ["CUR-001"]);
  assert.equal("accountLinkId" in stored, false);
  assert.equal("signature" in stored, false);
});

test("refuses to create a visitor link when a selected Curio is no longer owned", async () => {
  const database = routedSql((statement) => {
    if (statement.includes("neon_auth.account")) return [{ discord_user_id: "916666884201189376" }];
    if (statement.includes("INSERT INTO public.pocket_museum_public_shares")) {
      throw new Error("must not insert a stale ownership snapshot");
    }
    return [];
  });
  const snapshot = await responseFor(signedSnapshot({ ownedItems: [] }));
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/share", {
      method: "POST",
      headers: { authorization: "Bearer managed-token", "content-type": "application/json" },
      body: JSON.stringify({
        placements: [{ canonicalId: "ASTRIX:CUR-001", galleryId: "starbound-atlas", pedestalIndex: 0 }]
      })
    }),
    env,
    { verifyToken, createSql: () => database.sql, fetcher: async () => new Response(JSON.stringify(snapshot), { status: 200 }) }
  );
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "MUSEUM_OWNERSHIP_CHANGED");
  assert.equal(database.statements.some((entry) => entry.statement.includes("INSERT INTO")), false);
});

test("lists and revokes only visitor links owned by the signed-in account", async () => {
  const rows = [{ share_id: SHARE_ID, created_at: SHARE_CREATED, expires_at: SHARE_EXPIRES, revoked_at: null }];
  const listedDb = routedSql((statement) => statement.includes("SELECT share_id") ? rows : []);
  const listed = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/shares", {
      headers: { authorization: "Bearer managed-token" }
    }),
    env, { verifyToken, createSql: () => listedDb.sql }
  );
  assert.equal(listed.status, 200);
  assert.equal((await listed.json()).shares[0].shareId, SHARE_ID);
  assert.deepEqual(listedDb.statements[0].values, [USER_ID]);

  const revokedDb = routedSql((statement) =>
    statement.includes("UPDATE public.pocket_museum_public_shares")
      ? [{ share_id: SHARE_ID, revoked_at: "2026-12-29T01:00:00.000Z" }]
      : []
  );
  const revoked = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/shares/" + SHARE_ID, {
      method: "DELETE", headers: { authorization: "Bearer managed-token" }
    }),
    env, { verifyToken, createSql: () => revokedDb.sql }
  );
  assert.equal(revoked.status, 200);
  assert.deepEqual(revokedDb.statements[0].values, [SHARE_ID, USER_ID]);
});

test("revokes all visitor links for the signed-in owner only", async () => {
  const database = routedSql((statement) =>
    statement.includes("UPDATE public.pocket_museum_public_shares")
      ? [{ share_id: SHARE_ID }, { share_id: "7f2c7aa8-60f4-4c48-9a2d-5b7d2ef9b992" }]
      : []
  );
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/shares/revoke-all", {
      method: "POST", headers: { authorization: "Bearer managed-token", "content-type": "application/json" }, body: "{}"
    }),
    env, { verifyToken, createSql: () => database.sql }
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).revokedCount, 2);
  assert.deepEqual(database.statements[0].values, [USER_ID]);
});

test("public visitor endpoint accepts only an unexpired bearer token and returns no account identity", async () => {
  const token = "a".repeat(64);
  const publicSnapshot = publicMuseumSnapshot();
  const database = routedSql((statement) =>
    statement.includes("SELECT snapshot, expires_at")
      ? [{ snapshot: publicSnapshot, expires_at: SHARE_EXPIRES }]
      : []
  );
  const visitorRequest = new Request("https://api.example/api/pocket-worlds/museum/visitor", {
    headers: { authorization: "Bearer " + token }
  });
  assert.equal(visitorRequest.headers.get("authorization"), "Bearer " + token);
  const response = await handleAstrixMuseumApi(
    visitorRequest,
    env, { createSql: () => database.sql }
  );
  assert.equal(database.statements.length, 1);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), publicSnapshot);
  assert.deepEqual(database.statements[0].values, [await sha256Hex(token)]);
  assert.equal("accountLinkId" in publicSnapshot, false);
  assert.equal("signature" in publicSnapshot, false);

  const expiredDb = routedSql(() => []);
  const expired = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/visitor", {
      headers: { authorization: "Bearer " + token }
    }),
    env, { createSql: () => expiredDb.sql }
  );
  assert.equal(expired.status, 404);
  assert.equal((await expired.json()).code, "MUSEUM_SHARE_NOT_FOUND");
});

test("public visitor endpoint never accepts tokens from URL paths or queries", async () => {
  const database = routedSql(() => {
    throw new Error("URL-supplied tokens must not query the share table");
  });
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/visitor?token=" + "a".repeat(64)),
    env,
    { createSql: () => database.sql }
  );
  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, "MUSEUM_SHARE_NOT_FOUND");
  assert.equal(database.statements.length, 0);
});

test("public visitor links never accept mutation methods", async () => {
  const response = await handleAstrixMuseumApi(
    new Request("https://api.example/api/pocket-worlds/museum/visitor", { method: "POST" }),
    env
  );
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET");
});

