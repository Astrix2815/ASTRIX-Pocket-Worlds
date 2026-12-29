import test from "node:test";
import assert from "node:assert/strict";
import { handleAstrixMuseumShareApi } from "./src/astrix-museum-api.js";

const USER_ID = "8d4f4a6e-4a4b-4ea2-8a22-bf1f0c1223a1";
const DISCORD_ID = "916666884201189376";
const SECRET = "test-only-museum-bridge-secret-with-at-least-32-characters";
const ACCOUNT_LINK_ID = "abcdef0123456789abcdef01";
const OWNER_SAVE = {
  schemaVersion: 8,
  worldSystems: {
    museumGalleryLayouts: [{
      schemaVersion: 1,
      source: "astrix-bot-museum",
      accountLinkId: ACCOUNT_LINK_ID,
      snapshotId: "museum-layout-snapshot-01",
      updatedAt: "2026-12-29T00:00:00.000Z",
      placements: [
        {
          canonicalId: "ASTRIX:CUR-001", galleryId: "starbound-atlas",
          pedestalIndex: 0, placedAt: "2026-12-29T00:00:00.000Z",
          snapshotId: "museum-layout-snapshot-01"
        },
        {
          canonicalId: "ASTRIX:CUR-002", galleryId: "starbound-atlas",
          pedestalIndex: 1, placedAt: "2026-12-29T00:00:00.000Z",
          snapshotId: "museum-layout-snapshot-01"
        }
      ]
    }]
  }
};
const SNAPSHOT = {
  schemaVersion: 1,
  source: "astrix-bot-museum",
  accountLinkId: ACCOUNT_LINK_ID,
  snapshotId: "snapshot-test-0001",
  generatedAt: "2026-12-29T00:00:00.000Z",
  catalogRevision: "astrix-main-curio-30",
  ownedItems: [{
    id: "CUR-001", canonicalId: "ASTRIX:CUR-001", name: "The Atlas of Dying Stars",
    kind: "curio", game: "ASTRIX", category: "The Starbound Atlas",
    description: "A small atlas.", quantity: 1
  }]
};
const env = {
  DATABASE_URL: "postgres://owner:secret@db.example/pocket_worlds",
  NEON_AUTH_JWKS_URL: "https://auth.example/.well-known/jwks.json",
  NEON_AUTH_ISSUER: "https://auth.example",
  ASTRIX_BOT_INTERNAL_URL: "https://astrix-bot.example",
  POCKET_WORLDS_BRIDGE_TOKEN: SECRET
};

function stable(value) {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}
async function signedSnapshot(payload = SNAPSHOT) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(stable(payload)));
  return {
    ...payload,
    signature: [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
  };
}
const verifyToken = async () => ({ sub: USER_ID });
const request = (path, method = "POST", body) => new Request("https://api.example" + path, {
  method,
  headers: {
    authorization: "Bearer managed-token",
    ...(body === undefined ? {} : { "content-type": "application/json" })
  },
  body: body === undefined ? undefined : JSON.stringify(body)
});

function fakeSql(handler) {
  const statements = [];
  const sql = (strings, ...values) => {
    const text = Array.from(strings).join("?");
    statements.push({ text, values });
    return Promise.resolve(handler(text, values, statements));
  };
  return { sql, statements };
}

function dependencies(database, snapshot = SNAPSHOT) {
  return {
    verifyToken,
    createSql: () => database.sql,
    fetcher: async (url, init) => {
      assert.equal(url, "https://astrix-bot.example/v1/pocket-worlds/museum/snapshot");
      assert.equal(init.headers["X-ASTRIX-Discord-User"], DISCORD_ID);
      assert.equal(init.headers.authorization, "Bearer " + SECRET);
      return new Response(JSON.stringify(await signedSnapshot(snapshot)), { status: 200 });
    }
  };
}

test("creates a 256-bit public visitor capability and stores only its SHA-256 hash", async () => {
  let inserted = null;
  const database = fakeSql((statement, values) => {
    if (statement.includes("neon_auth.account")) return [{ discord_user_id: DISCORD_ID }];
    if (statement.includes("pocket_player_saves")) return [{ document: OWNER_SAVE }];
    if (statement.includes("INSERT INTO public.pocket_museum_public_shares")) {
      inserted = { statement, values };
      return [];
    }
    throw new Error("Unexpected SQL: " + statement);
  });
  const response = await handleAstrixMuseumShareApi(
    request("/api/pocket-worlds/museum/share", "POST"),
    env,
    dependencies(database)
  );
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(body.ok, true);
  assert.match(body.shareToken, /^[a-f0-9]{64}$/);
  assert.ok(Date.parse(body.expiresAt) > Date.now());
  assert.ok(inserted);
  assert.equal(inserted.values[0], USER_ID);
  assert.equal(inserted.values[1].length, 64);
  assert.notEqual(inserted.values[1], body.shareToken);
  assert.equal(inserted.values[2], ACCOUNT_LINK_ID);
  assert.match(inserted.statement, /ON CONFLICT \(owner_id\) DO UPDATE/);
});

test("public visitor view contains only still-owned Curios placed on the shared layout", async () => {
  const token = "a".repeat(64);
  const tokenHash = await (async () => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
  })();
  const database = fakeSql((statement, values) => {
    if (statement.includes("pocket_museum_public_shares")) {
      assert.equal(values[0], tokenHash);
      assert.match(statement, /token_hash = \? AND revoked_at IS NULL AND expires_at > now\(\)/);
      return [{ owner_id: USER_ID, account_link_id: ACCOUNT_LINK_ID }];
    }
    if (statement.includes("pocket_player_saves")) return [{ document: OWNER_SAVE }];
    if (statement.includes("neon_auth.account")) return [{ discord_user_id: DISCORD_ID }];
    throw new Error("Unexpected SQL: " + statement);
  });
  const response = await handleAstrixMuseumShareApi(
    new Request("https://api.example/api/pocket-worlds/museum/public/" + token),
    env,
    dependencies(database)
  );
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(body.title, "ASTRIX Curio Museum");
  assert.equal(body.galleries.length, 6);
  const atlas = body.galleries.find((gallery) => gallery.id === "starbound-atlas");
  assert.equal(atlas.exhibits.length, 1);
  assert.equal(atlas.exhibits[0].id, "CUR-001");
  assert.equal(atlas.exhibits[0].name, "The Atlas of Dying Stars");
  assert.equal(JSON.stringify(body).includes("CUR-002"), false);
  assert.equal(JSON.stringify(body).includes(USER_ID), false);
  assert.equal(JSON.stringify(body).includes(DISCORD_ID), false);
  assert.equal(JSON.stringify(body).includes("accountLinkId"), false);
});

test("revokes a public Museum share by deleting the owner's capability", async () => {
  let deleted = false;
  const database = fakeSql((statement, values) => {
    if (statement.includes("DELETE FROM public.pocket_museum_public_shares")) {
      assert.deepEqual(values, [USER_ID]);
      deleted = true;
      return [];
    }
    throw new Error("Unexpected SQL: " + statement);
  });
  const response = await handleAstrixMuseumShareApi(
    request("/api/pocket-worlds/museum/share", "DELETE"),
    env,
    dependencies(database)
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, revoked: true });
  assert.equal(deleted, true);
});

test("rejects expired or revoked capability tokens before loading owner data", async () => {
  let ownerReads = 0;
  const database = fakeSql((statement, values) => {
    if (statement.includes("pocket_museum_public_shares")) {
      assert.equal(values[0].length, 64);
      assert.match(statement, /revoked_at IS NULL AND expires_at > now\(\)/);
      return [];
    }
    if (statement.includes("pocket_player_saves") || statement.includes("neon_auth.account")) {
      ownerReads += 1;
      return [];
    }
    throw new Error("Unexpected SQL: " + statement);
  });
  const response = await handleAstrixMuseumShareApi(
    new Request("https://api.example/api/pocket-worlds/museum/public/" + "b".repeat(64)),
    env,
    dependencies(database)
  );
  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, "MUSEUM_SHARE_NOT_FOUND");
  assert.equal(ownerReads, 0);
});

test("invalidates a public share immediately when its linked Discord identity changes", async () => {
  const otherAccountLinkId = "1234567890abcdef12345678";
  const database = fakeSql((statement, values) => {
    if (statement.includes("pocket_museum_public_shares")) {
      assert.match(statement, /revoked_at IS NULL AND expires_at > now\(\)/);
      return [{ owner_id: USER_ID, account_link_id: ACCOUNT_LINK_ID }];
    }
    if (statement.includes("pocket_player_saves")) return [{ document: OWNER_SAVE }];
    if (statement.includes("neon_auth.account")) return [{ discord_user_id: DISCORD_ID }];
    throw new Error("Unexpected SQL: " + statement);
  });
  const response = await handleAstrixMuseumShareApi(
    new Request("https://api.example/api/pocket-worlds/museum/public/" + "c".repeat(64)),
    env,
    dependencies(database, { ...SNAPSHOT, accountLinkId: otherAccountLinkId })
  );
  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, "MUSEUM_SHARE_UNLINKED");
});

test("refuses public shares until the owner has a cloud-synced v8 Museum layout", async () => {
  const database = fakeSql((statement) => {
    if (statement.includes("neon_auth.account")) return [{ discord_user_id: DISCORD_ID }];
    if (statement.includes("pocket_player_saves")) return [{
      document: { schemaVersion: 8, worldSystems: { museumGalleryLayouts: [] } }
    }];
    throw new Error("Unexpected SQL: " + statement);
  });
  const response = await handleAstrixMuseumShareApi(
    request("/api/pocket-worlds/museum/share", "POST"),
    env,
    dependencies(database)
  );
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "MUSEUM_LAYOUT_NOT_SYNCED");
});
