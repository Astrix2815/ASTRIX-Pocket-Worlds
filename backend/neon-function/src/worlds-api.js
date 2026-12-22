import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
const WORLD_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function run(sql, statement, values = [], deferExecution = false) {
  const template = statement.split("?");
  if (template.length !== values.length + 1) throw new Error("SQL placeholder mismatch.");

  // Rebuild a genuine tagged-template input. Neon's sql.query() overload
  // expects a SQL string and a values array, not TemplateStringsArray.
  Object.defineProperty(template, "raw", { value: [...template] });
  const query = sql(template, ...values);

  // Transaction batches need the unresolved Neon query object; regular
  // callers await this same query promise directly.
  return query;
}

export function withRestrictedRole(rawSql) {
  return {
    query: rawSql,
    execute: async (query) => {
      const results = await rawSql.transaction([
        rawSql`SET LOCAL ROLE pocket_worlds_api`,
        query
      ]);
      return results[1];
    },
    transaction: async (queries) => {
      const results = await rawSql.transaction([
        rawSql`SET LOCAL ROLE pocket_worlds_api`,
        ...queries
      ]);
      return results.slice(1);
    }
  };
}

export async function checkDatabaseReady(databaseUrl, createSql = neon) {
  if (!databaseUrl) throw new Error("Cloud database is not configured.");
  const rawSql = createSql(databaseUrl);
  const sql = withRestrictedRole(rawSql);
  const rows = await sql.execute(rawSql`SELECT 1 AS ready`);
  if (Number(rows?.[0]?.ready) !== 1) {
    throw new Error("Cloud database readiness query returned an unexpected result.");
  }
  return true;
}

export function validateWorldDocument(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, message: "World document must be a JSON object." };
  }
  let serialized;
  try { serialized = JSON.stringify(value); }
  catch { return { ok: false, message: "World document is not valid JSON." }; }
  if (typeof serialized !== "string" || new TextEncoder().encode(serialized).byteLength > MAX_DOCUMENT_BYTES) {
    return { ok: false, message: "World document exceeds the 5 MiB limit." };
  }
  return { ok: true, serialized };
}

export function normalizeWorldName(value) {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFKC").replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ").trim();
  return name.length >= 1 && name.length <= 64 ? name : null;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

async function readJson(request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_DOCUMENT_BYTES + 32_768) return { error: "Request body is too large." };
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_DOCUMENT_BYTES + 32_768) return { error: "Request body is too large." };
  try {
    const body = JSON.parse(raw);
    return body && typeof body === "object" && !Array.isArray(body)
      ? { body } : { error: "Request body must be a JSON object." };
  } catch {
    return { error: "Request body is not valid JSON." };
  }
}

function getWorldId(pathname) {
  const match = pathname.match(/^\/api\/worlds\/([^/]+)(?:\/(members|revisions|restore))?$/);
  if (!match) return null;
  let id;
  try { id = decodeURIComponent(match[1]); } catch { return null; }
  return WORLD_ID_PATTERN.test(id) ? { id, action: match[2] ?? null } : null;
}

async function getAccessibleWorld(sql, id, userId) {
  const rows = await run(sql,
    "SELECT w.id, w.owner_id, w.name, w.description, w.visibility, w.document, " +
    "w.version, w.created_at, w.updated_at, w.published_at, " +
    "CASE WHEN w.owner_id = ? THEN 'owner' ELSE wm.role END AS member_role " +
    "FROM pocket_worlds AS w LEFT JOIN pocket_world_members AS wm " +
    "ON wm.world_id = w.id AND wm.user_id = ? " +
    "WHERE w.id = ?::uuid AND w.deleted_at IS NULL " +
    "AND (w.owner_id = ? OR wm.user_id = ? OR w.visibility IN ('public', 'unlisted')) LIMIT 1",
    [userId, userId, id, userId, userId]);
  return rows[0] ?? null;
}

function worldSummary(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    description: row.description,
    visibility: row.visibility,
    version: row.version,
    role: row.member_role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at ?? null
  };
}

export async function handleWorldApi(request, env, dependencies = {}) {
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL)) {
    return json({ error: "Cloud persistence is not configured yet.", code: "CLOUD_NOT_CONFIGURED" }, 503);
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return json({ error: "Sign in is required.", code: "AUTH_REQUIRED" }, 401);
  const verifyToken = dependencies.verifyToken ?? verifyManagedAuthToken;
  const user = await verifyToken(tokenMatch[1], env);
  if (!user) return json({ error: "Your session is invalid or expired. Please sign in again.", code: "INVALID_SESSION" }, 401);

  const createSql = dependencies.createSql ?? neon;
  const rawSql = createSql(env.DATABASE_URL);
  const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
  const url = new URL(request.url);
  const method = request.method.toUpperCase();

  try {
    if (url.pathname === "/api/worlds" && method === "GET") {
      const rows = await run(sql,
        "SELECT w.id, w.owner_id, w.name, w.description, w.visibility, " +
        "w.version, w.created_at, w.updated_at, w.published_at, " +
        "CASE WHEN w.owner_id = ? THEN 'owner' ELSE wm.role END AS member_role " +
        "FROM pocket_worlds AS w LEFT JOIN pocket_world_members AS wm " +
        "ON wm.world_id = w.id AND wm.user_id = ? " +
        "WHERE w.deleted_at IS NULL AND (w.owner_id = ? OR wm.user_id = ?) " +
        "ORDER BY w.updated_at DESC LIMIT 100",
        [user.sub, user.sub, user.sub, user.sub]);
      return json({ worlds: rows.map(worldSummary) });
    }

    if (url.pathname === "/api/worlds/public" && method === "GET") {
      const rows = await run(sql,
        "SELECT id, name, description, updated_at, version FROM pocket_worlds " +
        "WHERE visibility = 'public' AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 50");
      return json({ worlds: rows });
    }

    if (url.pathname === "/api/worlds" && method === "POST") {
      const parsed = await readJson(request);
      if (parsed.error) return json({ error: parsed.error }, 400);
      const body = parsed.body;
      const name = normalizeWorldName(body.name);
      const document = validateWorldDocument(body.document);
      const description = typeof body.description === "string" ? body.description.slice(0, 1000) : "";
      const visibility = ["private", "unlisted", "public"].includes(body.visibility) ? body.visibility : "private";
      if (!name) return json({ error: "World name must contain 1–64 visible characters." }, 400);
      if (!document.ok) return json({ error: document.message }, 400);

      const id = crypto.randomUUID();
      const statements = await sql.transaction([
        run(sql,
          "INSERT INTO pocket_worlds (id, owner_id, name, description, visibility, document, version, published_at) " +
          "VALUES (?::uuid, ?, ?, ?, ?, ?::jsonb, 1, CASE WHEN ? = 'public' THEN now() ELSE NULL END) " +
          "RETURNING id, owner_id, name, description, visibility, version, created_at, updated_at, published_at",
          [id, user.sub, name, description, visibility, document.serialized, visibility], true),
        run(sql,
          "INSERT INTO pocket_world_revisions (world_id, version, document, created_by) VALUES (?::uuid, 1, ?::jsonb, ?)",
          [id, document.serialized, user.sub], true),
        run(sql,
          "INSERT INTO pocket_world_members (world_id, user_id, role, added_by) " +
          "VALUES (?::uuid, ?, 'owner', ?) ON CONFLICT (world_id, user_id) DO NOTHING",
          [id, user.sub, user.sub], true)
      ]);
      const row = statements[0]?.[0];
      if (!row) return json({ error: "World could not be created." }, 500);
      return json({ world: { ...worldSummary({ ...row, member_role: "owner" }), document: body.document } }, 201);
    }

    const route = getWorldId(url.pathname);
    if (!route) return json({ error: "Not found." }, 404);
    const { id, action } = route;
    const world = await getAccessibleWorld(sql, id, user.sub);
    if (!world) return json({ error: "World not found." }, 404);

    if (action === "members") {
      if (!["owner", "editor"].includes(world.member_role)) return json({ error: "You cannot view this world's member list." }, 403);
      if (method === "GET") {
        const members = await run(sql,
          "SELECT user_id, role, added_by, created_at FROM pocket_world_members WHERE world_id = ?::uuid ORDER BY created_at ASC",
          [id]);
        return json({ members });
      }
      if (method === "POST") {
        if (world.member_role !== "owner") return json({ error: "Only the world owner can share it." }, 403);
        const parsed = await readJson(request);
        if (parsed.error) return json({ error: parsed.error }, 400);
        const targetUserId = typeof parsed.body.userId === "string" ? parsed.body.userId.trim() : "";
        const role = parsed.body.role;
        if (!targetUserId || targetUserId.length > 200 || targetUserId === world.owner_id ||
            !["editor", "visitor"].includes(role)) {
          return json({ error: "A valid userId and editor/visitor role are required." }, 400);
        }
        await run(sql,
          "INSERT INTO pocket_world_members (world_id, user_id, role, added_by) " +
          "VALUES (?::uuid, ?, ?, ?) ON CONFLICT (world_id, user_id) " +
          "DO UPDATE SET role = EXCLUDED.role, added_by = EXCLUDED.added_by",
          [id, targetUserId, role, user.sub]);
        return json({ ok: true });
      }
      if (method === "DELETE") {
        if (world.member_role !== "owner") return json({ error: "Only the world owner can remove members." }, 403);
        const targetUserId = url.searchParams.get("userId")?.trim() ?? "";
        if (!targetUserId || targetUserId === world.owner_id) return json({ error: "A removable member userId is required." }, 400);
        await run(sql,
          "DELETE FROM pocket_world_members WHERE world_id = ?::uuid AND user_id = ?",
          [id, targetUserId]);
        return json({ ok: true });
      }
      return json({ error: "Method not allowed." }, 405);
    }

    if (action === "revisions") {
      if (method !== "GET") return json({ error: "Method not allowed." }, 405);
      if (!["owner", "editor"].includes(world.member_role)) return json({ error: "Only owners and editors can view edit history." }, 403);
      const revisions = await run(sql,
        "SELECT version, created_by, created_at FROM pocket_world_revisions " +
        "WHERE world_id = ?::uuid ORDER BY version DESC LIMIT 50", [id]);
      return json({ revisions });
    }

    if (action === "restore") {
      if (method !== "POST") return json({ error: "Method not allowed." }, 405);
      if (!["owner", "editor"].includes(world.member_role)) return json({ error: "You cannot restore this world." }, 403);
      const parsed = await readJson(request);
      if (parsed.error) return json({ error: parsed.error }, 400);
      const baseVersion = parsed.body.baseVersion;
      const targetVersion = parsed.body.targetVersion;
      if (!Number.isInteger(baseVersion) || !Number.isInteger(targetVersion) || targetVersion < 1) {
        return json({ error: "baseVersion and targetVersion must be positive integers." }, 400);
      }
      const rows = await run(sql,
        "WITH source AS (SELECT document FROM pocket_world_revisions WHERE world_id = ?::uuid AND version = ?), " +
        "changed AS (UPDATE pocket_worlds SET document = source.document, version = version + 1 FROM source " +
        "WHERE pocket_worlds.id = ?::uuid AND pocket_worlds.version = ? AND pocket_worlds.deleted_at IS NULL " +
        "AND (pocket_worlds.owner_id = ? OR EXISTS (SELECT 1 FROM pocket_world_members " +
        "WHERE world_id = ?::uuid AND user_id = ? AND role = 'editor')) " +
        "RETURNING pocket_worlds.id, pocket_worlds.owner_id, pocket_worlds.name, pocket_worlds.description, " +
        "pocket_worlds.visibility, pocket_worlds.document, pocket_worlds.version, pocket_worlds.created_at, " +
        "pocket_worlds.updated_at, pocket_worlds.published_at), " +
        "saved AS (INSERT INTO pocket_world_revisions (world_id, version, document, created_by) " +
        "SELECT id, version, document, ? FROM changed RETURNING version) " +
        "SELECT changed.*, CASE WHEN changed.owner_id = ? THEN 'owner' ELSE 'editor' END AS member_role FROM changed",
        [id, targetVersion, id, baseVersion, user.sub, id, user.sub, user.sub, user.sub]);
      if (!rows[0]) {
        const current = await getAccessibleWorld(sql, id, user.sub);
        if (!current) return json({ error: "World not found." }, 404);
        if (!["owner", "editor"].includes(current.member_role)) {
          return json({ error: "You no longer have permission to restore this world." }, 403);
        }
        if (current.version !== baseVersion) return json({
          error: "The world changed elsewhere. Reload before restoring.",
          code: "VERSION_CONFLICT", currentVersion: current.version
        }, 409);
        return json({ error: "The requested revision was not found." }, 404);
      }
      return json({ world: { ...worldSummary(rows[0]), document: rows[0].document } });
    }

    if (action) return json({ error: "Not found." }, 404);
    if (method === "GET") return json({ world: { ...worldSummary(world), document: world.document } });

    if (method === "PUT") {
      if (!["owner", "editor"].includes(world.member_role)) return json({ error: "You have read-only access to this world." }, 403);
      const parsed = await readJson(request);
      if (parsed.error) return json({ error: parsed.error }, 400);
      const baseVersion = parsed.body.baseVersion;
      if (!Number.isInteger(baseVersion) || baseVersion < 1) return json({ error: "A positive baseVersion is required." }, 400);
      const document = validateWorldDocument(parsed.body.document);
      if (!document.ok) return json({ error: document.message }, 400);
      const name = parsed.body.name === undefined ? world.name : normalizeWorldName(parsed.body.name);
      const description = parsed.body.description === undefined
        ? world.description : typeof parsed.body.description === "string" ? parsed.body.description.slice(0, 1000) : null;
      if (!name || description === null) return json({ error: "World name or description is invalid." }, 400);
      let visibility = world.visibility;
      if (world.member_role === "owner" && parsed.body.visibility !== undefined) {
        if (!["private", "unlisted", "public"].includes(parsed.body.visibility)) return json({ error: "Visibility must be private, unlisted or public." }, 400);
        visibility = parsed.body.visibility;
      }
      const rows = await run(sql,
        "WITH changed AS (UPDATE pocket_worlds SET name = ?, description = ?, visibility = ?, " +
        "published_at = CASE WHEN ? = 'public' THEN COALESCE(published_at, now()) ELSE NULL END, " +
        "document = ?::jsonb, version = version + 1 WHERE id = ?::uuid AND version = ? AND deleted_at IS NULL " +
        "AND (owner_id = ? OR EXISTS (SELECT 1 FROM pocket_world_members " +
        "WHERE world_id = ?::uuid AND user_id = ? AND role = 'editor')) " +
        "RETURNING id, owner_id, name, description, visibility, document, version, created_at, updated_at, published_at), " +
        "saved AS (INSERT INTO pocket_world_revisions (world_id, version, document, created_by) " +
        "SELECT id, version, document, ? FROM changed RETURNING version) " +
        "SELECT changed.*, CASE WHEN owner_id = ? THEN 'owner' ELSE 'editor' END AS member_role FROM changed",
        [name, description, visibility, visibility, document.serialized, id, baseVersion,
          user.sub, id, user.sub, user.sub, user.sub]);
      if (!rows[0]) {
        const current = await getAccessibleWorld(sql, id, user.sub);
        if (!current) return json({ error: "World not found." }, 404);
        if (!["owner", "editor"].includes(current.member_role)) return json({ error: "You have read-only access to this world." }, 403);
        return json({
          error: "The world was updated by someone else. Reload before saving again.",
          code: "VERSION_CONFLICT", currentVersion: current.version
        }, 409);
      }
      return json({ world: { ...worldSummary(rows[0]), document: rows[0].document } });
    }

    if (method === "DELETE") {
      if (world.member_role !== "owner") return json({ error: "Only the owner can delete a world." }, 403);
      const rows = await run(sql,
        "UPDATE pocket_worlds SET deleted_at = now() WHERE id = ?::uuid AND owner_id = ? AND deleted_at IS NULL RETURNING id",
        [id, user.sub]);
      return rows[0] ? json({ ok: true }) : json({ error: "World not found." }, 404);
    }

    return json({ error: "Method not allowed." }, 405);
  } catch {
    return json({ error: "The cloud world service encountered a database error.", code: "DATABASE_ERROR" }, 503);
  }
}
