import test from "node:test";
import assert from "node:assert/strict";
import { TaskLedger } from "./src/task-ledger.js";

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

function createLedger() {
  const storage = new MemoryStorage();
  return new TaskLedger({ storage });
}

function reserve(request_id, allowed_paths, overrides = {}) {
  return {
    request_id,
    provider: "manus",
    scope: "test-only scope",
    allowed_paths,
    forbidden_paths: ["backend"],
    ...overrides
  };
}

test("ledger stores task identity and returns the same task for an idempotent retry", async () => {
  const ledger = createLedger();
  const first = await ledger.reserve(reserve("manus-task-0001", ["images/npc-character-sheets"]));
  const replay = await ledger.reserve(reserve("manus-task-0001", ["images/npc-character-sheets"]));
  assert.equal(first.ok, true);
  assert.equal(first.replayed, false);
  assert.equal(replay.ok, true);
  assert.equal(replay.replayed, true);
  assert.equal(replay.task.task_id, first.task.task_id);
  assert.equal((await ledger.list()).tasks.length, 1);
});

test("ledger rejects parent-child path overlaps while a task is active", async () => {
  const ledger = createLedger();
  const first = await ledger.reserve(reserve("openhands-task-001", ["frontend/src/game"]));
  const second = await ledger.reserve(reserve("manus-task-0002", ["frontend/src/game/npc-character-art.ts"], { provider: "manus" }));
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(second.conflict.task_id, first.task.task_id);
  assert.equal(second.conflict.overlapping_path, "frontend/src/game/npc-character-art.ts");
});

test("ledger permits disjoint tasks to run simultaneously", async () => {
  const ledger = createLedger();
  const results = await Promise.all([
    ledger.reserve(reserve("manus-task-0003", ["images/npc-character-sheets"])),
    ledger.reserve(reserve("openhands-task-002", ["frontend/src/game"]))
  ]);
  assert.deepEqual(results.map((result) => result.ok), [true, true]);
});

test("concurrent overlapping reservations are serialized and only one wins", async () => {
  const ledger = createLedger();
  const results = await Promise.all([
    ledger.reserve(reserve("manus-task-0004", ["docs/art-direction"])),
    ledger.reserve(reserve("openhands-task-003", ["docs/art-direction/nexus-city.md"], { provider: "openhands" }))
  ]);
  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.equal(results.filter((result) => result.conflict).length, 1);
});

test("allowed and forbidden paths cannot overlap", async () => {
  const ledger = createLedger();
  const result = await ledger.reserve(reserve("manus-task-0005", ["frontend/src"], { forbidden_paths: ["frontend"] }));
  assert.equal(result.ok, false);
  assert.match(result.error, /overlaps a forbidden path/);
});

test("invalid traversal and wildcard paths are rejected", async () => {
  const ledger = createLedger();
  for (const path of ["../secrets", "/etc/passwd", "frontend/**", "frontend\\src"]) {
    const result = await ledger.reserve(reserve("invalid-task-" + String(path.length).padStart(2, "0"), [path]));
    assert.equal(result.ok, false);
  }
});

test("task status and provider identifiers can be updated after submission", async () => {
  const ledger = createLedger();
  const task = (await ledger.reserve(reserve("openhands-task-004", ["frontend/src/game"], { provider: "openhands" }))).task;
  await ledger.complete({
    task_id: task.task_id, provider_start_task_id: "start-123", status: "starting"
  });
  const updated = await ledger.complete({
    task_id: task.task_id,
    provider_task_id: "conversation-456",
    task_url: "https://app.all-hands.dev/conversations/conversation-456",
    status: "working"
  });
  assert.equal(updated.task.provider_start_task_id, "start-123");
  assert.equal(updated.task.provider_task_id, "conversation-456");
  assert.equal(updated.task.status, "working");
});

test("locks cannot be released until provider status is terminal and confirmed", async () => {
  const ledger = createLedger();
  const task = (await ledger.reserve(reserve("openhands-task-005", ["frontend/src/game"], { provider: "openhands" }))).task;
  const early = await ledger.release({ task_id: task.task_id, confirmed_complete: true });
  assert.equal(early.ok, false);
  assert.match(early.error, /Poll agent_status/);
  await ledger.complete({ task_id: task.task_id, status: "awaiting_release" });
  const unconfirmed = await ledger.release({ task_id: task.task_id, confirmed_complete: false });
  assert.equal(unconfirmed.ok, false);
  const released = await ledger.release({ task_id: task.task_id, confirmed_complete: true, note: "Provider reported execution finished." });
  assert.equal(released.task.status, "released");
  const next = await ledger.reserve(reserve("openhands-task-006", ["frontend/src/game"], { provider: "openhands" }));
  assert.equal(next.ok, true);
});

test("failed dispatch removes its path lock", async () => {
  const ledger = createLedger();
  const task = (await ledger.reserve(reserve("openhands-task-007", ["frontend/src/game"]))).task;
  await ledger.fail({ task_id: task.task_id, error: "Provider authentication failed." });
  const next = await ledger.reserve(reserve("manus-task-0008", ["frontend/src/game"], { provider: "manus" }));
  assert.equal(next.ok, true);
});
