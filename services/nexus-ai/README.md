# Nexus AI Gateway

Private multi-agent orchestration service for ASTRIX Pocket Worlds / Nexus City.

## What this first slice provides

- FastAPI service with bearer-token protected task submission and status endpoints. Tasks are accepted with HTTP 202 and executed by a durable PostgreSQL-backed worker.
- Gemini is the only LLM/model provider. Research, orchestration and the Gemini QA pass use the configured Gemini model; the same-provider QA pass is never described as independent review.
- Optional Manus and OpenHands Cloud services are direct-API remote specialists called as read-only tools by Gemini. They are not model-provider fallbacks.
- Remote specialists receive only bounded, redacted assignment text and source excerpts. They return assessments or proposed unified diffs; they do not receive a working tree, GitHub connector, browser, or write-capable tool.
- Gemini checks proposed patches against exact branch snapshots and may apply reviewed changes only through restricted GitHub tools on `ai/*` branches and Draft PRs.
- Local Ollama/Qwen/Gemma and paid OpenAI model routes are disabled. The OpenAI Agents SDK is the orchestration framework, not a model provider.
- GitHub writes use owner-scoped external-action checkpoints and in-run no-replay protection. There is no merge, deploy, secret-management, or player-data capability.

## Environment

Set these in the Railway service variables (never commit secrets):

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXUS_AI_API_TOKEN` | Yes | High-entropy secret of at least 32 characters, required by private API routes |
| `GEMINI_API_KEY` | For task execution | Google AI Studio key |
| `GEMINI_MODEL` | No | Gemini model ID; defaults to `gemini-3.8-flash` |
| `MANUS_API_KEY` | Optional | Private Manus API v2 key for the read-only specialist |
| `MANUS_AGENT_PROFILE` | No | Defaults to `lite`; restricted to supported Manus profiles |
| `OPENHAND_API_KEY` | Optional | OpenHands Cloud API V1 bearer key for the read-only specialist |
| `NEXUS_AI_REMOTE_AGENT_TIMEOUT_SECONDS` | No | Remote wait budget; default 240 seconds, bounded to 30–600 |
| `NEXUS_AI_REMOTE_AGENT_POLL_INTERVAL_SECONDS` | No | Poll interval; default 8 seconds, bounded to 2–20 |
| `NEXUS_AI_DATABASE_URL` | Yes for tasks | Pooled Neon PostgreSQL URL for the dedicated `nexus_ai_worker` role |
| `NEXUS_AI_AGENT_MAX_TURNS` | No | Agent-loop cap, default 8, maximum 20 |
| `NEXUS_AI_TASK_TIMEOUT_SECONDS` | No | Background task deadline, default 720 seconds |
| `GITHUB_TOKEN` | Optional | Fine-grained token for the single allowlisted repository |
| `GITHUB_REPOSITORY` | No | Must remain `Astrix2815/ASTRIX-Pocket-Worlds` |
| `GITHUB_BASE_BRANCH` | No | Default `main` |
| `GITHUB_WRITE_ENABLED` | No | `false` by default; set `true` only after reviewing repository permissions |

Only Gemini settings choose a model. Legacy `OLLAMA_*`, `OPENAI_*`, `OPENROUTER_*` and paid-provider opt-in variables do not enable other model providers. Do not configure them for this service.

### Remote Manus and OpenHands agents (direct API; no MCP)

The Gateway can call Manus and OpenHands Cloud directly. They are remote agent
services, not LiteLLM model IDs and not alternative Gemini models.

| Variable | Purpose |
| --- | --- |
| `MANUS_API_KEY` | Manus API v2 key |
| `MANUS_AGENT_PROFILE` | Optional Manus profile; defaults to `lite` |
| `OPENHAND_API_KEY` | OpenHands Cloud API V1 bearer key |
| `NEXUS_AI_REMOTE_AGENT_TIMEOUT_SECONDS` | Overall remote-agent wait budget (30–600 seconds; default 240) |
| `NEXUS_AI_REMOTE_AGENT_POLL_INTERVAL_SECONDS` | Poll interval (2–20 seconds; default 8) |

The Gateway never returns these credentials from status or task responses.
Manus uses `POST https://api.manus.ai/v2/task.create` and supports the stable
profiles `lite`, `standard`, `max`, `max-medium`, `max-high`,
`max-extra`, `max-ultra`, and `flex`. The safe default is `lite`.
OpenHands uses `POST https://app.all-hands.dev/api/v1/app-conversations`
and the Agent/LLM profile saved in the connected OpenHands Cloud account.

Private, authenticated status and polling endpoints:

- `GET /v1/agents/remote/status` reports whether each provider key is present, without revealing it.
- `POST /v1/agents/remote/smoke-test` submits one tiny private connectivity task to each configured provider. This may consume provider quota or credits; invoke deliberately.
- `GET /v1/agents/remote/tasks/manus/{task_id}` reads Manus task state and recent public messages.
- `GET /v1/agents/remote/tasks/openhands/{task_id}` polls an OpenHands start-task or conversation. The opaque ID includes `start:` or `conversation:` so the two ID types are not confused.

Every route requires the existing Nexus API bearer token. A submitted task ID
proves only that a provider accepted the request; poll until a terminal state
and public assistant response before considering the remote call complete.
The old `MCP_ACCESS_TOKEN` variable is not used by this direct API integration.

### Automatic Manus/OpenHands delegation from Gemini tasks

When `MANUS_API_KEY` and/or `OPENHAND_API_KEY` is configured, the Gemini
supervisor receives the matching `ask_manus_specialist` and
`ask_openhands_specialist` tools. For substantial architecture, security,
implementation, or QA work, Gemini is instructed to consult each configured
remote specialist and disclose disagreements, unavailable agents, waiting
states, timeouts and failures. Only tools actually called are recorded in
`specialists_consulted`.

For code tasks, a remote specialist may return a **proposed unified diff** based
only on supplied source snapshots. This patch is advisory and **not applied**:
the specialist has no working tree, GitHub connector, browser, or write tool.
Gemini must fetch and compare exact current branch files, reject invented paths
or missing context, reconcile conflicting suggestions, review security impact,
and apply only accepted changes via the restricted Gateway GitHub writer.
The writer can only operate under the configured repository allowlist, on
`ai/*` branches, and open Draft PRs. It cannot merge or deploy.

Remote specialists receive only bounded, redacted text arguments. The Gateway
does not send a selected repository or branch as a provider-side integration.
Their prompts prohibit edits, commits, pushes, PRs, merges, deploys, and data
changes. Provider-account integrations remain controlled by the Manus/OpenHands
accounts themselves; keep those accounts limited to the minimum permissions.

Remote runs can consume provider quota or credits. They are invoked for
substantial tasks rather than every short prompt. A timeout is reported to
Gemini; it is never represented as a completed review. A finished provider
task without public assistant text is reported as `no_assistant_response`.

### Expected remote-agent status

On the cloud-only setup, configure Gemini and whichever remote specialists
you intend to use. The protected `GET /v1/agents/status` response should report:

- `supervisor_model`: the configured Gemini model.
- `agents.gemini_research`: `true` when Gemini is configured.
- `agents.gemini_qa_reviewer`: `true` when Gemini is configured; this is a same-provider pass, not independent QA.
- `agents.manus_remote_agent`: `true` when `MANUS_API_KEY` is set.
- `agents.openhands_remote_agent`: `true` when `OPENHAND_API_KEY` is set.
- `agents.remote_agents_read_only`: `true`.
- `agents.independent_qa_review_channels`: configured remote specialists only.
- `agents.ollama_qwen_engineering`, `agents.ollama_gemma_qa_reviewer`, and `agents.paid_openai_enabled`: `false`.

Configuration status is not proof that a provider completed a task. A completed
live provider run is separate evidence. The Gateway redacts common credential
assignment patterns and Bearer tokens before sending text, but callers must
still exclude private player records, personal data, database dumps, secrets,
and unrelated content from task text and source context.



### Transient Gemini overload handling

The Gemini research agent and supervisor use the Agents SDK's model-call retry
policy for HTTP `503 UNAVAILABLE` only. Each model call may be retried at most
twice, with 1-second then 2-second exponential backoff. This does not switch to
another provider or model and does not retry authentication, invalid-request,
quota, or other HTTP errors. The SDK applies replay-safety checks to streamed
requests; it does not replay a request after response output has started in a
way that would make the replay unsafe, and safe retries repeat only the failed
model call rather than re-running earlier completed specialist tools.
The default wait budget is 240 seconds per provider, adjustable with the two remote
timeout/poll environment variables described above.

Legacy Ollama relay settings are ignored. This service has no local-model route.

## Run locally

```powershell
cd services/nexus-ai
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:NEXUS_AI_API_TOKEN = "replace-with-a-long-random-secret"
$env:GEMINI_API_KEY = "your-key"
# Optional remote specialist keys belong in your local secret store.
# $env:MANUS_API_KEY = "..." 
# $env:OPENHAND_API_KEY = "..."
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Run tests:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

## API

- `GET /health`: non-secret configuration health.
- `GET /v1/agents/status`: protected Gemini/model and remote-specialist configuration status.
- `GET /v1/agents/remote/status`, `POST /v1/agents/remote/smoke-test`, and remote task-poll routes: protected Manus/OpenHands operations; smoke tests may consume provider credits.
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



## Durable task queue setup

The Gateway accepts tasks asynchronously. `POST /v1/tasks` writes a durable
job and returns HTTP 202; it does not keep a public HTTP request open while
Gemini and configured remote specialists work. The background worker consumes
the queued job, and `GET /v1/tasks/{id}` returns its status/result. A request
must include `X-Requester-ID` containing the verified Neon Auth JWT subject
that the Neon Function supplies. Never accept this value directly from an
untrusted browser; use the admin-only Neon Function proxy.

Before task endpoints can accept jobs:

1. Review and merge the feature PRs in order.
2. Apply `backend/migrations/0007_nexus_ai_tasks.sql` to the intended Neon branch.
3. Set a unique password and LOGIN permission for the dedicated role:
   `ALTER ROLE nexus_ai_worker WITH LOGIN PASSWORD '<unique-random-password>';`
4. Configure Railway `NEXUS_AI_DATABASE_URL` with the `nexus_ai_worker`
   credentials, pooled Neon host and `pocket_worlds` database. Do not use the
   database owner URL; the worker role has access only to
   `public.nexus_ai_tasks`.

The worker consumes `Runner.run_streamed()` events for the Gemini supervisor,
Gemini research/QA roles and configured Manus/OpenHands specialists.
`specialists_consulted` records only tools actually invoked, not merely
configured agents. Remote specialists return public assistant assessments or
proposed unified diffs; Gemini validates suggestions before using the
restricted GitHub writer. The Gemini QA pass uses the same provider and is not
reported as independent review.

The queue remains durable if a Railway process restarts. Expired worker leases
can be reclaimed only when no external-action marker exists. Before each
GitHub branch/file/Draft-PR mutation, the worker persists an owner- and
lease-scoped intent checkpoint. If a worker expires after a marker is written,
the task is failed for manual repository-state inspection instead of blindly
replaying the external write. Within a run, GitHub writes are serialized,
successful identical calls are deduplicated, and an uncertain mutation blocks
later writes until the repository state is inspected. Results are retained
for 30 days.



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


### Safe GitHub mutation handling

The agent tools are limited to the single allowlisted repository. Writes can
create only `ai/*` branches from `main` or an existing `feat/*` feature branch.
The same selected base is used when opening a Draft PR, so tasks can continue
an unmerged feature branch such as Nexus City without folding that work into
`main`. File writes are limited to approved frontend/server/backend source
and test directories, the Nexus AI app/tests, and docs. Dockerfiles, package
manifests and lockfiles, Wrangler/Railway configuration, workflow files,
environment files, SQL migrations and secret directories are blocked. There
is no merge, deployment, secret-management or repository-settings tool.

Before each mutation the worker records a durable external-action intent under
the current task lease. GitHub writes are serialized and cached by operation
identity/fingerprint; duplicate successful calls do not send a second write.
If a request times out, is cancelled, or has an uncertain outcome, automatic
replay and later writes are blocked. Inspect repository/branch/commit state
before manually resubmitting.
