/**
 * Validate load-test JWT structure and identity before opening room sockets.
 * The Durable Object still performs authoritative signature verification.
 */
export function parseLoadTestTokens(raw, nowSeconds = Math.floor(Date.now() / 1000)) {
  let values;
  try {
    values = JSON.parse(raw);
  } catch {
    throw new Error("Load-test tokens must be a JSON array of JWT strings.");
  }
  if (!Array.isArray(values) || values.length < 2 || values.length > 32) {
    throw new Error("Provide between 2 and 32 account tokens.");
  }

  const subjects = new Set();
  for (const token of values) {
    if (typeof token !== "string" || token.length < 20 || token.length > 16_384) {
      throw new Error("Each load-test token must be a non-empty JWT string.");
    }
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) {
      throw new Error("Each load-test token must have three JWT segments.");
    }

    let payload;
    try {
      payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    } catch {
      throw new Error("A load-test token has an invalid JWT payload.");
    }

    if (
      !payload ||
      typeof payload.sub !== "string" ||
      payload.sub.length < 1 ||
      payload.sub.length > 200 ||
      payload.role !== "authenticated" ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= nowSeconds ||
      (payload.nbf !== undefined && (!Number.isFinite(payload.nbf) || payload.nbf > nowSeconds))
    ) {
      throw new Error("A load-test token is expired or lacks an authenticated subject.");
    }
    if (subjects.has(payload.sub)) {
      throw new Error("Each load-test socket needs a different account; duplicate JWT subjects were found.");
    }
    subjects.add(payload.sub);
  }
  return [...values];
}
