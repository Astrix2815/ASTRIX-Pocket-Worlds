import { normalizeRoomId, PocketWorldRoom } from "./room.js";
import { verifyManagedAuthToken } from "./auth.js";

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

const TURN_CREDENTIAL_TTL_SECONDS = 3600;

export async function generateTurnCredentials(env, user, fetcher = fetch) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) {
    throw new Error("TURN credentials are not configured.");
  }
  if (typeof user?.sub !== "string" || user.sub.length < 1 || user.sub.length > 200) {
    throw new Error("An authenticated user is required.");
  }

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(user.sub)
  );
  const customIdentifier = [...new Uint8Array(digest)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);

  const response = await fetcher(
    "https://rtc.live.cloudflare.com/v1/turn/keys/" +
      encodeURIComponent(env.TURN_KEY_ID) +
      "/credentials/generate-ice-servers",
    {
      method: "POST",
      headers: {
        authorization: "Bearer " + env.TURN_KEY_API_TOKEN,
        "content-type": "application/json",
        accept: "application/json"
      },
      body: JSON.stringify({
        ttl: TURN_CREDENTIAL_TTL_SECONDS,
        customIdentifier
      })
    }
  );
  if (!response.ok) throw new Error("Cloudflare TURN credential generation failed.");
  const payload = await response.json();
  if (!payload || !Array.isArray(payload.iceServers) ||
      payload.iceServers.length < 1 || payload.iceServers.length > 8) {
    throw new Error("Cloudflare returned an invalid ICE server configuration.");
  }
  for (const server of payload.iceServers) {
    if (!server || typeof server !== "object") throw new Error("Invalid ICE server entry.");
    const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
    if (urls.length < 1 || urls.length > 8 ||
        !urls.every((value) => typeof value === "string" &&
          value.length <= 256 && /^(stun|stuns|turn|turns):/i.test(value))) {
      throw new Error("Invalid ICE server URLs.");
    }
    if (urls.some((value) => /^(turn|turns):/i.test(value)) &&
        (typeof server.username !== "string" || typeof server.credential !== "string")) {
      throw new Error("TURN server credentials are missing.");
    }
  }
  return { iceServers: payload.iceServers };
}

function turnCorsHeaders(origin) {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "600",
    "cache-control": "no-store",
    vary: "Origin"
  };
}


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

    if (url.pathname === "/turn-credentials") {
      const origin = request.headers.get("Origin") ?? "";
      if (!originAllowed(origin, env)) {
        return new Response("Origin not allowed.", { status: 403 });
      }
      const headers = turnCorsHeaders(origin);
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
      if (request.method !== "POST") {
        return new Response("Method not allowed.", { status: 405, headers });
      }

      const authHeader = request.headers.get("authorization") ?? "";
      const tokenMatch = authHeader.match(/^Bearer\\s+(.+)$/i);
      if (!tokenMatch) {
        return Response.json({ error: "Sign in is required." }, { status: 401, headers });
      }
      const user = await verifyManagedAuthToken(tokenMatch[1], env);
      if (!user) {
        return Response.json({ error: "Your session is invalid or expired." }, { status: 401, headers });
      }
      if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) {
        return Response.json({ error: "TURN relay is not configured." }, { status: 503, headers });
      }
      try {
        const credentials = await generateTurnCredentials(env, user);
        return Response.json(credentials, { status: 200, headers });
      } catch {
        return Response.json({ error: "TURN credentials are temporarily unavailable." }, { status: 502, headers });
      }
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
