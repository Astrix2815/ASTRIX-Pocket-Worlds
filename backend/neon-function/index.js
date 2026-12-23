import { checkDatabaseReady, handleWorldApi } from "./src/worlds-api.js";
import { handlePlayerAssetsApi } from "./src/player-assets.js";
import { handlePlayerSaveApi } from "./src/player-save-api.js";

function allowedOrigin(origin) {
  if (!origin) return false;
  const allowed = String(process.env.ALLOWED_ORIGINS ?? "")
    .split(",").map((value) => value.trim()).filter(Boolean);
  return allowed.includes(origin);
}

function addCors(response, origin) {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-methods", "GET, POST, PUT, DELETE, OPTIONS");
  headers.set("access-control-allow-headers", "authorization, content-type");
  headers.set("access-control-max-age", "600");
  headers.set("vary", "Origin");
  return new Response(response.body, { status: response.status, headers });
}

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        ok: true,
        service: "astrix-pocket-worlds-api",
        region: "aws-ap-southeast-1"
      });
    }

    if (url.pathname === "/health/ready" && request.method === "GET") {
      try {
        await checkDatabaseReady(process.env.DATABASE_URL);
        return json({
          ok: true,
          service: "astrix-pocket-worlds-api",
          database: "ready",
          region: "aws-ap-southeast-1"
        });
      } catch {
        return json({
          ok: false,
          service: "astrix-pocket-worlds-api",
          database: "unavailable"
        }, 503);
      }
    }


    const origin = request.headers.get("Origin") ?? "";
    if (!allowedOrigin(origin)) {
      return json({ error: "Origin not allowed.", code: "ORIGIN_NOT_ALLOWED" }, 403);
    }

    if (request.method === "OPTIONS") {
      return addCors(new Response(null, { status: 204 }), origin);
    }

    if (!url.pathname.startsWith("/api/")) {
      return addCors(json({ error: "Not found." }, 404), origin);
    }

    const response = url.pathname === "/api/assets" || url.pathname.startsWith("/api/assets/")
      ? await handlePlayerAssetsApi(request, process.env)
      : url.pathname === "/api/player-save"
        ? await handlePlayerSaveApi(request, process.env)
        : await handleWorldApi(request, process.env);
    return addCors(response, origin);
  }
};
