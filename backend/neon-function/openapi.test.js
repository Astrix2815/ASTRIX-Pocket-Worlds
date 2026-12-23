import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const contractPath = fileURLToPath(new URL("./openapi.v1.json", import.meta.url));
const contract = JSON.parse(readFileSync(contractPath, "utf8"));

test("publishes an OpenAPI 3.1 contract for the supported v1 routes", () => {
  assert.equal(contract.openapi, "3.1.0");
  assert.equal(contract.info.version, "1.0.0");
  for (const route of [
    "/api/v1/worlds",
    "/api/v1/worlds/public",
    "/api/v1/worlds/{id}",
    "/api/v1/worlds/{id}/members",
    "/api/v1/worlds/{id}/revisions",
    "/api/v1/worlds/{id}/restore",
    "/api/v1/assets",
    "/api/v1/assets/{id}",
    "/api/v1/player-save",
    "/api/v1/moderation/identity",
    "/api/v1/moderation/blocks",
    "/api/v1/moderation/reports"
  ]) {
    assert.ok(contract.paths[route], "missing OpenAPI path " + route);
  }
});

test("documents authentication on every cloud-data operation and unique operation IDs", () => {
  const operationIds = [];
  for (const [route, pathItem] of Object.entries(contract.paths)) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (!["get", "post", "put", "delete", "patch"].includes(method)) continue;
      assert.deepEqual(operation.security, [{ BearerAuth: [] }], route + " " + method);
      assert.ok(operation.operationId, route + " " + method + " has no operationId");
      operationIds.push(operation.operationId);
      assert.ok(operation.responses?.["401"], route + " " + method + " has no 401 response");
    }
  }
  assert.equal(new Set(operationIds).size, operationIds.length, "operationId values must be unique");
});
