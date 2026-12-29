import test from "node:test";
import assert from "node:assert/strict";
import { handleAstrixArcadeApi } from "./src/astrix-arcade-api.js";

const USER_ID = "8d4f4a6e-4a4b-4ea2-8a22-bf1f0c1223a1";
const SECRET = "test-only-astrix-arcade-bridge-secret-with-at-least-32-characters";
const env = {
  DATABASE_URL: "postgres://owner:secret@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/.well-known/jwks.json",
  NEON_AUTH_ISSUER: "https://auth.example",
  ASTRIX_BOT_INTERNAL_URL: "https://astrix-bot.example",
  POCKET_WORLDS_BRIDGE_TOKEN: SECRET
};
const verifyToken = async (token) => token === "managed-token" ? ({ sub: USER_ID }) : null;
function fakeSql(rows, statements = []) {
  const sql = (strings, ...values) => {
    statements.push({ text: Array.from(strings).join("?"), values });
    return Promise.resolve(rows);
  };
  return { sql, statements };
}
function request(path, method = "GET", body, extraHeaders = {}) {
  return new Request("https://api.example" + path, {
    method,
    headers: {
      authorization: "Bearer managed-token",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...extraHeaders
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
}

test("requires a verified Managed Auth session before forwarding to the Bot", async () => {
  const response = await handleAstrixArcadeApi(
    new Request("https://api.example/api/pocket-worlds/arcade/session"), env);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "AUTH_REQUIRED");
});

test("requires a linked Discord identity and never trusts a browser-supplied ID", async () => {
  const database = fakeSql([]);
  const response = await handleAstrixArcadeApi(
    request("/api/pocket-worlds/arcade/session"), env,
    { verifyToken, createSql: () => database.sql });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "DISCORD_ACCOUNT_REQUIRED");
  assert.deepEqual(database.statements[0].values, [USER_ID, "discord"]);
});

test("forwards a session create using the server-resolved Discord identity and canonical Bot route", async () => {
  const database = fakeSql([{ discord_user_id: "916666884201189376" }]);
  const body = { game: "memory", difficulty: "adept" };
  let outbound;
  const response = await handleAstrixArcadeApi(
    request("/api/pocket-worlds/arcade/session", "POST", body, {
      "X-ASTRIX-Discord-User": "111111111111111111"
    }), env, {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async (url, init) => {
        outbound = { url, init };
        return new Response(JSON.stringify({
          runId: "0123456789abcdef", game: "memory", difficulty: "adept",
          finished: false, progress: { completed: 0, total: 4, index: 0 },
          title: "Astral Paradox", description: "Inspect the record.",
          controls: [], rewardEligible: true
        }), { status: 200 });
      }
    });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).runId, "0123456789abcdef");
  assert.equal(outbound.url, "https://astrix-bot.example/v1/pocket-worlds/arcade/session");
  assert.equal(outbound.init.method, "POST");
  assert.equal(outbound.init.headers["X-ASTRIX-Discord-User"], "916666884201189376");
  assert.equal(outbound.init.headers.authorization, "Bearer " + SECRET);
  assert.deepEqual(JSON.parse(outbound.init.body), body);
});

test("resumes a session with GET and does not forward browser identity headers", async () => {
  const database = fakeSql([{ discord_user_id: "916666884201189376" }]);
  let outbound;
  const response = await handleAstrixArcadeApi(
    request("/api/pocket-worlds/arcade/session"), env, {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async (url, init) => {
        outbound = { url, init };
        return new Response(JSON.stringify({ error: "no_active_session", code: "NO_ACTIVE_SESSION" }), { status: 404 });
      }
    });
  assert.equal(response.status, 404);
  assert.equal(outbound.init.body, undefined);
  assert.equal(outbound.init.headers["X-ASTRIX-Discord-User"], "916666884201189376");
});

test("forwards gameplay actions only to the action endpoint", async () => {
  const database = fakeSql([{ discord_user_id: "916666884201189376" }]);
  const body = { runId: "0123456789abcdef", type: "control", actionId: "submit", values: [] };
  let outbound;
  const response = await handleAstrixArcadeApi(
    request("/api/pocket-worlds/arcade/action", "POST", body), env, {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async (url, init) => {
        outbound = { url, init };
        return new Response(JSON.stringify({ runId: body.runId, finished: false, progress: { completed: 0, total: 4, index: 0 } }), { status: 200 });
      }
    });
  assert.equal(response.status, 200);
  assert.equal(outbound.url, "https://astrix-bot.example/v1/pocket-worlds/arcade/action");
  assert.equal(JSON.parse(outbound.init.body).runId, body.runId);
});

test("rejects unbounded, malformed and non-object request bodies before upstream use", async () => {
  const big = new Request("https://api.example/api/pocket-worlds/arcade/session", {
    method: "POST",
    headers: { authorization: "Bearer managed-token", "content-type": "application/json" },
    body: JSON.stringify({ payload: "x".repeat(65 * 1024) })
  });
  const large = await handleAstrixArcadeApi(big, env, {
    verifyToken,
    createSql: () => fakeSql([{ discord_user_id: "916666884201189376" }]).sql,
    fetcher: async () => { throw new Error("must not reach upstream"); }
  });
  assert.equal(large.status, 413);
  assert.equal((await large.json()).code, "REQUEST_TOO_LARGE");

  const bad = await handleAstrixArcadeApi(new Request("https://api.example/api/pocket-worlds/arcade/action", {
    method: "POST", headers: { authorization: "Bearer managed-token", "content-type": "application/json" }, body: "[]"
  }), env, { verifyToken });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).code, "INVALID_BODY");
});

test("rejects insecure Bot URLs and oversized upstream responses", async () => {
  const database = fakeSql([{ discord_user_id: "916666884201189376" }]);
  const insecure = await handleAstrixArcadeApi(
    request("/api/pocket-worlds/arcade/session"), { ...env, ASTRIX_BOT_INTERNAL_URL: "http://untrusted.example" },
    { verifyToken, createSql: () => database.sql });
  assert.equal(insecure.status, 503);
  assert.equal((await insecure.json()).code, "ARCADE_BRIDGE_NOT_CONFIGURED");

  const oversized = await handleAstrixArcadeApi(
    request("/api/pocket-worlds/arcade/session"), env, {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async () => ({ status: 200, text: async () => "x".repeat(256 * 1024 + 1) })
    });
  assert.equal(oversized.status, 502);
  assert.equal((await oversized.json()).code, "ARCADE_BRIDGE_INVALID_RESPONSE");
});

test("accepts only documented routes and methods", async () => {
  const missing = await handleAstrixArcadeApi(
    request("/api/pocket-worlds/arcade/reward", "POST", {}), env);
  assert.equal(missing.status, 404);
  const method = await handleAstrixArcadeApi(
    request("/api/pocket-worlds/arcade/action", "GET"), env);
  assert.equal(method.status, 405);
  assert.equal(method.headers.get("allow"), "POST");
});
