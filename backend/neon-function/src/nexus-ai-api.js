import { verifyManagedAuthToken } from "./auth.js";

export const MAX_NEXUS_AI_REQUEST_BYTES = 32 * 1024;
const MAX_TASK_LENGTH = 12_000;
const MAX_CONTEXT_LENGTH = 20_000;

function json(body, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

function configuredAdminIds(env) {
  const raw = env.NEXUS_AI_ADMIN_USER_IDS;
  if (typeof raw !== "string" || raw.length > 4096) return [];
  return [...new Set(raw.split(",").map((value) => value.trim())
    .filter((value) => value.length >= 1 && value.length <= 200))].slice(0, 20);
}

async function readBoundedJson(request) {
  if (!request.body) return { error: "A JSON body is required.", status: 400, code: "INVALID_BODY" };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_NEXUS_AI_REQUEST_BYTES) {
        try { await reader.cancel(); } catch {}
        return { error: "The AI task request is too large.", status: 413, code: "REQUEST_TOO_LARGE" };
      }
      chunks.push(value);
    }
  } catch {
    return { error: "The AI task request could not be read.", status: 400, code: "INVALID_JSON" };
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { error: "The AI task body must be an object.", status: 400, code: "INVALID_BODY" };
    }
    const task = typeof body.task === "string" ? body.task.trim() : "";
    const context = body.context === undefined ? "" : body.context;
    if (task.length < 5 || task.length > MAX_TASK_LENGTH ||
        typeof context !== "string" || context.length > MAX_CONTEXT_LENGTH) {
      return { error: "Task or context length is invalid.", status: 400, code: "INVALID_TASK" };
    }
    return { body: { task, context } };
  } catch {
    return { error: "The request contains invalid UTF-8 or JSON.", status: 400, code: "INVALID_JSON" };
  }
}

export async function handleNexusAiApi(request, env, dependencies = {}) {
  const pathname = new URL(request.url).pathname;
  const createTask = request.method === "POST" && pathname === "/api/ai/tasks";
  const taskMatch = pathname.match(/^\/api\/ai\/tasks\/([0-9a-f-]{36})$/i);
  const readTask = request.method === "GET" && Boolean(taskMatch);
  if (!createTask && !readTask) {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET, POST" }
    });
  }

  const gatewayUrl = typeof env.NEXUS_AI_GATEWAY_URL === "string"
    ? env.NEXUS_AI_GATEWAY_URL.trim() : "";
  const gatewayToken = typeof env.NEXUS_AI_GATEWAY_TOKEN === "string"
    ? env.NEXUS_AI_GATEWAY_TOKEN.trim() : "";
  const admins = configuredAdminIds(env);
  if (!gatewayUrl || !gatewayToken || admins.length === 0 ||
      !env.NEON_AUTH_JWKS_URL || !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL)) {
    return json({ error: "The Nexus AI service is not configured for admin access.", code: "NEXUS_AI_NOT_CONFIGURED" }, 503);
  }

  let parsedUrl;
  try { parsedUrl = new URL(gatewayUrl); } catch {
    return json({ error: "The Nexus AI gateway URL is invalid.", code: "NEXUS_AI_NOT_CONFIGURED" }, 503);
  }
  if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password ||
      parsedUrl.search || parsedUrl.hash) {
    return json({ error: "The Nexus AI gateway must use a clean HTTPS URL.", code: "NEXUS_AI_NOT_CONFIGURED" }, 503);
  }

  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return json({ error: "Sign in is required.", code: "AUTH_REQUIRED" }, 401);

  let user;
  try {
    const verifyToken = dependencies.verifyToken ?? verifyManagedAuthToken;
    user = await verifyToken(match[1], env);
  } catch {
    user = null;
  }
  if (!user || typeof user.sub !== "string" || user.sub.length < 1 || user.sub.length > 200) {
    return json({ error: "Your session is invalid or expired.", code: "INVALID_SESSION" }, 401);
  }
  if (!admins.includes(user.sub)) {
    return json({ error: "Nexus AI task access is restricted to configured administrators.", code: "NEXUS_AI_FORBIDDEN" }, 403);
  }

  let body = null;
  if (createTask) {
    const parsed = await readBoundedJson(request);
    if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
    body = { ...parsed.body, requester_id: user.sub };
  }

  try {
    const fetcher = dependencies.fetch ?? fetch;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const upstreamPath = createTask
        ? "/v1/tasks"
        : "/v1/tasks/" + taskMatch[1];
      const headers = {
        authorization: "Bearer " + gatewayToken,
        "content-type": "application/json",
        accept: "application/json",
        "x-requester-id": user.sub
      };
      const idempotencyKey = request.headers.get("idempotency-key");
      if (createTask && idempotencyKey) headers["idempotency-key"] = idempotencyKey;

      const upstream = await fetcher(new URL(upstreamPath, parsedUrl).toString(), {
        method: createTask ? "POST" : "GET",
        headers,
        ...(createTask ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal,
        redirect: "error"
      });
      const contentType = upstream.headers.get("content-type") ?? "";
      if (!contentType.toLowerCase().includes("application/json")) {
        return json({ error: "The Nexus AI gateway returned an invalid response.", code: "NEXUS_AI_BAD_UPSTREAM" }, 502);
      }
      const payload = await upstream.json();
      if (!upstream.ok) {
        return json({
          error: "The Nexus AI gateway could not complete the request.",
          code: "NEXUS_AI_UPSTREAM_ERROR",
          upstreamStatus: upstream.status
        }, upstream.status >= 500 ? 502 : upstream.status);
      }
      return json(payload, upstream.status);
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return json({ error: "The Nexus AI gateway is unavailable or timed out.", code: "NEXUS_AI_UNAVAILABLE" }, 502);
  }
}
