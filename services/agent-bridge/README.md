# ASTRIX Remote AI Agent Bridge

An isolated Cloudflare Worker exposing an OAuth-protected MCP endpoint for dispatching and monitoring **Manus** and **OpenHands Cloud only**. WorkBuddy is excluded. The bridge is separate from the production game Worker and does not access game saves, Neon or player data.

## MCP tools

- agent_dispatch: create one provider task for the fixed repository Astrix2815/ASTRIX-Pocket-Worlds.
- agent_status: poll provider progress using the bridge task ID returned by dispatch.
- agent_tasks: list the durable task ledger and active locks.
- agent_release: release a path lock after provider completion has been checked.

## Provider profiles

### Manus

The bridge sends Manus API v2 agent_profile. It is an agent profile, not a model ID.

- lite is the default to limit credit use.
- standard, max, max-medium, max-high, max-extra, max-ultra, and flex are available when explicitly selected.
- The provider account can downgrade managed profiles or reject Flex if Flex is not configured. Higher Max reasoning levels can use more credits.

Pass agent_profile in agent_dispatch only when provider is manus.

### OpenHands Cloud

The bridge accepts llm_profile in the OpenHands Cloud start request. This must be the exact name of a saved LLM profile available to the OpenHands Cloud account. Create/select profiles in OpenHands Cloud under Settings > LLM and ensure the selected OpenHands Agent Profile uses that LLM profile. If no llm_profile is supplied, OpenHands uses its configured default.

Optionally set the non-secret Worker variable OPENHANDS_LLM_PROFILE to the exact saved profile name, or pass llm_profile per dispatch. Do not invent a model ID or create OPENHANDS_MODEL; a saved OpenHands LLM profile determines the model and provider credentials.

## Safe parallel dispatch

agent_dispatch requires:
- A unique request_id (retries with the same ID and same profile return the stored result and do not call the provider again).
- A descriptive scope.
- Explicit allowed_paths prefixes and forbidden_paths.

A single Durable Object serializes reservations for this repository. Parent/child path overlaps are rejected while another task is dispatching, starting, submitted, working or awaiting input/release. Separate scopes such as images/npc-character-sheets and frontend/src/game can run together. Do not use wildcards in paths.

Path locks remain until the caller checks provider completion and invokes agent_release with confirmed_complete: true. The ledger stores selected profile names and task metadata, never API keys.

## Required Worker configuration

### astrix-agent-auth (deploy first)

- KV namespace binding OAUTH_KV.
- Secret MCP_ACCESS_TOKEN (the high-entropy passphrase you generated).
- OAuth issuer: https://astrix-agent-auth.chillchill1825.workers.dev.

See ../agent-bridge-auth/README.md. Create the KV namespace, replace the placeholder namespace ID in the auth Worker's Wrangler config, add the passphrase as a secret on the auth Worker, then deploy it.

### astrix-agent-bridge

- Secrets MANUS_API_KEY and OPENHAND_API_KEY.
- Durable Object binding TASK_LEDGER and the v1 SQLite migration.
- Service binding AUTH_SERVER to astrix-agent-auth.
- MCP_SERVER_URL must exactly match the public MCP endpoint configured in ChatGPT.

Keep secrets in their correct places: MCP_ACCESS_TOKEN on the auth Worker; MANUS_API_KEY and OPENHAND_API_KEY on the bridge Worker. The old static Bearer-token check has been removed from the MCP resource server.

Deploy the isolated bridge only after the auth Worker is live:
    cd services/agent-bridge
    npx wrangler secret put MANUS_API_KEY
    npx wrangler secret put OPENHAND_API_KEY
    npx wrangler deploy

Do not deploy this Wrangler config over the production game Worker astrix-pocket-worlds.

## Connect ChatGPT

Add https://astrix-agent-bridge.chillchill1825.workers.dev/mcp as a custom MCP server. ChatGPT should discover protected-resource metadata, start the OAuth authorization-code + PKCE flow, open the auth Worker consent page, and receive an OAuth token after the owner enters MCP_ACCESS_TOKEN and approves the requested scopes. Do not paste the passphrase into ChatGPT as a bearer/API key.

## Verification

- GET /health reports service astrix-agent-bridge, durable_ledger true and oauth true.
- Unauthenticated POST /mcp returns a 401 OAuth challenge with protected-resource metadata.
- OAuth discovery returns issuer, authorization/token endpoints, PKCE S256 and supported scopes.
- Dispatch tests verify Manus agent_profile and OpenHands llm_profile are sent as actual API fields.
- Real provider integration is successful only after each provider returns a real task/start-task ID and a task URL. CI does not dispatch provider work.

## Provider/API references

- Manus task creation and profile options: https://open.manus.ai/docs/v2/task.create
- OpenHands LLM profiles: https://docs.openhands.dev/openhands/usage/agent-canvas/llm-profiles
- ChatGPT MCP OAuth: https://developers.openai.com/plugins/build/auth
- Cloudflare Workers OAuth Provider: https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/

## Safety limits

- No provider keys, OAuth tokens or bridge passphrase are returned from the MCP API.
- No task is auto-dispatched by deployment.
- The bridge never merges or deploys game code.
- Every provider prompt requires a dedicated branch/PR and excludes secrets/player data.
- Stop if paid credits, paid APIs or unavailable quota are required.
- Check exact branch/commit, allowed paths, tests/CI and evidence before marking provider work complete.
