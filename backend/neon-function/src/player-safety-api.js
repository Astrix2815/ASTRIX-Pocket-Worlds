import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

export const MAX_PLAYER_BLOCKS = 500;
export const MAX_PLAYER_REPORTS_PER_DAY = 5;
export const MAX_SAFETY_REQUEST_BYTES = 8 * 1024;
export const PLAYER_REPORT_REASONS = Object.freeze([
  "harassment",
  "spam",
  "inappropriate_content",
  "impersonation",
  "cheating",
  "other"
]);

const REPORT_REASON_SET = new Set(PLAYER_REPORT_REASONS);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

function normalizeUserId(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized.length >= 1 && normalized.length <= 200 ? normalized : null;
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
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const body = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { error: "The JSON body must be an object.", status: 400, code: "INVALID_BODY" };
    }
    return { body };
  } catch {
    return { error: "The request contains invalid UTF-8 or JSON.", status: 400, code: "INVALID_JSON" };
  }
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

export async function handlePlayerSafetyApi(request, env, dependencies = {}) {
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL)) {
    return json({ error: "Player safety services are not configured.", code: "SAFETY_NOT_CONFIGURED" }, 503);
  }

  const authenticated = await authenticate(request, env, dependencies);
  if (authenticated.error) return authenticated.error;
  const ownerId = authenticated.user.sub;
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  if (pathname !== "/api/moderation/blocks" && pathname !== "/api/moderation/reports") {
    return json({ error: "Not found.", code: "NOT_FOUND" }, 404);
  }

  const sql = resolveDatabase(env, dependencies);
  try {
    if (pathname === "/api/moderation/blocks") {
      if (method === "GET") {
        const rows = await run(sql,
          "SELECT blocked_user_id FROM public.pocket_player_blocks " +
          "WHERE owner_id = ? ORDER BY created_at DESC LIMIT ?",
          [ownerId, MAX_PLAYER_BLOCKS]);
        return json({
          blockedUserIds: rows.map((row) => row.blocked_user_id).filter((value) => typeof value === "string")
        });
      }

      if (method === "POST") {
        const parsed = await readSmallJson(request);
        if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
        const targetUserId = normalizeUserId(parsed.body.userId);
        if (!targetUserId) {
          return json({ error: "A valid userId is required.", code: "INVALID_USER_ID" }, 400);
        }
        if (targetUserId === ownerId) {
          return json({ error: "You cannot block your own account.", code: "CANNOT_BLOCK_SELF" }, 400);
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
        const targetUserId = normalizeUserId(url.searchParams.get("userId"));
        if (!targetUserId) {
          return json({ error: "A valid userId query parameter is required.", code: "INVALID_USER_ID" }, 400);
        }
        const rows = await run(sql,
          "DELETE FROM public.pocket_player_blocks " +
          "WHERE owner_id = ? AND blocked_user_id = ? RETURNING blocked_user_id",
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
    const targetUserId = normalizeUserId(parsed.body.userId);
    const reasonCode = typeof parsed.body.reason === "string" ? parsed.body.reason : "";
    const details = normalizeReportDetails(parsed.body.details);
    if (!targetUserId) {
      return json({ error: "A valid userId is required.", code: "INVALID_USER_ID" }, 400);
    }
    if (targetUserId === ownerId) {
      return json({ error: "You cannot report your own account.", code: "CANNOT_REPORT_SELF" }, 400);
    }
    if (!REPORT_REASON_SET.has(reasonCode)) {
      return json({ error: "Choose a valid report reason.", code: "INVALID_REPORT_REASON" }, 400);
    }
    if (details === null || (reasonCode === "other" && details.length < 4)) {
      return json({ error: "Add a short description for this report.", code: "INVALID_REPORT_DETAILS" }, 400);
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
    return json({ ok: true, submitted: true, reportId: result.report_id }, 201);
  } catch {
    return json({ error: "The player safety service encountered a database error.", code: "SAFETY_DATABASE_ERROR" }, 503);
  }
}
