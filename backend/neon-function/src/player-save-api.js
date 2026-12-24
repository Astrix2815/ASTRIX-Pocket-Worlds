import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

export const MAX_PLAYER_SAVE_BYTES = 512 * 1024;
export const MAX_PLAYER_SAVE_REQUEST_BYTES = MAX_PLAYER_SAVE_BYTES + 4096;
export const MAX_PLAYER_SAVE_HARVESTS = 512;
export const MAX_PLAYER_SAVE_INVENTORY_SLOTS = 24;
export const MAX_PLAYER_SAVE_STACK = 99;

const INVENTORY_ITEM_IDS = new Set([
  "wood", "leaf", "petal", "seed", "thread", "glass_bead"
]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function validatePlayerSaveDocument(value) {
  if (!isPlainObject(value)) return { ok: false, message: "Player save must be a JSON object." };
  if (value.schemaVersion !== 2 && value.schemaVersion !== 3 && value.schemaVersion !== 4) {
    return { ok: false, message: "Player save schema version is not supported." };
  }
  if (typeof value.updatedAt !== "string" || !Number.isFinite(Date.parse(value.updatedAt))) {
    return { ok: false, message: "Player save timestamp is invalid." };
  }
  for (const field of ["profile", "friendAdventure", "storybook", "npcChat"]) {
    if (!isPlainObject(value[field])) {
      return { ok: false, message: "Player save is missing a valid " + field + " section." };
    }
  }

  if (value.schemaVersion >= 3) {
    const inventory = value.inventory;
    if (!isPlainObject(inventory) || inventory.schemaVersion !== 1 ||
        !isPlainObject(inventory.items) || !Array.isArray(inventory.harvestedNodes) ||
        inventory.harvestedNodes.length > MAX_PLAYER_SAVE_HARVESTS) {
      return { ok: false, message: "Player inventory is invalid." };
    }
    const entries = Object.entries(inventory.items);
    if (entries.length > INVENTORY_ITEM_IDS.size ||
        !entries.every(([itemId, quantity]) =>
          INVENTORY_ITEM_IDS.has(itemId) && Number.isInteger(quantity) &&
          quantity >= 1 && quantity <= MAX_PLAYER_SAVE_INVENTORY_SLOTS * MAX_PLAYER_SAVE_STACK)) {
      return { ok: false, message: "Player inventory items are invalid." };
    }
    const usedSlots = entries.reduce((total, [, quantity]) =>
      total + Math.ceil(quantity / MAX_PLAYER_SAVE_STACK), 0);
    if (usedSlots > MAX_PLAYER_SAVE_INVENTORY_SLOTS) {
      return { ok: false, message: "Player inventory exceeds its 24 stack slots." };
    }
    const harvestedNodes = inventory.harvestedNodes;
    if (!harvestedNodes.every((node) =>
      typeof node === "string" && node.length >= 1 && node.length <= 180) ||
      new Set(harvestedNodes).size !== harvestedNodes.length) {
      return { ok: false, message: "Player inventory harvest history is invalid." };
    }
  }

  if (value.schemaVersion === 4) {
    const estate = value.estate;
    const validPlotIds = new Set(["lot-northwest", "lot-northeast", "lot-southwest", "lot-southeast"]);
    const validHouseStyles = new Set(["cottage", "townhouse", "observatory", "forest-cabin", "garden-house"]);
    if (!isPlainObject(estate) || estate.schemaVersion !== 1 ||
        !Number.isSafeInteger(estate.coins) || estate.coins < 0 || estate.coins > 2_000_000_000 ||
        !Array.isArray(estate.ownedPlots) || estate.ownedPlots.length > validPlotIds.size ||
        !estate.ownedPlots.every((id) => typeof id === "string" && validPlotIds.has(id)) ||
        new Set(estate.ownedPlots).size !== estate.ownedPlots.length ||
        !Array.isArray(estate.buildings) || estate.buildings.length > validPlotIds.size) {
      return { ok: false, message: "Player estate is invalid." };
    }
    const builtPlots = new Set();
    for (const building of estate.buildings) {
      if (!isPlainObject(building) || typeof building.plotId !== "string" ||
          !estate.ownedPlots.includes(building.plotId) || builtPlots.has(building.plotId) ||
          !validHouseStyles.has(building.style) ||
          typeof building.builtAt !== "string" || !Number.isFinite(Date.parse(building.builtAt))) {
        return { ok: false, message: "Player estate buildings are invalid." };
      }
      builtPlots.add(building.plotId);
    }
  }

  let serialized;
  try { serialized = JSON.stringify(value); }
  catch { return { ok: false, message: "Player save is not valid JSON." }; }
  if (typeof serialized !== "string" ||
      new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_SAVE_BYTES) {
    return { ok: false, message: "Player save exceeds the 512 KiB limit." };
  }
  return { ok: true, serialized };
}

async function readBoundedJson(request) {
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return { error: "Content-Type must be application/json.", status: 415, code: "UNSUPPORTED_MEDIA_TYPE" };
  }
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isSafeInteger(length) || length < 0) {
      return { error: "Content-Length is invalid.", status: 400, code: "INVALID_CONTENT_LENGTH" };
    }
    if (length > MAX_PLAYER_SAVE_REQUEST_BYTES) {
      return { error: "Player save request exceeds the size limit.", status: 413, code: "SAVE_TOO_LARGE" };
    }
  }
  if (!request.body) {
    return { error: "A player save request body is required.", status: 400, code: "INVALID_JSON" };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PLAYER_SAVE_REQUEST_BYTES) {
        try { await reader.cancel(); } catch { /* The request stream may already be closed. */ }
        return { error: "Player save request exceeds the size limit.", status: 413, code: "SAVE_TOO_LARGE" };
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch { /* The request stream may already be closed. */ }
    return { error: "Player save request could not be read.", status: 400, code: "INVALID_JSON" };
  } finally {
    try { reader.releaseLock(); } catch { /* The request stream may already be closed. */ }
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { body: JSON.parse(text) };
  } catch {
    return { error: "Player save request contains invalid UTF-8 or JSON.", status: 400, code: "INVALID_JSON" };
  }
}

function saveVersion(row) {
  return {
    version: Number(row.version),
    updatedAt: row.updated_at
  };
}

export async function handlePlayerSaveApi(request, env, dependencies = {}) {
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL)) {
    return json({ error: "Cloud player saves are not configured.", code: "PLAYER_SAVE_NOT_CONFIGURED" }, 503);
  }

  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return json({ error: "Sign in is required.", code: "AUTH_REQUIRED" }, 401);

  let user;
  try {
    const verifyToken = dependencies.verifyToken ?? verifyManagedAuthToken;
    user = await verifyToken(match[1], env);
  } catch {
    user = null;
  }
  if (!user || typeof user.sub !== "string" || user.sub.length < 1 || user.sub.length > 200) {
    return json({ error: "Your session is invalid or expired. Please sign in again.", code: "INVALID_SESSION" }, 401);
  }

  const url = new URL(request.url);
  if (url.pathname !== "/api/player-save") {
    return json({ error: "Not found." }, 404);
  }
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "PUT") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET, PUT" }
    });
  }

  const createSql = dependencies.createSql ?? neon;
  const rawSql = createSql(env.DATABASE_URL);
  const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);

  try {
    if (method === "GET") {
      const rows = await run(sql,
        "SELECT document, version, updated_at FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
        [user.sub]);
      if (!rows[0]) return json({ save: null, version: 0, updatedAt: null });
      return json({
        save: rows[0].document,
        ...saveVersion(rows[0])
      });
    }

    const parsed = await readBoundedJson(request);
    if (parsed.error) return json({
      error: parsed.error,
      code: parsed.code
    }, parsed.status);
    const body = parsed.body;
    if (!isPlainObject(body) || !Number.isSafeInteger(body.expectedVersion) ||
        body.expectedVersion < 0 || body.expectedVersion > 2_147_483_646) {
      return json({
        error: "expectedVersion must be a non-negative safe integer.",
        code: "INVALID_VERSION"
      }, 400);
    }
    const validated = validatePlayerSaveDocument(body.document);
    if (!validated.ok) return json({
      error: validated.message,
      code: "INVALID_PLAYER_SAVE"
    }, 400);

    // Serialize writes per verified account and compare the caller's version
    // inside the same transaction. A stale device receives 409 instead of
    // replacing progress written by another device.
    // A first save uses the unique owner key to serialize competing inserts.
    // Later saves update only an existing matching version, so a deleted or
    // stale remote save can never be silently recreated by an older device.
    const rows = body.expectedVersion === 0
      ? await run(sql,
        "INSERT INTO pocket_player_saves (owner_id, document, version) " +
        "VALUES (?, ?::jsonb, 1) " +
        "ON CONFLICT (owner_id) DO NOTHING " +
        "RETURNING version, updated_at",
        [user.sub, validated.serialized])
      : await run(sql,
        "UPDATE pocket_player_saves SET document = ?::jsonb, " +
        "version = version + 1, " +
        "updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') " +
        "WHERE owner_id = ? AND version = ? " +
        "RETURNING version, updated_at",
        [validated.serialized, user.sub, body.expectedVersion]);
    if (rows[0]) {
      return json({
        ok: true,
        ...saveVersion(rows[0])
      }, body.expectedVersion === 0 ? 201 : 200);
    }

    const currentRows = await run(sql,
      "SELECT version, updated_at FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [user.sub]);
    return json({
      error: "A newer player save already exists. Load it before saving again.",
      code: "VERSION_CONFLICT",
      currentVersion: currentRows[0] ? Number(currentRows[0].version) : 0
    }, 409);
  } catch {
    return json({
      error: "Could not read or write the cloud player save. Please try again.",
      code: "PLAYER_SAVE_API_UNAVAILABLE"
    }, 503);
  }
}
