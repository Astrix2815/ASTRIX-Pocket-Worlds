let jwksMemo = null;
const JWKS_CACHE_MS = 5 * 60 * 1000;

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function loadJwks(url) {
  const now = Date.now();
  if (jwksMemo?.url === url && jwksMemo.expiresAt > now) return jwksMemo.keys;
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") throw new Error("Auth JWKS must use HTTPS.");
  const response = await fetch(parsed.toString(), {
    headers: { accept: "application/json" },
    redirect: "error"
  });
  if (!response.ok) throw new Error("Could not load authentication signing keys.");
  const payload = await response.json();
  if (!Array.isArray(payload?.keys) || payload.keys.length === 0) {
    throw new Error("The authentication signing-key response is invalid.");
  }
  jwksMemo = { url, keys: payload.keys, expiresAt: now + JWKS_CACHE_MS };
  return payload.keys;
}

/** Verify a Neon Managed Better Auth EdDSA JWT against the configured project JWKS. */
export async function verifyManagedAuthToken(token, env, nowSeconds = Math.floor(Date.now() / 1000)) {
  try {
    if (typeof token !== "string" || token.length > 16_384 || !env.NEON_AUTH_JWKS_URL) return null;
    const expectedIssuer = env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL;
    if (!expectedIssuer) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const header = decodeJsonPart(encodedHeader);
    const payload = decodeJsonPart(encodedPayload);
    if (header?.alg !== "EdDSA" || typeof header.kid !== "string" || header.kid.length > 256) return null;
    if (payload?.iss !== expectedIssuer ||
        typeof payload.sub !== "string" || payload.sub.length < 1 || payload.sub.length > 200 ||
        payload.role !== "authenticated" ||
        !Number.isFinite(payload.exp) || payload.exp <= nowSeconds ||
        (payload.nbf !== undefined && (!Number.isFinite(payload.nbf) || payload.nbf > nowSeconds)) ||
        (payload.iat !== undefined && (!Number.isFinite(payload.iat) || payload.iat > nowSeconds + 60))) return null;
    if (env.NEON_AUTH_AUDIENCE) {
      const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
      if (!audiences.includes(env.NEON_AUTH_AUDIENCE)) return null;
    }

    const keys = await loadJwks(env.NEON_AUTH_JWKS_URL);
    const jwk = keys.find((key) => key?.kid === header.kid &&
      key.kty === "OKP" && key.crv === "Ed25519" &&
      (!key.use || key.use === "sig") && (!key.alg || key.alg === "EdDSA"));
    if (!jwk) return null;
    const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "Ed25519" }, false, ["verify"]);
    const signingInput = new TextEncoder().encode(encodedHeader + "." + encodedPayload);
    const signature = decodeBase64Url(encodedSignature);
    return await crypto.subtle.verify({ name: "Ed25519" }, publicKey, signature, signingInput) ? payload : null;
  } catch {
    return null;
  }
}

export function clearAuthKeyCacheForTests() {
  jwksMemo = null;
}
