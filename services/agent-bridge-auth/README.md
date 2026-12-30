# ASTRIX Agent Bridge OAuth Authorization Worker

This is the separate OAuth 2.1 authorization server for ChatGPT. It issues access tokens for the astrix-agent-bridge resource server, using Cloudflare's maintained workers-oauth-provider package (CIMD, DCR, PKCE S256, resource-bound tokens and discovery).

## Required configuration

1. Create a Cloudflare KV namespace:
       npx wrangler kv namespace create OAUTH_KV
2. Put the returned namespace ID in wrangler.toml at kv_namespaces[0].id.
3. Set the same high-entropy MCP_ACCESS_TOKEN passphrase generated for this bridge:
       npx wrangler secret put MCP_ACCESS_TOKEN
4. Deploy this authorization Worker before deploying astrix-agent-bridge:
       npx wrangler deploy

The passphrase is entered only on the HTTPS authorization page. It is not a bearer token for ChatGPT and is never sent to Manus/OpenHands. The OAuth provider issues the tokens ChatGPT uses with the MCP resource server.

## OAuth behavior

- Authorization code + PKCE (S256), Client ID Metadata Documents and DCR compatibility.
- OAuth discovery and token endpoints are provided by the Cloudflare package.
- /authorize validates the MCP authorization request, verifies the passphrase, displays the client and scopes, and requires explicit approval.
- The service binding exposes validateToken to the MCP Worker without public Internet token checks.
- Tokens are bound to the exact resource URL in MCP_SERVER_URL.
- The passphrase comparison is constant-time; consent UI is no-store, non-frameable and has a restrictive Content Security Policy.

## Secret placement

MCP_ACCESS_TOKEN belongs on this astrix-agent-auth Worker. MANUS_API_KEY and OPENHAND_API_KEY belong on the separate astrix-agent-bridge Worker. Do not put provider API keys on the auth Worker.
