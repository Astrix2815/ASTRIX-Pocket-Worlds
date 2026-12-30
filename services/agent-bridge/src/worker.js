import { TaskLedger } from "./task-ledger.js";
export { TaskLedger };

const REPOSITORY = "Astrix2815/ASTRIX-Pocket-Worlds";
const MCP_PROTOCOL_VERSION = "2025-03-26";
const MAX_PROMPT_LENGTH = 20000;
const PROVIDER_SECRET_NAMES = { manus: "MANUS_API_KEY", openhands: "OPENHAND_API_KEY" };
const MANUS_AGENT_PROFILES = new Set([
  "lite", "standard", "max", "flex", "max-medium", "max-high", "max-extra", "max-ultra"
]);

const TOOLS = [
  {
    name: "agent_dispatch",
    description: "Start one Manus or OpenHands Cloud task. A durable ledger enforces idempotency and rejects overlapping allowed_paths. For Manus, choose agent_profile (defaults to lite to limit credit use). For OpenHands, optionally pass llm_profile using the exact saved LLM profile name from OpenHands Cloud; if omitted, OpenHands uses the account's configured default.",
    inputSchema: {
      type: "object", additionalProperties: false,
      required: ["provider", "request_id", "task", "scope", "allowed_paths", "forbidden_paths"],
      properties: {
        provider: { type: "string", enum: ["manus", "openhands"] },
        request_id: { type: "string", minLength: 8, maxLength: 120 },
        task: { type: "string", minLength: 20, maxLength: MAX_PROMPT_LENGTH },
        scope: { type: "string", minLength: 3, maxLength: 1000 },
        allowed_paths: { type: "array", minItems: 1, maxItems: 80, items: { type: "string", maxLength: 240 } },
        forbidden_paths: { type: "array", maxItems: 80, items: { type: "string", maxLength: 240 } },
        title: { type: "string", maxLength: 120 },
        agent_profile: {
          type: "string",
          enum: ["lite", "standard", "max", "flex", "max-medium", "max-high", "max-extra", "max-ultra"],
          description: "Manus only. Defaults to lite. max-ultra uses the most credits."
        },
        llm_profile: {
          type: "string", minLength: 1, maxLength: 128,
          description: "OpenHands only. Exact saved LLM profile name in OpenHands Cloud Settings > LLM."
        }
      }
    },
    _meta: { securitySchemes: [{ type: "oauth2", scopes: ["mcp:read", "mcp:write"] }] }
  },
  {
    name: "agent_status",
    description: "Poll a provider task saved in the ledger. task_id is the bridge task ID returned by agent_dispatch.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["provider", "task_id"],
      properties: {
        provider: { type: "string", enum: ["manus", "openhands"] },
        task_id: { type: "string", minLength: 1, maxLength: 200 }
      }
    },
    _meta: { securitySchemes: [{ type: "oauth2", scopes: ["mcp:read"] }] }
  },
  {
    name: "agent_tasks",
    description: "List stored agent tasks and active path locks without exposing provider secrets.",
    inputSchema: { type: "object", additionalProperties: false, properties: {} },
    _meta: { securitySchemes: [{ type: "oauth2", scopes: ["mcp:read"] }] }
  },
  {
    name: "agent_release",
    description: "Release an agent task's path lock only after provider status has been checked and the task is finished. Requires confirmed_complete=true.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["task_id", "confirmed_complete"],
      properties: {
        task_id: { type: "string", minLength: 1, maxLength: 200 },
        confirmed_complete: { type: "boolean", const: true },
        note: { type: "string", maxLength: 500 }
      }
    },
    _meta: { securitySchemes: [{ type: "oauth2", scopes: ["mcp:read", "mcp:write"] }] }
  }
];

function jsonRpc(id, result) {
  return Response.json({ jsonrpc: "2.0", id, result }, {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
function rpcError(id, code, message) {
  return Response.json({ jsonrpc: "2.0", id, error: { code, message } }, {
    status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
function textResult(value) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }], structuredContent: value };
}
function safeText(value, max = MAX_PROMPT_LENGTH) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

async function providerRequest(url, init = {}) {
  let response;
  try {
    response = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(25000) });
  } catch (error) {
    throw new Error(error?.name === "TimeoutError" ? "Provider request timed out." : "Provider network request failed.");
  }
  const body = await response.text();
  if (body.length > 1_000_000) throw new Error("Provider response exceeded the 1 MB safety limit.");
  let data;
  try { data = body ? JSON.parse(body) : {}; } catch { data = { message: "Provider returned a non-JSON response." }; }
  if (!response.ok || data?.ok === false) {
    const message = typeof data?.error?.message === "string" ? data.error.message :
      typeof data?.message === "string" ? data.message : "Provider request failed (" + response.status + ").";
    throw new Error(message.slice(0, 500));
  }
  return data;
}

async function ledgerCall(env, payload) {
  if (!env.TASK_LEDGER) throw new Error("Durable task ledger is not bound. Deploy this isolated bridge with TASK_LEDGER configured.");
  const id = env.TASK_LEDGER.idFromName(REPOSITORY);
  const stub = env.TASK_LEDGER.get(id);
  const response = await stub.fetch("https://task-ledger.internal/", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok || data?.ok === false) {
    const conflict = data?.conflict ? " Conflicting task " + data.conflict.task_id + " holds " + data.conflict.overlapping_path + "." : "";
    throw new Error((data?.error || "Task ledger rejected the request.") + conflict);
  }
  return data;
}

function buildTaskMessage(args) {
  return [
    "Repository: " + REPOSITORY,
    "Task title: " + (safeText(args.title, 120) ? args.title.trim() : "ASTRIX Pocket Worlds 2.5D world work"),
    "Exclusive allowed paths (only edit these): " + args.allowed_paths.join(", "),
    "Forbidden paths (do not inspect or edit): " + (args.forbidden_paths.join(", ") || "(none specified)"),
    "Task scope: " + args.scope.trim(),
    "Safety: use a dedicated feature branch and PR. Never push to main, merge, or deploy. Do not access secrets, credentials, player data, or production settings. Report exact paths inspected/changed, commit SHA, PR URL, screenshots/evidence, test commands and real results. Never claim a session, test, screenshot, or result exists unless it does. Stop if paid credits, paid APIs, or unavailable quota are required.",
    "",
    args.task.trim()
  ].join("\n");
}

async function dispatch(provider, args, env) {
  const agentProfile = provider === "manus" ? (args.agent_profile || "lite") : null;
  const llmProfile = provider === "openhands"
    ? (safeText(args.llm_profile, 128) ? args.llm_profile.trim()
      : safeText(env.OPENHANDS_LLM_PROFILE, 128) ? env.OPENHANDS_LLM_PROFILE.trim() : null)
    : null;

  if (![ "manus", "openhands" ].includes(provider) ||
      !safeText(args.task) || !safeText(args.scope, 1000) ||
      !/^[A-Za-z0-9._:-]{8,120}$/.test(args.request_id || "") ||
      !Array.isArray(args.allowed_paths) || args.allowed_paths.length < 1 || args.allowed_paths.length > 80 ||
      !args.allowed_paths.every((x) => safeText(x, 240)) ||
      !Array.isArray(args.forbidden_paths) || args.forbidden_paths.length > 80 ||
      !args.forbidden_paths.every((x) => safeText(x, 240)) ||
      (provider === "manus" && (!MANUS_AGENT_PROFILES.has(agentProfile) || args.llm_profile !== undefined)) ||
      (provider === "openhands" && (args.agent_profile !== undefined || (args.llm_profile !== undefined && !safeText(args.llm_profile, 128))))) {
    throw new Error("Invalid task, provider-specific profile, request_id, scope, allowed_paths or forbidden_paths.");
  }

  const reservation = await ledgerCall(env, {
    action: "reserve", request_id: args.request_id, provider, scope: args.scope,
    allowed_paths: args.allowed_paths, forbidden_paths: args.forbidden_paths,
    agent_profile: agentProfile, llm_profile: llmProfile
  });
  const task = reservation.task;
  if (reservation.replayed) {
    return textResult({ ...task, replayed: true, message: "This request_id already exists; no duplicate provider call was made." });
  }

  const message = buildTaskMessage(args);
  let submitted;
  try {
    if (provider === "manus") {
      const apiKey = env[PROVIDER_SECRET_NAMES.manus];
      if (!apiKey) throw new Error("MANUS_API_KEY is not configured on this Worker.");
      const payload = {
        message: { content: [{ type: "text", text: message, visibility: "visible" }] },
        locale: "en", interactive_mode: false, agent_profile: agentProfile
      };
      if (safeText(args.title, 120)) payload.title = args.title.trim();
      const data = await providerRequest("https://api.manus.ai/v2/task.create", {
        method: "POST",
        headers: { "content-type": "application/json", "x-manus-api-key": apiKey },
        body: JSON.stringify(payload)
      });
      if (!data.task_id) throw new Error("Manus returned no task_id.");
      submitted = {
        provider_task_id: data.task_id, provider_start_task_id: null,
        status: "submitted", task_url: data.task_url || null, share_url: data.share_url || null
      };
    } else {
      const apiKey = env[PROVIDER_SECRET_NAMES.openhands];
      if (!apiKey) throw new Error("OPENHAND_API_KEY is not configured on this Worker.");
      const payload = {
        initial_message: { role: "user", content: [{ type: "text", text: message }] },
        selected_repository: REPOSITORY
      };
      if (llmProfile) payload.llm_profile = llmProfile;
      const data = await providerRequest("https://app.all-hands.dev/api/v1/app-conversations", {
        method: "POST",
        headers: { authorization: "Bearer " + apiKey, "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!data.id && !data.app_conversation_id) throw new Error("OpenHands returned no start-task or conversation ID.");
      const conversationId = data.app_conversation_id || null;
      submitted = {
        provider_task_id: conversationId, provider_start_task_id: data.id || null,
        status: conversationId ? "submitted" : "starting",
        task_url: conversationId ? "https://app.all-hands.dev/conversations/" + conversationId : null,
        provider_status: data.status || "UNKNOWN"
      };
    }
  } catch (error) {
    await ledgerCall(env, {
      action: "fail", task_id: task.task_id,
      error: String(error?.message || "Provider dispatch failed.").slice(0, 500)
    }).catch(() => {});
    throw error;
  }

  const saved = await ledgerCall(env, {
    action: "complete", task_id: task.task_id,
    provider_task_id: submitted.provider_task_id,
    provider_start_task_id: submitted.provider_start_task_id,
    task_url: submitted.task_url, status: submitted.status
  });
  return textResult({
    ...saved.task, provider_status: submitted.provider_status || null,
    share_url: submitted.share_url || null,
    message: "Provider accepted the task. Its path lock remains active until completion is verified and released."
  });
}

async function status(provider, bridgeTaskId, env) {
  if (!safeText(bridgeTaskId, 200)) throw new Error("Invalid task_id.");
  const task = (await ledgerCall(env, { action: "get", task_id: bridgeTaskId })).task;
  if (task.provider !== provider) throw new Error("Provider does not match the stored task.");
  const apiKey = env[PROVIDER_SECRET_NAMES[provider]];
  if (!apiKey) throw new Error(PROVIDER_SECRET_NAMES[provider] + " is not configured on this Worker.");

  if (provider === "manus") {
    if (!task.provider_task_id) throw new Error("Manus task ID is not stored yet.");
    const url = new URL("https://api.manus.ai/v2/task.listMessages");
    url.searchParams.set("task_id", task.provider_task_id);
    url.searchParams.set("order", "desc");
    url.searchParams.set("limit", "10");
    const data = await providerRequest(url, { headers: { "x-manus-api-key": apiKey } });
    const event = (data.messages || []).find((item) => item.type === "status_update");
    const providerStatus = event?.agent_status || event?.status || null;
    const mapped = providerStatus === "running" ? "working" :
      providerStatus === "waiting" ? "awaiting_input" :
      (providerStatus === "stopped" || providerStatus === "error") ? "awaiting_release" : task.status;
    if (mapped !== task.status) await ledgerCall(env, { action: "complete", task_id: task.task_id, status: mapped });
    return textResult({ ...task, status: mapped, provider_status: providerStatus, provider_result: data, release_required: mapped === "awaiting_release" });
  }

  let conversationId = task.provider_task_id;
  if (!conversationId && task.provider_start_task_id) {
    const startUrl = new URL("https://app.all-hands.dev/api/v1/app-conversations/start-tasks");
    startUrl.searchParams.set("ids", task.provider_start_task_id);
    const startData = await providerRequest(startUrl, { headers: { authorization: "Bearer " + apiKey } });
    const startTask = Array.isArray(startData) ? startData[0] || null : (startData.start_tasks?.[0] || startData);
    conversationId = startTask?.app_conversation_id || null;
    if (!conversationId) {
      const failed = startTask?.status === "ERROR";
      const mapped = failed ? "awaiting_release" : "starting";
      if (mapped !== task.status) await ledgerCall(env, { action: "complete", task_id: task.task_id, status: mapped });
      return textResult({ ...task, status: mapped, provider_status: startTask?.status || "starting", start_task: startTask, release_required: failed });
    }
    await ledgerCall(env, {
      action: "complete", task_id: task.task_id,
      provider_task_id: conversationId, provider_start_task_id: task.provider_start_task_id,
      task_url: "https://app.all-hands.dev/conversations/" + conversationId, status: "submitted"
    });
  }

  const url = new URL("https://app.all-hands.dev/api/v1/app-conversations");
  url.searchParams.set("ids", conversationId);
  const data = await providerRequest(url, { headers: { authorization: "Bearer " + apiKey } });
  const conversation = Array.isArray(data) ? data[0] || null : data.conversation || data;
  const providerStatus = conversation?.execution_status || conversation?.status || null;
  const finished = typeof providerStatus === "string" &&
    ["finished", "completed", "complete", "stopped"].includes(providerStatus.toLowerCase());
  const mapped = finished ? "awaiting_release" :
    (typeof providerStatus === "string" && ["running", "working"].includes(providerStatus.toLowerCase())) ? "working" : task.status;
  if (mapped !== task.status) await ledgerCall(env, { action: "complete", task_id: task.task_id, status: mapped });
  return textResult({ ...task, status: mapped, provider_status: providerStatus, conversation, release_required: mapped === "awaiting_release" });
}

async function handleTool(name, args, env) {
  if (name === "agent_dispatch") return dispatch(args.provider, args, env);
  if (name === "agent_status") return status(args.provider, args.task_id, env);
  if (name === "agent_tasks") return textResult(await ledgerCall(env, { action: "list" }));
  if (name === "agent_release") {
    return textResult(await ledgerCall(env, {
      action: "release", task_id: args.task_id,
      confirmed_complete: args.confirmed_complete, note: args.note
    }));
  }
  throw new Error("Unknown tool: " + name);
}

export async function handleMcpRequest(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/mcp" || request.method !== "POST") return new Response("Not found", { status: 404 });
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 128_000) return new Response("Request too large.", { status: 413 });
  let message;
  try { message = await request.json(); } catch { return rpcError(null, -32700, "Parse error."); }
  const id = message?.id ?? null;
  if (message?.jsonrpc !== "2.0" || typeof message.method !== "string") return rpcError(id, -32600, "Invalid Request.");
  if (message.method === "initialize") {
    return jsonRpc(id, {
      protocolVersion: MCP_PROTOCOL_VERSION, capabilities: { tools: {} },
      serverInfo: { name: "astrix-agent-bridge", version: "0.3.0" }
    });
  }
  if (message.method === "notifications/initialized" || message.method === "notifications/cancelled") return new Response(null, { status: 202 });
  if (message.method === "ping") return jsonRpc(id, {});
  if (message.method === "tools/list") return jsonRpc(id, { tools: TOOLS });
  if (message.method === "tools/call") {
    try {
      return jsonRpc(id, await handleTool(message.params?.name, message.params?.arguments || {}, env));
    } catch (error) {
      return jsonRpc(id, { isError: true, content: [{ type: "text", text: String(error?.message || "Task operation failed.").slice(0, 1000) }] });
    }
  }
  return rpcError(id, -32601, "Method not found.");
}
