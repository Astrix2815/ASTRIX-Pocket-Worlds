import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { clearAuthKeyCacheForTests, verifyManagedAuthToken } from "./src/auth.js";

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}

async function createToken({ role = "authenticated", exp = 2_000_000_000, issuer = "https://example.neon.tech/auth" } = {}) {
  const pair = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const publicJwk = await webcrypto.subtle.exportKey("jwk", pair.publicKey);
  const header = { alg: "EdDSA", typ: "JWT", kid: "test-key" };
  const payload = { iss: issuer, sub: "user-123", role, iat: 1_900_000_000, exp };
  const encodedHeader = base64url(JSON.stringify(header));
  const encodedPayload = base64url(JSON.stringify(payload));
  const signingInput = encodedHeader + "." + encodedPayload;
  const signature = await webcrypto.subtle.sign(
    { name: "Ed25519" }, pair.privateKey, new TextEncoder().encode(signingInput)
  );
  return {
    token: signingInput + "." + base64url(new Uint8Array(signature)),
    jwk: { ...publicJwk, kid: "test-key", alg: "EdDSA", use: "sig" }
  };
}

test("verifies a signed Managed Better Auth EdDSA JWT and requires an authenticated role", async () => {
  clearAuthKeyCacheForTests();
  const { token, jwk } = await createToken();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ keys: [jwk] });
  try {
    const claims = await verifyManagedAuthToken(token, {
      NEON_AUTH_JWKS_URL: "https://example.neon.tech/jwks",
      NEON_AUTH_ISSUER: "https://example.neon.tech/auth"
    }, 1_950_000_000);
    assert.equal(claims?.sub, "user-123");
    assert.equal(claims?.role, "authenticated");
  } finally {
    globalThis.fetch = originalFetch;
    clearAuthKeyCacheForTests();
  }
});

test("rejects anonymous, wrong-issuer, expired and tampered JWTs", async () => {
  clearAuthKeyCacheForTests();
  const { token, jwk } = await createToken();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ keys: [jwk] });
  try {
    const env = {
      NEON_AUTH_JWKS_URL: "https://example.neon.tech/jwks",
      NEON_AUTH_ISSUER: "https://example.neon.tech/auth"
    };
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    const unsigned = base64url(JSON.stringify({ alg: "EdDSA", typ: "JWT", kid: "test-key" })) + "." +
      base64url(JSON.stringify({ ...claims, role: "anonymous" }));
    assert.equal(await verifyManagedAuthToken(unsigned + "." + token.split(".")[2], env, 1_950_000_000), null);
    assert.equal(await verifyManagedAuthToken(token, { ...env, NEON_AUTH_ISSUER: "https://wrong.example" }, 1_950_000_000), null);
    assert.equal(await verifyManagedAuthToken(token, env, 2_000_000_001), null);
    assert.equal(await verifyManagedAuthToken(token.slice(0, -2) + "aa", env, 1_950_000_000), null);
  } finally {
    globalThis.fetch = originalFetch;
    clearAuthKeyCacheForTests();
  }
});

test("fails closed when the authentication project is not configured", async () => {
  assert.equal(await verifyManagedAuthToken("invalid", {}, 1_950_000_000), null);
});
