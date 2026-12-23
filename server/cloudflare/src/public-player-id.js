export async function createPublicPlayerAccountId(userId) {
  if (typeof userId !== "string" || userId.length < 1 || userId.length > 200) {
    throw new TypeError("A verified player account subject is required.");
  }
  const digest = new Uint8Array(await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(userId)
  ));
  const opaque = [...digest.slice(0, 16)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
  return "pw_" + opaque;
}
