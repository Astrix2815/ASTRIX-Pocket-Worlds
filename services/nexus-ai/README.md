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
| `OPENAI_API_KEY` | Optional | Enables an OpenAI model as supervisor |
| `OPENAI_SUPERVISOR_MODEL` | No | `gpt-4.1-mini` |

Do not set `OLLAMA_BASE_URL` to localhost in Railway. Railway's localhost is
the container itself, not the user's PC. Keep Ollama bound to loopback and
connect through a separately authenticated tunnel; do not expose port 11434
directly to the Internet.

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
