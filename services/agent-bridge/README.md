# ASTRIX Remote AI Agent Bridge

An isolated Cloudflare Worker exposing an authenticated MCP endpoint for dispatching and monitoring **Manus** and **OpenHands Cloud only**. WorkBuddy is excluded. The bridge is separate from the production game Worker and does not access game saves, Neon or player data.

## MCP tools

- `agent_dispatch`: create one provider task for the fixed repository `Astrix2815/ASTRIX-Pocket-Worlds`.
- `agent_status`: poll provider progress using the bridge task ID returned by dispatch.
- `agent_tasks`: list the durable task ledger and active locks.
- `agent_release`: release a path lock after provider completion has been checked.

## Safe parallel dispatch

`agent_dispatch` requires:
- A unique `request_id` (retries with the same ID return the stored result and do not call the provider again).
- A descriptive `scope`.
- Explicit `allowed_paths` prefixes and `forbidden_paths`.

A single Durable Object serializes reservations for this repository. Parent/child path overlaps are rejected while another task is dispatching, starting, submitted, working or awaiting input/release. Separate scopes such as `images/npc-character-sheets` and `frontend/src/game` can run together. Do not use wildcards in paths. Keep each task's actual edits inside its allowed paths.

Path locks remain until the caller checks that the provider task has completed and invokes `agent_release` with `confirmed_complete: true`. Failed dispatches release their reservation. The ledger stores provider task IDs and status metadata, never API keys.

## Exact Cloudflare Worker secrets

Use these case-sensitive names in the **separate** `astrix-agent-bridge` Worker. Never commit or paste the values into GitHub.

- `MCP_ACCESS_TOKEN`: long random secret authenticating ChatGPT to the MCP endpoint.
- `MANUS_API_KEY`: Manus API key. Keep this exact name.
- `OPENHAND_API_KEY`: OpenHands Cloud API key. Keep this exact name.

The source reads `env.MANUS_API_KEY` and `env.OPENHAND_API_KEY`. No credential values belong in this repository.

## Deploy the isolated Worker

Do not deploy this Wrangler config over the production `astrix-pocket-worlds` game Worker. The Worker needs its Durable Object binding/migration and all three secrets.

```sh
cd services/agent-bridge
npx wrangler secret put MCP_ACCESS_TOKEN
npx wrangler secret put MANUS_API_KEY
npx wrangler secret put OPENHAND_API_KEY
npx wrangler deploy
```

Then verify `GET /health` reports:
- `service: astrix-agent-bridge`
- `durable_ledger: true`

The endpoint used by MCP is `https://<dedicated-worker-subdomain>.workers.dev/mcp`. Configure Bearer authentication with the same `MCP_ACCESS_TOKEN`. Do not reuse the production game Worker URL.

## Provider lifecycle details

- **Manus:** create with API v2 `task.create`; check progress using `task.listMessages`. A stopped status may still have background jobs, so inspect final task details before releasing the path lock.
- **OpenHands:** `POST /api/v1/app-conversations` may return a startup-task ID before the conversation is ready. Poll `GET /api/v1/app-conversations/start-tasks?ids=...` until an `app_conversation_id` is available; then poll `GET /api/v1/app-conversations?ids=...`.

## Validation

CI runs:
- `node --check src/index.js`
- `node --check src/task-ledger.js`
- `npm test` (MCP/auth/dispatch contract tests plus durable-ledger tests)

External provider integration calls are not run by CI and are not claimed to have passed until a real provider task ID and session URL are returned.

## Provider/API references

- Manus API v2: https://open.manus.ai/docs/v2/introduction
- Manus task creation: https://open.manus.ai/docs/v2/task.create
- Manus task lifecycle: https://open.manus.ai/docs/v2/task-lifecycle
- OpenHands Cloud API: https://docs.openhands.dev/openhands/usage/cloud/cloud-api
- ChatGPT custom MCP servers: https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers

## Safety limits

- No provider keys or bridge tokens are returned from the MCP API.
- No task is auto-dispatched by deployment.
- The Bridge never merges or deploys game code.
- The dispatch prompt requires a dedicated branch/PR and excludes secrets/player data.
- Agent model/credit limits depend on the user's provider account. Stop if a paid tier/credit top-up would be required.
- All provider work must be checked by exact branch/commit, allowed paths, tests/CI and evidence before being considered complete.
