import test from "node:test";
import { createPublicPlayerAccountId } from "../../server/cloudflare/src/public-player-id.js";
import assert from "node:assert/strict";
import {
  createPublicAccountId,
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

async function ownAccountId() {
  return createPublicAccountId("verified-owner-42");
}

test("publishes bounded player safety limits and supported report reasons", () => {
  assert.equal(MAX_PLAYER_BLOCKS, 500);
  assert.equal(MAX_PLAYER_REPORTS_PER_DAY, 5);
  assert.deepEqual(PLAYER_REPORT_REASONS, [
    "harassment", "spam", "inappropriate_content", "impersonation", "cheating", "other"
  ]);
});

test("public account IDs are stable opaque digests and never contain the JWT subject", async () => {
  const id = await createPublicAccountId("verified-account-123");
  assert.match(id, /^pw_[0-9a-f]{32}$/);
  assert.equal(await createPublicAccountId("verified-account-123"), id);
  assert.notEqual(await createPublicAccountId("another-account"), id);
  assert.equal(id.includes("verified-account-123"), false);
});

test("Neon API and Cloudflare realtime derive the exact same public account ID", async () => {
  const apiId = await createPublicAccountId("shared-test-account-subject");
  const workerId = await createPublicPlayerAccountId("shared-test-account-subject");
  assert.equal(apiId, workerId);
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

test("registers a stable opaque public ID for the verified account", async () => {
  const accountId = await ownAccountId();
  const database = fakeDatabase([[{ public_id: accountId }]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/identity"), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { accountId });
  assert.deepEqual(database.statements[0].values, ["verified-owner-42", accountId]);
  assert.match(database.statements[0].text, /ON CONFLICT \(user_id\) DO UPDATE/);
});

test("lists only public IDs joined to blocks owned by the verified account", async () => {
  const blockedId = "pw_" + "2".repeat(32);
  const database = fakeDatabase([[
    { public_id: blockedId },
    { public_id: "not-a-public-id" }
  ]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks"), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { blockedAccountIds: [blockedId] });
  assert.deepEqual(database.statements[0].values, ["verified-owner-42", MAX_PLAYER_BLOCKS]);
  assert.match(database.statements[0].text, /INNER JOIN public\.pocket_player_public_ids/);
  assert.match(database.statements[0].text, /WHERE blocks\.owner_id = \?/);
});

test("creates a block after resolving opaque ID and stores only server-resolved account subjects", async () => {
  const blockedId = "pw_" + "2".repeat(32);
  const database = fakeDatabase([
    [{ user_id: "verified-blocked-subject" }],
    [{ current_count: 4, already_blocked: false, inserted: true }]
  ]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    accountId: blockedId,
    ownerId: "attacker-owned-account",
    userId: "raw-user-from-client"
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { ok: true, blocked: true });
  assert.deepEqual(database.statements[0].values, [blockedId]);
  assert.deepEqual(database.statements[1].values, [
    "verified-owner-42",
    "verified-owner-42", "verified-blocked-subject", "verified-owner-42",
    "verified-owner-42", "verified-blocked-subject", MAX_PLAYER_BLOCKS
  ]);
  assert.match(database.statements[1].text, /pg_advisory_xact_lock/);
  assert.match(database.statements[1].text, /ON CONFLICT/);
});

test("block insertion is idempotent when the account is already blocked", async () => {
  const blockedId = "pw_" + "2".repeat(32);
  const database = fakeDatabase([
    [{ user_id: "verified-blocked-subject" }],
    [{ current_count: 500, already_blocked: true, inserted: false }]
  ]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    accountId: blockedId
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, blocked: true, alreadyBlocked: true });
});

test("enforces the 500-account block limit atomically", async () => {
  const blockedId = "pw_" + "3".repeat(32);
  const database = fakeDatabase([
    [{ user_id: "another-subject" }],
    [{ current_count: MAX_PLAYER_BLOCKS, already_blocked: false, inserted: false }]
  ]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    accountId: blockedId
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "BLOCK_LIST_FULL");
});

test("rejects blocking the current account before database queries", async () => {
  const accountId = await ownAccountId();
  const database = fakeDatabase([]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    accountId
  }), env, {
    createSql: database.createSql,
    verifyToken: signedIn
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "CANNOT_BLOCK_SELF");
  assert.equal(database.statements.length, 0);
});

test("unblocks only the verified owner's selected opaque account ID", async () => {
  const blockedId = "pw_" + "4".repeat(32);
  const database = fakeDatabase([
    [{ user_id: "verified-blocked-subject" }],
    [{ blocked_user_id: "verified-blocked-subject" }]
  ]);
  const response = await handlePlayerSafetyApi(
    request("/api/moderation/blocks?accountId=" + blockedId, "DELETE"),
    env,
    { createSql: database.createSql, verifyToken: signedIn }
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, unblocked: true });
  assert.deepEqual(database.statements[0].values, [blockedId]);
  assert.deepEqual(database.statements[1].values, ["verified-owner-42", "verified-blocked-subject"]);
});

test("submits a report with server-resolved identities and sanitized details", async () => {
  const reportedId = "pw_" + "5".repeat(32);
  const database = fakeDatabase([
    [{ user_id: "verified-reported-subject" }],
    [{ report_count: 1, report_id: "report-id-1" }]
  ]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    accountId: reportedId,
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
    duplicate: false,
    reportId: "report-id-1"
  });
  assert.deepEqual(database.statements[0].values, [reportedId]);
  assert.deepEqual(database.statements[1].values, [
    "verified-owner-42",
    "verified-owner-42",
    "verified-owner-42",
    "verified-reported-subject",
    "harassment",
    "Repeated harassment in chat",
    MAX_PLAYER_REPORTS_PER_DAY
  ]);
  assert.match(database.statements[1].text, /pg_advisory_xact_lock/);
  assert.match(database.statements[1].text, /ON CONFLICT/);
});

test("returns an idempotent result for a repeated same-day report", async () => {
  const reportedId = "pw_" + "6".repeat(32);
  const database = fakeDatabase([
    [{ user_id: "reported-subject" }],
    [{ report_count: 3, report_id: null }]
  ]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    accountId: reportedId,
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
  const reportedId = "pw_" + "7".repeat(32);
  const database = fakeDatabase([
    [{ user_id: "reported-subject" }],
    [{ report_count: 5, report_id: null }]
  ]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    accountId: reportedId,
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
  const ownId = await ownAccountId();
  const database = fakeDatabase([]);
  const selfReport = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    accountId: ownId,
    reason: "harassment"
  }), env, { createSql: database.createSql, verifyToken: signedIn });
  const invalidReason = await handlePlayerSafetyApi(request("/api/moderation/reports", "POST", {
    accountId: "pw_" + "8".repeat(32),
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
    accountId: "pw_" + "9".repeat(32),
    reason: "other",
    details: " "
  }), env, { createSql: database.createSql, verifyToken: signedIn });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "INVALID_REPORT_DETAILS");
  assert.equal(database.statements.length, 0);
});

test("rejects unknown public IDs rather than accepting arbitrary raw subjects", async () => {
  const database = fakeDatabase([[]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/blocks", "POST", {
    accountId: "pw_" + "a".repeat(32),
    userId: "raw-subject-not-used"
  }), env, { createSql: database.createSql, verifyToken: signedIn });
  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, "PLAYER_NOT_FOUND");
  assert.deepEqual(database.statements[0].values, ["pw_" + "a".repeat(32)]);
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
