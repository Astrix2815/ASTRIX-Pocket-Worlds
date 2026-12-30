# ASTRIX Remote AI Agent Bridge

An isolated Cloudflare Worker exposing a remote MCP endpoint for ChatGPT to dispatch and monitor tasks on Manus and OpenHands Cloud. WorkBuddy is excluded. It is deliberately separate from the production game Worker and does not touch game saves, Neon, or player data.

## Current tools

- `agent_dispatch`: starts exactly one provider task for the fixed repository `Astrix2815/ASTRIX-Pocket-Worlds`.
- `agent_status`: checks a previously returned task/conversation ID.

Every dispatched prompt includes the repository identity, exclusive scope, forbidden paths, and branch/PR-only safety requirements. Provider credentials and task tickets are never returned to the MCP caller.

## Required Worker secrets

Set these exact, case-sensitive names with Wrangler secrets or Cloudflare Worker Settings → Variables and Secrets. Never commit them or paste them into GitHub.

- `MCP_ACCESS_TOKEN`: a long random secret used by ChatGPT to authenticate to this MCP endpoint.
- `MANUS_API_KEY`: the Manus API key, using the exact secret name already configured in Cloudflare.
- `OPENHAND_API_KEY`: the OpenHands Cloud API key, using the exact secret name already configured in Cloudflare.

The Worker reads `env.MANUS_API_KEY` for Manus and `env.OPENHAND_API_KEY` for OpenHands. Do not rename these secrets unless the Worker code and deployment configuration are changed together.

## Deploy (not run by this PR)

This Worker has its own Wrangler configuration and must be deployed as a separate service, never over `astrix-pocket-worlds`.

```sh
cd services/agent-bridge
npx wrangler secret put MCP_ACCESS_TOKEN
npx wrangler secret put MANUS_API_KEY
npx wrangler secret put OPENHAND_API_KEY
npx wrangler deploy
```

The repository does not contain these values. A production deployment is intentionally not part of this PR.

## Connect to ChatGPT

After deployment, add the public HTTPS MCP URL `https://<worker-subdomain>.workers.dev/mcp` as a custom MCP server in ChatGPT and configure Bearer authentication using the same `MCP_ACCESS_TOKEN`. ChatGPT must support custom MCP apps for the account/workspace.

## Provider API references

- Manus API v2: https://open.manus.ai/docs/v2/introduction
- OpenHands Cloud API v1: https://docs.openhands.dev/openhands/usage/cloud/cloud-api
- ChatGPT custom MCP servers: https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers

## Safety and known limitations

- Provider task execution may consume plan quotas or credits. Check account limits before dispatching.
- The current version does not persist an independent task ledger or enforce cross-task path locks; callers must provide non-overlapping scopes. Add a Durable Object/SQLite ledger and overlap detection before multi-agent batch dispatch.
- No task is dispatched automatically on deploy. No secrets are committed. No production game Worker is modified.
