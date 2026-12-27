import { checkDatabaseReady, handleWorldApi } from "./src/worlds-api.js";
import { handlePlayerAssetsApi } from "./src/player-assets.js";
import { handlePlayerSaveApi } from "./src/player-save-api.js";
import { handlePlayerSafetyApi } from "./src/player-safety-api.js";
import { handleNexusAiApi } from "./src/nexus-ai-api.js";

const API_VERSION = "1";
export function getDatabaseReadinessDiagnostics(databaseUrl, error) {
  const diagnostics = {
    databaseUrlConfigured: typeof databaseUrl === "string" && databaseUrl.length > 0
  };

  if (diagnostics.databaseUrlConfigured) {
    try {
      const parsed = new URL(databaseUrl);
      diagnostics.databaseHost = parsed.hostname.slice(0, 253);
      diagnostics.databasePort = parsed.port ? Number(parsed.port) : null;
      const databaseName = decodeURIComponent(parsed.pathname.replace(/^\\/+/, ""));
      diagnostics.databaseName = databaseName ? databaseName.slice(0, 63) : null;
    } catch {
      diagnostics.databaseUrlParseable = false;
    }
  }

  const errorType = typeof error?.name === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(error.name)
    ? error.name
    : "UnknownError";
  diagnostics.errorType = errorType;

  if (typeof error?.code === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(error.code)) {
    diagnostics.errorCode = error.code;
  }

  return diagnostics;
}


function allowedOrigin(origin) {
  if (!origin) return false;
  const allowed = String(process.env.ALLOWED_ORIGINS ?? "")
    .split(",").map((value) => value.trim()).filter(Boolean);
  return allowed.includes(origin);
}

function addCors(response, origin, apiVersion = null) {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-methods", "GET, POST, PUT, DELETE, OPTIONS");
  headers.set("access-control-allow-headers", "authorization, content-type");
  headers.set("access-control-max-age", "600");
  headers.set("vary", "Origin");
  if (apiVersion) {
    headers.set("x-astrix-api-version", apiVersion);
    headers.set("access-control-expose-headers", "x-astrix-api-version");
  }
  return new Response(response.body, { status: response.status, headers });
}

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

function routeVersionedApiRequest(request, pathname) {
  const match = pathname.match(/^\/api\/v(\d+)(?=\/|$)/);
  if (!match) return { request, version: pathname.startsWith("/api/") ? API_VERSION : null };
  if (match[1] !== API_VERSION) return { unsupported: true, requestedVersion: match[1] };

  const rewrittenUrl = new URL(request.url);
  rewrittenUrl.pathname = pathname.replace(/^\/api\/v1(?=\/|$)/, "/api");
  return {
    request: new Request(rewrittenUrl, request),
    version: API_VERSION
  };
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
      } catch (error) {
        console.error("[worldapi] database readiness check failed", getDatabaseReadinessDiagnostics(
          process.env.DATABASE_URL,
          error
        ));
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

    const routed = routeVersionedApiRequest(request, url.pathname);
    const apiVersion = routed.version;
    if (request.method === "OPTIONS") {
      return addCors(new Response(null, { status: 204 }), origin, apiVersion);
    }

    if (routed.unsupported) {
      return addCors(json({
        error: "This API version is not supported.",
        code: "UNSUPPORTED_API_VERSION",
        requestedVersion: Number(routed.requestedVersion),
        supportedVersions: [Number(API_VERSION)]
      }, 404), origin);
    }

    if (!url.pathname.startsWith("/api/")) {
      return addCors(json({ error: "Not found." }, 404), origin);
    }

    const apiRequest = routed.request;
    const apiPath = new URL(apiRequest.url).pathname;
    const response = apiPath === "/api/ai/tasks" || apiPath.startsWith("/api/ai/tasks/")
      ? await handleNexusAiApi(apiRequest, process.env)
      : apiPath === "/api/assets" || apiPath.startsWith("/api/assets/")
      ? await handlePlayerAssetsApi(apiRequest, process.env)
      : apiPath === "/api/player-save"
        ? await handlePlayerSaveApi(apiRequest, process.env)
        : apiPath === "/api/moderation/identity" || apiPath === "/api/moderation/blocks" || apiPath === "/api/moderation/reports" || apiPath === "/api/moderation/admin/reports" || apiPath.startsWith("/api/moderation/admin/reports/")
          ? await handlePlayerSafetyApi(apiRequest, process.env)
          : await handleWorldApi(apiRequest, process.env);
    return addCors(response, origin, apiVersion);
  }
};
