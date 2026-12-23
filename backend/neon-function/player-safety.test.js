import test from "node:test";
import assert from "node:assert/strict";
import {
  handlePlayerSafetyApi,
  MAX_PLAYER_BLOCKS,
  MAX_PLAYER_REPORTS_PER_DAY,
  PLAYER_REPORT_REASONS
} from "./src/player-safety-api.js";

const env = {
  DATABASE_URL: "postgres://restricted-user@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
  NEON_AUTH_ISSUER: "https://auth.example"
};
const signedIn = async () => ({ sub: "verified-owner-42", role: "authenticated" });

function fakeDatabase(responses) {
  const statements = [];
  const sql = (strings, ...values) => {
    statements.push({ text: Array.from(strings).join("?"), values });
    return Promise.resolve(responses.shift() ?? []);
  };
  sql.transaction = async (queries) => Promise.all(queries);
  return {
    statements,
    createSql: (url) => {
      assert.equal(url, env.DATABASE_URL);
      return sql;
    }
  };
}

function request(path, method = "GET", body, token = "signed-token") {
  return new Request("https://api.example" + path, {
    method,
    headers: {
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

test("publishes safe block and report limits", () => {
  assert.equal(MAX_PLAYER_BLOCKS, 500);
  assert.equal(MAX_PLAYER_REPORTS_PER_DAY, 5);
  assert.deepEqual(PLAYER_REPORT_REASONS, [
    "harassment", "spam", "inappropriate_content", "impersonation", "cheating", "other"
  ]);
});

test("requires a verified account before reading or mutating safety data", async () => {
  const database = fakeDatabase([]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "GET", undefined, null), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "AUTH_REQUIRED");
  assert.equal(database.statements.length, 0);
});

test("refuses missing configuration without opening the database", async () => {
  const database = fakeDatabase([]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks"), {}, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "SAFETY_NOT_CONFIGURED");
  assert.equal(database.statements.length, 0);
});

test("lists only block IDs owned by the verified account", async () => {
  const database = fakeDatabase([[
    { blocked_user_id: "user-blocked-1" },
    { blocked_user_id: "user-blocked-2" },
    { blocked_user_id: 123 }
  ]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks"), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    blockedUserIds: ["user-blocked-1", "user-blocked-2"]
  });
  assert.deepEqual(database.statements[0].values, ["verified-owner-42", MAX_PLAYER_BLOCKS]);
  assert.match(database.statements[0].text, /WHERE owner_id = \?/);
});

test("creates a block under the verified owner rather than client-supplied ownership", async () => {
  const database = fakeDatabase([[
    { current_count: 4, already_blocked: false, inserted: true }
  ]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    userId: "blocked-user-7",
    ownerId: "attacker-owned-account"
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { ok: true, blocked: true });
  assert.deepEqual(database.statements[0].values, [
    "verified-owner-42",
    "verified-owner-42", "blocked-user-7", "verified-owner-42",
    "verified-owner-42", "blocked-user-7", MAX_PLAYER_BLOCKS
  ]);
  assert.match(database.statements[0].text, /pg_advisory_xact_lock/);
  assert.match(database.statements[0].text, /ON CONFLICT/);
});

test("block insertion is idempotent when the target is already blocked", async () => {
  const database = fakeDatabase([[
    { current_count: 500, already_blocked: true, inserted: false }
  ]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    userId: "existing-block"
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, blocked: true, alreadyBlocked: true });
});

test("enforces the 500-account block limit atomically", async () => {
  const database = fakeDatabase([[
    { current_count: MAX_PLAYER_BLOCKS, already_blocked: false, inserted: false }
  ]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    userId: "new-block"
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "BLOCK_LIST_FULL");
});

test("rejects blocking the current account and never executes SQL", async () => {
  const database = fakeDatabase([]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    userId: "verified-owner-42"
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "CANNOT_BLOCK_SELF");
  assert.equal(database.statements.length, 0);
});

test("unblocks only the verified owner's selected account", async () => {
  const database = fakeDatabase([[{ blocked_user_id: "blocked-user-7" }]]);
  const response = await handlePlayerSafetyApi(
    request("/api/moderation/blocks?userId=blocked-user-7", "DELETE"),
    env,
    { createSql: database.createSql, verifyToken: signedIn }
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, unblocked: true });
  assert.deepEqual(database.statements[0].values, ["verified-owner-42", "blocked-user-7"]);
});

test("submits a report with the verified reporter ID and sanitizes user details", async () => {
  const database = fakeDatabase([[{
    report_count: 1,
    report_id: "report-id-1"
  }]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    userId: "reported-user-8",
    reporterUserId: "spoofed-reporter",
    reason: "harassment",
    details: "  Repeated harassment" + String.fromCharCode(0) + " in chat  "
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {
    ok: true,
    submitted: true,
    reportId: "report-id-1"
  });
  assert.deepEqual(database.statements[0].values, [
    "verified-owner-42",
    "verified-owner-42",
    "verified-owner-42",
    "reported-user-8",
    "harassment",
    "Repeated harassment in chat",
    MAX_PLAYER_REPORTS_PER_DAY
  ]);
  assert.match(database.statements[0].text, /pg_advisory_xact_lock/);
  assert.match(database.statements[0].text, /ON CONFLICT/);
});

test("returns a safe idempotent result for a repeated same-day report", async () => {
  const database = fakeDatabase([[{ report_count: 3, report_id: null }]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    userId: "reported-user-8",
    reason: "spam",
    details: "Repeated spam"
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), {
    ok: true,
    duplicate: true,
    code: "DUPLICATE_REPORT"
  });
});

test("limits each account to five reports per database day", async () => {
  const database = fakeDatabase([[{ report_count: 5, report_id: null }]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    userId: "reported-user-8",
    reason: "other",
    details: "A sufficiently long reason"
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 429);
  const payload = await response.json();
  assert.equal(payload.code, "REPORT_RATE_LIMITED");
  assert.equal(payload.limit, 5);
});

test("rejects self-reports and invalid reasons before database access", async () => {
  const database = fakeDatabase([]);
  const selfReport = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    userId: "verified-owner-42",
    reason: "harassment"
  }), env, { createSql: database.createSql, verifyToken: signedIn });
  const invalidReason = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    userId: "other-user",
    reason: "invalid-reason"
  }), env, { createSql: database.createSql, verifyToken: signedIn });
  assert.equal(selfReport.status, 400);
  assert.equal((await selfReport.json()).code, "CANNOT_REPORT_SELF");
  assert.equal(invalidReason.status, 400);
  assert.equal((await invalidReason.json()).code, "INVALID_REPORT_REASON");
  assert.equal(database.statements.length, 0);
});

test("requires report details when the reason is other", async () => {
  const database = fakeDatabase([]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    userId: "other-user",
    reason: "other",
    details: " "
  }), env, { createSql: database.createSql, verifyToken: signedIn });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "INVALID_REPORT_DETAILS");
  assert.equal(database.statements.length, 0);
});

test("rejects unsupported routes and methods", async () => {
  const database = fakeDatabase([]);
  const badRoute = await handlePlayerSafetyApi(request("/api/moderation/admin", "GET"), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  const badMethod = await handlePlayerSafetyApi(request("/api/moderation/reports", "GET"), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(badRoute.status, 404);
  assert.equal(badMethod.status, 405);
  assert.equal(badMethod.headers.get("allow"), "POST");
  assert.equal(database.statements.length, 0);
});
