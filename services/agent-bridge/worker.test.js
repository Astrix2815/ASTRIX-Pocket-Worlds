import test from "node:test";
import assert from "node:assert/strict";
import worker, { TaskLedger } from "./src/index.js";

const token = "bridge-test-token";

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
  return {
    MCP_ACCESS_TOKEN: token,
    ALLOWED_REPOSITORY: "Astrix2815/ASTRIX-Pocket-Worlds",
    TASK_LEDGER: binding,
    ...overrides
  };
}

async function rpc(message, env = makeEnv(), headers = {}) {
  const request = new Request("https://bridge.example/mcp", {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json", ...headers },
    body: JSON.stringify(message)
  });
  return worker.fetch(request, env);
}

function dispatchArgs(provider, requestId) {
  return {
    provider, request_id: requestId,
    task: "Please inspect the assigned subsystem carefully and report evidence.",
    scope: "one isolated test scope",
    allowed_paths: ["docs/art-direction"],
    forbidden_paths: ["frontend/src"]
  };
}

test("health endpoint reports the isolated bridge and durable-ledger availability without secrets", async () => {
  const env = makeEnv();
  const response = await worker.fetch(new Request("https://bridge.example/health"), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, "astrix-agent-bridge");
  assert.equal(body.repository, "Astrix2815/ASTRIX-Pocket-Worlds");
  assert.equal(body.durable_ledger, true);
  assert.equal("secrets" in body, false);
});

test("MCP endpoint rejects requests without bridge bearer token", async () => {
  const response = await worker.fetch(new Request("https://bridge.example/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
  }), makeEnv());
  assert.equal(response.status, 401);
});

test("MCP initialize advertises the supported protocol and server version", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
  const body = await response.json();
  assert.equal(body.result.serverInfo.name, "astrix-agent-bridge");
  assert.equal(body.result.serverInfo.version, "0.2.0");
  assert.equal(body.result.protocolVersion, "2025-03-26");
});

test("tools/list exposes dispatch, status, ledger-list and release tools", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const body = await response.json();
  assert.deepEqual(body.result.tools.map((tool) => tool.name), ["agent_dispatch", "agent_status", "agent_tasks", "agent_release"]);
  assert.deepEqual(body.result.tools[0].inputSchema.properties.provider.enum, ["manus", "openhands"]);
  assert.ok(body.result.tools[0].inputSchema.required.includes("allowed_paths"));
});

test("Manus dispatch fails closed when MANUS_API_KEY is absent", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 3, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("manus", "manus-test-001") }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /MANUS_API_KEY is not configured/);
});

test("OpenHands dispatch fails closed when OPENHAND_API_KEY is absent", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 4, method: "tools/call",
    params: { name: "agent_dispatch", arguments: dispatchArgs("openhands", "openhands-test-1") }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /OPENHAND_API_KEY is not configured/);
});

test("dispatch requires explicit allowed paths and a stable request ID", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 5, method: "tools/call",
    params: { name: "agent_dispatch", arguments: {
      provider: "manus", task: "Please inspect the assigned subsystem carefully.",
      scope: "docs/only", forbidden_paths: ["frontend/src"]
    } }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /Invalid task, request_id, scope, allowed_paths/);
});

test("ledger listing does not expose configured provider secrets", async () => {
  const env = makeEnv({ MANUS_API_KEY: "do-not-return-this", OPENHAND_API_KEY: "also-private" });
  const ledgerId = env.TASK_LEDGER.idFromName("Astrix2815/ASTRIX-Pocket-Worlds");
  const stub = env.TASK_LEDGER.get(ledgerId);
  await stub.fetch("https://task-ledger.internal/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      action: "reserve", request_id: "manus-list-test-01", provider: "manus",
      scope: "docs only", allowed_paths: ["docs/art-direction"], forbidden_paths: ["frontend/src"]
    })
  });
  const response = await rpc({
    jsonrpc: "2.0", id: 7, method: "tools/call",
    params: { name: "agent_tasks", arguments: {} }
  }, env);
  const result = JSON.stringify(await response.json());
  assert.match(result, /docs\/art-direction/);
  assert.doesNotMatch(result, /do-not-return-this|also-private/);
});

test("oversized requests are rejected before JSON-RPC parsing", async () => {
  const response = await worker.fetch(new Request("https://bridge.example/mcp", {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json", "content-length": "200000" },
    body: "{}"
  }), makeEnv());
  assert.equal(response.status, 413);
});

test("unknown JSON-RPC methods return method-not-found", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 9, method: "not/a-method" });
  const body = await response.json();
  assert.equal(body.error.code, -32601);
});
