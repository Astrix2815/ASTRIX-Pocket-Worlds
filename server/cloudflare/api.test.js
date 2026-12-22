import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldName, validateWorldDocument, handleWorldApi } from "./src/worlds-api.js";

test("validates world names and JSON documents before writing", () => {
  assert.equal(normalizeWorldName("  Mira's meadow  "), "Mira's meadow");
  assert.equal(normalizeWorldName("<bad>"), "bad");
  assert.equal(normalizeWorldName("  "), null);
  assert.equal(normalizeWorldName("x".repeat(65)), null);
  assert.equal(validateWorldDocument({ schemaVersion: 1, tiles: [] }).ok, true);
  assert.equal(validateWorldDocument([]).ok, false);
  assert.equal(validateWorldDocument(null).ok, false);
});

test("rejects oversized world documents at the 5 MiB boundary", () => {
  const result = validateWorldDocument({ description: "x".repeat(5 * 1024 * 1024) });
  assert.equal(result.ok, false);
  assert.match(result.message, /5 MiB/);
});

test("world API requires a valid session and configured cloud database", async () => {
  const noToken = new Request("https://worker.example/api/worlds");
  const unauthorized = await handleWorldApi(noToken, {
    DATABASE_URL: "postgres://not-used",
    NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
    NEON_AUTH_ISSUER: "https://auth.example"
  });
  assert.equal(unauthorized.status, 401);
  assert.equal((await unauthorized.json()).code, "AUTH_REQUIRED");

  const noConfig = await handleWorldApi(new Request("https://worker.example/api/worlds"), {});
  assert.equal(noConfig.status, 503);
  assert.equal((await noConfig.json()).code, "CLOUD_NOT_CONFIGURED");
});
