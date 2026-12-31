# Nexus AI Gateway

Private FastAPI task gateway for ASTRIX Pocket Worlds. **Gemini is the only LLM/model provider.** Configured Manus and OpenHands accounts are optional direct-API read-only agent services, not alternate models or model fallbacks. Local models, OpenRouter and paid OpenAI model routes remain disabled.

The `openai-agents` package is used as the orchestration framework; all configured model roles are explicitly constructed with the `gemini/` LiteLLM provider and the configured Gemini API key. Research and QA roles use the same Gemini provider. A Gemini QA pass is not represented as an independent-provider review.

## Configuration

Set secrets only in the service environment; never commit them.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXUS_AI_API_TOKEN` | Yes | Private API bearer token; must be at least 32 characters |
| `GEMINI_API_KEY` or `GOOGLE_API_KEY` | Yes for task execution | Google Gemini API key |
| `GEMINI_MODEL` | No | Gemini model ID; default `gemini-3.8-flash` |
| `MANUS_API_KEY` | Optional | Private Manus API v2 key for the read-only specialist |
| `MANUS_AGENT_PROFILE` | No | Manus profile; defaults to `lite` and is restricted to supported profiles |
| `OPENHAND_API_KEY` | Optional | OpenHands Cloud API V1 bearer key for the read-only specialist |
| `NEXUS_AI_REMOTE_AGENT_TIMEOUT_SECONDS` | No | Remote specialist wait budget; default 240 seconds, bounded to 30–600 |
| `NEXUS_AI_REMOTE_AGENT_POLL_INTERVAL_SECONDS` | No | Remote task polling interval; default 8 seconds, bounded to 2–20 |
| `NEXUS_AI_DATABASE_URL` | Yes for tasks | Pooled Neon URL for the dedicated `nexus_ai_worker` role |
| `NEXUS_AI_AGENT_MAX_TURNS` | No | Agent loop cap; default 8, maximum 20 |
| `NEXUS_AI_TASK_TIMEOUT_SECONDS` | No | Task deadline; default 720 seconds, bounded to 60–1200 |
| `GITHUB_TOKEN` | Optional | Fine-grained token for `Astrix2815/ASTRIX-Pocket-Worlds` only |
| `GITHUB_REPOSITORY` | No | Must remain `Astrix2815/ASTRIX-Pocket-Worlds` |
| `GITHUB_BASE_BRANCH` | No | Default `main` |
| `GITHUB_WRITE_ENABLED` | No | `false` by default; explicitly enable only after reviewing token permissions |

Only Gemini environment settings affect model selection. `MANUS_API_KEY` and `OPENHAND_API_KEY` configure separate read-only remote agent services that Gemini may call as tools; they do not select or replace the Gemini model. `OLLAMA_*` and `OPENAI_*` settings do not enable local or paid model routes.

## Quota, retry and failure behavior

- Gemini HTTP `503` overloads use the Agents SDK retry policy: at most two retries, with bounded exponential delays (1 second then 2 seconds; maximum delay 4 seconds).
- HTTP `429` and quota/resource-exhaustion errors are not retried and do not trigger a provider/model switch. The task status returns a sanitized `GEMINI_QUOTA_OR_RATE_LIMIT` failure. Wait for quota/rate limiting to clear before considering another task.
- Gemini credential failures and 5xx outages have distinct safe error codes/messages. Raw provider error bodies, API keys and exception strings are not returned to task callers.
- If a worker lease expires before any external mutation checkpoint, the task may be reclaimed up to the bounded queue-attempt limit. Before each GitHub branch, file or Draft PR mutation, the worker persists an intent marker in the existing task `progress` field. An expired task with this marker is failed as `EXTERNAL_ACTION_RECOVERY_REQUIRED` rather than replayed. The conservative marker is written before the remote request; inspect repository state before manually resubmitting after a failure that may follow a GitHub action.
- A lost lease or failed checkpoint prevents the GitHub mutation from being sent. GitHub write requests themselves are not automatically retried.

No migration is required for write-intent checkpoints: they use the existing `progress` column in migration `0007_nexus_ai_tasks.sql`. No production data or secrets are modified by this code change.

## Run locally

```bash
cd services/nexus-ai
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
export NEXUS_AI_API_TOKEN="replace-with-a-long-random-secret"
export GEMINI_API_KEY="your-key"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Run the service tests:

```bash
python -m pytest -q
```

## API

- `GET /health`: non-secret service and provider readiness.
- `GET /v1/agents/status`: protected model/GitHub configuration status; reports Gemini as the only LLM/model provider and reports configured read-only specialists.
- `GET /v1/agents/remote/status`: protected Manus/OpenHands key-presence status; never returns credentials.
- `POST /v1/agents/remote/smoke-test`: starts one small private connectivity task for each configured specialist. This may consume provider quota/credits; invoke deliberately.
- `GET /v1/agents/remote/tasks/manus/{task_id}` and `GET /v1/agents/remote/tasks/openhands/{task_id}`: protected task/conversation status.
- `POST /v1/tasks`: protected durable task submission; returns HTTP 202 and a task ID.
- `GET /v1/tasks/{id}`: protected owner-scoped task/result polling; set `X-Requester-ID` to the verified Neon Auth subject.
- Remote specialist prompts receive only bounded, redacted assignment/context text. They are not given a working tree, repository connector, browser, write tool, database access or deployment access. Their account-level integrations remain controlled by the Manus/OpenHands accounts.

The browser must not call these private routes directly. Use the authenticated backend-to-backend Neon Function proxy and enforce requester identity, timeouts, request limits, and audit logging there.

## Durable task queue

The Gateway accepts tasks asynchronously. `POST /v1/tasks` writes a durable job and returns HTTP 202; `GET /v1/tasks/{id}` returns status/result. Before task endpoints accept jobs, apply the existing `backend/migrations/0007_nexus_ai_tasks.sql`, create a unique password for the dedicated `nexus_ai_worker` role, and configure `NEXUS_AI_DATABASE_URL` with that role’s pooled Neon connection. Do not use the database owner URL.

Completed, failed and cancelled tasks are pruned after 30 days. Expired worker leases are retried only when no external-action marker has been recorded. Actual Gemini, Manus and OpenHands specialist tool calls are recorded in `specialists_consulted`; configured-but-unused agents are not reported as consulted.

## GitHub repository access

Configure a fine-grained token scoped only to `Astrix2815/ASTRIX-Pocket-Worlds`. Start with Metadata, Contents, Pull requests and Checks read permissions. For code changes, additionally grant Contents and Pull requests write, and keep `GITHUB_WRITE_ENABLED=false` until access is verified. The tools restrict repository writes to `ai/*` branches, approved service/source/test/documentation paths and Draft PRs; there is no merge, deploy, secret-management, migration or repository-settings tool.

## Deployment

Use the dedicated Railway service configured with `services/nexus-ai/Dockerfile`. Set all secrets as Railway variables, not in source control. Do not attach the service directly to the game Worker or expose it to browsers.
