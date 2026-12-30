function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}
export function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const encoder = new TextEncoder();
  const a = encoder.encode(left), b = encoder.encode(right);
  const length = Math.max(a.length, b.length);
  let difference = a.length ^ b.length;
  for (let index = 0; index < length; index += 1) difference |= (a[index] || 0) ^ (b[index] || 0);
  return difference === 0;
}
function page(title, body) {
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<title>" + escapeHtml(title) + "</title><style>" +
    ":root{color-scheme:dark}body{margin:0;padding:32px 16px;background:#10111b;color:#f3f1ff;font:16px/1.55 system-ui,sans-serif}" +
    "main{max-width:560px;margin:5vh auto;padding:28px;border:1px solid #34364f;border-radius:16px;background:#191b2b}" +
    "h1{font-size:1.35rem;margin:0 0 16px}p{color:#c7c8da}label{display:block;margin:14px 0}" +
    "input[type=password]{box-sizing:border-box;width:100%;padding:12px;border:1px solid #555873;border-radius:8px;background:#10111b;color:#fff}" +
    "button{padding:11px 16px;margin:8px 8px 0 0;border:0;border-radius:8px;background:#9b7bff;color:#10111b;font-weight:700}" +
    "button[name=decision][value=deny]{background:#34364f;color:#fff}small{color:#a7a9c2}</style></head><body><main>" +
    body + "</main></body></html>";
}
export function renderConsentPage(details, handle) {
  const scopes = Array.isArray(details.scope) ? details.scope : [];
  const controls = scopes.map((scope) => "<label><input type=\"checkbox\" name=\"scope\" value=\"" +
    escapeHtml(scope) + "\" checked> " + escapeHtml(scope) + "</label>").join("");
  const client = details.clientName || "An MCP client";
  const domain = details.clientDomain ? "<p>Verified client domain: <strong>" + escapeHtml(details.clientDomain) + "</strong></p>" : "";
  const loopback = details.redirectIsLoopback ? "<p>This sends access to an application running on your computer.</p>" : "";
  return page("Authorize ASTRIX Agent Bridge",
    "<h1>Authorize " + escapeHtml(client) + "?</h1>" +
    "<p>ChatGPT is requesting access to your ASTRIX agent bridge. Tokens will be sent to <strong>" +
    escapeHtml(details.redirectHost || "the MCP client") + "</strong>.</p>" + domain + loopback +
    "<form method=\"post\" action=\"/authorize\"><input type=\"hidden\" name=\"handle\" value=\"" +
    escapeHtml(handle) + "\"><p><strong>Confirm account ownership</strong></p>" +
    "<label for=\"access_token\">MCP access passphrase</label>" +
    "<input id=\"access_token\" type=\"password\" name=\"access_token\" required autocomplete=\"current-password\">" +
    "<p><strong>Permissions requested</strong></p>" + controls +
    "<button name=\"decision\" value=\"approve\">Authorize ChatGPT</button>" +
    "<button name=\"decision\" value=\"deny\">Deny</button></form>" +
    "<small>The passphrase is checked by this Worker and is never sent to ChatGPT.</small>");
}
export function renderRetryPage(handle, scopes) {
  const hidden = (Array.isArray(scopes) ? scopes : []).map((scope) =>
    "<input type=\"hidden\" name=\"scope\" value=\"" + escapeHtml(scope) + "\">").join("");
  return page("Authorization not completed",
    "<h1>Passphrase not accepted</h1><p>The passphrase did not match. Try again, or deny this authorization request.</p>" +
    "<form method=\"post\" action=\"/authorize\"><input type=\"hidden\" name=\"handle\" value=\"" +
    escapeHtml(handle) + "\">" + hidden +
    "<label for=\"access_token\">MCP access passphrase</label>" +
    "<input id=\"access_token\" type=\"password\" name=\"access_token\" required autocomplete=\"current-password\">" +
    "<button name=\"decision\" value=\"approve\">Try again</button><button name=\"decision\" value=\"deny\">Deny</button></form>");
}
export function securityHeaders(headers = new Headers()) {
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  return headers;
}
