import hmac
import os

import httpx
from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import StreamingResponse, Response

app = FastAPI(title="Nexus Ollama Local Relay", docs_url=None, redoc_url=None)

MAX_BODY_BYTES = 1_048_576
OLLAMA_LOCAL_URL = os.getenv("OLLAMA_LOCAL_URL", "http://127.0.0.1:11434").rstrip("/")


def valid_bearer(authorization: str | None, expected: str) -> bool:
    scheme, _, supplied = (authorization or "").partition(" ")
    return bool(expected and scheme.lower() == "bearer" and supplied and
                hmac.compare_digest(supplied, expected))


@app.post("/api/chat")
async def relay_ollama_chat(request: Request):
    expected = os.getenv("OLLAMA_RELAY_TOKEN", "").strip()
    if not expected:
        raise HTTPException(status_code=503, detail="Local relay authentication is not configured.")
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

    body = await request.body()
    if not body or len(body) > MAX_BODY_BYTES:
        raise HTTPException(status_code=413 if len(body) > MAX_BODY_BYTES else 400,
                            detail="Request body is empty or too large.")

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
        await upstream.aclose()
        await client.aclose()
        return Response(content, status_code=status_code,
                        media_type=upstream.headers.get("content-type", "application/json"))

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
