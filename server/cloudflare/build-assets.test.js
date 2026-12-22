import test from "node:test";
import assert from "node:assert/strict";
import {
  createFrontendBuildEnvironment,
  DEFAULT_CLOUDFLARE_WORKER_URL,
  DEFAULT_NEON_AUTH_URL,
  DEFAULT_CLOUD_API_URL
} from "./build-assets.mjs";

test("creates matching production frontend endpoints from verified defaults", () => {
  const env = createFrontendBuildEnvironment({});
  assert.equal(env.VITE_NEON_AUTH_URL, DEFAULT_NEON_AUTH_URL);
  assert.equal(env.VITE_CLOUD_API_URL, DEFAULT_CLOUD_API_URL);
  assert.equal(env.VITE_AUTH_SOCIAL_PROVIDERS, "discord");
  assert.equal(
    env.VITE_MULTIPLAYER_URL,
    new URL(DEFAULT_CLOUDFLARE_WORKER_URL).origin.replace("https://", "wss://") + "/lobby"
  );
  assert.equal(
    env.VITE_VOICE_SIGNALING_URL,
    new URL(DEFAULT_CLOUDFLARE_WORKER_URL).origin.replace("https://", "wss://") + "/voice"
  );
});

test("uses explicit production overrides consistently", () => {
  const env = createFrontendBuildEnvironment({
    CLOUDFLARE_WORKER_URL: "https://astrix-pocket-worlds.chillchill1825.workers.dev",
    NEON_AUTH_URL: "https://auth.example.com/pocket-worlds/auth",
    CLOUD_API_URL: "https://api.example.com",
    AUTH_SOCIAL_PROVIDERS: "discord,google"
  });
  assert.equal(env.VITE_NEON_AUTH_URL, "https://auth.example.com/pocket-worlds/auth");
  assert.equal(env.VITE_CLOUD_API_URL, "https://api.example.com");
  assert.equal(env.VITE_AUTH_SOCIAL_PROVIDERS, "discord,google");
  assert.equal(env.VITE_MULTIPLAYER_URL, "wss://astrix-pocket-worlds.chillchill1825.workers.dev/lobby");
  assert.equal(env.VITE_VOICE_SIGNALING_URL, "wss://astrix-pocket-worlds.chillchill1825.workers.dev/voice");
});

test("rejects insecure or path-based Worker origins", () => {
  assert.throws(
    () => createFrontendBuildEnvironment({ CLOUDFLARE_WORKER_URL: "http://astrix-pocket-worlds.workers.dev" }),
    /must use HTTPS/
  );
  assert.throws(
    () => createFrontendBuildEnvironment({ CLOUDFLARE_WORKER_URL: "https://astrix-pocket-worlds.workers.dev/game" }),
    /origin without a path/
  );
});

test("rejects a workers.dev hostname that does not match Wrangler's Worker name", () => {
  assert.throws(
    () => createFrontendBuildEnvironment({ CLOUDFLARE_WORKER_URL: "https://astrix-pocket-worlds-realtime.chillchill1825.workers.dev" }),
    /does not match/
  );
});

test("rejects unrecognized provider allowlists", () => {
  assert.throws(
    () => createFrontendBuildEnvironment({ AUTH_SOCIAL_PROVIDERS: "discord;google" }),
    /comma-separated allowlist/
  );
});
