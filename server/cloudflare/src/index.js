import { normalizeRoomId, PocketWorldRoom } from "./room.js";

function isLocalOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

export function originAllowed(origin, env) {
  const configured = String(env.ALLOWED_ORIGINS ?? "")
    .split(",").map((value) => value.trim()).filter(Boolean);
  if (configured.includes(origin)) return true;
  return env.ENVIRONMENT !== "production" && isLocalOrigin(origin);
}

export { PocketWorldRoom };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({
        ok: true,
        service: "astrix-pocket-worlds-realtime",
        architecture: "cloudflare-durable-objects",
        roomScoped: true
      }, { headers: { "cache-control": "no-store" } });
    }

    if (url.pathname !== "/lobby" && url.pathname !== "/voice") {
      if ((request.method === "GET" || request.method === "HEAD") && env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
      return new Response("Not found", { status: 404 });
    }
    if (request.method !== "GET" || request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("WebSocket upgrade required.", { status: 426 });
    }
    if (!originAllowed(request.headers.get("Origin") ?? "", env)) {
      return new Response("Origin not allowed.", { status: 403 });
    }

    const roomId = normalizeRoomId(url.searchParams.get("roomId") ?? "");
    if (!roomId) {
      return new Response("A valid roomId query parameter is required.", { status: 400 });
    }
    if (!env.ROOMS) {
      return new Response("Realtime room binding is not configured.", { status: 503 });
    }

    const channel = url.pathname === "/lobby" ? "lobby" : "voice";
    const durableId = env.ROOMS.idFromName(channel + ":" + roomId);
    return env.ROOMS.get(durableId).fetch(request);
  }
};
