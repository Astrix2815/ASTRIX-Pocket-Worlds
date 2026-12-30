import { env } from "cloudflare:workers";
import { OAuthResourceServer, insufficientScope } from "@cloudflare/workers-oauth-provider";
import { handleMcpRequest } from "./worker.js";
export { TaskLedger } from "./task-ledger.js";

const WRITE_TOOLS = new Set(["agent_dispatch", "agent_release"]);

const oauthResourceServer = new OAuthResourceServer({
  resourceMetadata: {
    resource: env.MCP_SERVER_URL,
    authorization_servers: [env.AUTH_SERVER_URL],
    scopes_supported: ["mcp:read", "mcp:write", "offline_access"]
  },
  requiredScopes: ["mcp:read"],
  validateToken: (bindings) => bindings.AUTH_SERVER.validateToken,
  handler: {
    async fetch(request, bindings, ctx) {
      if (request.method === "POST") {
        let message;
        try { message = await request.clone().json(); } catch { message = null; }
        const toolName = message?.method === "tools/call" ? message?.params?.name : null;
        if (WRITE_TOOLS.has(toolName) && !ctx.auth.scope.includes("mcp:write")) {
          return insufficientScope(ctx.auth, ["mcp:write"]);
        }
      }
      return handleMcpRequest(request, bindings);
    }
  }
});

export default {
  async fetch(request, bindings, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json({
        ok: true,
        service: "astrix-agent-bridge",
        repository: "Astrix2815/ASTRIX-Pocket-Worlds",
        durable_ledger: Boolean(bindings.TASK_LEDGER),
        oauth: true
      }, { headers: { "cache-control": "no-store" } });
    }
    if (url.pathname !== "/mcp") return new Response("Not found", { status: 404 });
    return oauthResourceServer.fetch(request, bindings, ctx);
  }
};
