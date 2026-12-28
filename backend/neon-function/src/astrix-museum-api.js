import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
const DISCORD_ID_PATTERN = /^\d{1,24}$/;
const MAX_BRIDGE_RESPONSE_BYTES = 256 * 1024;
const CURIO_CATEGORIES = new Set([
  "The Starbound Atlas",
  "Chronicles Beyond Time",
  "Relics of the Abyss",
  "Echoes of Eternity",
  "Genesis Remnants",
  "Heirlooms of the Firmament"
]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stableJson(value) {
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  if (isRecord(value)) {
    return "{" + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ":" + stableJson(value[key])
    ).join(",") + "}";
  }
  return JSON.stringify(value);
}

function hexToBytes(value) {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/i.test(value)) return null;
  return Uint8Array.from(value.match(/.{2}/g), (pair) => Number.parseInt(pair, 16));
}

function validateSnapshotEnvelope(value) {
  if (!isRecord(value) ||
      value.schemaVersion !== 1 ||
      value.source !== "astrix-bot-museum" ||
      typeof value.accountLinkId !== "string" || !/^[a-f0-9]{24}$/i.test(value.accountLinkId) ||
      typeof value.snapshotId !== "string" || value.snapshotId.length < 8 || value.snapshotId.length > 128 ||
      typeof value.catalogRevision !== "string" || value.catalogRevision !== "astrix-main-curio-30" ||
      typeof value.generatedAt !== "string" || !Number.isFinite(Date.parse(value.generatedAt)) ||
      !Array.isArray(value.ownedItems) || value.ownedItems.length > 30 ||
      !hexToBytes(value.signature)) return false;

  const ids = new Set();
  for (const item of value.ownedItems) {
    if (!isRecord(item) ||
        typeof item.id !== "string" || !/^CUR-\d{3}$/.test(item.id) ||
        item.canonicalId !== "ASTRIX:" + item.id ||
        typeof item.name !== "string" || item.name.trim().length < 1 || item.name.length > 180 ||
        item.kind !== "curio" || item.game !== "ASTRIX" ||
        typeof item.category !== "string" || !CURIO_CATEGORIES.has(item.category) ||
        item.quantity !== 1 ||
        (item.description !== undefined && (typeof item.description !== "string" || item.description.length > 4000))) {
      return false;
    }
    if (ids.has(item.id)) return false;
    ids.add(item.id);
  }
  return true;
}

export async function verifyAstrixMuseumSnapshot(value, secret) {
  if (!validateSnapshotEnvelope(value) || typeof secret !== "string" || secret.length < 32) return false;
  const supplied = hexToBytes(value.signature);
  const unsigned = { ...value };
  delete unsigned.signature;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    return await crypto.subtle.verify(
      "HMAC",
      key,
      supplied,
      new TextEncoder().encode(stableJson(unsigned))
    );
  } catch {
    return false;
  }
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

function bridgeUrl(env) {
  try {
    const base = new URL(env.ASTRIX_BOT_INTERNAL_URL);
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) return null;
    return new URL("/v1/pocket-worlds/museum/snapshot", base).toString();
  } catch {
    return null;
  }
}

async function readBoundedResponse(response) {
  if (!response?.ok) return { error: true, status: response?.status >= 500 ? 503 : 502 };
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BRIDGE_RESPONSE_BYTES) return { error: true, status: 502 };
  try { return { body: JSON.parse(text) }; }
  catch { return { error: true, status: 502 }; }
}

export async function handleAstrixMuseumApi(request, env, dependencies = {}) {
  const url = new URL(request.url);
  if (url.pathname !== "/api/pocket-worlds/museum/snapshot") {
    return json({ error: "Not found.", code: "NOT_FOUND" }, 404);
  }
  if (request.method.toUpperCase() !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET" }
    });
  }
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL) ||
      typeof env.POCKET_WORLDS_BRIDGE_TOKEN !== "string" || env.POCKET_WORLDS_BRIDGE_TOKEN.length < 32 ||
      !bridgeUrl(env)) {
    return json({ error: "ASTRIX Museum bridge is not configured.", code: "MUSEUM_BRIDGE_NOT_CONFIGURED" }, 503);
  }

  const authenticated = await authenticate(request, env, dependencies);
  if (authenticated.error) return authenticated.error;
  const sql = resolveDatabase(env, dependencies);

  try {
    // Neon Managed Better Auth stores provider identities in neon_auth.account.
    // Only the Discord provider account ID is read; no OAuth access/refresh
    // tokens or unrelated account fields are granted to the API role.
    const rows = await run(sql,
      'SELECT "accountId" AS discord_user_id FROM neon_auth.account ' +
      'WHERE "userId" = ?::uuid AND "providerId" = ? ORDER BY "createdAt" ASC LIMIT 2',
      [authenticated.user.sub, "discord"]);
    if (!rows.length) {
      return json({ error: "Link Discord in your account settings to use the ASTRIX Museum.", code: "DISCORD_ACCOUNT_REQUIRED" }, 409);
    }
    if (rows.length !== 1 || typeof rows[0].discord_user_id !== "string" ||
        !DISCORD_ID_PATTERN.test(rows[0].discord_user_id)) {
      return json({ error: "The linked Discord identity is ambiguous or invalid.", code: "DISCORD_ACCOUNT_INVALID" }, 409);
    }

    const fetcher = dependencies.fetcher ?? fetch;
    let upstream;
    try {
      upstream = await fetcher(bridgeUrl(env), {
        method: "GET",
        headers: {
          accept: "application/json",
          authorization: "Bearer " + env.POCKET_WORLDS_BRIDGE_TOKEN,
          "X-ASTRIX-Discord-User": rows[0].discord_user_id
        },
        redirect: "error",
        signal: AbortSignal.timeout(7000)
      });
    } catch {
      return json({ error: "ASTRIX Museum is temporarily unavailable.", code: "MUSEUM_BRIDGE_UNAVAILABLE" }, 503);
    }
    const parsed = await readBoundedResponse(upstream);
    if (parsed.error) {
      return json({ error: "ASTRIX Museum could not return a valid snapshot.", code: "MUSEUM_BRIDGE_UPSTREAM_ERROR" }, parsed.status);
    }
    if (!await verifyAstrixMuseumSnapshot(parsed.body, env.POCKET_WORLDS_BRIDGE_TOKEN)) {
      return json({ error: "ASTRIX Museum snapshot signature is invalid.", code: "MUSEUM_BRIDGE_INVALID_SIGNATURE" }, 502);
    }
    return json(parsed.body);
  } catch {
    return json({ error: "ASTRIX Museum ownership could not be loaded.", code: "MUSEUM_BRIDGE_UNAVAILABLE" }, 503);
  }
}
