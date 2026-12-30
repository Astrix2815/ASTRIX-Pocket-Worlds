import test from "node:test";
import assert from "node:assert/strict";
import { TaskLedger, handleMcpRequest } from "./src/worker.js";

class MemoryStorage {
  constructor() { this.values = new Map(); this.tail = Promise.resolve(); }
  async get(key) { return this.values.get(key); }
  async put(key, value) { this.values.set(key, structuredClone(value)); }
  transaction(callback) {
    const run = this.tail.then(() => callback({
      get: (key) => this.get(key),
      put: (key, value) => this.put(key, value)
    }));
    this.tail = run.catch(() => {});
    return run;
  }
}
function makeEnv(overrides = {}) {
  const ledger = new TaskLedger({ storage: new MemoryStorage() });
  const binding = {
    idFromName: () => "repository-ledger",
    get: () => ({
      fetch: (input, init) => ledger.fetch(input instanceof Request ? input : new Request(input, init))
    })
  };
  return { TASK_LEDGER: binding, ...overrides };
}
async function rpc(message, env = makeEnv()) {
  const request = new Request("https://bridge.example/mcp", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(message)
  });
  return handleMcpRequest(request, env);
}
function dispatchArgs(provider, requestId, extra = {}) {
  return {
    provider, request_id: requestId,
    task: "Please inspect the assigned subsystem carefully and report evidence.",
    scope: "one isolated test scope",
    allowed_paths: ["docs/art-direction"], forbidden_paths: ["frontend/src"],
    ...extra
  };
}

test("MCP initialize advertises the supported protocol and server version", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize" });
  const body = await response.json();
  assert.equal(body.result.serverInfo.name, "astrix-agent-bridge");
  assert.equal(body.result.serverInfo.version, "0.3.0");
  assert.equal(body.result.protocolVersion, "2025-03-26");
});

test("tools/list exposes the four bridge tools and provider profile options", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const body = await response.json();
  assert.deepEqual(body.result.tools.map((tool) => tool.name),
    ["agent_dispatch", "agent_status", "agent_tasks", "agent_release"]);
  const schema = body.result.tools[0].inputSchema.properties;
  assert.deepEqual(schema.agent_profile.enum,
    ["lite", "standard", "max", "flex", "max-medium", "max-high", "max-extra", "max-ultra"]);
  assert.equal(schema.llm_profile.maxLength, 128);
  assert.deepEqual(body.result.tools[0]._meta.securitySchemes, [
    { type: "oauth2", scopes: ["mcp:read", "mcp:write"] }
  ]);
  assert.deepEqual(body.result.tools[1]._meta.securitySchemes, [
    { type: "oauth2", scopes: ["mcp:read"] }
  ]);
});

test("Manus dispatch fails closed when its API key is absent", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 3, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("manus", "manus-test-001") }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /MANUS_API_KEY is not configured/);
});

test("OpenHands dispatch fails closed when its API key is absent", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 4, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("openhands", "openhands-test-1") }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /OPENHAND_API_KEY is not configured/);
});

test("dispatch rejects invalid provider-specific profile values", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 5, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("manus", "manus-invalid-001", { agent_profile: "unknown-model" }) }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /provider-specific profile/);
});

test("Manus API receives agent_profile and the task ledger records it", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url: String(url), init });
    return Response.json({ task_id: "manus-provider-task-123", task_url: "https://manus.example/task/123" });
  });
  const response = await rpc({
    jsonrpc: "2.0", id: 6, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("manus", "manus-profile-001", { agent_profile: "max-high" }) }
  }, makeEnv({ MANUS_API_KEY: "test-manus-key" }));
  const body = await response.json();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.manus.ai/v2/task.create");
  assert.equal(JSON.parse(calls[0].init.body).agent_profile, "max-high");
  assert.equal(body.result.structuredContent.agent_profile, "max-high");
  assert.equal(body.result.structuredContent.provider_task_id, "manus-provider-task-123");
});

test("Manus defaults to lite when no agent_profile is selected", async (t) => {
  let payload;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    payload = JSON.parse(init.body);
    return Response.json({ task_id: "manus-lite-task-123" });
  });
  const response = await rpc({
    jsonrpc: "2.0", id: 7, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("manus", "manus-profile-002") }
  }, makeEnv({ MANUS_API_KEY: "test-manus-key" }));
  const body = await response.json();
  assert.equal(payload.agent_profile, "lite");
  assert.equal(body.result.structuredContent.agent_profile, "lite");
});

test("OpenHands API receives the exact saved llm_profile when selected", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url: String(url), init });
    return Response.json({ id: "openhands-start-123", status: "QUEUED" });
  });
  const response = await rpc({
    jsonrpc: "2.0", id: 8, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("openhands", "openhands-profile-1", { llm_profile: "DeepSeek V4 Flash (Free)" }) }
  }, makeEnv({ OPENHAND_API_KEY: "test-openhands-key" }));
  const body = await response.json();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://app.all-hands.dev/api/v1/app-conversations");
  const payload = JSON.parse(calls[0].init.body);
  assert.equal(payload.llm_profile, "DeepSeek V4 Flash (Free)");
  assert.equal(payload.selected_repository, "Astrix2815/ASTRIX-Pocket-Worlds");
  assert.equal(body.result.structuredContent.llm_profile, "DeepSeek V4 Flash (Free)");
  assert.equal(body.result.structuredContent.provider_start_task_id, "openhands-start-123");
});

test("OpenHands may use OPENHANDS_LLM_PROFILE as the configured default", async (t) => {
  let payload;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    payload = JSON.parse(init.body);
    return Response.json({ id: "openhands-start-124", status: "QUEUED" });
  });
  const response = await rpc({
    jsonrpc: "2.0", id: 9, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("openhands", "openhands-profile-2") }
  }, makeEnv({ OPENHAND_API_KEY: "test-openhands-key", OPENHANDS_LLM_PROFILE: "Cloud-Free-Profile" }));
  const body = await response.json();
  assert.equal(payload.llm_profile, "Cloud-Free-Profile");
  assert.equal(body.result.structuredContent.llm_profile, "Cloud-Free-Profile");
});

test("dispatch requires explicit allowed paths and stable request ID", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 10, method: "tools/call",
    params: { name: "agent_dispatch", arguments: {
      provider: "manus", task: "Please inspect the assigned subsystem carefully.",
      scope: "docs/only", forbidden_paths: ["frontend/src"]
    } }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /Invalid task, provider-specific profile/);
});

test("ledger listing omits provider secrets and retains selected profile metadata", async () => {
  const env = makeEnv({ MANUS_API_KEY: "do-not-return-this", OPENHAND_API_KEY: "also-private" });
  const ledgerId = env.TASK_LEDGER.idFromName("Astrix2815/ASTRIX-Pocket-Worlds");
  const stub = env.TASK_LEDGER.get(ledgerId);
  await stub.fetch("https://task-ledger.internal/", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "reserve", request_id: "manus-list-test-01", provider: "manus",
      scope: "docs only", allowed_paths: ["docs/art-direction"], forbidden_paths: ["frontend/src"],
      agent_profile: "lite"
    })
  });
  const response = await rpc({
    jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: "agent_tasks", arguments: {} }
  }, env);
  const result = JSON.stringify(await response.json());
  assert.ok(result.includes("docs/art-direction"));
  assert.match(result, /agent_profile/);
  assert.doesNotMatch(result, /do-not-return-this|also-private/);
});

test("oversized requests are rejected before JSON-RPC parsing", async () => {
  const request = new Request("https://bridge.example/mcp", {
    method: "POST", headers: { "content-type": "application/json", "content-length": "200000" }, body: "{}"
  });
  const response = await handleMcpRequest(request, makeEnv());
  assert.equal(response.status, 413);
});

test("unknown JSON-RPC methods return method-not-found", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 12, method: "not/a-method" });
  const body = await response.json();
  assert.equal(body.error.code, -32601);
});
