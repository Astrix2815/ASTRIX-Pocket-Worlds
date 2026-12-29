import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DISCORD_ID_PATTERN = /^\d{1,24}$/;
const MAX_ARCADE_REQUEST_BYTES = 16 * 1024;
const MAX_ARCADE_RESPONSE_BYTES = 128 * 1024;
const GAMES = new Set(["memory", "cipher", "expedition", "raid"]);
const DIFFICULTIES = new Set(["initiate", "adept", "expert", "master", "nightmare", "impossible"]);
const ACTION_TYPES = new Set(["control", "modal-submit"]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

function bridgeUrl(env, suffix) {
  try {
    const base = new URL(env.ASTRIX_BOT_INTERNAL_URL);
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) return null;
    return new URL(suffix, base).toString();
  } catch {
    return null;
  }
}

async function authenticate(request, env, dependencies) {
  const match = (request.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: json({ error: "Sign in is required.", code: "AUTH_REQUIRED" }, 401) };
  try {
    const verifyToken = dependencies.verifyToken ?? verifyManagedAuthToken;
    const user = await verifyToken(match[1], env);
    if (!user || typeof user.sub !== "string" || !UUID_PATTERN.test(user.sub)) {
      return { error: json({ error: "Your Pocket Worlds session is invalid or expired.", code: "INVALID_SESSION" }, 401) };
    }
    return { user };
  } catch {
    return { error: json({ error: "Your Pocket Worlds session could not be verified.", code: "INVALID_SESSION" }, 401) };
  }
}

function resolveDatabase(env, dependencies) {
  const createSql = dependencies.createSql ?? neon;
  const rawSql = createSql(env.DATABASE_URL);
  return dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
}

async function readJsonBody(request) {
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    return { error: json({ error: "A JSON request body is required.", code: "INVALID_CONTENT_TYPE" }, 415) };
  }
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_ARCADE_REQUEST_BYTES)) {
    return { error: json({ error: "Arcade request exceeds the 16 KiB limit.", code: "REQUEST_TOO_LARGE" }, 413) };
  }
  let raw;
  try {
    raw = await request.arrayBuffer();
  } catch {
    return { error: json({ error: "Arcade request body could not be read.", code: "INVALID_BODY" }, 400) };
  }
  if (raw.byteLength > MAX_ARCADE_REQUEST_BYTES) {
    return { error: json({ error: "Arcade request exceeds the 16 KiB limit.", code: "REQUEST_TOO_LARGE" }, 413) };
  }
  try {
    const body = JSON.parse(new TextDecoder().decode(raw));
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { error: json({ error: "Arcade request body must be an object.", code: "INVALID_BODY" }, 400) };
    }
    return { body };
  } catch {
    return { error: json({ error: "Arcade request is not valid JSON.", code: "INVALID_JSON" }, 400) };
  }
}

function validateBody(pathname, body) {
  if (pathname === "/api/pocket-worlds/arcade/session") {
    const game = String(body.game ?? "");
    const difficulty = String(body.difficulty ?? "adept").toLowerCase();
    if (!GAMES.has(game)) return { error: json({ error: "Choose a valid ASTRIX Arcade game.", code: "INVALID_GAME" }, 400) };
    if (!DIFFICULTIES.has(difficulty)) return { error: json({ error: "Choose a valid Arcade difficulty.", code: "INVALID_DIFFICULTY" }, 400) };
    return { body: { game, difficulty } };
  }
  if (pathname === "/api/pocket-worlds/arcade/action") {
    const runId = String(body.runId ?? "");
    const type = String(body.type ?? "control");
    if (!/^[a-f0-9]{8,32}$/.test(runId)) {
      return { error: json({ error: "Arcade run identifier is invalid.", code: "INVALID_RUN" }, 400) };
    }
    if (!ACTION_TYPES.has(type)) {
      return { error: json({ error: "Arcade action type is invalid.", code: "INVALID_ACTION_TYPE" }, 400) };
    }
    if (type === "control") {
      const actionId = String(body.actionId ?? "");
      if (!/^astrix-web:[a-f0-9]{8,32}:\d{1,3}$/.test(actionId) && actionId.length > 128) {
        return { error: json({ error: "Arcade control identifier is invalid.", code: "INVALID_CONTROL" }, 400) };
      }
      const values = body.values === undefined ? [] : body.values;
      if (!Array.isArray(values) || values.length > 5 ||
          !values.every((value) => typeof value === "string" && value.length <= 128)) {
        return { error: json({ error: "Arcade control values are invalid.", code: "INVALID_VALUES" }, 400) };
      }
      return { body: { runId, type, actionId, values } };
    }
    const values = body.values;
    if (!values || typeof values !== "object" || Array.isArray(values) ||
        Object.keys(values).some((key) => !["answer", "key", "routeCount"].includes(key))) {
      return { error: json({ error: "Arcade modal values are invalid.", code: "INVALID_MODAL" }, 400) };
    }
    const sanitized = {};
    for (const key of ["answer", "key", "routeCount"]) {
      if (values[key] !== undefined) {
        if (typeof values[key] !== "string" || values[key].length > 200) {
          return { error: json({ error: "Arcade modal values exceed the limit.", code: "INVALID_MODAL" }, 400) };
        }
        sanitized[key] = values[key];
      }
    }
    return { body: { runId, type, values: sanitized } };
  }
  return { body: null };
}

async function readBoundedResponse(response) {
  let raw;
  try { raw = await response.arrayBuffer(); }
  catch { return { error: true, status: 503 }; }
  if (raw.byteLength > MAX_ARCADE_RESPONSE_BYTES) return { error: true, status: 502 };
  try {
    const body = JSON.parse(new TextDecoder().decode(raw));
    if (!body || typeof body !== "object" || Array.isArray(body)) return { error: true, status: 502 };
    return { body };
  } catch {
    return { error: true, status: 502 };
  }
}

export async function handleAstrixArcadeApi(request, env, dependencies = {}) {
  const url = new URL(request.url);
  const path = url.pathname;
  const isSession = path === "/api/pocket-worlds/arcade/session";
  const isAction = path === "/api/pocket-worlds/arcade/action";
  if (!isSession && !isAction) return json({ error: "Not found.", code: "NOT_FOUND" }, 404);
  const method = request.method.toUpperCase();
  if ((isSession && method !== "GET" && method !== "POST") || (isAction && method !== "POST")) {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: isSession ? "GET, POST" : "POST" }
    });
  }
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL) ||
      typeof env.POCKET_WORLDS_BRIDGE_TOKEN !== "string" || env.POCKET_WORLDS_BRIDGE_TOKEN.length < 32 ||
      !bridgeUrl(env, "/v1/pocket-worlds/arcade/session")) {
    return json({ error: "ASTRIX Arcade bridge is not configured.", code: "ARCADE_BRIDGE_NOT_CONFIGURED" }, 503);
  }
  const authenticated = await authenticate(request, env, dependencies);
  if (authenticated.error) return authenticated.error;

  const sql = resolveDatabase(env, dependencies);
  let discordUserId;
  try {
    const accounts = await run(sql,
      'SELECT "accountId" AS discord_user_id FROM neon_auth.account ' +
      'WHERE "userId" = ?::uuid AND "providerId" = ? LIMIT 2',
      [authenticated.user.sub, "discord"]);
    if (!accounts.length) {
      return json({ error: "Link your ASTRIX Discord account to Pocket Worlds to play the Arcade.", code: "DISCORD_ACCOUNT_REQUIRED" }, 409);
    }
    if (accounts.length !== 1 || typeof accounts[0].discord_user_id !== "string" ||
        !DISCORD_ID_PATTERN.test(accounts[0].discord_user_id)) {
      return json({ error: "The linked Discord identity is ambiguous or invalid.", code: "DISCORD_ACCOUNT_INVALID" }, 409);
    }
    discordUserId = accounts[0].discord_user_id;
  } catch {
    return json({ error: "ASTRIX Arcade account identity could not be loaded.", code: "ARCADE_IDENTITY_UNAVAILABLE" }, 503);
  }

  let outgoingBody;
  if (method === "POST") {
    const parsed = await readJsonBody(request);
    if (parsed.error) return parsed.error;
    const validated = validateBody(path, parsed.body);
    if (validated.error) return validated.error;
    outgoingBody = JSON.stringify(validated.body);
  }

  const suffix = isAction
    ? "/v1/pocket-worlds/arcade/action"
    : "/v1/pocket-worlds/arcade/session";
  const fetcher = dependencies.fetcher ?? fetch;
  let upstream;
  try {
    upstream = await fetcher(bridgeUrl(env, suffix), {
      method,
      headers: {
        accept: "application/json",
        authorization: "Bearer " + env.POCKET_WORLDS_BRIDGE_TOKEN,
        "X-ASTRIX-Discord-User": discordUserId,
        ...(outgoingBody === undefined ? {} : { "content-type": "application/json" })
      },
      ...(outgoingBody === undefined ? {} : { body: outgoingBody }),
      redirect: "error",
      signal: AbortSignal.timeout(15_000)
    });
  } catch {
    return json({ error: "ASTRIX Arcade is temporarily unavailable.", code: "ARCADE_BRIDGE_UNAVAILABLE" }, 503);
  }
  const parsed = await readBoundedResponse(upstream);
  if (parsed.error) return json({ error: "ASTRIX Arcade returned an invalid response.", code: "ARCADE_BRIDGE_INVALID_RESPONSE" }, parsed.status);
  if (!upstream.ok) {
    const status = upstream.status >= 400 && upstream.status <= 499 ? upstream.status : 503;
    return json({
      error: typeof parsed.body.error === "string" ? parsed.body.error.slice(0, 500) : "ASTRIX Arcade request failed.",
      code: typeof parsed.body.code === "string" ? parsed.body.code.slice(0, 80) : "ARCADE_REQUEST_FAILED",
      ...(parsed.body.session && typeof parsed.body.session === "object" ? { session: parsed.body.session } : {})
    }, status);
  }
  return json(parsed.body);
}
