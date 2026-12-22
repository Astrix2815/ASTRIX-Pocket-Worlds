import test from "node:test";
import assert from "node:assert/strict";
import { createNeonObjectStorage } from "./src/neon-object-storage.js";

const env = {
  AWS_ENDPOINT_URL_S3: "https://objects.example",
  AWS_REGION: "ap-southeast-1",
  AWS_ACCESS_KEY_ID: "test-access-key",
  AWS_SECRET_ACCESS_KEY: "test-secret-key"
};
const key = "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa";

test("signs private Neon Object Storage PUT, GET and DELETE requests with path-style URLs", async () => {
  const calls = [];
  const storage = createNeonObjectStorage(env, async (url, init) => {
    calls.push({ url: String(url), init });
    if (init.method === "GET") return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    return new Response(null, { status: 200 });
  });

  await storage.put(key, new Uint8Array([1, 2, 3]), "image/png");
  const bytes = await storage.get(key);
  await storage.delete(key);

  assert.deepEqual([...bytes], [1, 2, 3]);
  assert.equal(calls.length, 3);
  for (const call of calls) {
    assert.equal(new URL(call.url).pathname, "/player-assets/" + key);
    assert.match(call.init.headers.authorization, /^AWS4-HMAC-SHA256 Credential=test-access-key\//);
    assert.match(call.init.headers.authorization, /SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date/);
    assert.match(call.init.headers.authorization, /Signature=[0-9a-f]{64}$/);
    assert.match(call.init.headers["x-amz-date"], /^\d{8}T\d{6}Z$/);
    assert.equal(call.init.headers["x-amz-content-sha256"].length, 64);
  }
  assert.equal(calls[0].init.method, "PUT");
  assert.equal(calls[0].init.headers["content-type"], "image/png");
  assert.equal(calls[1].init.method, "GET");
  assert.equal(calls[2].init.method, "DELETE");
});

test("treats deleting an already absent object as successful", async () => {
  const storage = createNeonObjectStorage(env, async () => new Response(null, { status: 404 }));
  await assert.doesNotReject(storage.delete(key));
});

test("rejects missing credentials and unsafe object keys before network requests", () => {
  assert.throws(() => createNeonObjectStorage({}), /not configured/);
  const storage = createNeonObjectStorage(env, async () => {
    assert.fail("must not make a request for an unsafe key");
  });
  return assert.rejects(storage.get("../another-user"), /Object key is invalid/);
});

test("rejects non-HTTPS or credential-bearing storage endpoints", () => {
  assert.throws(() => createNeonObjectStorage({ ...env, AWS_ENDPOINT_URL_S3: "http://objects.example" }), /HTTPS/);
  assert.throws(() => createNeonObjectStorage({ ...env, AWS_ENDPOINT_URL_S3: "https://user:pass@objects.example" }), /HTTPS/);
});
