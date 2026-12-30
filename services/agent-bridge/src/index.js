const REPOSITORY = "Astrix2815/ASTRIX-Pocket-Worlds";
const MCP_PROTOCOL_VERSION = "2025-03-26";
const MAX_PROMPT_LENGTH = 20000;

const TOOLS = [
  {
    name: "agent_dispatch",
    description: "Start one task on Manus, OpenHands Cloud, or WorkBuddy for the fixed ASTRIX Pocket Worlds repository. Dispatch only one provider per call. The caller must define a unique scope and explicit forbidden paths to avoid overlapping work.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["provider", "task", "scope", "forbidden_paths"],
      properties: {
        provider: { type: "string", enum: ["manus", "openhands", "workbuddy"] },
        task: { type: "string", minLength: 20, maxLength: MAX_PROMPT_LENGTH },
        scope: { type: "string", minLength: 3, maxLength: 1000 },
        forbidden_paths: { type: "array", items: { type: "string", maxLength: 240 }, maxItems: 80 },
        title: { type: "string", maxLength: 120 }
      }
    }
  },
  {
    name: "agent_status",
    description: "Retrieve the current status of an agent task previously dispatched by this bridge.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["provider", "task_id"],
      properties: {
        provider: { type: "string", enum: ["manus", "openhands", "workbuddy"] },
        task_id: { type: "string", minLength: 1, maxLength: 200 }
      }
    }
  }
];

function jsonRpc(id, result) {
  return Response.json({ jsonrpc: "2.0", id, result }, {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function rpcError(id, code, message) {
  return Response.json({ jsonrpc: "2.0", id, error: { code, message } }, {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function textResult(value) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }], structuredContent: value };
}

function safeText(value, max = MAX_PROMPT_LENGTH) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

async function providerRequest(url, init) {
  const response = await fetch(url, { ...init, redirect: "error" });
  const body = await response.text();
  let data;
  try { data = body ? JSON.parse(body) : {}; } catch { data = { message: "Provider returned a non-JSON response." }; }
  if (!response.ok) {
    const message = typeof data?.error?.message === "string" ? data.error.message :
      typeof data?.message === "string" ? data.message : "Provider request failed (" + response.status + ").";
    throw new Error(message.slice(0, 500));
  }
  return data;
}

async function dispatch(provider, args, env) {
  if (!safeText(args.task) || !safeText(args.scope, 1000) ||
      !Array.isArray(args.forbidden_paths) || args.forbidden_paths.length > 80 ||
      !args.forbidden_paths.every((x) => safeText(x, 240))) {
    throw new Error("Invalid task, scope, or forbidden_paths.");
  }
  const task = [
    "Repository: " + REPOSITORY,
    "Exclusive scope: " + args.scope,
    "Forbidden paths: " + (args.forbidden_paths.join(", ") || "(none specified)"),
    "Safety: use a new branch and PR; never push to main, merge, or deploy. Do not access secrets or player data. Report exact changed paths, commit SHA, PR URL, test commands and results. Stop if paid credits or a paid model are required.",
    "",
    args.task.trim()
  ].join("\n");

  if (provider === "manus") {
    if (!env.MANUS_API_KEY) throw new Error("MANUS_API_KEY is not configured.");
    const data = await providerRequest("https://api.manus.ai/v2/task.create", {
      method: "POST",
      headers: { "content-type": "application/json", "x-manus-api-key": env.MANUS_API_KEY },
      body: JSON.stringify({ message: { content: task }, locale: "en", interactive_mode: false })
    });
    return { provider, task_id: data.task_id, status: "submitted", task_url: data.task_url, share_url: data.share_url };
  }

  if (provider === "openhands") {
    if (!env.OPENHANDS_API_KEY) throw new Error("OPENHANDS_API_KEY is not configured.");
    const data = await providerRequest("https://app.all-hands.dev/api/v1/app-conversations", {
      method: "POST",
      headers: { authorization: "Bearer " + env.OPENHANDS_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({
        initial_message: { content: [{ type: "text", text: task }] },
        selected_repository: REPOSITORY
      })
    });
    return {
      provider, start_task_id: data.id, task_id: data.app_conversation_id || data.id,
      status: data.status, task_url: data.app_conversation_id ?
        "https://app.all-hands.dev/conversations/" + data.app_conversation_id : null
    };
  }

  if (provider === "workbuddy") {
    if (!env.WORKBUDDY_ACCESS_TOKEN) throw new Error("WORKBUDDY_ACCESS_TOKEN is not configured.");
    const data = await providerRequest("https://www.workbuddy.cn/openapi/v2/tasks", {
      method: "POST",
      headers: { authorization: "Bearer " + env.WORKBUDDY_ACCESS_TOKEN, "content-type": "application/json" },
      body: JSON.stringify({ prompt: task, name: args.title || "ASTRIX Pocket Worlds task" })
    });
    return { provider, task_id: data.task_id, status: data.status, task_url: data.link, expires_at: data.expire_at };
  }
  throw new Error("Unsupported provider.");
}

async function status(provider, taskId, env) {
  if (!safeText(taskId, 200)) throw new Error("Invalid task_id.");
  if (provider === "manus") {
    if (!env.MANUS_API_KEY) throw new Error("MANUS_API_KEY is not configured.");
    const url = new URL("https://api.manus.ai/v2/task.listMessages");
    url.searchParams.set("task_id", taskId);
    url.searchParams.set("order", "desc");
    url.searchParams.set("limit", "10");
    return { provider, task_id: taskId, ...(await providerRequest(url, {
      headers: { "x-manus-api-key": env.MANUS_API_KEY }
    })) };
  }
  if (provider === "openhands") {
    if (!env.OPENHANDS_API_KEY) throw new Error("OPENHANDS_API_KEY is not configured.");
    const url = new URL("https://app.all-hands.dev/api/v1/app-conversations");
    url.searchParams.set("ids", taskId);
    const data = await providerRequest(url, { headers: { authorization: "Bearer " + env.OPENHANDS_API_KEY } });
    return { provider, task_id: taskId, conversation: Array.isArray(data) ? data[0] || null : data };
  }
  if (provider === "workbuddy") {
    if (!env.WORKBUDDY_ACCESS_TOKEN) throw new Error("WORKBUDDY_ACCESS_TOKEN is not configured.");
    const data = await providerRequest("https://www.workbuddy.cn/openapi/v2/tasks/" + encodeURIComponent(taskId), {
      headers: { authorization: "Bearer " + env.WORKBUDDY_ACCESS_TOKEN }
    });
    // Never expose the ACP bearer token or sandbox control-plane URLs to ChatGPT.
    const { token, sandboxLink, sandboxDataLink, ...safe } = data;
    return { provider, task_id: taskId, ...safe };
  }
  throw new Error("Unsupported provider.");
}

async function handleTool(name, args, env) {
  if (name === "agent_dispatch") return textResult(await dispatch(args.provider, args, env));
  if (name === "agent_status") return textResult(await status(args.provider, args.task_id, env));
  throw new Error("Unknown tool: " + name);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json({ ok: true, service: "astrix-agent-bridge", repository: REPOSITORY });
    }
    if (url.pathname !== "/mcp" || request.method !== "POST") {
      return new Response("Not found", { status: 404 });
    }
    if (!env.MCP_ACCESS_TOKEN) return new Response("Bridge authentication is not configured.", { status: 503 });
    const auth = request.headers.get("authorization") || "";
    if (auth !== "Bearer " + env.MCP_ACCESS_TOKEN) return new Response("Unauthorized", { status: 401 });

    let message;
    try { message = await request.json(); } catch { return rpcError(null, -32700, "Parse error."); }
    const id = message?.id ?? null;
    if (message?.jsonrpc !== "2.0" || typeof message.method !== "string") {
      return rpcError(id, -32600, "Invalid Request.");
    }
    if (message.method === "initialize") {
      return jsonRpc(id, {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: "astrix-agent-bridge", version: "0.1.0" }
      });
    }
    if (message.method === "notifications/initialized" || message.method === "notifications/cancelled") {
      return new Response(null, { status: 202 });
    }
    if (message.method === "ping") return jsonRpc(id, {});
    if (message.method === "tools/list") return jsonRpc(id, { tools: TOOLS });
    if (message.method === "tools/call") {
      const name = message.params?.name;
      const args = message.params?.arguments || {};
      try {
        return jsonRpc(id, { content: (await handleTool(name, args, env)).content });
      } catch (error) {
        return jsonRpc(id, { isError: true, content: [{ type: "text", text: String(error?.message || "Task dispatch failed.").slice(0, 1000) }] });
      }
    }
    return rpcError(id, -32601, "Method not found.");
  }
};
