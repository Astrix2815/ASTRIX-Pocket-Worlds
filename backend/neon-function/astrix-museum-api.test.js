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
