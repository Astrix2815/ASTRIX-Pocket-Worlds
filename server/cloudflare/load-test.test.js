import test from "node:test";
import assert from "node:assert/strict";
import { parseLoadTestTokens } from "./load-test-utils.js";
import { numberArg, parseArgs } from "./load-test.mjs";

function jwt(sub, exp = 2_000_000_000, role = "authenticated") {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub, exp, role })).toString("base64url");
  return header + "." + payload + ".signature";
}

test("parses command-line options and bounds load parameters", () => {
  assert.deepEqual(parseArgs(["--url", "wss://example.test/lobby", "--clients", "4"]), {
    url: "wss://example.test/lobby",
    clients: "4"
  });
  assert.equal(numberArg({ clients: "4" }, "clients", 8, 2, 32), 4);
  assert.throws(() => numberArg({ clients: "33" }, "clients", 8, 2, 32), /integer from 2 to 32/);
});

test("accepts short-lived authenticated JWTs from distinct accounts", () => {
  const tokens = [jwt("player-a"), jwt("player-b")];
  assert.deepEqual(parseLoadTestTokens(JSON.stringify(tokens), 1_900_000_000), tokens);
});

test("rejects reuse of one account across simulated clients", () => {
  const token = jwt("same-player");
  assert.throws(() => parseLoadTestTokens(JSON.stringify([token, token]), 1_900_000_000), /different account/);
});

test("rejects expired, not-yet-valid, unauthenticated and malformed tokens", () => {
  assert.throws(() => parseLoadTestTokens(JSON.stringify([jwt("a", 10), jwt("b")]), 100), /expired/);
  const notYetValid = jwt("player-c").split(".");
  notYetValid[1] = Buffer.from(JSON.stringify({ sub: "player-c", exp: 2_000_000_000, nbf: 2_000_000_001, role: "authenticated" })).toString("base64url");
  assert.throws(() => parseLoadTestTokens(JSON.stringify([notYetValid.join("."), jwt("player-d")]), 1_900_000_000), /expired/);
  assert.throws(() => parseLoadTestTokens(JSON.stringify([jwt("a"), jwt("b", 2_000_000_000, "anonymous")]), 1), /authenticated subject/);
  assert.throws(() => parseLoadTestTokens("not-json"), /JSON array/);
  assert.throws(() => parseLoadTestTokens(JSON.stringify(["not-a-real-jwt.with-another-long-segment", jwt("second-player")]), 1_900_000_000), /three JWT segments/);
});

test("rejects token counts outside the supported room range", () => {
  assert.throws(() => parseLoadTestTokens(JSON.stringify([jwt("only-one")])), /between 2 and 32/);
  assert.throws(() => parseLoadTestTokens(JSON.stringify(Array.from({ length: 33 }, (_, i) => jwt("player-" + i)))), /between 2 and 32/);
});
