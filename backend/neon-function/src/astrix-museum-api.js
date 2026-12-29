import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DISCORD_ID_PATTERN = /^\d{1,24}$/;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const MAX_BRIDGE_RESPONSE_BYTES = 256 * 1024;
const MAX_SHARE_REQUEST_BYTES = 16 * 1024;
const MAX_ACTIVE_SHARES = 5;
const MAX_SHARE_DAYS = 7;
const GALLERIES = Object.freeze([
  { id: "starbound-atlas", title: "The Starbound Atlas", category: "The Starbound Atlas" },
  { id: "chronicles-beyond-time", title: "Chronicles Beyond Time", category: "Chronicles Beyond Time" },
  { id: "relics-of-the-abyss", title: "Relics of the Abyss", category: "Relics of the Abyss" },
  { id: "echoes-of-eternity", title: "Echoes of Eternity", category: "Echoes of Eternity" },
  { id: "genesis-remnants", title: "Genesis Remnants", category: "Genesis Remnants" },
  { id: "heirlooms-of-the-firmament", title: "Heirlooms of the Firmament", category: "Heirlooms of the Firmament" }
]);
const GALLERY_BY_ID = new Map(GALLERIES.map((gallery) => [gallery.id, gallery]));
const CURIO_CATEGORIES = new Set(GALLERIES.map((gallery) => gallery.category));

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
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
        (item.description !== undefined && (typeof item.description !== "string" || item.description.length > 4000))) return false;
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
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("HMAC", key, supplied, new TextEncoder().encode(stableJson(unsigned)));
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
function museumBridgeConfigured(env) {
  return Boolean(env.DATABASE_URL && env.NEON_AUTH_JWKS_URL &&
    (env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL) &&
    typeof env.POCKET_WORLDS_BRIDGE_TOKEN === "string" &&
    env.POCKET_WORLDS_BRIDGE_TOKEN.length >= 32 && bridgeUrl(env));
}
async function readBoundedResponse(response) {
  if (!response?.ok) return { error: true, status: response?.status >= 500 ? 503 : 502 };
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BRIDGE_RESPONSE_BYTES) return { error: true, status: 502 };
  try { return { body: JSON.parse(text) }; }
  catch { return { error: true, status: 502 }; }
}
async function readBoundedJson(request, maxBytes = MAX_SHARE_REQUEST_BYTES) {
  const length = request.headers.get("content-length");
  if (length !== null) {
    if (!/^\d+$/.test(length)) return { error: json({ error: "Content-Length is invalid.", code: "INVALID_CONTENT_LENGTH" }, 400) };
    if (Number(length) > maxBytes) return { error: json({ error: "Museum request is too large.", code: "REQUEST_TOO_LARGE" }, 413) };
  }
  let text;
  try { text = await request.text(); }
  catch { return { error: json({ error: "Museum request body could not be read.", code: "INVALID_BODY" }, 400) }; }
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return { error: json({ error: "Museum request is too large.", code: "REQUEST_TOO_LARGE" }, 413) };
  }
  try {
    const value = JSON.parse(text || "{}");
    return isRecord(value) ? { value } : { error: json({ error: "Museum request must be an object.", code: "INVALID_BODY" }, 400) };
  } catch {
    return { error: json({ error: "Museum request is not valid JSON.", code: "INVALID_JSON" }, 400) };
  }
}
async function resolveDiscordUserId(sql, ownerId) {
  const rows = await run(sql,
    'SELECT "accountId" AS discord_user_id FROM neon_auth.account ' +
    'WHERE "userId" = ?::uuid AND "providerId" = ? LIMIT 2',
    [ownerId, "discord"]);
  if (!rows.length) return { error: json({ error: "Link Discord in your account settings to use the ASTRIX Museum.", code: "DISCORD_ACCOUNT_REQUIRED" }, 409) };
  if (rows.length !== 1 || typeof rows[0].discord_user_id !== "string" || !DISCORD_ID_PATTERN.test(rows[0].discord_user_id)) {
    return { error: json({ error: "The linked Discord identity is ambiguous or invalid.", code: "DISCORD_ACCOUNT_INVALID" }, 409) };
  }
  return { discordUserId: rows[0].discord_user_id };
}
async function fetchSignedSnapshot(env, discordUserId, dependencies) {
  const fetcher = dependencies.fetcher ?? fetch;
  let upstream;
  try {
    upstream = await fetcher(bridgeUrl(env), {
      method: "GET",
      headers: {
        accept: "application/json",
        authorization: "Bearer " + env.POCKET_WORLDS_BRIDGE_TOKEN,
        "X-ASTRIX-Discord-User": discordUserId
      },
      redirect: "error",
      signal: AbortSignal.timeout(7000)
    });
  } catch {
    return { error: json({ error: "ASTRIX Museum is temporarily unavailable.", code: "MUSEUM_BRIDGE_UNAVAILABLE" }, 503) };
  }
  const parsed = await readBoundedResponse(upstream);
  if (parsed.error) return { error: json({ error: "ASTRIX Museum could not return a valid snapshot.", code: "MUSEUM_BRIDGE_UPSTREAM_ERROR" }, parsed.status) };
  if (!await verifyAstrixMuseumSnapshot(parsed.body, env.POCKET_WORLDS_BRIDGE_TOKEN)) {
    return { error: json({ error: "ASTRIX Museum snapshot signature is invalid.", code: "MUSEUM_BRIDGE_INVALID_SIGNATURE" }, 502) };
  }
  return { snapshot: parsed.body };
}
function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (value) => value.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function validatePlacements(value) {
  if (!Array.isArray(value) || value.length > 30) return null;
  const itemIds = new Set();
  const slots = new Set();
  const placements = [];
  for (const item of value) {
    if (!isRecord(item) ||
        Object.keys(item).some((key) => !["canonicalId", "galleryId", "pedestalIndex"].includes(key)) ||
        typeof item.canonicalId !== "string" || !/^ASTRIX:CUR-\d{3}$/.test(item.canonicalId) ||
        typeof item.galleryId !== "string" || !GALLERY_BY_ID.has(item.galleryId) ||
        !Number.isInteger(item.pedestalIndex) || item.pedestalIndex < 0 || item.pedestalIndex > 4) return null;
    const slot = item.galleryId + ":" + item.pedestalIndex;
    if (itemIds.has(item.canonicalId) || slots.has(slot)) return null;
    itemIds.add(item.canonicalId);
    slots.add(slot);
    placements.push({ canonicalId: item.canonicalId, galleryId: item.galleryId, pedestalIndex: item.pedestalIndex });
  }
  return placements;
}
function buildPublicMuseum(snapshot, placements, createdAt, expiresAt) {
  const owned = new Map(snapshot.ownedItems.map((item) => [item.canonicalId, item]));
  const galleries = GALLERIES.map((gallery) => ({
    id: gallery.id,
    title: gallery.title,
    items: placements.filter((placement) => placement.galleryId === gallery.id).map((placement) => {
      const item = owned.get(placement.canonicalId);
      if (!item || item.kind !== "curio" || item.game !== "ASTRIX" || item.category !== gallery.category) return null;
      return {
        id: item.id,
        name: item.name,
        description: typeof item.description === "string" ? item.description.slice(0, 1200) : "",
        pedestalIndex: placement.pedestalIndex
      };
    }).filter(Boolean)
  }));
  if (galleries.some((gallery) => gallery.items.some((item) => item === null))) return null;
  return {
    schemaVersion: 1,
    source: "astrix-museum-public-view",
    title: "ASTRIX Curio Museum",
    createdAt,
    expiresAt,
    galleries
  };
}
async function handleSnapshot(request, env, dependencies) {
  if (request.method.toUpperCase() !== "GET") return methodNotAllowed("GET");
  if (!museumBridgeConfigured(env)) return json({ error: "ASTRIX Museum bridge is not configured.", code: "MUSEUM_BRIDGE_NOT_CONFIGURED" }, 503);
  const auth = await authenticate(request, env, dependencies);
  if (auth.error) return auth.error;
  const sql = resolveDatabase(env, dependencies);
  try {
    const identity = await resolveDiscordUserId(sql, auth.user.sub);
    if (identity.error) return identity.error;
    const result = await fetchSignedSnapshot(env, identity.discordUserId, dependencies);
    return result.error ?? json(result.snapshot);
  } catch {
    return json({ error: "ASTRIX Museum ownership could not be loaded.", code: "MUSEUM_BRIDGE_UNAVAILABLE" }, 503);
  }
}
async function handleCreateShare(request, env, dependencies) {
  if (request.method.toUpperCase() !== "POST") return methodNotAllowed("POST");
  if (!museumBridgeConfigured(env)) return json({ error: "ASTRIX Museum bridge is not configured.", code: "MUSEUM_BRIDGE_NOT_CONFIGURED" }, 503);
  const auth = await authenticate(request, env, dependencies);
  if (auth.error) return auth.error;
  const body = await readBoundedJson(request);
  if (body.error) return body.error;
  const placements = validatePlacements(body.value.placements);
  if (!placements || body.value.title !== undefined || Object.keys(body.value).some((key) => key !== "placements")) {
    return json({ error: "Museum share placements are invalid.", code: "INVALID_MUSEUM_PLACEMENTS" }, 400);
  }
  const sql = resolveDatabase(env, dependencies);
  try {
    const identity = await resolveDiscordUserId(sql, auth.user.sub);
    if (identity.error) return identity.error;
    const result = await fetchSignedSnapshot(env, identity.discordUserId, dependencies);
    if (result.error) return result.error;
    const snapshot = result.snapshot;
    const owned = new Map(snapshot.ownedItems.map((item) => [item.canonicalId, item]));
    for (const placement of placements) {
      const item = owned.get(placement.canonicalId);
      const gallery = GALLERY_BY_ID.get(placement.galleryId);
      if (!item || item.kind !== "curio" || item.game !== "ASTRIX" || item.category !== gallery.category) {
        return json({ error: "Only currently owned Curios can be shared in their matching gallery.", code: "MUSEUM_OWNERSHIP_CHANGED" }, 409);
      }
    }
    const token = randomToken();
    const tokenHash = await sha256Hex(token);
    const shareId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + MAX_SHARE_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const publicSnapshot = buildPublicMuseum(snapshot, placements, createdAt, expiresAt);
    if (!publicSnapshot) return json({ error: "Museum exhibits no longer match the current collection.", code: "MUSEUM_OWNERSHIP_CHANGED" }, 409);
    const rows = await run(sql,
      "WITH owner_lock AS MATERIALIZED (" +
      "SELECT pg_advisory_xact_lock(hashtextextended(?::text, 0))" +
      "), active_shares AS MATERIALIZED (" +
      "SELECT count(*) AS active_count FROM public.pocket_museum_public_shares, owner_lock " +
      "WHERE owner_id = ? AND revoked_at IS NULL AND expires_at > clock_timestamp()" +
      ") INSERT INTO public.pocket_museum_public_shares (share_id, owner_id, token_hash, snapshot, expires_at) " +
      "SELECT ?::uuid, ?, ?, ?::jsonb, ?::timestamptz FROM active_shares " +
      "WHERE active_count < ? RETURNING share_id, created_at, expires_at",
      [auth.user.sub, auth.user.sub, shareId, auth.user.sub, tokenHash, JSON.stringify(publicSnapshot), expiresAt, MAX_ACTIVE_SHARES]);
    if (!rows[0]) return json({ error: "You already have the maximum number of active Museum visitor links.", code: "MUSEUM_SHARE_LIMIT" }, 409);
    return json({
      ok: true,
      shareId: rows[0].share_id,
      token,
      createdAt: rows[0].created_at,
      expiresAt: rows[0].expires_at,
      maxActiveShares: MAX_ACTIVE_SHARES
    }, 201);
  } catch {
    return json({ error: "A public Museum link could not be created.", code: "MUSEUM_SHARE_UNAVAILABLE" }, 503);
  }
}
async function handleListShares(request, env, dependencies) {
  if (request.method.toUpperCase() !== "GET") return methodNotAllowed("GET");
  const auth = await authenticate(request, env, dependencies);
  if (auth.error) return auth.error;
  try {
    const sql = resolveDatabase(env, dependencies);
    const rows = await run(sql,
      "SELECT share_id, created_at, expires_at, revoked_at " +
      "FROM public.pocket_museum_public_shares WHERE owner_id = ? " +
      "ORDER BY created_at DESC LIMIT 10",
      [auth.user.sub]);
    return json({
      shares: rows.map((row) => ({
        shareId: row.share_id,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        revokedAt: row.revoked_at
      }))
    });
  } catch {
    return json({ error: "Museum visitor links could not be loaded.", code: "MUSEUM_SHARE_UNAVAILABLE" }, 503);
  }
}
async function handleRevokeShare(request, env, dependencies, shareId) {
  if (request.method.toUpperCase() !== "DELETE") return methodNotAllowed("DELETE");
  if (!UUID_PATTERN.test(shareId)) return json({ error: "Museum share ID is invalid.", code: "INVALID_SHARE_ID" }, 400);
  const auth = await authenticate(request, env, dependencies);
  if (auth.error) return auth.error;
  try {
    const sql = resolveDatabase(env, dependencies);
    const rows = await run(sql,
      "UPDATE public.pocket_museum_public_shares SET revoked_at = clock_timestamp() " +
      "WHERE share_id = ?::uuid AND owner_id = ? AND revoked_at IS NULL " +
      "RETURNING share_id, revoked_at",
      [shareId, auth.user.sub]);
    if (!rows[0]) return json({ error: "Museum visitor link was not found or is already revoked.", code: "MUSEUM_SHARE_NOT_FOUND" }, 404);
    return json({ ok: true, shareId: rows[0].share_id, revokedAt: rows[0].revoked_at });
  } catch {
    return json({ error: "Museum visitor link could not be revoked.", code: "MUSEUM_SHARE_UNAVAILABLE" }, 503);
  }
}
async function handleRevokeAllShares(request, env, dependencies) {
  if (request.method.toUpperCase() !== "POST") return methodNotAllowed("POST");
  const auth = await authenticate(request, env, dependencies);
  if (auth.error) return auth.error;
  try {
    const sql = resolveDatabase(env, dependencies);
    const rows = await run(sql,
      "UPDATE public.pocket_museum_public_shares SET revoked_at = clock_timestamp() " +
      "WHERE owner_id = ? AND revoked_at IS NULL RETURNING share_id",
      [auth.user.sub]);
    return json({ ok: true, revokedCount: rows.length });
  } catch {
    return json({ error: "Museum visitor links could not be revoked.", code: "MUSEUM_SHARE_UNAVAILABLE" }, 503);
  }
}
async function handleVisitorShare(request, env, dependencies) {
  if (request.method.toUpperCase() !== "GET") return methodNotAllowed("GET");
  // Visitor credentials never belong in URL paths or query strings, which may
  // be copied into proxy/access logs. Read the opaque share token from a
  // dedicated Bearer header instead of accepting the Managed Auth JWT.
  const authorization = request.headers.get("authorization") ?? "";
  const separator = authorization.indexOf(" ");
  const scheme = separator >= 0 ? authorization.slice(0, separator).toLowerCase() : "";
  const token = scheme === "bearer" && separator >= 0
    ? authorization.slice(separator + 1).trim()
    : "";
  if (!TOKEN_PATTERN.test(token)) return json({ error: "Museum visitor link is invalid or expired.", code: "MUSEUM_SHARE_NOT_FOUND" }, 404);
  if (!env.DATABASE_URL) return json({ error: "Museum visitor service is unavailable.", code: "MUSEUM_SHARE_UNAVAILABLE" }, 503);
  try {
    const sql = resolveDatabase(env, dependencies);
    const tokenHash = await sha256Hex(token);
    const rows = await run(sql,
      "SELECT snapshot, expires_at FROM public.pocket_museum_public_shares " +
      "WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > clock_timestamp() LIMIT 1",
      [tokenHash]);
    if (!rows[0] || !isRecord(rows[0].snapshot)) {
      return json({ error: "Museum visitor link is invalid or expired.", code: "MUSEUM_SHARE_NOT_FOUND" }, 404);
    }
    return json(rows[0].snapshot);
  } catch {
    return json({ error: "Museum visitor service is unavailable.", code: "MUSEUM_SHARE_UNAVAILABLE" }, 503);
  }
}
function methodNotAllowed(allow) {
  return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
    status: 405,
    headers: { "content-type": "application/json", "cache-control": "no-store", allow }
  });
}
export async function handleAstrixMuseumApi(request, env, dependencies = {}) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/api/pocket-worlds/museum/visitor") return handleVisitorShare(request, env, dependencies);
  if (path === "/api/pocket-worlds/museum/snapshot") return handleSnapshot(request, env, dependencies);
  if (path === "/api/pocket-worlds/museum/share") return handleCreateShare(request, env, dependencies);
  if (path === "/api/pocket-worlds/museum/shares") return handleListShares(request, env, dependencies);
  if (path === "/api/pocket-worlds/museum/shares/revoke-all") return handleRevokeAllShares(request, env, dependencies);
  const revoke = path.match(/^\/api\/pocket-worlds\/museum\/shares\/([0-9a-f-]{36})$/i);
  if (revoke) return handleRevokeShare(request, env, dependencies, revoke[1]);
  return json({ error: "Not found.", code: "NOT_FOUND" }, 404);
}
