from __future__ import annotations

from typing import Any

import httpx

from .config import Settings

MANUS_BASE_URL = "https://api.manus.ai/v2"
OPENHANDS_BASE_URL = "https://app.all-hands.dev/api/v1"
PROVIDER_TIMEOUT = httpx.Timeout(25.0, connect=10.0)


class RemoteAgentError(RuntimeError):
    """Sanitized provider error safe to return from the private Gateway API."""


def _safe_provider_error(provider: str, response: httpx.Response) -> RemoteAgentError:
    if response.status_code in (401, 403):
        detail = "API key rejected or missing provider permission"
    elif response.status_code == 429:
        detail = "provider rate limit or quota reached"
    elif response.status_code >= 500:
        detail = "provider service error"
    else:
        detail = "provider rejected the request"
    return RemoteAgentError(f"{provider}: {detail} (HTTP {response.status_code})")


async def _request_json(
    provider: str,
    method: str,
    url: str,
    *,
    headers: dict[str, str],
    params: dict[str, str] | None = None,
    json: dict[str, Any] | None = None,
) -> dict[str, Any] | list[Any]:
    try:
        async with httpx.AsyncClient(
            timeout=PROVIDER_TIMEOUT,
            follow_redirects=False,
        ) as client:
            response = await client.request(
                method, url, headers=headers, params=params, json=json
            )
    except httpx.TimeoutException as exc:
        raise RemoteAgentError(f"{provider}: request timed out") from exc
    except httpx.RequestError as exc:
        # Do not return exception text; it can include request URLs or headers.
        raise RemoteAgentError(f"{provider}: network connection failed") from exc

    if not response.is_success:
        raise _safe_provider_error(provider, response)
    try:
        payload = response.json()
    except ValueError as exc:
        raise RemoteAgentError(f"{provider}: invalid JSON response") from exc
    if not isinstance(payload, (dict, list)):
        raise RemoteAgentError(f"{provider}: unexpected response format")
    if isinstance(payload, dict) and payload.get("ok") is False:
        raise RemoteAgentError(f"{provider}: provider returned ok=false")
    return payload


def remote_agent_status(settings: Settings) -> dict[str, Any]:
    return {
        "manus": {
            "configured": bool(settings.manus_api_key),
            "agent_profile": settings.manus_agent_profile,
            "api": "Manus API v2",
        },
        "openhands": {
            "configured": bool(settings.openhands_api_key),
            "agent_profile": "OpenHands Cloud account default",
            "api": "OpenHands Cloud API v1",
        },
    }


async def start_manus_smoke_test(settings: Settings) -> dict[str, Any]:
    if not settings.manus_api_key:
        raise RemoteAgentError("Manus: MANUS_API_KEY is not configured")
    prompt = (
        "This is a short API connectivity check for the ASTRIX Nexus AI Gateway. "
        "Do not open or modify any repository, do not create or edit files, and do not "
        "use paid external services. Reply with exactly this text and nothing else: "
        "MANUS_API_OK"
    )
    payload = {
        "message": {
            "content": [{"type": "text", "text": prompt, "visibility": "visible"}]
        },
        "locale": "en",
        "interactive_mode": False,
        "share_visibility": "private",
        "agent_profile": settings.manus_agent_profile,
    }
    data = await _request_json(
        "Manus",
        "POST",
        f"{MANUS_BASE_URL}/task.create",
        headers={
            "content-type": "application/json",
            "x-manus-api-key": settings.manus_api_key,
        },
        json=payload,
    )
    task_id = data.get("task_id")
    if not isinstance(task_id, str) or not task_id:
        raise RemoteAgentError("Manus: API accepted no task ID")
    return {
        "provider": "manus",
        "status": "submitted",
        "task_id": task_id,
        "task_url": data.get("task_url"),
        "requested_profile": settings.manus_agent_profile,
    }


async def start_openhands_smoke_test(settings: Settings) -> dict[str, Any]:
    if not settings.openhands_api_key:
        raise RemoteAgentError("OpenHands: OPENHAND_API_KEY is not configured")
    prompt = (
        "This is a short API connectivity check for the ASTRIX Nexus AI Gateway. "
        "Do not access or modify any repository, do not create or edit files, and do not "
        "use paid external services. Reply with exactly this text and nothing else: "
        "OPENHANDS_API_OK"
    )
    payload = {
        "initial_message": {
            "content": [{"type": "text", "text": prompt}]
        },
        "selected_repository": "Astrix2815/ASTRIX-Pocket-Worlds",
        "selected_branch": "main",
    }
    data = await _request_json(
        "OpenHands",
        "POST",
        f"{OPENHANDS_BASE_URL}/app-conversations",
        headers={
            "authorization": f"Bearer {settings.openhands_api_key}",
            "content-type": "application/json",
        },
        json=payload,
    )
    start_task_id = data.get("id")
    conversation_id = data.get("app_conversation_id")
    if not isinstance(start_task_id, str) or not start_task_id:
        if not isinstance(conversation_id, str) or not conversation_id:
            raise RemoteAgentError("OpenHands: API returned no start-task or conversation ID")
    if str(data.get("status", "")).upper() == "ERROR":
        raise RemoteAgentError("OpenHands: conversation startup failed")
    opaque_task_id = f"conversation:{conversation_id}" if conversation_id else f"start:{start_task_id}"
    return {
        "provider": "openhands",
        "status": str(data.get("status") or "starting").lower(),
        "start_task_id": start_task_id,
        "conversation_id": conversation_id,
        "task_id": opaque_task_id,
        "task_url": data.get("conversation_ui_url")
        or (f"https://app.all-hands.dev/conversations/{conversation_id}" if conversation_id else None),
    }


async def start_remote_smoke_tests(settings: Settings) -> dict[str, Any]:
    # Run both calls concurrently, but preserve an independent result for each provider.
    import asyncio

    async def run_one(name: str, call):
        try:
            return {"provider": name, **await call(settings)}
        except RemoteAgentError as exc:
            return {"provider": name, "status": "failed", "error": str(exc)}
        except Exception:
            return {"provider": name, "status": "failed", "error": "unexpected Gateway error"}

    manus, openhands = await asyncio.gather(
        run_one("manus", start_manus_smoke_test),
        run_one("openhands", start_openhands_smoke_test),
    )
    return {
        "submitted": sum(item.get("status") not in ("failed",) for item in (manus, openhands)),
        "results": {"manus": manus, "openhands": openhands},
        "note": "A submitted task ID proves provider acceptance, not that its model has completed the response. Poll each task for the final result.",
    }


async def get_manus_task(settings: Settings, task_id: str) -> dict[str, Any]:
    if not settings.manus_api_key:
        raise RemoteAgentError("Manus: MANUS_API_KEY is not configured")
    if not task_id or len(task_id) > 200:
        raise RemoteAgentError("Manus: invalid task ID")
    headers = {"x-manus-api-key": settings.manus_api_key}
    detail = await _request_json(
        "Manus", "GET", f"{MANUS_BASE_URL}/task.detail",
        headers=headers, params={"task_id": task_id},
    )
    messages = await _request_json(
        "Manus", "GET", f"{MANUS_BASE_URL}/task.listMessages",
        headers=headers,
        params={"task_id": task_id, "order": "desc", "limit": "10"},
    )
    task = detail.get("task") if isinstance(detail.get("task"), dict) else detail
    return {
        "provider": "manus",
        "task_id": task_id,
        "status": task.get("status"),
        "agent_profile": task.get("agent_profile"),
        "task_url": task.get("task_url"),
        "messages": messages.get("messages", []),
    }


async def get_openhands_task(settings: Settings, opaque_task_id: str) -> dict[str, Any]:
    if not settings.openhands_api_key:
        raise RemoteAgentError("OpenHands: OPENHAND_API_KEY is not configured")
    if not opaque_task_id or len(opaque_task_id) > 220:
        raise RemoteAgentError("OpenHands: invalid task ID")
    headers = {"authorization": f"Bearer {settings.openhands_api_key}"}

    if opaque_task_id.startswith("start:"):
        start_task_id = opaque_task_id.removeprefix("start:")
        if not start_task_id:
            raise RemoteAgentError("OpenHands: invalid start-task ID")
        start_data = await _request_json(
            "OpenHands", "GET",
            f"{OPENHANDS_BASE_URL}/app-conversations/start-tasks",
            headers=headers, params={"ids": start_task_id},
        )
        if isinstance(start_data, list):
            start_task = start_data[0] if start_data else {}
        elif isinstance(start_data.get("start_tasks"), list) and start_data["start_tasks"]:
            start_task = start_data["start_tasks"][0]
        else:
            start_task = start_data
        if not isinstance(start_task, dict):
            raise RemoteAgentError("OpenHands: unexpected start-task response")
        conversation_id = start_task.get("app_conversation_id")
        if not conversation_id:
            state = str(start_task.get("status") or "working").lower()
            return {
                "provider": "openhands",
                "task_id": opaque_task_id,
                "status": "failed" if state == "error" else state,
                "start_task": start_task,
            }
    elif opaque_task_id.startswith("conversation:"):
        conversation_id = opaque_task_id.removeprefix("conversation:")
        start_task = None
    else:
        raise RemoteAgentError("OpenHands: task ID must include its ID type")

    conversations = await _request_json(
        "OpenHands", "GET",
        f"{OPENHANDS_BASE_URL}/app-conversations",
        headers=headers, params={"ids": str(conversation_id)},
    )
    if isinstance(conversations, list):
        conversation = conversations[0] if conversations else {}
    elif isinstance(conversations.get("conversation"), dict):
        conversation = conversations["conversation"]
    else:
        conversation = conversations
    if isinstance(conversation.get("items"), list) and conversation["items"]:
        conversation = conversation["items"][0]
    execution_status = conversation.get("execution_status") or conversation.get("status") or "unknown"
    result: dict[str, Any] = {
        "provider": "openhands",
        "task_id": f"conversation:{conversation_id}",
        "status": execution_status,
        "sandbox_status": conversation.get("sandbox_status"),
        "task_url": conversation.get("conversation_ui_url")
        or f"https://app.all-hands.dev/conversations/{conversation_id}",
        "start_task": start_task,
    }
    if str(execution_status).lower() in {"finished", "completed", "complete", "stopped"}:
        events = await _request_json(
            "OpenHands", "GET",
            f"{OPENHANDS_BASE_URL}/conversation/{conversation_id}/events/search",
            headers=headers,
            params={"limit": "20", "sort_order": "TIMESTAMP_DESC"},
        )
        if isinstance(events, list):
            event_items = events
        elif isinstance(events.get("items"), list):
            event_items = events["items"]
        elif isinstance(events.get("events"), list):
            event_items = events["events"]
        else:
            event_items = []
        result["events"] = event_items[:20]
    return result
