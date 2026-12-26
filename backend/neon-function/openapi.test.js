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
    "/api/v1/moderation/reports",
    "/api/v1/moderation/admin/reports",
    "/api/v1/moderation/admin/reports/{id}",
    "/api/v1/ai/tasks",
    "/api/v1/ai/tasks/{id}"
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

test("documents opaque public account IDs for block and report requests", () => {
  assert.deepEqual(contract.components.schemas.BlockPlayer.required, ["accountId"]);
  assert.equal(contract.components.schemas.BlockPlayer.properties.accountId.pattern, "^pw_[0-9a-f]{32}$");
  assert.deepEqual(contract.components.schemas.PlayerReport.required, ["accountId", "reason"]);
  assert.equal(contract.components.schemas.PlayerReport.properties.accountId.pattern, "^pw_[0-9a-f]{32}$");
});

test("documents moderator-only report listing and audited status transitions", () => {
  const queue = contract.paths["/api/v1/moderation/admin/reports"].get;
  const review = contract.paths["/api/v1/moderation/admin/reports/{id}"].patch;
  assert.deepEqual(queue.security, [{ BearerAuth: [] }]);
  assert.ok(queue.responses["403"]);
  assert.ok(queue.responses["503"]);
  assert.deepEqual(review.security, [{ BearerAuth: [] }]);
  assert.ok(review.responses["403"]);
  assert.ok(review.responses["409"]);
  assert.deepEqual(
    contract.components.schemas.ModerationReviewWrite.properties.status.enum,
    ["reviewing", "resolved", "dismissed"]
  );
});

test("documents Nexus AI as an admin-only task proxy with bounded request fields", () => {
  const operation = contract.paths["/api/v1/ai/tasks"].post;
  assert.deepEqual(operation.security, [{ BearerAuth: [] }]);
  assert.ok(operation.responses["202"]);
  assert.ok(operation.responses["202"]);
  assert.ok(operation.responses["403"]);
  assert.ok(operation.responses["413"]);
  assert.ok(operation.responses["502"]);
  const schema = operation.requestBody.content["application/json"].schema;
  assert.deepEqual(schema.required, ["task"]);
  assert.equal(schema.additionalProperties, false);
  assert.equal(schema.properties.task.maxLength, 12000);
  assert.equal(schema.properties.context.maxLength, 20000);
});


test("documents owner-scoped polling for durable Nexus AI jobs", () => {
  const operation = contract.paths["/api/v1/ai/tasks/{id}"].get;
  assert.deepEqual(operation.security, [{ BearerAuth: [] }]);
  assert.ok(operation.responses["200"]);
  assert.ok(operation.responses["401"]);
  assert.ok(operation.responses["404"]);
  assert.ok(operation.responses["403"]);
});


test("documents owner-scoped polling for durable Nexus AI jobs", () => {
  const operation = contract.paths["/api/v1/ai/tasks/{id}"].get;
  assert.deepEqual(operation.security, [{ BearerAuth: [] }]);
  assert.ok(operation.responses["200"]);
  assert.ok(operation.responses["401"]);
  assert.ok(operation.responses["404"]);
  assert.ok(operation.responses["403"]);
});
