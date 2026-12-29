import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyMigrations } from "../migrations/verify.mjs";

function withMigrations(files, run) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "pocket-world-migrations-"));
  try {
    for (const [filename, source] of Object.entries(files)) {
      writeFileSync(path.join(directory, filename), source);
    }
    return run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("validates the repository's ordered transactional migrations without connecting to Neon", () => {
  const directory = fileURLToPath(new URL("../migrations/", import.meta.url));
  const result = verifyMigrations(directory);
  assert.deepEqual(result.versions, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(result.files.length, 9);
});

test("rejects a missing migration version", () => {
  withMigrations({
    "0001_first.sql": "-- first\nBEGIN;\nSELECT 1;\nCOMMIT;\n",
    "0003_third.sql": "-- third\nBEGIN;\nSELECT 3;\nCOMMIT;\n"
  }, (directory) => {
    assert.throws(() => verifyMigrations(directory), /expected 0002/);
  });
});

test("rejects migrations without an explicit transaction envelope", () => {
  withMigrations({
    "0001_first.sql": "CREATE TABLE example (id integer);\n"
  }, (directory) => {
    assert.throws(() => verifyMigrations(directory), /BEGIN.*COMMIT/);
  });
});

test("rejects unsafe or ambiguous migration filenames", () => {
  withMigrations({
    "1_create_table.sql": "BEGIN;\nSELECT 1;\nCOMMIT;\n"
  }, (directory) => {
    assert.throws(() => verifyMigrations(directory), /NNNN_lowercase_description/);
  });
});

test("rejects empty migration directories", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "pocket-world-empty-migrations-"));
  try {
    assert.throws(() => verifyMigrations(directory), /No SQL migrations/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
