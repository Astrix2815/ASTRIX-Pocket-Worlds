import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

export const MAX_PLAYER_BLOCKS = 500;
export const MAX_PLAYER_REPORTS_PER_DAY = 5;
export const MAX_SAFETY_REQUEST_BYTES = 8 * 1024;
export const PLAYER_REPORT_REASONS = Object.freeze([
  "harassment", "spam", "inappropriate_content", "impersonation", "cheating", "other"
]);

const REPORT_REASON_SET = new Set(PLAYER_REPORT_REASONS);
const PUBLIC_ACCOUNT_ID_PATTERN = /^pw_[0-9a-f]{32}$/;

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export async function createPublicAccountId(userId) {
  if (typeof userId !== "string" || userId.length < 1 || userId.length > 200) {
    throw new TypeError("A verified account subject is required.");
  }
  const digest = new Uint8Array(await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(userId)
  ));
  const opaque = [...digest.slice(0, 16)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
  return "pw_" + opaque;
}

function normalizePublicAccountId(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return PUBLIC_ACCOUNT_ID_PATTERN.test(normalized) ? normalized : null;
}

function normalizeReportDetails(value) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  return value.normalize("NFKC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 1000);
}

async function readSmallJson(request) {
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return { error: "Content-Type must be application/json.", status: 415, code: "UNSUPPORTED_MEDIA_TYPE" };
  }
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const length = Number(declaredLength);
    if (!Number.isSafeInteger(length) || length < 0) {
      return { error: "Content-Length is invalid.", status: 400, code: "INVALID_CONTENT_LENGTH" };
    }
    if (length > MAX_SAFETY_REQUEST_BYTES) {
      return { error: "The safety request is too large.", status: 413, code: "REQUEST_TOO_LARGE" };
    }
  }
  if (!request.body) {
    return { error: "A JSON request body is required.", status: 400, code: "INVALID_JSON" };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_SAFETY_REQUEST_BYTES) {
        try { await reader.cancel(); } catch { /* Request stream may already be closed. */ }
        return { error: "The safety request is too large.", status: 413, code: "REQUEST_TOO_LARGE" };
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch { /* Request stream may already be closed. */ }
    return { error: "The safety request could not be read.", status: 400, code: "INVALID_JSON" };
  } finally {
    try { reader.releaseLock(); } catch { /* Request stream may already be closed. */ }
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { error: "The JSON body must be an object.", status: 400, code: "INVALID_BODY" };
    }
    return { body };
  } catch {
    return { error: "The request contains invalid UTF-8 or JSON.", status: 400, code: "INVALID_JSON" };
  }
}


const REPORT_STATUSES = new Set(["pending", "reviewing", "resolved", "dismissed"]);
const REPORT_REVIEW_TARGETS = new Set(["reviewing", "resolved", "dismissed"]);
const REPORT_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function configuredOwnerIds(env) {
  const raw = env.OWNER_USER_IDS;
  if (typeof raw !== "string" || raw.length > 4096) return [];
  return [...new Set(raw.split(",").map((value) => value.trim())
    .filter((value) => value.length >= 1 && value.length <= 200))].slice(0, 10);
}

function configuredModeratorIds(env) {
  const raw = env.MODERATOR_USER_IDS;
  if (typeof raw !== "string" || raw.length > 4096) return [];
  return [...new Set(raw.split(",").map((value) => value.trim())
    .filter((value) => value.length >= 1 && value.length <= 200))].slice(0, 20);
}

function normalizeReviewNote(value) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  return value.normalize("NFKC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 500);
}

async function readModerationQueue(sql, status, limit, offset, createPublicId) {
  const statement = status === "all"
    ? "SELECT id, reporter_user_id, reported_user_id, reason_code, details, status, " +
      "report_day::text AS report_day, created_at, reviewed_at, reviewed_by_user_id " +
      "FROM public.pocket_player_reports ORDER BY created_at ASC, id ASC LIMIT ? OFFSET ?"
    : "SELECT id, reporter_user_id, reported_user_id, reason_code, details, status, " +
      "report_day::text AS report_day, created_at, reviewed_at, reviewed_by_user_id " +
      "FROM public.pocket_player_reports WHERE status = ? " +
      "ORDER BY created_at ASC, id ASC LIMIT ? OFFSET ?";
  const values = status === "all" ? [limit, offset] : [status, limit, offset];
  const rows = await run(sql, statement, values);
  return Promise.all(rows.map(async (row) => ({
    id: String(row.id),
    reporterAccountId: await createPublicId(row.reporter_user_id),
    reportedAccountId: await createPublicId(row.reported_user_id),
    reason: row.reason_code,
    details: row.details,
    status: row.status,
    reportDay: row.report_day,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at ?? null,
    reviewedByAccountId: row.reviewed_by_user_id
      ? await createPublicId(row.reviewed_by_user_id)
      : null
  })));
}

async function reviewModerationReport(sql, reportId, nextStatus, moderatorId, note) {
  const rows = await run(sql,
    "WITH current_report AS MATERIALIZED (" +
      "SELECT id, status FROM public.pocket_player_reports WHERE id = ?::uuid" +
    "), updated AS (" +
      "UPDATE public.pocket_player_reports AS reports SET " +
        "status = ?, reviewed_by_user_id = ?, reviewed_at = now() " +
      "WHERE reports.id = ?::uuid AND (" +
        "(reports.status = 'pending' AND ? IN ('reviewing', 'resolved', 'dismissed')) OR " +
        "(reports.status = 'reviewing' AND ? IN ('resolved', 'dismissed'))" +
      ") RETURNING reports.id, reports.status" +
    "), audit AS (" +
      "INSERT INTO public.pocket_player_moderation_audit " +
        "(report_id, moderator_user_id, previous_status, new_status, note) " +
      "SELECT updated.id, ?, current_report.status, updated.status, ? " +
      "FROM updated INNER JOIN current_report ON current_report.id = updated.id " +
      "RETURNING id" +
    ") SELECT current_report.status AS previous_status, updated.status AS new_status, " +
      "(SELECT id FROM audit LIMIT 1) AS audit_id, (updated.id IS NOT NULL) AS updated " +
    "FROM current_report LEFT JOIN updated ON updated.id = current_report.id",
    [reportId, nextStatus, moderatorId, reportId, nextStatus, nextStatus, moderatorId, note]);
  return rows[0] ?? null;
}

function resolveDatabase(env, dependencies) {
  const createSql = dependencies.createSql ?? neon;
  const rawSql = createSql(env.DATABASE_URL);
  return dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
}

async function authenticate(request, env, dependencies) {
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: json({ error: "Sign in is required.", code: "AUTH_REQUIRED" }, 401) };
  try {
    const verifyToken = dependencies.verifyToken ?? verifyManagedAuthToken;
    const user = await verifyToken(match[1], env);
    if (!user || typeof user.sub !== "string" || user.sub.length < 1 || user.sub.length > 200) {
      return { error: json({ error: "Your session is invalid or expired.", code: "INVALID_SESSION" }, 401) };
    }
    return { user };
  } catch {
    return { error: json({ error: "Your session could not be verified.", code: "INVALID_SESSION" }, 401) };
  }
}

async function resolveTargetUserId(sql, accountId) {
  const rows = await run(sql,
    "SELECT user_id FROM public.pocket_player_public_ids WHERE public_id = ? LIMIT 1",
    [accountId]);
  return typeof rows[0]?.user_id === "string" ? rows[0].user_id : null;
}

export async function handlePlayerSafetyApi(request, env, dependencies = {}) {
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL)) {
    return json({ error: "Player safety services are not configured.", code: "SAFETY_NOT_CONFIGURED" }, 503);
  }
  const authenticated = await authenticate(request, env, dependencies);
  if (authenticated.error) return authenticated.error;
  const ownerId = authenticated.user.sub;
  const createPublicId = dependencies.createPublicAccountId ?? createPublicAccountId;
  const ownPublicId = await createPublicId(ownerId);
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  const ownerAdminPath = pathname === "/api/moderation/admin/owner";
  const adminQueuePath = pathname === "/api/moderation/admin/reports";
  const adminReportMatch = pathname.match(/^\/api\/moderation\/admin\/reports\/([0-9a-f-]{36})$/i);
  if (![
    "/api/moderation/identity",
    "/api/moderation/blocks",
    "/api/moderation/reports"
  ].includes(pathname) && !ownerAdminPath && !adminQueuePath && !adminReportMatch) {
    return json({ error: "Not found.", code: "NOT_FOUND" }, 404);
  }

  const ownerIds = configuredOwnerIds(env);
  const isOwner = ownerIds.includes(ownerId);

  if (ownerAdminPath) {
    if (method !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
        status: 405,
        headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET" }
      });
    }
    if (ownerIds.length === 0) {
      return json({ error: "Owner access is not configured. Set OWNER_USER_IDS to the verified Neon Auth subject.", code: "OWNER_NOT_CONFIGURED" }, 503);
    }
    if (!isOwner) {
      return json({ error: "This account is not the Pocket Worlds owner.", code: "OWNER_FORBIDDEN" }, 403);
    }
    return json({
      role: "owner",
      isOwner: true,
      capabilities: ["moderation", "player_support", "economy_management", "world_management", "release_controls"]
    });
  }

  if (adminQueuePath || adminReportMatch) {
    const moderators = configuredModeratorIds(env);
    const hasReviewAccess = isOwner || moderators.includes(ownerId);
    if (moderators.length === 0 && ownerIds.length === 0) {
      return json({ error: "The moderation review queue is not configured.", code: "MODERATION_ADMIN_NOT_CONFIGURED" }, 503);
    }
    if (!hasReviewAccess) {
      return json({ error: "You do not have permission to review player reports.", code: "MODERATOR_FORBIDDEN" }, 403);
    }
  }

  if (adminReportMatch && !REPORT_UUID_PATTERN.test(adminReportMatch[1])) {
    return json({ error: "A valid report ID is required.", code: "INVALID_REPORT_ID" }, 400);
  }

  const sql = resolveDatabase(env, dependencies);
  try {
    if (adminQueuePath) {
      if (method !== "GET") {
        return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
          status: 405,
          headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET" }
        });
      }
      const status = url.searchParams.get("status") ?? "pending";
      if (!REPORT_STATUSES.has(status) && status !== "all") {
        return json({ error: "Choose a valid report status.", code: "INVALID_REPORT_STATUS" }, 400);
      }
      const rawLimit = url.searchParams.get("limit");
      const limit = rawLimit === null ? 25 : Number(rawLimit);
      const rawOffset = url.searchParams.get("offset");
      const offset = rawOffset === null ? 0 : Number(rawOffset);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 ||
          !Number.isInteger(offset) || offset < 0 || offset > 10000) {
        return json({ error: "Queue pagination is invalid.", code: "INVALID_PAGINATION" }, 400);
      }
      const reports = await readModerationQueue(sql, status, limit, offset, createPublicId);
      return json({ reports, status, limit, offset });
    }

    if (adminReportMatch) {
      if (method !== "PATCH") {
        return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
          status: 405,
          headers: { "content-type": "application/json", "cache-control": "no-store", allow: "PATCH" }
        });
      }
      const parsed = await readSmallJson(request);
      if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
      const nextStatus = typeof parsed.body.status === "string" ? parsed.body.status : "";
      const note = normalizeReviewNote(parsed.body.note);
      if (!REPORT_REVIEW_TARGETS.has(nextStatus)) {
        return json({ error: "Choose reviewing, resolved or dismissed.", code: "INVALID_REVIEW_STATUS" }, 400);
      }
      if (note === null) {
        return json({ error: "The review note must be text.", code: "INVALID_REVIEW_NOTE" }, 400);
      }
      const reviewed = await reviewModerationReport(sql, adminReportMatch[1], nextStatus, ownerId, note);
      if (!reviewed) {
        return json({ error: "The report could not be found.", code: "REPORT_NOT_FOUND" }, 404);
      }
      if (!reviewed.updated) {
        return json({
          error: "This report can no longer transition to the requested status.",
          code: "INVALID_REPORT_TRANSITION",
          currentStatus: reviewed.previous_status
        }, 409);
      }
      return json({
        ok: true,
        reportId: adminReportMatch[1].toLowerCase(),
        previousStatus: reviewed.previous_status,
        status: reviewed.new_status,
        auditId: reviewed.audit_id
      });
    }

    if (pathname === "/api/moderation/identity") {
      if (method !== "GET") {
        return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
          status: 405,
          headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET" }
        });
      }
      const rows = await run(sql,
        "INSERT INTO public.pocket_player_public_ids (user_id, public_id) VALUES (?, ?) " +
        "ON CONFLICT (user_id) DO UPDATE SET public_id = EXCLUDED.public_id, " +
        "updated_at = GREATEST(clock_timestamp(), public.pocket_player_public_ids.updated_at + interval '1 microsecond') " +
        "RETURNING public_id",
        [ownerId, ownPublicId]);
      if (!rows[0] || rows[0].public_id !== ownPublicId) {
        return json({ error: "Your public player identity could not be registered.", code: "IDENTITY_REGISTRATION_FAILED" }, 503);
      }
      return json({ accountId: ownPublicId });
    }

    if (pathname === "/api/moderation/blocks") {
      if (method === "GET") {
        const rows = await run(sql,
          "SELECT ids.public_id FROM public.pocket_player_blocks AS blocks " +
          "INNER JOIN public.pocket_player_public_ids AS ids ON ids.user_id = blocks.blocked_user_id " +
          "WHERE blocks.owner_id = ? ORDER BY blocks.created_at DESC LIMIT ?",
          [ownerId, MAX_PLAYER_BLOCKS]);
        return json({
          blockedAccountIds: rows.map((row) => row.public_id)
            .filter((value) => typeof value === "string" && PUBLIC_ACCOUNT_ID_PATTERN.test(value))
        });
      }

      if (method === "POST") {
        const parsed = await readSmallJson(request);
        if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
        const targetAccountId = normalizePublicAccountId(parsed.body.accountId);
        if (!targetAccountId) {
          return json({ error: "A valid public accountId is required.", code: "INVALID_ACCOUNT_ID" }, 400);
        }
        if (targetAccountId === ownPublicId) {
          return json({ error: "You cannot block your own account.", code: "CANNOT_BLOCK_SELF" }, 400);
        }
        const targetUserId = await resolveTargetUserId(sql, targetAccountId);
        if (!targetUserId) {
          return json({ error: "This player account could not be found.", code: "PLAYER_NOT_FOUND" }, 404);
        }
        const rows = await run(sql,
          "WITH user_lock AS MATERIALIZED (" +
            "SELECT pg_advisory_xact_lock(hashtextextended(?::text, 0))" +
          "), state AS MATERIALIZED (" +
            "SELECT count(*)::int AS current_count, " +
              "EXISTS (SELECT 1 FROM public.pocket_player_blocks " +
                "WHERE owner_id = ? AND blocked_user_id = ?) AS already_blocked " +
            "FROM public.pocket_player_blocks, user_lock WHERE owner_id = ?" +
          "), inserted AS (" +
            "INSERT INTO public.pocket_player_blocks (owner_id, blocked_user_id) " +
            "SELECT ?, ? FROM state " +
            "WHERE state.already_blocked OR state.current_count < ? " +
            "ON CONFLICT (owner_id, blocked_user_id) DO NOTHING " +
            "RETURNING blocked_user_id" +
          ") SELECT state.current_count, state.already_blocked, " +
            "EXISTS (SELECT 1 FROM inserted) AS inserted FROM state",
          [ownerId, ownerId, targetUserId, ownerId, ownerId, targetUserId, MAX_PLAYER_BLOCKS]);
        const state = rows[0];
        if (!state) return json({ error: "The block operation could not be completed.", code: "BLOCK_FAILED" }, 503);
        if (state.already_blocked) return json({ ok: true, blocked: true, alreadyBlocked: true });
        if (!state.inserted && Number(state.current_count) >= MAX_PLAYER_BLOCKS) {
          return json({
            error: "Your block list is full. Remove someone before blocking another account.",
            code: "BLOCK_LIST_FULL",
            limit: MAX_PLAYER_BLOCKS
          }, 409);
        }
        return json({ ok: true, blocked: true }, 201);
      }

      if (method === "DELETE") {
        const targetAccountId = normalizePublicAccountId(url.searchParams.get("accountId"));
        if (!targetAccountId) {
          return json({ error: "A valid accountId query parameter is required.", code: "INVALID_ACCOUNT_ID" }, 400);
        }
        const targetUserId = await resolveTargetUserId(sql, targetAccountId);
        if (!targetUserId) return json({ ok: true, unblocked: false });
        const rows = await run(sql,
          "DELETE FROM public.pocket_player_blocks WHERE owner_id = ? AND blocked_user_id = ? RETURNING blocked_user_id",
          [ownerId, targetUserId]);
        return json({ ok: true, unblocked: Boolean(rows[0]) });
      }

      return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
        status: 405,
        headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET, POST, DELETE" }
      });
    }

    if (method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
        status: 405,
        headers: { "content-type": "application/json", "cache-control": "no-store", allow: "POST" }
      });
    }
    const parsed = await readSmallJson(request);
    if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
    const targetAccountId = normalizePublicAccountId(parsed.body.accountId);
    const reasonCode = typeof parsed.body.reason === "string" ? parsed.body.reason : "";
    const details = normalizeReportDetails(parsed.body.details);
    if (!targetAccountId) {
      return json({ error: "A valid public accountId is required.", code: "INVALID_ACCOUNT_ID" }, 400);
    }
    if (targetAccountId === ownPublicId) {
      return json({ error: "You cannot report your own account.", code: "CANNOT_REPORT_SELF" }, 400);
    }
    if (!REPORT_REASON_SET.has(reasonCode)) {
      return json({ error: "Choose a valid report reason.", code: "INVALID_REPORT_REASON" }, 400);
    }
    if (details === null || (reasonCode === "other" && details.length < 4)) {
      return json({ error: "Add a short description for this report.", code: "INVALID_REPORT_DETAILS" }, 400);
    }
    const targetUserId = await resolveTargetUserId(sql, targetAccountId);
    if (!targetUserId) {
      return json({ error: "This player account could not be found.", code: "PLAYER_NOT_FOUND" }, 404);
    }
    const rows = await run(sql,
      "WITH reporter_lock AS MATERIALIZED (" +
        "SELECT pg_advisory_xact_lock(hashtextextended(?::text, 0))" +
      "), daily AS MATERIALIZED (" +
        "SELECT count(*)::int AS report_count " +
        "FROM public.pocket_player_reports, reporter_lock " +
        "WHERE reporter_user_id = ? AND report_day = CURRENT_DATE" +
      "), inserted AS (" +
        "INSERT INTO public.pocket_player_reports " +
          "(reporter_user_id, reported_user_id, reason_code, details, report_day) " +
        "SELECT ?, ?, ?, ?, CURRENT_DATE FROM daily " +
        "WHERE daily.report_count < ? " +
        "ON CONFLICT (reporter_user_id, reported_user_id, reason_code, report_day) DO NOTHING " +
        "RETURNING id" +
      ") SELECT daily.report_count, (SELECT id FROM inserted LIMIT 1) AS report_id FROM daily",
      [ownerId, ownerId, ownerId, targetUserId, reasonCode, details, MAX_PLAYER_REPORTS_PER_DAY]);
    const result = rows[0];
    if (!result) return json({ error: "The report could not be saved.", code: "REPORT_FAILED" }, 503);
    if (Number(result.report_count) >= MAX_PLAYER_REPORTS_PER_DAY) {
      return json({
        error: "You have reached today's report limit. Try again tomorrow.",
        code: "REPORT_RATE_LIMITED",
        limit: MAX_PLAYER_REPORTS_PER_DAY
      }, 429);
    }
    if (!result.report_id) {
      return json({ ok: true, duplicate: true, code: "DUPLICATE_REPORT" }, 202);
    }
    return json({ ok: true, submitted: true, duplicate: false, reportId: result.report_id }, 201);
  } catch {
    return json({ error: "The player safety service encountered a database error.", code: "SAFETY_DATABASE_ERROR" }, 503);
  }
}
