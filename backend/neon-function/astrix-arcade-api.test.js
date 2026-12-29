import test from "node:test";
import assert from "node:assert/strict";
import { handleAstrixArcadeApi } from "./src/astrix-arcade-api.js";

const USER_ID = "8d4f4a6e-4a4b-4ea2-8a22-bf1f0c1223a1";
const DISCORD_ID = "916666884201189376";
const SECRET = "test-only-arcade-bridge-secret-at-least-thirty-two-characters";
const env = {
  DATABASE_URL: "postgres://owner:secret@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/.well-known/jwks.json",
  NEON_AUTH_ISSUER: "https://auth.example",
  ASTRIX_BOT_INTERNAL_URL: "https://astrix-bot.example",
  POCKET_WORLDS_BRIDGE_TOKEN: SECRET
};

function fakeSql(rows, statements = []) {
  const sql = (strings, ...values) => {
    statements.push({ text: Array.from(strings).join("?"), values });
    return Promise.resolve(rows);
  };
  return { sql, statements };
}
const verifyToken = async (token) => {
  assert.equal(token, "managed-token");
  return { sub: USER_ID };
};
function req(path, method = "POST", body, headers = {}) {
  return new Request("https://api.example" + path, {
    method,
    headers: {
      authorization: "Bearer managed-token",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}
function db(rows = [{ discord_user_id: DISCORD_ID }]) {
  return fakeSql(rows);
}

test("requires a Managed Auth session and never trusts a browser Discord ID", async () => {
  const response = await handleAstrixArcadeApi(
    new Request("https://api.example/api/pocket-worlds/arcade/session", { method: "GET" }),
    env
  );
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "AUTH_REQUIRED");
});

test("starts a canonical Python Arcade session using Neon-derived Discord identity", async () => {
  const database = db();
  let outbound;
  const response = await handleAstrixArcadeApi(
    req("/api/pocket-worlds/arcade/session", "POST", {
      game: "cipher", difficulty: "nightmare", discordUserId: "111111111111111111"
    }),
    env,
    {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async (url, init) => {
        outbound = { url, init };
        return new Response(JSON.stringify({
          runId: "abcdef0123456789",
          game: "cipher",
          difficulty: "nightmare",
          finished: false,
          progress: { completed: 0, total: 3, index: 0 },
          controls: []
        }), { status: 200 });
      }
    }
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).runId, "abcdef0123456789");
  assert.equal(outbound.url, "https://astrix-bot.example/v1/pocket-worlds/arcade/session");
  assert.equal(outbound.init.headers["X-ASTRIX-Discord-User"], DISCORD_ID);
  assert.equal(outbound.init.headers.authorization, "Bearer " + SECRET);
  assert.deepEqual(JSON.parse(outbound.init.body), { game: "cipher", difficulty: "nightmare" });
  assert.match(database.statements[0].text, /neon_auth\\.account/);
  assert.deepEqual(database.statements[0].values, [USER_ID, "discord"]);
});

test("validates action schemas and forwards only bounded server control values", async () => {
  const database = db();
  let outbound;
  const response = await handleAstrixArcadeApi(
    req("/api/pocket-worlds/arcade/action", "POST", {
      runId: "abcdef0123456789",
      type: "control",
      actionId: "astrix-web:abcdef0123456789:2",
      values: ["2"],
      score: 999999,
      reward: 999999,
      discordUserId: "111111111111111111"
    }),
    env,
    {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async (url, init) => {
        outbound = { url, init };
        return new Response(JSON.stringify({ runId: "abcdef0123456789", finished: false, notices: [] }), { status: 200 });
      }
    }
  );
  assert.equal(response.status, 200);
  assert.equal(outbound.url, "https://astrix-bot.example/v1/pocket-worlds/arcade/action");
  assert.deepEqual(JSON.parse(outbound.init.body), {
    runId: "abcdef0123456789",
    type: "control",
    actionId: "astrix-web:abcdef0123456789:2",
    values: ["2"]
  });
  assert.equal(outbound.init.body.includes("score"), false);
  assert.equal(outbound.init.body.includes("reward"), false);
  assert.equal(outbound.init.body.includes("discordUserId"), false);
});

test("rejects invalid games, difficulties, control values and oversized bodies", async () => {
  const database = db();
  const call = (body) => handleAstrixArcadeApi(
    req("/api/pocket-worlds/arcade/session", "POST", body),
    env,
    { verifyToken, createSql: () => database.sql, fetcher: async () => new Response("{}", { status: 200 }) }
  );
  let response = await call({ game: "fake", difficulty: "adept" });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "INVALID_GAME");
  response = await call({ game: "memory", difficulty: "godmode" });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "INVALID_DIFFICULTY");
  response = await handleAstrixArcadeApi(
    req("/api/pocket-worlds/arcade/action", "POST", {
      runId: "abcdef0123456789", type: "control", actionId: "stale-control", values: []
    }),
    env,
    { verifyToken, createSql: () => database.sql, fetcher: async () => new Response("{}", { status: 200 }) }
  );
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "INVALID_CONTROL");
  response = await handleAstrixArcadeApi(
    new Request("https://api.example/api/pocket-worlds/arcade/session", {
      method: "POST",
      headers: { authorization: "Bearer managed-token", "content-type": "application/json", "content-length": "20000" },
      body: JSON.stringify({ game: "memory", difficulty: "adept" })
    }),
    env,
    { verifyToken, createSql: () => database.sql }
  );
  assert.equal(response.status, 413);
  assert.equal((await response.json()).code, "REQUEST_TOO_LARGE");
});

test("GET resumes the account's existing Python engine session", async () => {
  const database = db();
  let outbound;
  const response = await handleAstrixArcadeApi(
    req("/api/pocket-worlds/arcade/session", "GET"),
    env,
    {
      verifyToken,
      createSql: () => database.sql,
      fetcher: async (url, init) => {
        outbound = { url, init };
        return new Response(JSON.stringify({ runId: "abcdef0123456789", finished: false }), { status: 200 });
      }
    }
  );
  assert.equal(response.status, 200);
  assert.equal(outbound.init.method, "GET");
  assert.equal(outbound.init.body, undefined);
  assert.equal(outbound.init.headers["X-ASTRIX-Discord-User"], DISCORD_ID);
});

test("does not allow non-GET session methods or unsupported routes", async () => {
  const response = await handleAstrixArcadeApi(
    req("/api/pocket-worlds/arcade/session", "DELETE"),
    env
  );
  assert.equal(response.status, 405);
  const missing = await handleAstrixArcadeApi(
    req("/api/pocket-worlds/arcade/admin", "GET"),
    env
  );
  assert.equal(missing.status, 404);
});
