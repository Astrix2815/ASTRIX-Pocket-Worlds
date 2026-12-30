import { AuthorizationError, OAuthAuthorizationServer } from "@cloudflare/workers-oauth-provider";
import { WorkerEntrypoint, env } from "cloudflare:workers";
import { constantTimeEqual, renderConsentPage, renderRetryPage, securityHeaders } from "./auth-ui.js";

const SCOPES = ["mcp:read", "mcp:write", "offline_access"];
const authorizationServer = new OAuthAuthorizationServer({
  issuer: env.ISSUER,
  resources: [env.MCP_SERVER_URL],
  scopesSupported: SCOPES,
  clientIdMetadataDocumentEnabled: true,
  clientRegistrationEndpoint: "/oauth/register"
});

async function handleAuthorize(request, bindings) {
  const oauth = authorizationServer.getOAuthApi(bindings);
  if (request.method === "GET") {
    const authRequest = await oauth.parseAuthRequest(request);
    const details = await oauth.describeConsent(authRequest);
    const consent = await oauth.beginConsent(authRequest);
    return new Response(renderConsentPage(details, consent.handle), {
      headers: securityHeaders(consent.headers)
    });
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const form = await request.formData();
  const handle = String(form.get("handle") || "");
  const decision = String(form.get("decision") || "");
  if (!handle) return new Response("Missing authorization handle.", { status: 400 });
  if (decision !== "approve") {
    const denied = await oauth.denyConsent(request, handle);
    return new Response(null, { status: 302, headers: denied.headers });
  }
  if (!bindings.MCP_ACCESS_TOKEN) return new Response("MCP_ACCESS_TOKEN is not configured.", { status: 503 });
  const submittedToken = String(form.get("access_token") || "");
  if (!constantTimeEqual(submittedToken, bindings.MCP_ACCESS_TOKEN)) {
    return new Response(renderRetryPage(handle, form.getAll("scope").map(String)), {
      status: 401, headers: securityHeaders()
    });
  }
  const approvedScopes = form.getAll("scope").map(String).filter((scope) => SCOPES.includes(scope));
  if (!approvedScopes.includes("mcp:read")) return new Response("The mcp:read permission is required.", { status: 400 });
  const approved = await oauth.approveConsent(request, handle, { scope: approvedScopes });
  const { redirectTo } = await oauth.completeAuthorization({
    request: approved.request,
    userId: "astrix-owner",
    metadata: {},
    scope: approved.request.scope,
    props: { userId: "astrix-owner" }
  });
  approved.headers.set("Location", redirectTo);
  return new Response(null, { status: 302, headers: approved.headers });
}

export class AuthServer extends WorkerEntrypoint {
  async fetch(request) {
    if (new URL(request.url).pathname === "/authorize") {
      try {
        return await handleAuthorize(request, this.env);
      } catch (error) {
        if (error instanceof AuthorizationError) {
          if (error.redirectTo) return Response.redirect(error.redirectTo, 302);
          return new Response(error.description, { status: 400 });
        }
        return new Response("Authorization request failed.", { status: 400 });
      }
    }
    return authorizationServer.fetch(request, this.env, this.ctx);
  }
  validateToken(resource, token) {
    return authorizationServer.validateToken(resource, token, this.env);
  }
}
export default AuthServer;
