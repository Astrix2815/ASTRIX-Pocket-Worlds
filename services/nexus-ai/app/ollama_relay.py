import hmac
import os

import httpx
from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import StreamingResponse, Response

app = FastAPI(title="Nexus Ollama Local Relay", docs_url=None, redoc_url=None)

MAX_BODY_BYTES = 1_048_576
MIN_TOKEN_LENGTH = 32
OLLAMA_LOCAL_URL = os.getenv("OLLAMA_LOCAL_URL", "http://127.0.0.1:11434").rstrip("/")


def valid_bearer(authorization: str | None, expected: str) -> bool:
    scheme, _, supplied = (authorization or "").partition(" ")
    return bool(expected and scheme.lower() == "bearer" and supplied and
                hmac.compare_digest(supplied, expected))


@app.get("/health")
async def relay_health(request: Request):
    expected = os.getenv("OLLAMA_RELAY_TOKEN", "").strip()
    if len(expected) < MIN_TOKEN_LENGTH:
        raise HTTPException(status_code=503, detail="Local relay authentication is not configured.")
    if not valid_bearer(request.headers.get("authorization"), expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing relay token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(connect=2, read=3, write=2, pool=2)) as client:
            upstream = await client.get(OLLAMA_LOCAL_URL + "/api/tags")
            upstream.raise_for_status()
            payload = upstream.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Local Ollama is unavailable.") from exc

    models = payload.get("models") if isinstance(payload, dict) else None
    if not isinstance(models, list):
        raise HTTPException(status_code=503, detail="Local Ollama returned invalid model metadata.")
    model_names = []
    for item in models[:64]:
        if not isinstance(item, dict):
            continue
        name = item.get("name") or item.get("model")
        if isinstance(name, str) and name.strip() and len(name) <= 160:
            model_names.append({"name": name.strip()})
    return {"status": "ok", "models": model_names}


@app.post("/api/chat")
async def relay_ollama_chat(request: Request):
    expected = os.getenv("OLLAMA_RELAY_TOKEN", "").strip()
    if len(expected) < MIN_TOKEN_LENGTH:
        raise HTTPException(
            status_code=503,
            detail="Local relay authentication requires a token of at least 32 characters.",
        )
    if not valid_bearer(request.headers.get("authorization"), expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing relay token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_BODY_BYTES:
                raise HTTPException(status_code=413, detail="Request body is too large.")
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid content length.")

    # Enforce the limit while streaming so a missing Content-Length cannot bypass it.
    chunks = []
    total = 0
    async for chunk in request.stream():
        total += len(chunk)
        if total > MAX_BODY_BYTES:
            raise HTTPException(status_code=413, detail="Request body is too large.")
        chunks.append(chunk)
    body = b"".join(chunks)
    if not body:
        raise HTTPException(status_code=400, detail="Request body is empty.")

    client = httpx.AsyncClient(timeout=httpx.Timeout(connect=5, read=600, write=30, pool=5))
    try:
        upstream_request = client.build_request(
            "POST",
            OLLAMA_LOCAL_URL + "/api/chat",
            content=body,
            headers={"content-type": "application/json", "accept": "application/x-ndjson"},
        )
        upstream = await client.send(upstream_request, stream=True)
    except httpx.HTTPError as exc:
        await client.aclose()
        raise HTTPException(status_code=502, detail="Local Ollama is unavailable.") from exc

    if upstream.status_code >= 400:
        content = await upstream.aread()
        status_code = upstream.status_code
        content_type = upstream.headers.get("content-type", "application/json")
        await upstream.aclose()
        await client.aclose()
        return Response(content, status_code=status_code, media_type=content_type)

    async def stream_response():
        try:
            async for chunk in upstream.aiter_raw():
                yield chunk
        finally:
            await upstream.aclose()
            await client.aclose()

    return StreamingResponse(
        stream_response(),
        status_code=upstream.status_code,
        media_type=upstream.headers.get("content-type", "application/x-ndjson"),
    )
