# Nexus AI Gateway

Private multi-agent orchestration service for ASTRIX Pocket Worlds / Nexus City.

## What this first slice provides

- FastAPI service with bearer-token protected task submission and status endpoints. Tasks are accepted with HTTP 202 and executed by a durable PostgreSQL-backed worker.
- Gemini research/architecture specialist through LiteLLM.
- Local Ollama Qwen engineering/audit specialist through LiteLLM.
- Independent local Gemma QA reviewer that checks implementation diffs, test evidence and release risks before a task is reported complete.
- Default free routing: Gemini researches and supervises, local Qwen handles engineering/code audit, and a distinct local Gemma model performs independent QA through the same authenticated Ollama relay.
- OpenAI Agents SDK coordinates the agents; it is an orchestration framework, not a model provider. Paid OpenAI requests are disabled by default even when `OPENAI_API_KEY` exists; they require explicit `NEXUS_AI_ALLOW_PAID_OPENAI=true`.
- GitHub repository tools can read the allowlisted repository and, when explicitly enabled, write only to `ai/*` branches and open Draft PRs. They have no merge, deploy, secret-management, or player-data capability.

## Supervisor resilience

Gemini remains the first-choice supervisor. If its streamed run fails with a
recognized transient capacity/rate error (HTTP 429/503, resource exhaustion,
overload, or the Agents SDK mid-stream fallback error), the worker retries
Gemini once and then starts a separate local Qwen supervisor through the
authenticated Ollama relay. The Qwen fallback retains restricted GitHub tools
and the independent QA reviewer; it does not call itself as an engineering
specialist. The completed task records the model that actually supervised it.
Non-transient errors are surfaced rather than silently retried or masked, and
paid OpenAI is never enabled by this fallback.

## Retry and fallback safety

A run that has already attempted a GitHub write (branch, commit or draft PR) is
never replayed by the Gemini retry or the Qwen fallback. Before each GitHub
mutation, the worker also records a durable write-intent checkpoint on the task
row. If the worker crashes or its lease expires after that checkpoint, the task
is failed with `GITHUB_WRITE_RECOVERY_REQUIRED` instead of being reclaimed.
Inspect the `ai/*` branch, commit and draft PR before manually retrying it.

The checkpoint requires migration `0008_nexus_ai_write_checkpoints.sql`.
It is source-only until that migration is reviewed and applied; do not deploy
the updated worker before the matching schema is present. A checkpoint is
written before the remote request, so a crash in the tiny gap before the request
may conservatively require inspection even when GitHub received no write.

## Environment

Set these in the Railway service variables (never commit secrets):

| Variable | Required | Default / purpose |
| --- | --- | --- |
| `NEXUS_AI_API_TOKEN` | Yes | High-entropy secret of at least 32 characters, required by all private API routes |
| `GEMINI_API_KEY` | For Gemini | Google AI Studio key |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` |
| `OLLAMA_BASE_URL` | When using local Qwen | Authenticated HTTPS tunnel URL to the PC Ollama API |
| `OLLAMA_MODEL` | No | `qwen3.5:4b` for engineering |
| `OLLAMA_QA_MODEL` | No | `gemma3:4b` for independent QA; uses the same Ollama relay |
| `OLLAMA_API_KEY` | When using remote relay | Same high-entropy secret (at least 32 characters) as the local relay token; sent as a Bearer header |
| `OPENAI_API_KEY` | No | Ignored for model calls unless paid OpenAI is explicitly enabled |
| `NEXUS_AI_ALLOW_PAID_OPENAI` | No | `false`; change to `true` only when intentionally enabling paid API calls |
| `OPENAI_QA_MODEL` | No | `gpt-6.2-sol`, used only with paid OpenAI opt-in |
| `OPENAI_SUPERVISOR_MODEL` | No | Paid OpenAI fallback only when the opt-in is enabled and Gemini is unavailable |
| `NEXUS_AI_DATABASE_URL` | Yes for tasks | Pooled Neon PostgreSQL URL for the dedicated `nexus_ai_worker` role; migration 0007 creates its least-privilege role and task table |
| `NEXUS_AI_AGENT_MAX_TURNS` | No | Agent-loop cap, default 8, maximum 20 |
| `NEXUS_AI_TASK_TIMEOUT_SECONDS` | No | Background task deadline, default 720 seconds |
| `GITHUB_TOKEN` | Optional | Fine-grained token for the single allowlisted repository |
| `GITHUB_REPOSITORY` | No | Must remain `Astrix2815/ASTRIX-Pocket-Worlds` |
| `GITHUB_BASE_BRANCH` | No | Default `main` |
| `GITHUB_WRITE_ENABLED` | No | `false` by default; set `true` only after reviewing repository permissions |

### Expected free three-model status

After the Gateway has been configured and restarted, the protected
`GET /v1/agents/status` response should report:
- `supervisor_model`: `gemini/gemini-3.8-flash` (or the configured Gemini model)
- `agents.gemini_research`: `true`
- `agents.ollama_qwen_engineering`: `true`
- `agents.ollama_gemma_qa_reviewer`: `true`
- `agents.qa_reviewer_model`: `ollama_chat/gemma3:4b`
- `agents.openai_qa_reviewer`: `false`
- `agents.paid_openai_enabled`: `false`

This endpoint reports configuration, not proof that live model requests succeeded.
Verify all three models with a small test task and confirm the task result records
the specialists that were actually called. Never place provider API keys in
task text, source context, GitHub commits, or client-side code.

Remote `OLLAMA_BASE_URL` values must use HTTPS and a 32+ character
`OLLAMA_API_KEY`. HTTP is accepted only for loopback URLs during local
development. Do not set `OLLAMA_BASE_URL` to localhost in Railway. Railway's
localhost is the container itself, not the user's PC. Keep Ollama bound to loopback and
connect through an authenticated tunnel to the local relay below; do not expose
port 11434 directly to the Internet. The relay accepts only POST /api/chat,
requires an exact Bearer token, caps request bodies, and streams Ollama responses.

## Run locally

```powershell
cd services/nexus-ai
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:NEXUS_AI_API_TOKEN = "replace-with-a-long-random-secret"
$env:GEMINI_API_KEY = "your-key"
$env:OLLAMA_BASE_URL = "http://127.0.0.1:11434"
$env:OLLAMA_MODEL = "qwen3.5:4b"
$env:OLLAMA_QA_MODEL = "gemma3:4b"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Run tests:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

## API

- `GET /health`: non-secret configuration health.
- `GET /v1/agents/status`: protected provider configuration status.
- `POST /v1/tasks`: protected task submission; returns HTTP 202 and a task ID.
- `GET /v1/tasks/{id}`: protected owner-scoped status and result polling.

Example:

```powershell
$headers = @{
  Authorization = "Bearer $env:NEXUS_AI_API_TOKEN"
  "X-Requester-ID" = "the-verified-neon-auth-subject"
}
$body = @{
  task = "Review the NPC memory design and identify missing edge cases."
  context = "Paste the relevant source files or technical context here."
} | ConvertTo-Json -Depth 5
$accepted = Invoke-RestMethod -Uri "http://127.0.0.1:8000/v1/tasks" -Method Post -Headers $headers -ContentType "application/json" -Body $body
$accepted # HTTP 202 with id/status_url

# Poll until status is completed or failed.
Invoke-RestMethod -Uri "http://127.0.0.1:8000/v1/tasks/$($accepted.id)" -Method Get -Headers $headers
```

## Deployment

Create a separate Railway service from this repository and set its Root Directory
to the repository root. Railway's Dockerfile path is
`services/nexus-ai/Dockerfile`. Configure all secrets as Railway variables.
Do not attach this service to the game Worker or expose it to browsers yet.
The next integration slice should add a backend-to-backend caller with the
existing Neon-authenticated game API, request limits, timeouts, and audit logs.

## Secure local Ollama relay (Windows PC)

This optional bridge lets the Railway Gateway reach Qwen on the PC without
publishing Ollama itself. The repository includes background start/stop
scripts so the PowerShell window can be closed after startup.

1. Install Cloudflare Tunnel once if it is not already installed:

   ```powershell
   winget install --id Cloudflare.cloudflared -e
   ```

2. Check out this PR branch locally. With the repository at
   `C:\\NexusAI\\ASTRIX-Pocket-Worlds`, the launcher automatically reuses
   the existing `C:\\NexusAI\\.venv` Python environment. It also supports a
   repo-local `.venv`.

3. From the repository root, run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\\scripts\\start-nexus-ai-local.ps1
   ```

   The script checks that Ollama is running, creates a high-entropy relay
   token if needed, stores it in the current Windows user's environment,
   starts the authenticated relay and Cloudflare Quick Tunnel as hidden
   background processes, waits for the HTTPS URL, and prints the three
   Railway variables. You can close the PowerShell window after it reports
   success; both background processes continue running.

4. In the separate Railway Nexus AI Gateway service, set the values printed
   by the script:
   - `OLLAMA_BASE_URL` = generated HTTPS Quick Tunnel URL
   - `OLLAMA_API_KEY` = generated relay token
   - `OLLAMA_MODEL` = `qwen3.5:4b`
   - `OLLAMA_QA_MODEL` = `gemma3:4b`

5. To stop the relay and tunnel later, run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\\scripts\\stop-nexus-ai-local.ps1
   ```

The launcher verifies that both `qwen3.5:4b` and `gemma3:4b` are installed
before starting the relay. Install a missing model with
`ollama pull qwen3.5:4b` or `ollama pull gemma3:4b` first. The scripts do not
stop Ollama itself. After Windows restarts, run the start script again.
Quick Tunnel URLs can change on restart, so update
`OLLAMA_BASE_URL` in Railway when the launcher prints a new URL. Keep the
relay and tunnel running while Qwen is needed; Gemini remains independently
available when the PC is offline. For a stable production hostname, migrate
to a named Cloudflare Tunnel with Cloudflare Access service-token enforcement
after verifying domain and account configuration.

### Manual setup (alternative)

If you prefer not to use the launcher:

1. Keep Ollama running locally at http://127.0.0.1:11434.
2. In a separate PowerShell window, set a new random relay secret of at least
   32 characters and start the relay from the repository root:

   ```powershell
   $env:OLLAMA_RELAY_TOKEN = "REPLACE_WITH_A_LONG_RANDOM_SECRET"
   $env:OLLAMA_LOCAL_URL = "http://127.0.0.1:11434"
   .\\.venv\\Scripts\\python.exe -m uvicorn app.ollama_relay:app --app-dir services/nexus-ai --host 127.0.0.1 --port 11435
   ```

3. In another PowerShell window, start a Cloudflare Quick Tunnel:

   ```powershell
   cloudflared tunnel --url http://127.0.0.1:11435
   ```

4. Copy the generated HTTPS URL and configure `OLLAMA_BASE_URL`,
   `OLLAMA_API_KEY` (same secret as `OLLAMA_RELAY_TOKEN`), and
   `OLLAMA_MODEL=qwen3.5:4b` in Railway.


1. Keep Ollama running locally at http://127.0.0.1:11434.
2. In a separate PowerShell window, from the repository root, set a new random
   relay secret. Do not reuse Gemini, OpenAI, Neon, or Gateway secrets:

   ```powershell
   $env:OLLAMA_RELAY_TOKEN = "REPLACE_WITH_A_LONG_RANDOM_SECRET"
   $env:OLLAMA_LOCAL_URL = "http://127.0.0.1:11434"
   .\.venv\Scripts\python.exe -m uvicorn app.ollama_relay:app --app-dir services/nexus-ai --host 127.0.0.1 --port 11435
   ```

3. In another PowerShell window, start a Cloudflare Quick Tunnel to the
   authenticated relay, not to Ollama:

   ```powershell
   cloudflared tunnel --url http://127.0.0.1:11435
   ```

4. Copy the generated HTTPS trycloudflare.com URL. In the separate Railway
   Nexus AI Gateway service, set:
   - OLLAMA_BASE_URL = generated HTTPS URL
   - OLLAMA_API_KEY = the exact same random secret as OLLAMA_RELAY_TOKEN
   - OLLAMA_MODEL = qwen3.5:4b

5. Restart/redeploy the Gateway and verify its protected /v1/agents/status
   response reports Ollama configured. Then run a small test task.

Quick Tunnels are temporary and their URL changes when restarted. Update
OLLAMA_BASE_URL in Railway whenever the URL changes. Keep both the relay
process and cloudflared running while Qwen is needed. Stop the tunnel to
disconnect remote access. The relay requires a high-entropy Bearer secret,
so the tunnel URL alone cannot call Ollama. For a stable production hostname,
migrate to a named Cloudflare Tunnel with Cloudflare Access service-token
enforcement after verifying domain and account configuration.

## Durable task queue setup

The Gateway now accepts tasks asynchronously. `POST /v1/tasks` writes a durable
job and returns HTTP 202; it does not keep a public HTTP request open while
Gemini and Qwen work. The background worker consumes the queued job, and
`GET /v1/tasks/{id}` returns its status/result. A request must include
`X-Requester-ID` containing the verified Neon Auth JWT subject that the
Neon Function supplies. Never accept this value directly from an untrusted
browser; use the admin-only Neon Function proxy.

Before task endpoints can accept jobs:

1. Review and merge the feature PRs in order.
2. Apply `backend/migrations/0007_nexus_ai_tasks.sql` to the intended Neon branch.
3. Set a unique password and LOGIN permission for the dedicated role:
   `ALTER ROLE nexus_ai_worker WITH LOGIN PASSWORD '<unique-random-password>';`
4. Configure Railway `NEXUS_AI_DATABASE_URL` with the `nexus_ai_worker`
   credentials, pooled Neon host and `pocket_worlds` database. Do not use
   the database owner URL; the worker role has access only to
   `public.nexus_ai_tasks`.

The worker consumes `Runner.run_streamed()` events for the Gemini supervisor
and nested Gemini, Qwen, and Gemma agents, allowing LiteLLM model calls to stream
through the same local Ollama relay. In the free configuration, Gemma is the
independent QA reviewer rather than a second copy of the Qwen engineering agent.
Paid OpenAI calls remain disabled unless explicitly opted in.
The task queue remains durable if a Railway process restarts:
expired worker leases can be reclaimed, with a bounded retry count. Results
are retained for 30 days.

## GitHub repository access for the agents

Configure a fine-grained GitHub token scoped to only
`Astrix2815/ASTRIX-Pocket-Worlds` as the Railway `GITHUB_TOKEN` variable.
Start with these repository permissions:

- Metadata: read
- Contents: read
- Pull requests: read
- Checks: read (for CI status)

For code changes, additionally grant Contents: read/write and Pull requests:
read/write. Keep `GITHUB_WRITE_ENABLED=false` until repository read access
and the intended token scope have been verified. Only then explicitly set it
to `true`.

The agent tools are limited to the single allowlisted repository. Writes can
create only `ai/*` branches from `main` or an existing `feat/*` feature branch.
The same selected base is used when opening the Draft PR, so a task can continue
an unmerged feature branch such as Nexus City without folding that work into `main`.
File writes are limited to approved frontend/server/backend source and test
directories, the Nexus AI app/tests, and docs. Dockerfiles, package manifests
and lockfiles, Wrangler/Railway configuration, workflow files, environment
files, SQL migrations and secret directories are blocked. There is no merge,
deployment, secret-management or repository-settings tool.
