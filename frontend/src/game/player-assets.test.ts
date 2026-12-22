import test from "node:test";
import assert from "node:assert/strict";
import { PlayerAssetsClient, PlayerAssetsApiError } from "./player-assets.js";

function expectCapture(
  value: { url: string; init: RequestInit } | null
): asserts value is { url: string; init: RequestInit } {
  assert.ok(value);
}

const asset = {
  id: "3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa",
  contentType: "image/png",
  byteSize: 3,
  width: 1,
  height: 1,
  createdAt: "2026-12-22T00:00:00.000Z",
  status: "ready"
};

test("validates HTTPS endpoints and refuses unconfigured URLs", () => {
  assert.throws(() => new PlayerAssetsClient("", async () => "token"), /not configured/);
  assert.throws(() => new PlayerAssetsClient("http://cloud.example", async () => "token"), /HTTPS/);
  assert.doesNotThrow(() => new PlayerAssetsClient("https://cloud.example", async () => "token"));
  assert.doesNotThrow(() => new PlayerAssetsClient("http://localhost:8080", async () => "token"));
});

test("requires a fresh account token before any request", async () => {
  let calls = 0;
  const client = new PlayerAssetsClient("https://cloud.example", async () => null, async () => {
    calls += 1;
    return Response.json({});
  });
  await assert.rejects(client.list(), (error) =>
    error instanceof PlayerAssetsApiError && error.status === 401
  );
  assert.equal(calls, 0);
});

test("lists the signed-in account's cloud images", async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const client = new PlayerAssetsClient("https://cloud.example/", async () => "signed-jwt", async (url, init) => {
    calls.push({ url: String(url), init });
    return Response.json({ assets: [asset] });
  });
  assert.deepEqual(await client.list(), [asset]);
  assert.equal(calls[0].url, "https://cloud.example/api/assets");
  assert.equal(new Headers(calls[0].init.headers).get("authorization"), "Bearer signed-jwt");
  assert.equal(calls[0].init.cache, "no-store");
});

test("uploads only supported bounded image blobs as raw bytes", async () => {
  let captured: { url: string; init: RequestInit } | null = null;
  const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });
  const client = new PlayerAssetsClient("https://cloud.example", async () => "jwt", async (url, init) => {
    captured = { url: String(url), init };
    return Response.json({ asset }, { status: 201 });
  });
  assert.deepEqual(await client.upload(blob), asset);
  expectCapture(captured);
  const capture = captured;
  assert.equal(capture.url, "https://cloud.example/api/assets");
  assert.equal(capture.init.method, "POST");
  assert.equal(new Headers(capture.init.headers).get("content-type"), "image/png");
  assert.equal(capture.init.body, blob);
  assert.equal(capture.init.signal instanceof AbortSignal, true);
});

test("rejects unsupported, empty and oversized images before network access", async () => {
  let calls = 0;
  const client = new PlayerAssetsClient("https://cloud.example", async () => "jwt", async () => {
    calls += 1;
    return Response.json({ asset });
  });
  await assert.rejects(client.upload(new Blob(["x"], { type: "image/svg+xml" })), /PNG, JPEG and WebP/);
  await assert.rejects(client.upload(new Blob([], { type: "image/png" })), /non-empty/);
  await assert.rejects(client.upload(new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: "image/png" })), /8 MB/);
  assert.equal(calls, 0);
});

test("downloads image bytes only from a valid supported media response", async () => {
  const client = new PlayerAssetsClient("https://cloud.example", async () => "jwt", async (url) => {
    assert.equal(String(url), "https://cloud.example/api/assets/" + asset.id);
    return new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/png" } });
  });
  const blob = await client.download(asset.id);
  assert.equal(blob.type, "image/png");
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], [1, 2, 3]);
});

test("rejects malformed IDs before network access", async () => {
  let calls = 0;
  const client = new PlayerAssetsClient("https://cloud.example", async () => "jwt", async () => {
    calls += 1;
    return Response.json({});
  });
  await assert.rejects(client.download("../secret"), /ID is invalid/);
  await assert.rejects(client.delete("not-a-uuid"), /ID is invalid/);
  assert.equal(calls, 0);
});

test("deletes only the selected cloud asset", async () => {
  let url = "";
  const client = new PlayerAssetsClient("https://cloud.example", async () => "jwt", async (input, init) => {
    url = String(input);
    assert.equal(init?.method, "DELETE");
    return Response.json({ ok: true });
  });
  await client.delete(asset.id);
  assert.equal(url, "https://cloud.example/api/assets/" + asset.id);
});

test("surfaces server status and preserves offline local files when cloud API fails", async () => {
  const client = new PlayerAssetsClient("https://cloud.example", async () => "jwt", async () =>
    Response.json({ error: "Quota reached.", code: "ASSET_QUOTA_REACHED" }, { status: 409 })
  );
  await assert.rejects(client.upload(new Blob(["x"], { type: "image/png" })), (error) =>
    error instanceof PlayerAssetsApiError &&
    error.status === 409 &&
    error.code === "ASSET_QUOTA_REACHED"
  );
});
