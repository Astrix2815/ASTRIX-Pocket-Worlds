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


test("Owner role is granted only to the verified Neon Auth subject allowlist", async () => {
  const database = fakeDatabase([]);
  const unconfigured = await handlePlayerSafetyApi(request("/api/moderation/admin/owner"), env, {
    createSql: database.createSql, verifyToken: signedIn
  });
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).code, "OWNER_NOT_CONFIGURED");

  const denied = await handlePlayerSafetyApi(request("/api/moderation/admin/owner"),
    { ...env, OWNER_USER_IDS: "some-other-subject" },
    { createSql: database.createSql, verifyToken: signedIn });
  assert.equal(denied.status, 403);
  assert.equal((await denied.json()).code, "OWNER_FORBIDDEN");

  const allowed = await handlePlayerSafetyApi(request("/api/moderation/admin/owner"),
    { ...env, OWNER_USER_IDS: "other, verified-owner-42" },
    { createSql: database.createSql, verifyToken: signedIn });
  assert.equal(allowed.status, 200);
  const role = await allowed.json();
  assert.equal(role.role, "owner");
  assert.equal(role.isOwner, true);
  assert.ok(role.capabilities.includes("player_report_review"));
  assert.equal(database.statements.length, 0, "role verification must not query player data");
});

test("Owner receives moderation review authority without a separate moderator entry", async () => {
  const database = fakeDatabase([[]]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/admin/reports"), {
    ...env, OWNER_USER_IDS: "verified-owner-42"
  }, { createSql: database.createSql, verifyToken: signedIn });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).reports, []);
});

test("moderation queue stays disabled until an explicit moderator allowlist is configured", async () => {
  const database = fakeDatabase([]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/admin/reports"), env, {
    createSql: database.createSql, verifyToken: signedIn
  });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "MODERATION_ADMIN_NOT_CONFIGURED");
  assert.equal(database.statements.length, 0);
});

test("moderation queue rejects authenticated non-moderators before querying reports", async () => {
  const database = fakeDatabase([]);
  const response = await handlePlayerSafetyApi(request("/api/moderation/admin/reports"),
    { ...env, MODERATOR_USER_IDS: "another-moderator" },
    { createSql: database.createSql, verifyToken: signedIn });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "MODERATOR_FORBIDDEN");
  assert.equal(database.statements.length, 0);
});

test("moderator queue returns only opaque account IDs and bounded report fields", async () => {
  const database = fakeDatabase([[
    {
      id: "b7a3e09a-63d2-4f2b-95bd-68a6ad7b9c5d",
      reporter_user_id: "reporter-raw-subject",
      reported_user_id: "reported-raw-subject",
      reason_code: "harassment", details: "Repeated harassment",
      status: "pending", report_day: "2026-12-23",
      created_at: "2026-12-23T10:00:00.000Z",
      reviewed_at: null, reviewed_by_user_id: null
    }
  ]]);
  const response = await handlePlayerSafetyApi(
    request("/api/moderation/admin/reports?status=pending&limit=10"),
    { ...env, MODERATOR_USER_IDS: "other-id, verified-owner-42" },
    { createSql: database.createSql, verifyToken: signedIn }
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.reports.length, 1);
  assert.equal(body.reports[0].reporterAccountId, await createPublicAccountId("reporter-raw-subject"));
  assert.equal(body.reports[0].reportedAccountId, await createPublicAccountId("reported-raw-subject"));
  assert.equal(JSON.stringify(body).includes("reporter-raw-subject"), false);
  assert.deepEqual(database.statements[0].values, ["pending", 10, 0]);
});

test("moderator queue validates filters and pagination before database access", async () => {
  const database = fakeDatabase([]);
  const call = (query) => handlePlayerSafetyApi(
    request("/api/moderation/admin/reports" + query),
    { ...env, MODERATOR_USER_IDS: "verified-owner-42" },
    { createSql: database.createSql, verifyToken: signedIn }
  );
  const badStatus = await call("?status=unknown");
  const badLimit = await call("?limit=1000");
  const badOffset = await call("?offset=-1");
  assert.equal((await badStatus.json()).code, "INVALID_REPORT_STATUS");
  assert.equal((await badLimit.json()).code, "INVALID_PAGINATION");
  assert.equal((await badOffset.json()).code, "INVALID_PAGINATION");
  assert.equal(database.statements.length, 0);
});

test("moderator review stores a status transition and append-only audit record in one statement", async () => {
  const reportId = "b7a3e09a-63d2-4f2b-95bd-68a6ad7b9c5d";
  const database = fakeDatabase([[
    {
      previous_status: "pending", new_status: "resolved",
      audit_id: "2deaf57a-8d64-4e9a-a9a3-c7f853ca3351", updated: true
    }
  ]]);
  const response = await handlePlayerSafetyApi(
    request("/api/moderation/admin/reports/" + reportId, "PATCH", {
      status: "resolved", note: "  Reviewed and actioned  "
    }),
    { ...env, MODERATOR_USER_IDS: "verified-owner-42" },
    { createSql: database.createSql, verifyToken: signedIn }
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true, reportId, previousStatus: "pending", status: "resolved",
    auditId: "2deaf57a-8d64-4e9a-a9a3-c7f853ca3351"
  });
  assert.deepEqual(database.statements[0].values, [
    reportId, "resolved", "verified-owner-42", reportId,
    "resolved", "resolved", "verified-owner-42", "Reviewed and actioned"
  ]);
  assert.match(database.statements[0].text, /INSERT INTO public\.pocket_player_moderation_audit/);
  assert.match(database.statements[0].text, /reports\.status = 'pending'/);
  assert.match(database.statements[0].text, /reports\.status = 'reviewing'/);
});

test("moderator review rejects invalid transitions and unknown reports", async () => {
  const reportId = "b7a3e09a-63d2-4f2b-95bd-68a6ad7b9c5d";
  const database = fakeDatabase([
    [{ previous_status: "resolved", new_status: null, audit_id: null, updated: false }],
    []
  ]);
  const review = (id, status) => handlePlayerSafetyApi(
    request("/api/moderation/admin/reports/" + id, "PATCH", { status }),
    { ...env, MODERATOR_USER_IDS: "verified-owner-42" },
    { createSql: database.createSql, verifyToken: signedIn }
  );
  const invalidTransition = await review(reportId, "dismissed");
  const missing = await review("c7a3e09a-63d2-4f2b-95bd-68a6ad7b9c5d", "resolved");
  assert.equal(invalidTransition.status, 409);
  assert.equal((await invalidTransition.json()).code, "INVALID_REPORT_TRANSITION");
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, "REPORT_NOT_FOUND");
});

test("moderator review rejects invalid IDs, methods, statuses and notes", async () => {
  const database = fakeDatabase([]);
  const call = (path, method, body) => handlePlayerSafetyApi(
    request(path, method, body),
    { ...env, MODERATOR_USER_IDS: "verified-owner-42" },
    { createSql: database.createSql, verifyToken: signedIn }
  );
  const invalidId = await call("/api/moderation/admin/reports/not-a-uuid", "PATCH", { status: "resolved" });
  const wrongMethod = await call("/api/moderation/admin/reports/b7a3e09a-63d2-4f2b-95bd-68a6ad7b9c5d", "POST", { status: "resolved" });
  const invalidStatus = await call("/api/moderation/admin/reports/b7a3e09a-63d2-4f2b-95bd-68a6ad7b9c5d", "PATCH", { status: "pending" });
  const invalidNote = await call("/api/moderation/admin/reports/b7a3e09a-63d2-4f2b-95bd-68a6ad7b9c5d", "PATCH", { status: "resolved", note: 42 });
  assert.equal(invalidId.status, 404);
  assert.equal(wrongMethod.status, 405);
  assert.equal(invalidStatus.status, 400);
  assert.equal((await invalidStatus.json()).code, "INVALID_REVIEW_STATUS");
  assert.equal((await invalidNote.json()).code, "INVALID_REVIEW_NOTE");
  assert.equal(database.statements.length, 0);
});
