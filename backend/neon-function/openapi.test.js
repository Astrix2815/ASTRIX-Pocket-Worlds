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
    "/api/v1/moderation/admin/reports/{id}"
  ]) {
    assert.ok(contract.paths[route], "missing OpenAPI path " + route);
  }
});

test("documents Player Save v7 and its bounded player-owned character collection", () => {
  const save = contract.components.schemas.PlayerSaveDocument;
  assert.ok(save.properties.schemaVersion.enum.includes(7));
  assert.equal(save.properties.playerCharacters.$ref, "#/components/schemas/PlayerCharacterCollection");
  assert.deepEqual(
    contract.components.schemas.PlayerCharacterCollection.properties.characters.maxItems,
    3
  );
  assert.ok(contract.components.schemas.PlayerCharacterCollection.properties.selectedCharacterId.anyOf.some((entry) => entry.type === "null"));
  assert.equal(
    contract.components.schemas.PlayerCharacter.properties.id.pattern,
    "^player_character_[0-9a-f]{16}$"
  );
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
