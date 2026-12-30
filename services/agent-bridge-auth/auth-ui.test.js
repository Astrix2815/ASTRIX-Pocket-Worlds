import test from "node:test";
import assert from "node:assert/strict";
import { constantTimeEqual, renderConsentPage, renderRetryPage, securityHeaders } from "./src/auth-ui.js";

test("shared passphrase comparison accepts only exact matches", () => {
  assert.equal(constantTimeEqual("a".repeat(64), "a".repeat(64)), true);
  assert.equal(constantTimeEqual("a".repeat(64), "a".repeat(63) + "b"), false);
  assert.equal(constantTimeEqual("short", "longer"), false);
  assert.equal(constantTimeEqual("", ""), true);
});
test("consent page escapes client metadata and displays requested scopes", () => {
  const html = renderConsentPage({
    clientName: "<img src=x onerror=alert(1)>", clientDomain: "chatgpt.com",
    redirectHost: "chatgpt.com", redirectIsLoopback: false, scope: ["mcp:read", "mcp:write"]
  }, "handle-123");
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /mcp:read/);
  assert.match(html, /mcp:write/);
  assert.match(html, /name="access_token"/);
});
test("retry page preserves the handle and selected scopes safely", () => {
  const html = renderRetryPage("<handle>", ["mcp:read", "mcp:write"]);
  assert.match(html, /value="&lt;handle&gt;"/);
  assert.match(html, /name="scope" value="mcp:read"/);
  assert.match(html, /name="scope" value="mcp:write"/);
});
test("consent responses use anti-framing and no-store security headers", () => {
  const headers = securityHeaders();
  assert.equal(headers.get("Cache-Control"), "no-store");
  assert.equal(headers.get("X-Frame-Options"), "DENY");
  assert.match(headers.get("Content-Security-Policy"), /frame-ancestors 'none'/);
});
