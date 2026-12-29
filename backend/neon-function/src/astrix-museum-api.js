import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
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

function isIsoDate(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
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


const PUBLIC_MUSEUM_GALLERIES = Object.freeze([
  { id: "starbound-atlas", title: "The Starbound Atlas", category: "The Starbound Atlas", capacity: 5 },
  { id: "chronicles-beyond-time", title: "Chronicles Beyond Time", category: "Chronicles Beyond Time", capacity: 5 },
  { id: "relics-of-the-abyss", title: "Relics of the Abyss", category: "Relics of the Abyss", capacity: 5 },
  { id: "echoes-of-eternity", title: "Echoes of Eternity", category: "Echoes of Eternity", capacity: 5 },
  { id: "genesis-remnants", title: "Genesis Remnants", category: "Genesis Remnants", capacity: 5 },
  { id: "heirlooms-of-the-firmament", title: "Heirlooms of the Firmament", category: "Heirlooms of the Firmament", capacity: 5 }
]);

function museumShareError(message, status, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function randomShareToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

async function hashShareToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

function museumLayoutFromSave(document, accountLinkId) {
  if (!isRecord(document) || document.schemaVersion !== 8 ||
      !isRecord(document.worldSystems) ||
      !Array.isArray(document.worldSystems.museumGalleryLayouts) ||
      document.worldSystems.museumGalleryLayouts.length > 8) return null;
  const layout = document.worldSystems.museumGalleryLayouts.find((entry) =>
    isRecord(entry) && entry.accountLinkId === accountLinkId);
  if (!isRecord(layout) || layout.schemaVersion !== 1 ||
      layout.source !== "astrix-bot-museum" ||
      !isIsoDate(layout.updatedAt) ||
      !Array.isArray(layout.placements) ||
      layout.placements.length > 30) return null;
  const galleryIds = new Set(PUBLIC_MUSEUM_GALLERIES.map((entry) => entry.id));
  const items = new Set();
  const slots = new Set();
  const placements = [];
  for (const placement of layout.placements) {
    if (!isRecord(placement) ||
        typeof placement.canonicalId !== "string" ||
        !/^ASTRIX:CUR-\d{3}$/.test(placement.canonicalId) ||
        typeof placement.galleryId !== "string" || !galleryIds.has(placement.galleryId) ||
        !Number.isInteger(placement.pedestalIndex) || placement.pedestalIndex < 0 || placement.pedestalIndex >= 5 ||
        !isIsoDate(placement.placedAt) ||
        placement.snapshotId !== layout.snapshotId) return null;
    const slot = placement.galleryId + ":" + placement.pedestalIndex;
    if (items.has(placement.canonicalId) || slots.has(slot)) return null;
    items.add(placement.canonicalId);
    slots.add(slot);
    placements.push({
      canonicalId: placement.canonicalId,
      galleryId: placement.galleryId,
      pedestalIndex: placement.pedestalIndex,
      placedAt: placement.placedAt
    });
  }
  return {
    accountLinkId: layout.accountLinkId,
    snapshotId: layout.snapshotId,
    updatedAt: layout.updatedAt,
    placements
  };
}

async function loadSignedMuseumSnapshotForOwner(sql, ownerId, env, dependencies) {
  if (!env.DATABASE_URL || typeof env.POCKET_WORLDS_BRIDGE_TOKEN !== "string" ||
      env.POCKET_WORLDS_BRIDGE_TOKEN.length < 32 || !bridgeUrl(env)) {
    throw museumShareError("ASTRIX Museum sharing is not configured.", 503, "MUSEUM_BRIDGE_NOT_CONFIGURED");
  }
  const accounts = await run(sql,
    'SELECT "accountId" AS discord_user_id FROM neon_auth.account ' +
    'WHERE "userId" = ?::uuid AND "providerId" = ? LIMIT 2',
    [ownerId, "discord"]);
  if (!accounts.length) {
    throw museumShareError("Link your ASTRIX Discord account before sharing the Museum.", 409, "DISCORD_ACCOUNT_REQUIRED");
  }
  if (accounts.length !== 1 || typeof accounts[0].discord_user_id !== "string" ||
      !DISCORD_ID_PATTERN.test(accounts[0].discord_user_id)) {
    throw museumShareError("The linked Discord identity is ambiguous or invalid.", 409, "DISCORD_ACCOUNT_INVALID");
  }
  let upstream;
  try {
    const fetcher = dependencies.fetcher ?? fetch;
    upstream = await fetcher(bridgeUrl(env), {
      method: "GET",
      headers: {
        accept: "application/json",
        authorization: "Bearer " + env.POCKET_WORLDS_BRIDGE_TOKEN,
        "X-ASTRIX-Discord-User": accounts[0].discord_user_id
      },
      redirect: "error",
      signal: AbortSignal.timeout(7000)
    });
  } catch {
    throw museumShareError("ASTRIX Museum is temporarily unavailable.", 503, "MUSEUM_BRIDGE_UNAVAILABLE");
  }
  const parsed = await readBoundedResponse(upstream);
  if (parsed.error) throw museumShareError("ASTRIX Museum could not return a valid snapshot.", parsed.status, "MUSEUM_BRIDGE_UPSTREAM_ERROR");
  if (!await verifyAstrixMuseumSnapshot(parsed.body, env.POCKET_WORLDS_BRIDGE_TOKEN)) {
    throw museumShareError("ASTRIX Museum snapshot signature is invalid.", 502, "MUSEUM_BRIDGE_INVALID_SIGNATURE");
  }
  return parsed.body;
}

function createPublicMuseumView(snapshot, layout) {
  const owned = new Map(snapshot.ownedItems
    .filter((item) => item.kind === "curio" && item.game === "ASTRIX")
    .map((item) => [item.canonicalId, item]));
  const galleries = PUBLIC_MUSEUM_GALLERIES.map((gallery) => ({
    id: gallery.id,
    title: gallery.title,
    capacity: gallery.capacity,
    exhibits: layout.placements
      .filter((placement) => placement.galleryId === gallery.id)
      .flatMap((placement) => {
        const item = owned.get(placement.canonicalId);
        if (!item || item.category !== gallery.category) return [];
        return [{
          id: item.id,
          canonicalId: item.canonicalId,
          name: item.name,
          description: item.description ?? "",
          pedestalIndex: placement.pedestalIndex
        }];
      })
      .sort((left, right) => left.pedestalIndex - right.pedestalIndex)
  }));
  return {
    schemaVersion: 1,
    title: "ASTRIX Curio Museum",
    source: "astrix-bot-museum",
    generatedAt: snapshot.generatedAt,
    galleries
  };
}

async function handleMuseumShareMutation(request, env, dependencies) {
  const authenticated = await authenticate(request, env, dependencies);
  if (authenticated.error) return authenticated.error;
  const sql = resolveDatabase(env, dependencies);
  const userId = authenticated.user.sub;
  if (request.method.toUpperCase() === "DELETE") {
    try {
      await run(sql,
        "DELETE FROM public.pocket_museum_public_shares WHERE owner_id = ?",
        [userId]);
      return json({ ok: true, revoked: true });
    } catch {
      return json({ error: "Museum share could not be revoked.", code: "MUSEUM_SHARE_REVOKE_FAILED" }, 503);
    }
  }
  if (request.method.toUpperCase() !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "POST, DELETE" }
    });
  }
  try {
    const snapshot = await loadSignedMuseumSnapshotForOwner(sql, userId, env, dependencies);
    const saved = await run(sql,
      "SELECT document FROM public.pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [userId]);
    if (!saved.length) {
      throw museumShareError("Sync your Player Save to the cloud before creating a public Museum link.", 409, "MUSEUM_CLOUD_SAVE_REQUIRED");
    }
    const layout = museumLayoutFromSave(saved[0].document, snapshot.accountLinkId);
    if (!layout) {
      throw museumShareError("Sync the linked ASTRIX Museum layout to Player Save cloud storage before sharing.", 409, "MUSEUM_LAYOUT_NOT_SYNCED");
    }
    const token = randomShareToken();
    const tokenHash = await hashShareToken(token);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await run(sql,
      "INSERT INTO public.pocket_museum_public_shares " +
      "(owner_id, token_hash, account_link_id, created_at, expires_at, revoked_at) " +
      "VALUES (?, ?, ?, now(), ?::timestamptz, NULL) " +
      "ON CONFLICT (owner_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, " +
      "account_link_id = EXCLUDED.account_link_id, created_at = now(), " +
      "expires_at = EXCLUDED.expires_at, revoked_at = NULL",
      [userId, tokenHash, snapshot.accountLinkId, expiresAt]);
    return json({ ok: true, shareToken: token, expiresAt });
  } catch (error) {
    return json({
      error: error instanceof Error ? error.message : "Museum share could not be created.",
      code: error?.code ?? "MUSEUM_SHARE_CREATE_FAILED"
    }, Number.isInteger(error?.status) ? error.status : 503);
  }
}

async function handlePublicMuseumView(request, token, env, dependencies) {
  if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "Museum share was not found.", code: "MUSEUM_SHARE_NOT_FOUND" }, 404);
  if (!env.DATABASE_URL) return json({ error: "Museum visitor view is not configured.", code: "MUSEUM_SHARE_NOT_CONFIGURED" }, 503);
  const sql = resolveDatabase(env, dependencies);
  try {
    const tokenHash = await hashShareToken(token);
    const shares = await run(sql,
      "SELECT owner_id, account_link_id FROM public.pocket_museum_public_shares " +
      "WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > now() LIMIT 1",
      [tokenHash]);
    if (!shares.length) return json({ error: "Museum share was not found or has expired.", code: "MUSEUM_SHARE_NOT_FOUND" }, 404);
    const saved = await run(sql,
      "SELECT document FROM public.pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [shares[0].owner_id]);
    if (!saved.length) return json({ error: "Museum share was revoked.", code: "MUSEUM_SHARE_NOT_FOUND" }, 404);
    const layout = museumLayoutFromSave(saved[0].document, shares[0].account_link_id);
    if (!layout) return json({ error: "Museum display is unavailable.", code: "MUSEUM_LAYOUT_UNAVAILABLE" }, 409);
    const snapshot = await loadSignedMuseumSnapshotForOwner(sql, shares[0].owner_id, env, dependencies);
    if (snapshot.accountLinkId !== shares[0].account_link_id) {
      return json({ error: "Museum share is no longer linked to this ASTRIX account.", code: "MUSEUM_SHARE_UNLINKED" }, 404);
    }
    return json(createPublicMuseumView(snapshot, layout));
  } catch (error) {
    return json({
      error: error instanceof Error ? error.message : "Museum visitor view is unavailable.",
      code: error?.code ?? "MUSEUM_PUBLIC_VIEW_FAILED"
    }, Number.isInteger(error?.status) ? error.status : 503);
  }
}

export async function handleAstrixMuseumShareApi(request, env, dependencies = {}) {
  const url = new URL(request.url);
  if (url.pathname === "/api/pocket-worlds/museum/share") {
    return handleMuseumShareMutation(request, env, dependencies);
  }
  const publicMatch = url.pathname.match(/^\/api\/pocket-worlds\/museum\/public\/([a-f0-9]{64})$/);
  if (publicMatch) {
    if (request.method.toUpperCase() !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
        status: 405,
        headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET" }
      });
    }
    return handlePublicMuseumView(request, publicMatch[1], env, dependencies);
  }
  return json({ error: "Not found.", code: "NOT_FOUND" }, 404);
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
      'WHERE "userId" = ?::uuid AND "providerId" = ? LIMIT 2',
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
