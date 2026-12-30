import test from "node:test";
import assert from "node:assert/strict";
import worker from "./src/index.js";

const token = "bridge-test-token";
const env = { MCP_ACCESS_TOKEN: token, ALLOWED_REPOSITORY: "Astrix2815/ASTRIX-Pocket-Worlds" };

async function rpc(message, overrides = {}, headers = {}) {
  const request = new Request("https://bridge.example/mcp", {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json", ...headers },
    body: JSON.stringify(message)
  });
  return worker.fetch(request, { ...env, ...overrides });
}

test("health endpoint reports isolated bridge without provider secrets", async () => {
  const response = await worker.fetch(new Request("https://bridge.example/health"), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, "astrix-agent-bridge");
  assert.equal(body.repository, "Astrix2815/ASTRIX-Pocket-Worlds");
  assert.equal("secrets" in body, false);
});

test("MCP endpoint rejects requests without bridge bearer token", async () => {
  const response = await worker.fetch(new Request("https://bridge.example/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
  }), env);
  assert.equal(response.status, 401);
});

test("MCP initialize advertises tool capability and supported protocol", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
  const body = await response.json();
  assert.equal(body.result.serverInfo.name, "astrix-agent-bridge");
  assert.equal(body.result.protocolVersion, "2025-03-26");
});

test("tools/list exposes only dispatch and status tools", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const body = await response.json();
  assert.deepEqual(body.result.tools.map((tool) => tool.name), ["agent_dispatch", "agent_status"]);
  assert.deepEqual(body.result.tools[0].inputSchema.properties.provider.enum, ["manus", "openhands"]);
});

test("Manus dispatch fails closed when MANUS_API_KEY is absent", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 3, method: "tools/call",
    params: { name: "agent_dispatch", arguments: {
      provider: "manus", task: "Please inspect the assigned subsystem carefully.",
      scope: "docs/only", forbidden_paths: ["frontend/src"]
    } }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /MANUS_API_KEY is not configured/);
});

test("OpenHands dispatch fails closed when OPENHAND_API_KEY is absent", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 4, method: "tools/call",
    params: { name: "agent_dispatch", arguments: {
      provider: "openhands", task: "Please inspect the assigned subsystem carefully.",
      scope: "docs/only", forbidden_paths: ["frontend/src"]
    } }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /OPENHAND_API_KEY is not configured/);
});

test("dispatch validates exclusive scope before calling a provider", async () => {
  const response = await rpc({
    jsonrpc: "2.0", id: 5, method: "tools/call",
    params: { name: "agent_dispatch", arguments: {
      provider: "manus", task: "Please inspect the assigned subsystem carefully.",
      scope: "", forbidden_paths: []
    } }
  });
  const body = await response.json();
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /Invalid task, scope/);
});

test("unknown JSON-RPC methods return method-not-found", async () => {
  const response = await rpc({ jsonrpc: "2.0", id: 6, method: "not/a-method" });
  const body = await response.json();
  assert.equal(body.error.code, -32601);
});
