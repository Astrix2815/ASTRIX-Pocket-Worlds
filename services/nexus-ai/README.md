# Nexus AI Gateway

Private multi-agent orchestration service for ASTRIX Pocket Worlds / Nexus City.

## What this first slice provides

- FastAPI service with a bearer-token protected task endpoint.
- Gemini research/architecture specialist through LiteLLM.
- Local Ollama Qwen engineering/audit specialist through LiteLLM.
- OpenAI Agents SDK supervisor that can call the specialist agents as tools.
- OpenAI model as supervisor when `OPENAI_API_KEY` is configured; otherwise
  Gemini supervises. The Agents SDK itself is an orchestration framework, not
  a third model or an API key.
- No public CORS policy, GitHub write access, player-data access, or deploy
  capability is included in this initial service.

## Environment

Set these in the Railway service variables (never commit secrets):

| Variable | Required | Default / purpose |
| --- | --- | --- |
| `NEXUS_AI_API_TOKEN` | Yes | Long random secret required by all private API routes |
| `GEMINI_API_KEY` | For Gemini | Google AI Studio key |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` |
| `OLLAMA_BASE_URL` | When using local Qwen | Authenticated HTTPS tunnel URL to the PC Ollama API |
| `OLLAMA_MODEL` | No | `qwen3.5:4b` |
| `OLLAMA_API_KEY` | When using remote relay | Same high-entropy secret as the local relay token; sent as a Bearer header |
| `OPENAI_API_KEY` | Optional | Enables an OpenAI model as supervisor |
| `OPENAI_SUPERVISOR_MODEL` | No | `gpt-4.1-mini` |

Do not set `OLLAMA_BASE_URL` to localhost in Railway. Railway's localhost is
the container itself, not the user's PC. Keep Ollama bound to loopback and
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
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Run tests:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

## API

- `GET /health`: non-secret configuration health.
- `GET /v1/agents/status`: protected provider configuration status.
- `POST /v1/tasks`: protected task orchestration.

Example:

```powershell
$headers = @{ Authorization = "Bearer $env:NEXUS_AI_API_TOKEN" }
$body = @{
  task = "Review the NPC memory design and identify missing edge cases."
  context = "Paste the relevant source files or technical context here."
} | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri "http://127.0.0.1:8000/v1/tasks" -Method Post -Headers $headers -ContentType "application/json" -Body $body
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
publishing Ollama itself.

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