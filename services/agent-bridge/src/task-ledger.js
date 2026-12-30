const LEDGER_KEY = "agent-task-ledger-v1";
const MAX_HISTORY = 100;
const ACTIVE_STATUSES = new Set(["dispatching", "starting", "submitted", "working", "awaiting_input", "awaiting_release"]);

function pathOverlap(left, right) {
  return left === right || left.startsWith(right + "/") || right.startsWith(left + "/");
}
function cleanPath(value) {
  if (typeof value !== "string") return null;
  const path = value.trim().replace(/^\.\//, "");
  if (!path || path.length > 240 || path.startsWith("/") || path.includes("\\") ||
      path.includes("*") || path.includes("?") || path.includes(":")) return null;
  const parts = path.split("/");
  if (parts.some((part) => !part || part === "." || part === ".." || !/^[A-Za-z0-9._-]+$/.test(part))) return null;
  return path;
}
function normalisePaths(value, { required = true } = {}) {
  if (!Array.isArray(value) || value.length > 80 || (required && value.length === 0)) return null;
  const paths = value.map(cleanPath);
  if (paths.some((path) => !path)) return null;
  return [...new Set(paths)].sort();
}
function compactTask(task) {
  return {
    task_id: task.id, request_id: task.request_id, provider: task.provider,
    status: task.status, scope: task.scope,
    allowed_paths: task.allowed_paths, forbidden_paths: task.forbidden_paths,
    agent_profile: task.agent_profile || null, llm_profile: task.llm_profile || null,
    provider_task_id: task.provider_task_id || null,
    provider_start_task_id: task.provider_start_task_id || null,
    task_url: task.task_url || null, created_at: task.created_at,
    updated_at: task.updated_at, released_at: task.released_at || null,
    error: task.error || null
  };
}

export class TaskLedger {
  constructor(state) { this.state = state; }
  async readLedger(tx = this.state.storage) {
    return await tx.get(LEDGER_KEY) || { tasks: {}, requestIds: {} };
  }
  async fetch(request) {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    let body;
    try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }
    try {
      if (body.action === "reserve") return Response.json(await this.reserve(body));
      if (body.action === "complete") return Response.json(await this.complete(body));
      if (body.action === "fail") return Response.json(await this.fail(body));
      if (body.action === "get") return Response.json(await this.get(body));
      if (body.action === "list") return Response.json(await this.list());
      if (body.action === "release") return Response.json(await this.release(body));
      return Response.json({ error: "Unknown ledger action." }, { status: 400 });
    } catch {
      return Response.json({ error: "Task ledger operation failed." }, { status: 500 });
    }
  }
  async reserve(input) {
    const requestId = typeof input.request_id === "string" ? input.request_id.trim() : "";
    const provider = input.provider;
    const scope = typeof input.scope === "string" ? input.scope.trim() : "";
    const allowedPaths = normalisePaths(input.allowed_paths);
    const forbiddenPaths = normalisePaths(input.forbidden_paths, { required: false });
    const agentProfile = typeof input.agent_profile === "string" ? input.agent_profile : null;
    const llmProfile = typeof input.llm_profile === "string" ? input.llm_profile : null;
    if (!/^[A-Za-z0-9._:-]{8,120}$/.test(requestId) ||
        !["manus", "openhands"].includes(provider) ||
        !scope || scope.length > 1000 || !allowedPaths || !forbiddenPaths ||
        (agentProfile !== null && (provider !== "manus" || agentProfile.length > 32)) ||
        (llmProfile !== null && (provider !== "openhands" || !llmProfile.trim() || llmProfile.length > 128))) {
      return { ok: false, error: "Invalid request_id, provider, scope, profile, allowed_paths or forbidden_paths." };
    }
    for (const allowed of allowedPaths) {
      if (forbiddenPaths.some((forbidden) => pathOverlap(allowed, forbidden))) {
        return { ok: false, error: "An allowed path overlaps a forbidden path: " + allowed };
      }
    }
    return this.state.storage.transaction(async (tx) => {
      const ledger = await this.readLedger(tx);
      const existingId = ledger.requestIds[requestId];
      if (existingId && ledger.tasks[existingId]) {
        const existing = ledger.tasks[existingId];
        if (existing.provider !== provider || existing.scope !== scope ||
            JSON.stringify(existing.allowed_paths) !== JSON.stringify(allowedPaths) ||
            (existing.agent_profile || null) !== agentProfile || (existing.llm_profile || null) !== llmProfile) {
          return { ok: false, error: "request_id was already used for a different task or profile." };
        }
        return { ok: true, replayed: true, task: compactTask(existing) };
      }
      const active = Object.values(ledger.tasks).filter((task) => ACTIVE_STATUSES.has(task.status));
      for (const task of active) {
        const collision = allowedPaths.find((path) => task.allowed_paths.some((held) => pathOverlap(path, held)));
        if (collision) {
          return { ok: false, conflict: {
            task_id: task.id, provider: task.provider, status: task.status,
            overlapping_path: collision, held_by: task.allowed_paths
          }, error: "Path scope is locked by an active agent task." };
        }
      }
      const now = new Date().toISOString();
      const task = {
        id: crypto.randomUUID(), request_id: requestId, provider, scope,
        allowed_paths: allowedPaths, forbidden_paths: forbiddenPaths,
        agent_profile: agentProfile, llm_profile: llmProfile,
        status: "dispatching", provider_task_id: null, provider_start_task_id: null,
        task_url: null, error: null, created_at: now, updated_at: now, released_at: null
      };
      ledger.tasks[task.id] = task;
      ledger.requestIds[requestId] = task.id;
      const all = Object.values(ledger.tasks).sort((a, b) => a.created_at.localeCompare(b.created_at));
      while (all.length > MAX_HISTORY) {
        const oldest = all[0];
        if (ACTIVE_STATUSES.has(oldest.status)) break;
        delete ledger.tasks[oldest.id];
        delete ledger.requestIds[oldest.request_id];
        all.shift();
      }
      await tx.put(LEDGER_KEY, ledger);
      return { ok: true, replayed: false, task: compactTask(task) };
    });
  }
  async complete(input) {
    return this.state.storage.transaction(async (tx) => {
      const ledger = await this.readLedger(tx);
      const task = ledger.tasks[input.task_id];
      if (!task) return { ok: false, error: "Unknown bridge task." };
      if (task.status === "released" || task.status === "failed") return { ok: true, task: compactTask(task), unchanged: true };
      if (input.provider_task_id) task.provider_task_id = input.provider_task_id;
      if (input.provider_start_task_id) task.provider_start_task_id = input.provider_start_task_id;
      if (input.task_url) task.task_url = input.task_url;
      if (input.status) task.status = input.status;
      task.updated_at = new Date().toISOString();
      await tx.put(LEDGER_KEY, ledger);
      return { ok: true, task: compactTask(task) };
    });
  }
  async fail(input) {
    return this.state.storage.transaction(async (tx) => {
      const ledger = await this.readLedger(tx);
      const task = ledger.tasks[input.task_id];
      if (!task) return { ok: false, error: "Unknown bridge task." };
      task.status = "failed";
      task.error = typeof input.error === "string" ? input.error.slice(0, 500) : "Provider dispatch failed.";
      task.updated_at = new Date().toISOString();
      await tx.put(LEDGER_KEY, ledger);
      return { ok: true, task: compactTask(task) };
    });
  }
  async get(input) {
    const ledger = await this.readLedger();
    const task = ledger.tasks[input.task_id];
    return task ? { ok: true, task: compactTask(task) } : { ok: false, error: "Unknown bridge task." };
  }
  async list() {
    const ledger = await this.readLedger();
    return { ok: true, tasks: Object.values(ledger.tasks)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)).map(compactTask) };
  }
  async release(input) {
    if (input.confirmed_complete !== true) {
      return { ok: false, error: "confirmed_complete=true is required before releasing an active path lock." };
    }
    return this.state.storage.transaction(async (tx) => {
      const ledger = await this.readLedger(tx);
      const task = ledger.tasks[input.task_id];
      if (!task) return { ok: false, error: "Unknown bridge task." };
      if (task.status !== "awaiting_release") {
        return { ok: false, error: "Poll agent_status and verify provider completion before releasing this path lock." };
      }
      task.status = "released";
      task.released_at = new Date().toISOString();
      task.updated_at = task.released_at;
      task.release_note = typeof input.note === "string" ? input.note.slice(0, 500) : null;
      await tx.put(LEDGER_KEY, ledger);
      return { ok: true, task: compactTask(task) };
    });
  }
}
