import test from "node:test";
import assert from "node:assert/strict";
import { handlePlayerAssetsApi, MAX_PLAYER_ASSET_BYTES } from "./src/player-assets.js";

const env = {
  DATABASE_URL: "postgres://restricted-user@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
  NEON_AUTH_ISSUER: "https://auth.example"
};
const verifyToken = async (token) => token === "signed-token"
  ? { sub: "player-42", role: "authenticated" }
  : null;
const png = (width = 10, height = 20) => {
  const bytes = new Uint8Array(24);
  bytes.set([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a], 0);
  bytes.set([0x00,0x00,0x00,0x0d,0x49,0x48,0x44,0x52], 8);
  new DataView(bytes.buffer).setUint32(16, width, false);
  new DataView(bytes.buffer).setUint32(20, height, false);
  return bytes;
};

function fakeDatabase(responses = []) {
  const statements = [];
  const sql = (strings, ...values) => {
    statements.push({ text: Array.from(strings).join("?"), values });
    return Promise.resolve(responses.shift() ?? []);
  };
  return {
    statements,
    createSql: () => sql
  };
}

function request(path, { method = "GET", body, contentType } = {}) {
  const headers = { authorization: "Bearer signed-token" };
  if (contentType) headers["content-type"] = contentType;
  return new Request("https://function.example" + path, {
    method,
    headers,
    ...(body === undefined ? {} : { body })
  });
}

test("requires a verified account before accessing private player assets", async () => {
  const response = await handlePlayerAssetsApi(
    new Request("https://function.example/api/assets"),
    env,
    {
      verifyToken,
      createSql: () => { throw new Error("Database must not be reached."); },
      storage: {}
    }
  );
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "AUTH_REQUIRED");
});

test("rejects unsigned users and unconfigured object storage without leaking credentials", async () => {
  const unauthorized = await handlePlayerAssetsApi(
    request("/api/assets", { method: "POST", body: png(), contentType: "image/png" }),
    env,
    { verifyToken: async () => null, createSql: () => { throw new Error("Unexpected DB call"); }, storage: {} }
  );
  assert.equal(unauthorized.status, 401);

  const missingStorage = await handlePlayerAssetsApi(
    request("/api/assets", { method: "POST", body: png(), contentType: "image/png" }),
    env,
    { verifyToken, createSql: () => () => Promise.resolve([]) }
  );
  assert.equal(missingStorage.status, 503);
  assert.equal((await missingStorage.json()).code, "ASSET_STORAGE_NOT_CONFIGURED");
});

test("rejects spoofed content types and malformed image headers before any database or storage write", async () => {
  const database = fakeDatabase();
  let uploaded = false;
  const response = await handlePlayerAssetsApi(
    request("/api/assets", { method: "POST", body: png(), contentType: "image/jpeg" }),
    env,
    {
      verifyToken,
      createSql: database.createSql,
      storage: { put: async () => { uploaded = true; } }
    }
  );
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "INVALID_IMAGE");
  assert.equal(database.statements.length, 0);
  assert.equal(uploaded, false);
});

test("rejects unsupported image media types and uploads above the server limit", async () => {
  const database = fakeDatabase();
  const unsupported = await handlePlayerAssetsApi(
    request("/api/assets", { method: "POST", body: png(), contentType: "image/svg+xml" }),
    env,
    { verifyToken, createSql: database.createSql, storage: {} }
  );
  assert.equal(unsupported.status, 415);

  const tooLarge = await handlePlayerAssetsApi(
    request("/api/assets", {
      method: "POST",
      body: new Uint8Array(1),
      contentType: "image/png"
    }),
    env,
    {
      verifyToken,
      createSql: database.createSql,
      storage: {}
    }
  );
  assert.equal(tooLarge.status, 400);
  assert.equal(database.statements.length, 0);
  assert.equal(MAX_PLAYER_ASSET_BYTES, 8 * 1024 * 1024);
});

test("stores a validated image under a server-generated key and commits the metadata only after upload", async () => {
  const id = "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa";
  const statements = [];
  let insertedRow;
  const createSql = () => (strings, ...values) => {
    const text = Array.from(strings).join("?");
    statements.push({ text, values });
    if (text.includes("INSERT INTO pocket_player_assets")) {
      insertedRow = {
        id: values[2],
        content_type: values[5],
        byte_size: values[6],
        width: values[7],
        height: values[8],
        created_at: "2026-12-22T00:00:00.000Z"
      };
      return Promise.resolve([insertedRow]);
    }
    if (text.includes("SET status = 'ready'")) {
      return Promise.resolve([{ ...insertedRow, status: "ready" }]);
    }
    return Promise.resolve([]);
  };
  const events = [];
  const storage = {
    async put(key, bytes, contentType) {
      events.push(["put", key, bytes.byteLength, contentType]);
    },
    async get() { return png(); },
    async delete(key) { events.push(["delete", key]); }
  };
  const response = await handlePlayerAssetsApi(
    request("/api/assets", { method: "POST", body: png(), contentType: "image/png" }),
    env,
    { verifyToken, createSql, storage }
  );

  assert.equal(response.status, 201);
  const result = await response.json();
  const generatedId = statements[0].values[2];
  assert.equal(result.asset.id, generatedId);
  assert.notEqual(generatedId, id);
  assert.equal(result.asset.width, 10);
  assert.equal(result.asset.height, 20);
  assert.equal(result.asset.status, "ready");
  assert.deepEqual(events, [["put", generatedId, 24, "image/png"]]);
  assert.match(statements[0].text, /pg_advisory_xact_lock/);
  assert.match(statements[0].text, /asset_count < \?/);
  assert.match(statements[0].text, /'uploading'/);
  assert.match(statements[0].text, /'uploading'/);
  assert.match(statements[1].text, /SET status = 'ready'/);
  assert.equal(statements[0].values[1], "player-42");
  assert.equal(statements[0].values[4], generatedId);
});

test("preserves a pending owner-visible row after an ambiguous object upload failure", async () => {
  const id = "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa";
  const database = fakeDatabase([[
    { id, content_type: "image/png", byte_size: 24, width: 10, height: 20, created_at: "2026-12-22T00:00:00Z" }
  ]]);
  const response = await handlePlayerAssetsApi(
    request("/api/assets", { method: "POST", body: png(), contentType: "image/png" }),
    env,
    {
      verifyToken,
      createSql: database.createSql,
      storage: { put: async () => { throw new Error("S3 timed out after accepting the object"); } }
    }
  );
  assert.equal(response.status, 503);
  const payload = await response.json();
  assert.equal(payload.code, "ASSET_UPLOAD_PENDING");
  assert.match(payload.assetId, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  // The upload request has settled, so it releases the upload lease to
  // the recoverable pending state without deleting potentially committed data.
  assert.equal(database.statements.length, 2);
  assert.match(database.statements[0].text, /INSERT INTO pocket_player_assets/);
  assert.match(database.statements[0].text, /'uploading'/);
  assert.match(database.statements[1].text, /SET status = 'pending'/);
});

test("enforces per-account image and storage quotas atomically", async () => {
  const database = fakeDatabase([[]]);
  const response = await handlePlayerAssetsApi(
    request("/api/assets", { method: "POST", body: png(), contentType: "image/png" }),
    env,
    { verifyToken, createSql: database.createSql, storage: { put: async () => assert.fail("must not upload") } }
  );
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "ASSET_QUOTA_REACHED");
});

test("lists only the signed-in player's active and pending assets", async () => {
  const database = fakeDatabase([[
    { id: "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa", content_type: "image/png",
      byte_size: 24, width: 10, height: 20, status: "ready", created_at: "2026-12-22T00:00:00Z" }
  ]]);
  const response = await handlePlayerAssetsApi(
    request("/api/assets"),
    env,
    { verifyToken, createSql: database.createSql, storage: {} }
  );
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.assets.length, 1);
  assert.match(database.statements[0].text, /owner_id = \? AND status IN \('uploading', 'pending', 'ready', 'deleting'\)/);
  assert.equal(database.statements[0].values[0], "player-42");
});

test("downloads an asset only after owner-scoped metadata lookup and sends private no-store headers", async () => {
  const id = "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa";
  const database = fakeDatabase([[
    { id, object_key: id, content_type: "image/png", byte_size: 24 }
  ]]);
  const downloaded = [];
  const response = await handlePlayerAssetsApi(
    request("/api/assets/" + id),
    env,
    {
      verifyToken,
      createSql: database.createSql,
      storage: {
        async get(key) { downloaded.push(key); return png(); }
      }
    }
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.deepEqual(downloaded, [id]);
  assert.equal((await response.arrayBuffer()).byteLength, 24);
  assert.equal(database.statements[0].values[1], "player-42");
});

test("does not reveal or download another account's asset", async () => {
  const database = fakeDatabase([[]]);
  let downloaded = false;
  const response = await handlePlayerAssetsApi(
    request("/api/assets/3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa"),
    env,
    {
      verifyToken,
      createSql: database.createSql,
      storage: { get: async () => { downloaded = true; return png(); } }
    }
  );
  assert.equal(response.status, 404);
  assert.equal(downloaded, false);
});

test("deletes private objects and metadata with an atomic retry-safe state transition", async () => {
  const id = "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa";
  const database = fakeDatabase([
    [{ object_key: id, status: "deleting", deletion_started: true }],
    []
  ]);
  const events = [];
  const response = await handlePlayerAssetsApi(
    request("/api/assets/" + id, { method: "DELETE" }),
    env,
    {
      verifyToken,
      createSql: database.createSql,
      storage: { delete: async (key) => events.push(["delete", key]) }
    }
  );
  assert.equal(response.status, 200);
  assert.deepEqual(events, [["delete", id]]);
  assert.match(database.statements[0].text, /WITH target AS MATERIALIZED/);
  assert.match(database.statements[0].text, /FOR UPDATE/);
  assert.match(database.statements[0].text, /status = 'deleting'/);
  assert.match(database.statements[0].text, /created_at <= now\(\) - interval '20 minutes'/);
  assert.match(database.statements[1].text, /DELETE FROM pocket_player_assets/);
});

test("blocks deleting an in-flight asset upload so a late PUT cannot recreate an orphan object", async () => {
  const id = "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa";
  const database = fakeDatabase([[
    { object_key: id, status: "uploading", deletion_started: false }
  ]]);
  let deleted = false;
  const response = await handlePlayerAssetsApi(
    request("/api/assets/" + id, { method: "DELETE" }),
    env,
    {
      verifyToken,
      createSql: database.createSql,
      storage: { delete: async () => { deleted = true; } }
    }
  );
  assert.equal(response.status, 409);
  const payload = await response.json();
  assert.equal(payload.code, "ASSET_UPLOAD_IN_PROGRESS");
  assert.equal(payload.retryAfterSeconds, 1200);
  assert.equal(deleted, false);
  assert.equal(database.statements.length, 1);
  assert.match(database.statements[0].text, /created_at <= now\(\) - interval '20 minutes'/);
});

test("keeps a deleting record when object storage is temporarily unavailable", async () => {
  const id = "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa";
  const database = fakeDatabase([[
    { object_key: id, status: "deleting", deletion_started: true }
  ]]);
  const response = await handlePlayerAssetsApi(
    request("/api/assets/" + id, { method: "DELETE" }),
    env,
    {
      verifyToken,
      createSql: database.createSql,
      storage: { delete: async () => { throw new Error("storage unavailable"); } }
    }
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "ASSET_DELETE_PENDING");
  assert.equal(database.statements.length, 1);
});

test("releases the upload lease when storage succeeds but ready-state finalization fails", async () => {
  const statements = [];
  const createSql = () => (strings, ...values) => {
    const text = Array.from(strings).join("?");
    statements.push({ text, values });
    if (text.includes("INSERT INTO pocket_player_assets")) {
      return Promise.resolve([{
        id: values[2],
        content_type: values[5],
        byte_size: values[6],
        width: values[7],
        height: values[8],
        created_at: "2026-12-22T00:00:00Z"
      }]);
    }
    if (text.includes("SET status = 'ready'")) throw new Error("database connection lost");
    return Promise.resolve([]);
  };
  const response = await handlePlayerAssetsApi(
    request("/api/assets", { method: "POST", body: png(), contentType: "image/png" }),
    env,
    { verifyToken, createSql, storage: { put: async () => {} } }
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "ASSET_FINALIZE_PENDING");
  assert.equal(statements.length, 3);
  assert.match(statements[2].text, /SET status = 'pending'/);
});

test("rejects invalid asset ids without querying metadata", async () => {
  const database = fakeDatabase();
  const response = await handlePlayerAssetsApi(
    request("/api/assets/not-an-id"),
    env,
    { verifyToken, createSql: database.createSql, storage: {} }
  );
  assert.equal(response.status, 400);
  assert.equal(database.statements.length, 0);
});

test("keeps deleting assets visible so an owner can retry a failed object deletion", async () => {
  const id = "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa";
  const database = fakeDatabase([[
    { id, content_type: "image/png", byte_size: 24, width: 10, height: 20,
      status: "deleting", created_at: "2026-12-22T00:00:00Z" }
  ]]);
  const response = await handlePlayerAssetsApi(
    request("/api/assets"),
    env,
    { verifyToken, createSql: database.createSql, storage: {} }
  );
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.assets[0].status, "deleting");
});
