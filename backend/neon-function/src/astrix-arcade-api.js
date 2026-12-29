import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DISCORD_ID_PATTERN = /^\d{1,24}$/;
const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_RESPONSE_BYTES = 256 * 1024;
const ROUTES = new Map([
  ["GET /api/pocket-worlds/arcade/session", "/v1/pocket-worlds/arcade/session"],
  ["POST /api/pocket-worlds/arcade/session", "/v1/pocket-worlds/arcade/session"],
  ["POST /api/pocket-worlds/arcade/action", "/v1/pocket-worlds/arcade/action"]
]);

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

async function authenticate(request, env, dependencies) {
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: json({ error: "Sign in is required.", code: "AUTH_REQUIRED" }, 401) };
  try {
    const verifyToken = dependencies.verifyToken ?? verifyManagedAuthToken;
    const user = await verifyToken(match[1], env);
    if (!user || typeof user.sub !== "string" || !UUID_PATTERN.test(user.sub)) {
      return { error: json({ error: "Your session is invalid or expired.", code: "INVALID_SESSION" }, 401) };
    }
    return { user };
  } catch {
    return { error: json({ error: "Your session could not be verified.", code: "INVALID_SESSION" }, 401) };
  }
}

function resolveDatabase(env, dependencies) {
  const createSql = dependencies.createSql ?? neon;
  const rawSql = createSql(env.DATABASE_URL);
  return dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
}

function bridgeBaseUrl(env) {
  try {
    const base = new URL(env.ASTRIX_BOT_INTERNAL_URL);
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) return null;
    return base;
  } catch {
    return null;
  }
}

async function readRequestBody(request) {
  if (request.method === "GET") return undefined;
  const length = request.headers.get("content-length");
  if (length !== null) {
    if (!/^\d+$/.test(length)) return { error: json({ error: "Content-Length is invalid.", code: "INVALID_CONTENT_LENGTH" }, 400) };
    if (Number(length) > MAX_REQUEST_BYTES) return { error: json({ error: "Arcade request is too large.", code: "REQUEST_TOO_LARGE" }, 413) };
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return { error: json({ error: "Arcade requests must use JSON.", code: "INVALID_CONTENT_TYPE" }, 415) };
  }
  let raw;
  try { raw = await request.text(); }
  catch { return { error: json({ error: "Arcade request body could not be read.", code: "INVALID_BODY" }, 400) }; }
  if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) {
    return { error: json({ error: "Arcade request is too large.", code: "REQUEST_TOO_LARGE" }, 413) };
  }
  try {
    const value = JSON.parse(raw || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { error: json({ error: "Arcade request must be an object.", code: "INVALID_BODY" }, 400) };
    }
    return { value };
  } catch {
    return { error: json({ error: "Arcade request is not valid JSON.", code: "INVALID_JSON" }, 400) };
  }
}

async function readUpstreamResponse(response) {
  if (!response || typeof response.text !== "function") return { error: true, status: 502 };
  let raw;
  try { raw = await response.text(); }
  catch { return { error: true, status: 502 }; }
  if (new TextEncoder().encode(raw).byteLength > MAX_RESPONSE_BYTES) return { error: true, status: 502 };
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return { error: true, status: 502 };
    return { value };
  } catch {
    return { error: true, status: 502 };
  }
}

export async function handleAstrixArcadeApi(request, env, dependencies = {}) {
  const url = new URL(request.url);
  const upstreamPath = ROUTES.get(request.method.toUpperCase() + " " + url.pathname);
  if (!upstreamPath) {
    const knownPath = [...ROUTES.keys()].some((entry) => entry.endsWith(" " + url.pathname));
    return knownPath
      ? new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
          status: 405,
          headers: { "content-type": "application/json", "cache-control": "no-store", allow: url.pathname.endsWith("/action") ? "POST" : "GET, POST" }
        })
      : json({ error: "Not found.", code: "NOT_FOUND" }, 404);
  }

  const base = bridgeBaseUrl(env);
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL) ||
      typeof env.POCKET_WORLDS_BRIDGE_TOKEN !== "string" || env.POCKET_WORLDS_BRIDGE_TOKEN.length < 32 ||
      !base) {
    return json({ error: "ASTRIX Arcade bridge is not configured.", code: "ARCADE_BRIDGE_NOT_CONFIGURED" }, 503);
  }

  const authenticated = await authenticate(request, env, dependencies);
  if (authenticated.error) return authenticated.error;

  const body = await readRequestBody(request);
  if (body?.error) return body.error;

  try {
    const sql = resolveDatabase(env, dependencies);
    const rows = await run(sql,
      'SELECT "accountId" AS discord_user_id FROM neon_auth.account ' +
      'WHERE "userId" = ?::uuid AND "providerId" = ? LIMIT 2',
      [authenticated.user.sub, "discord"]);
    if (!rows.length) {
      return json({ error: "Link your ASTRIX Discord account to Pocket Worlds to play Astral Arcade.", code: "DISCORD_ACCOUNT_REQUIRED" }, 409);
    }
    if (rows.length !== 1 || typeof rows[0].discord_user_id !== "string" ||
        !DISCORD_ID_PATTERN.test(rows[0].discord_user_id)) {
      return json({ error: "The linked Discord identity is ambiguous or invalid.", code: "DISCORD_ACCOUNT_INVALID" }, 409);
    }

    const fetcher = dependencies.fetcher ?? fetch;
    let upstream;
    try {
      upstream = await fetcher(new URL(upstreamPath, base).toString(), {
        method: request.method.toUpperCase(),
        headers: {
          accept: "application/json",
          authorization: "Bearer " + env.POCKET_WORLDS_BRIDGE_TOKEN,
          "X-ASTRIX-Discord-User": rows[0].discord_user_id,
          ...(body?.value !== undefined ? { "content-type": "application/json" } : {})
        },
        ...(body?.value !== undefined ? { body: JSON.stringify(body.value) } : {}),
        redirect: "error",
        signal: AbortSignal.timeout(12_000)
      });
    } catch {
      return json({ error: "ASTRIX Arcade is temporarily unavailable.", code: "ARCADE_BRIDGE_UNAVAILABLE" }, 503);
    }

    const parsed = await readUpstreamResponse(upstream);
    if (parsed.error) {
      return json({ error: "ASTRIX Arcade returned an invalid response.", code: "ARCADE_BRIDGE_INVALID_RESPONSE" }, 502);
    }
    return json(parsed.value, upstream.status);
  } catch {
    return json({ error: "ASTRIX Arcade identity could not be resolved.", code: "ARCADE_BRIDGE_UNAVAILABLE" }, 503);
  }
}
