import test from "node:test";
import assert from "node:assert/strict";
import { handleNexusAiApi, MAX_NEXUS_AI_REQUEST_BYTES } from "./src/nexus-ai-api.js";

const baseEnv = {
  NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
  NEON_AUTH_BASE_URL: "https://auth.example",
  NEXUS_AI_GATEWAY_URL: "https://nexus-ai.example",
  NEXUS_AI_GATEWAY_TOKEN: "gateway-secret",
  NEXUS_AI_ADMIN_USER_IDS: "owner-user-id"
};

function request(body = { task: "Review the architecture" }, method = "POST") {
  return new Request("https://api.example/api/ai/tasks", {
    method,
    headers: { authorization: "Bearer valid-session", "content-type": "application/json" },
    ...(method === "GET" ? {} : { body: JSON.stringify(body) })
  });
}

test("Nexus AI proxy is unavailable until gateway and admin allowlist are configured", async () => {
  const response = await handleNexusAiApi(request(), {
    ...baseEnv,
    NEXUS_AI_ADMIN_USER_IDS: ""
  }, { verifyToken: async () => ({ sub: "owner-user-id" }) });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "NEXUS_AI_NOT_CONFIGURED");
});

test("Nexus AI proxy rejects missing and invalid sessions", async () => {
  const missing = await handleNexusAiApi(new Request("https://api.example/api/ai/tasks", {
    method: "POST", body: JSON.stringify({ task: "Review the architecture" })
  }), baseEnv);
  assert.equal(missing.status, 401);
  assert.equal((await missing.json()).code, "AUTH_REQUIRED");

  const invalid = await handleNexusAiApi(request(), baseEnv, {
    verifyToken: async () => null
  });
  assert.equal(invalid.status, 401);
  assert.equal((await invalid.json()).code, "INVALID_SESSION");
});

test("Nexus AI proxy rejects authenticated non-admin accounts before gateway access", async () => {
  let called = false;
  const response = await handleNexusAiApi(request(), baseEnv, {
    verifyToken: async () => ({ sub: "ordinary-player" }),
    fetch: async () => { called = true; throw new Error("must not be called"); }
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "NEXUS_AI_FORBIDDEN");
  assert.equal(called, false);
});

test("Nexus AI proxy forwards only validated task fields using its server-side token", async () => {
  let forwarded;
  const response = await handleNexusAiApi(request({
    task: "Review the architecture",
    context: "Only supplied source code",
    ignored: "must not be forwarded"
  }), baseEnv, {
    verifyToken: async () => ({ sub: "owner-user-id" }),
    fetch: async (url, options) => {
      forwarded = { url, options };
      return Response.json({
        id: "00000000-0000-0000-0000-000000000001",
        status: "queued",
        created_at: "2026-12-26T12:00:00.000Z",
        status_url: "/v1/tasks/00000000-0000-0000-0000-000000000001",
        reused: false
      }, { status: 202 });
    }
  });
  assert.equal(response.status, 202);
  assert.equal(forwarded.url, "https://nexus-ai.example/v1/tasks");
  assert.equal(forwarded.options.headers.authorization, "Bearer gateway-secret");
  assert.equal(forwarded.options.headers["x-requester-id"], "owner-user-id");
  assert.deepEqual(JSON.parse(forwarded.options.body), {
    task: "Review the architecture",
    context: "Only supplied source code",
    requester_id: "owner-user-id"
  });
  assert.equal((await response.json()).status, "queued");
});

test("Nexus AI proxy rejects oversized and invalid tasks", async () => {
  const oversized = new Request("https://api.example/api/ai/tasks", {
    method: "POST",
    headers: { authorization: "Bearer valid-session" },
    body: JSON.stringify({ task: "A".repeat(MAX_NEXUS_AI_REQUEST_BYTES + 1) })
  });
  const response = await handleNexusAiApi(oversized, baseEnv, {
    verifyToken: async () => ({ sub: "owner-user-id" })
  });
  assert.equal(response.status, 413);
  assert.equal((await response.json()).code, "REQUEST_TOO_LARGE");

  const invalid = await handleNexusAiApi(request({ task: "no" }), baseEnv, {
    verifyToken: async () => ({ sub: "owner-user-id" })
  });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).code, "INVALID_TASK");
});

test("Nexus AI proxy supports owner-scoped task polling", async () => {
  let forwarded;
  const response = await handleNexusAiApi(new Request(
    "https://api.example/api/ai/tasks/00000000-0000-0000-0000-000000000001",
    { method: "GET", headers: { authorization: "Bearer valid-session" } }
  ), baseEnv, {
    verifyToken: async () => ({ sub: "owner-user-id" }),
    fetch: async (url, options) => {
      forwarded = { url, options };
      return Response.json({ status: "running", progress: "AI agents are working" });
    }
  });
  assert.equal(response.status, 200);
  assert.equal(forwarded.url, "https://nexus-ai.example/v1/tasks/00000000-0000-0000-0000-000000000001");
  assert.equal(forwarded.options.method, "GET");
  assert.equal(forwarded.options.headers["x-requester-id"], "owner-user-id");
  assert.equal((await response.json()).status, "running");
});

test("Nexus AI proxy only accepts supported methods and HTTPS gateway URLs", async () => {
  const method = await handleNexusAiApi(new Request(
    "https://api.example/api/ai/tasks", { method: "GET" }
  ), baseEnv);
  assert.equal(method.status, 405);
  const insecure = await handleNexusAiApi(request(), {
    ...baseEnv,
    NEXUS_AI_GATEWAY_URL: "http://nexus-ai.example"
  }, { verifyToken: async () => ({ sub: "owner-user-id" }) });
  assert.equal(insecure.status, 503);
});
