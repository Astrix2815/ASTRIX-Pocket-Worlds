import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";
import { createNeonObjectStorage } from "./neon-object-storage.js";

export const MAX_PLAYER_ASSET_BYTES = 8 * 1024 * 1024;
export const MAX_PLAYER_ASSETS_PER_USER = 20;
export const MAX_PLAYER_ASSET_STORAGE_BYTES = 64 * 1024 * 1024;
const ASSET_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

function parseImageDimensions(bytes, contentType) {
  const length = bytes.byteLength;
  const u8 = (index) => bytes[index] ?? 0;
  const u16be = (index) => (u8(index) << 8) | u8(index + 1);
  const u16le = (index) => u8(index) | (u8(index + 1) << 8);
  const u24le = (index) => u8(index) | (u8(index + 1) << 8) | (u8(index + 2) << 16);
  const u32be = (index) => (
    (u8(index) * 0x1000000) + (u8(index + 1) << 16) +
    (u8(index + 2) << 8) + u8(index + 3)
  );
  const u32le = (index) => (
    u8(index) + (u8(index + 1) << 8) +
    (u8(index + 2) << 16) + (u8(index + 3) * 0x1000000)
  );

  if (contentType === "image/png") {
    if (length < 24 ||
        u8(0) !== 0x89 || u8(1) !== 0x50 || u8(2) !== 0x4e || u8(3) !== 0x47 ||
        u8(4) !== 0x0d || u8(5) !== 0x0a || u8(6) !== 0x1a || u8(7) !== 0x0a ||
        String.fromCharCode(...bytes.subarray(12, 16)) !== "IHDR") return null;
    return { width: u32be(16), height: u32be(20) };
  }

  if (contentType === "image/jpeg") {
    if (length < 4 || u8(0) !== 0xff || u8(1) !== 0xd8) return null;
    const sofMarkers = new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
    let offset = 2;
    while (offset + 4 <= length) {
      if (u8(offset) !== 0xff) { offset += 1; continue; }
      while (offset < length && u8(offset) === 0xff) offset += 1;
      const marker = u8(offset);
      offset += 1;
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > length) return null;
      const segmentLength = u16be(offset);
      if (segmentLength < 2 || offset + segmentLength > length) return null;
      if (sofMarkers.has(marker)) {
        if (segmentLength < 7) return null;
        return { height: u16be(offset + 3), width: u16be(offset + 5) };
      }
      offset += segmentLength;
    }
    return null;
  }

  if (contentType === "image/webp") {
    if (length < 25 ||
        String.fromCharCode(...bytes.subarray(0, 4)) !== "RIFF" ||
        String.fromCharCode(...bytes.subarray(8, 12)) !== "WEBP") return null;
    const chunkType = String.fromCharCode(...bytes.subarray(12, 16));
    const chunkLength = u32le(16);
    if (chunkLength + 20 > length) return null;
    if (chunkType === "VP8X" && chunkLength >= 10) {
      return { width: 1 + u24le(24), height: 1 + u24le(27) };
    }
    if (chunkType === "VP8L" && chunkLength >= 5 && u8(20) === 0x2f) {
      const width = 1 + ((u8(22) & 0x3f) << 8) + u8(21);
      const height = 1 + ((u8(24) & 0x0f) << 10) + (u8(23) << 2) + ((u8(22) & 0xc0) >> 6);
      return { width, height };
    }
    if (chunkType === "VP8 " && chunkLength >= 10 &&
        u8(23) === 0x9d && u8(24) === 0x01 && u8(25) === 0x2a) {
      return { width: u16le(26) & 0x3fff, height: u16le(28) & 0x3fff };
    }
  }
  return null;
}

async function readBoundedBody(request) {
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isSafeInteger(length) || length < 0) return { error: "Content-Length is invalid." };
    if (length > MAX_PLAYER_ASSET_BYTES) return { error: "Image exceeds the 8 MB upload limit." };
  }
  if (!request.body) return { error: "Image body is required." };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PLAYER_ASSET_BYTES) {
        try { await reader.cancel(); } catch { /* Stream may already be closed. */ }
        return { error: "Image exceeds the 8 MB upload limit." };
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch { /* Stream may already be closed. */ }
    return { error: "Image upload stream could not be read." };
  } finally {
    try { reader.releaseLock(); } catch { /* Stream may already be closed. */ }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (bytes.byteLength === 0) return { error: "Image body is empty." };
  return { bytes };
}

function normalizeContentType(value) {
  const contentType = String(value ?? "").split(";")[0].trim().toLowerCase();
  return ["image/png", "image/jpeg", "image/webp"].includes(contentType) ? contentType : null;
}

function assetSummary(row) {
  return {
    id: row.id,
    contentType: row.content_type,
    byteSize: Number(row.byte_size),
    width: Number(row.width),
    height: Number(row.height),
    status: ["uploading", "pending", "ready", "deleting"].includes(row.status) ? row.status : "ready",
    createdAt: row.created_at
  };
}

export async function handlePlayerAssetsApi(request, env, dependencies = {}) {
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL)) {
    return json({ error: "Player asset storage is not configured.", code: "ASSET_STORAGE_NOT_CONFIGURED" }, 503);
  }

  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return json({ error: "Sign in is required.", code: "AUTH_REQUIRED" }, 401);
  const verifyToken = dependencies.verifyToken ?? verifyManagedAuthToken;
  const user = await verifyToken(match[1], env);
  if (!user || typeof user.sub !== "string" || !user.sub) {
    return json({ error: "Your session is invalid or expired.", code: "INVALID_SESSION" }, 401);
  }

  const createSql = dependencies.createSql ?? neon;
  const rawSql = createSql(env.DATABASE_URL);
  const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
  const url = new URL(request.url);
  const method = request.method.toUpperCase();

  try {
    let storage;
    try {
      storage = dependencies.storage ?? createNeonObjectStorage(env);
    } catch {
      return json({
        error: "Private player asset storage is not configured yet.",
        code: "ASSET_STORAGE_NOT_CONFIGURED"
      }, 503);
    }
    if (url.pathname === "/api/assets" && method === "GET") {
      const rows = await run(sql,
        "SELECT id, content_type, byte_size, width, height, created_at, status " +
        "FROM pocket_player_assets WHERE owner_id = ? AND status IN ('uploading', 'pending', 'ready', 'deleting') " +
        "ORDER BY created_at DESC LIMIT ?",
        [user.sub, MAX_PLAYER_ASSETS_PER_USER]);
      return json({ assets: rows.map(assetSummary) });
    }

    if (url.pathname === "/api/assets" && method === "POST") {
      const contentType = normalizeContentType(request.headers.get("content-type"));
      if (!contentType) return json({
        error: "Only PNG, JPEG and WebP images are accepted.",
        code: "UNSUPPORTED_MEDIA_TYPE"
      }, 415);
      const body = await readBoundedBody(request);
      if (body.error) return json({ error: body.error, code: "INVALID_UPLOAD" }, 400);
      const dimensions = parseImageDimensions(body.bytes, contentType);
      if (!dimensions || !Number.isInteger(dimensions.width) || !Number.isInteger(dimensions.height) ||
          dimensions.width < 1 || dimensions.height < 1 ||
          dimensions.width > 4096 || dimensions.height > 4096 ||
          dimensions.width * dimensions.height > 16_777_216) {
        return json({
          error: "Image signature or dimensions are invalid. Images are limited to 4096 px per edge and 16 megapixels.",
          code: "INVALID_IMAGE"
        }, 400);
      }

      const id = crypto.randomUUID();
      const objectKey = id;
      const rows = await run(sql,
        "WITH owner_lock AS MATERIALIZED (SELECT pg_advisory_xact_lock(hashtextextended(?::text, 0))), " +
        "usage AS MATERIALIZED (SELECT count(*)::int AS asset_count, " +
        "COALESCE(sum(byte_size), 0)::bigint AS total_bytes FROM pocket_player_assets, owner_lock " +
        "WHERE owner_id = ? AND status IN ('uploading', 'pending', 'ready', 'deleting')), " +
        "created AS (INSERT INTO pocket_player_assets " +
        "(id, owner_id, object_key, content_type, byte_size, width, height, status) " +
        "SELECT ?::uuid, ?, ?, ?, ?, ?, ?, 'uploading' FROM usage " +
        "WHERE asset_count < ? AND total_bytes + ? <= ? " +
        "RETURNING id, content_type, byte_size, width, height, created_at) " +
        "SELECT * FROM created",
        [user.sub, user.sub, id, user.sub, objectKey, contentType, body.bytes.byteLength,
          dimensions.width, dimensions.height, MAX_PLAYER_ASSETS_PER_USER,
          body.bytes.byteLength, MAX_PLAYER_ASSET_STORAGE_BYTES]);
      if (!rows[0]) return json({
        error: "Your cloud Character Library is full (20 images or 64 MB). Remove an old cloud image first.",
        code: "ASSET_QUOTA_REACHED",
        maxAssets: MAX_PLAYER_ASSETS_PER_USER,
        maxBytes: MAX_PLAYER_ASSET_STORAGE_BYTES
      }, 409);

      try {
        await storage.put(objectKey, body.bytes, contentType);
      } catch {
        // A storage timeout can happen after the object was actually committed.
        // Move the finished request to a recoverable state only after PUT has
        // settled. DELETE is blocked while status is still "uploading".
        try {
          await run(sql,
            "UPDATE pocket_player_assets SET status = 'pending' WHERE id = ?::uuid AND owner_id = ? AND status = 'uploading'",
            [id, user.sub]);
        } catch { /* Keep the upload lease; DELETE has a bounded stale-lease fallback. */ }
        return json({
          error: "Image upload could not be confirmed. The pending item remains in your cloud library so you can retry cleanup.",
          code: "ASSET_UPLOAD_PENDING",
          assetId: id
        }, 503);
      }

      try {
        const finalizedRows = await run(sql,
          "UPDATE pocket_player_assets SET status = 'ready' WHERE id = ?::uuid AND owner_id = ? AND status = 'uploading' " +
          "RETURNING id, content_type, byte_size, width, height, created_at, status",
          [id, user.sub]);
        if (!finalizedRows[0]) {
          try {
            await run(sql,
              "UPDATE pocket_player_assets SET status = 'pending' WHERE id = ?::uuid AND owner_id = ? AND status = 'uploading'",
              [id, user.sub]);
          } catch { /* Keep the upload lease; DELETE has a bounded stale-lease fallback. */ }
          return json({
            error: "Image upload succeeded but could not be finalized. Retry from your Character Library.",
            code: "ASSET_FINALIZE_PENDING",
            assetId: id
          }, 503);
        }
        return json({ asset: assetSummary(finalizedRows[0]) }, 201);
      } catch {
        // Keep the object discoverable for cleanup, and release the upload lease
        // when the database is available. If it is not, the stale-lease fallback
        // below prevents a permanently stuck owner record.
        try {
          await run(sql,
            "UPDATE pocket_player_assets SET status = 'pending' WHERE id = ?::uuid AND owner_id = ? AND status = 'uploading'",
            [id, user.sub]);
        } catch { /* Keep the upload lease; DELETE has a bounded stale-lease fallback. */ }
        return json({
          error: "Image upload succeeded but could not be finalized. Retry from your Character Library.",
          code: "ASSET_FINALIZE_PENDING",
          assetId: id
        }, 503);
      }
    }

    const matchId = url.pathname.match(/^\/api\/assets\/([^/]+)$/);
    if (!matchId) return json({ error: "Not found." }, 404);
    let id;
    try { id = decodeURIComponent(matchId[1]); } catch { return json({ error: "Invalid asset ID." }, 400); }
    if (!ASSET_ID_PATTERN.test(id)) return json({ error: "Invalid asset ID." }, 400);

    if (method === "GET") {
      const rows = await run(sql,
        "SELECT id, object_key, content_type, byte_size FROM pocket_player_assets " +
        "WHERE id = ?::uuid AND owner_id = ? AND status = 'ready' LIMIT 1",
        [id, user.sub]);
      if (!rows[0]) return json({ error: "Player image not found." }, 404);
      let bytes;
      try { bytes = await storage.get(rows[0].object_key); }
      catch { return json({ error: "Image download is temporarily unavailable.", code: "ASSET_DOWNLOAD_FAILED" }, 503); }
      return new Response(bytes, {
        status: 200,
        headers: {
          "content-type": rows[0].content_type,
          "content-length": String(bytes.byteLength),
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff"
        }
      });
    }

    if (method === "DELETE") {
      // Lock the row and transition atomically. An upload cannot be deleted while
      // its object PUT is still in flight, otherwise a late PUT could recreate an
      // object after the DELETE and leave it orphaned. A 20-minute lease exceeds
      // the Function's 15-minute time-to-first-byte limit, so a crashed request
      // can still be cleaned up by its owner.
      const rows = await run(sql,
        "WITH target AS MATERIALIZED (" +
        "SELECT id, object_key, status, created_at FROM pocket_player_assets " +
        "WHERE id = ?::uuid AND owner_id = ? LIMIT 1 FOR UPDATE" +
        "), marked AS (" +
        "UPDATE pocket_player_assets AS asset SET status = 'deleting' FROM target " +
        "WHERE asset.id = target.id AND (" +
        "target.status IN ('pending', 'ready', 'deleting') OR " +
        "(target.status = 'uploading' AND target.created_at <= now() - interval '20 minutes')" +
        ") RETURNING asset.object_key" +
        ") " +
        "SELECT object_key, 'deleting'::text AS status, true AS deletion_started FROM marked " +
        "UNION ALL " +
        "SELECT object_key, status, false AS deletion_started FROM target " +
        "WHERE NOT EXISTS (SELECT 1 FROM marked) LIMIT 1",
        [id, user.sub]);
      if (!rows[0]) return json({ error: "Player image not found.", code: "ASSET_NOT_FOUND" }, 404);
      if (!rows[0].deletion_started) {
        return json({
          error: "This image is still uploading. Refresh the cloud library and retry after the upload finishes.",
          code: "ASSET_UPLOAD_IN_PROGRESS",
          retryAfterSeconds: 1200
        }, 409);
      }
      try {
        await storage.delete(rows[0].object_key);
        await run(sql,
          "DELETE FROM pocket_player_assets WHERE id = ?::uuid AND owner_id = ?",
          [id, user.sub]);
      } catch {
        return json({ error: "Image deletion is pending. Retry the delete operation.", code: "ASSET_DELETE_PENDING" }, 503);
      }
      return json({ ok: true });
    }

    return json({ error: "Method not allowed." }, 405);
  } catch {
    return json({ error: "The player asset service encountered a database error.", code: "ASSET_DATABASE_ERROR" }, 503);
  }
}
