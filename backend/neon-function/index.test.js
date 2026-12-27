import test from "node:test";
import assert from "node:assert/strict";
import neonFunction from "./index.js";

const ENV_KEYS = ["ALLOWED_ORIGINS", "DATABASE_URL", "NEON_AUTH_BASE_URL", "NEON_AUTH_JWKS_URL", "NEON_AUTH_ISSUER", "NEXUS_AI_GATEWAY_URL", "NEXUS_AI_GATEWAY_TOKEN", "NEXUS_AI_ADMIN_USER_IDS"];

async function withApiEnvironment(run) {
  const previous = new Map(ENV_KEYS.map((key) => [key, process.env[key]]));
  Object.assign(process.env, {
    ALLOWED_ORIGINS: "https://game.example",
    DATABASE_URL: "postgres://not-used@db.example/pocket_worlds",
    NEON_AUTH_BASE_URL: "https://auth.example",
    NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
    NEXUS_AI_GATEWAY_URL: "https://nexus-ai.example",
    NEXUS_AI_GATEWAY_TOKEN: "test-gateway-token",
    NEXUS_AI_ADMIN_USER_IDS: "trusted-admin"
  });
  try { await run(); }
  finally {
    for (const key of ENV_KEYS) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function apiRequest(path, method = "GET") {
  return new Request("https://api.example" + path, {
    method,
    headers: {
      origin: "https://game.example",
      ...(method === "OPTIONS" ? {
        "access-control-request-method": "GET",
        "access-control-request-headers": "authorization,content-type"
      } : {})
    }
  });
}

test("versioned Player Save routes preserve auth and expose the API version", async () => {
  await withApiEnvironment(async () => {
    const response = await neonFunction.fetch(apiRequest("/api/v1/player-save"), {});
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "AUTH_REQUIRED");
    assert.equal(response.headers.get("x-astrix-api-version"), "1");
    assert.equal(response.headers.get("access-control-allow-origin"), "https://game.example");
    assert.equal(response.headers.get("access-control-expose-headers"), "x-astrix-api-version");
  });
});

test("versioned world routes retain the legacy authorization guard", async () => {
  await withApiEnvironment(async () => {
    const versioned = await neonFunction.fetch(apiRequest("/api/v1/worlds"), {});
    const legacy = await neonFunction.fetch(apiRequest("/api/worlds"), {});
    assert.equal(versioned.status, 401);
    assert.equal(legacy.status, 401);
    assert.equal((await versioned.json()).code, "AUTH_REQUIRED");
    assert.equal((await legacy.json()).code, "AUTH_REQUIRED");
    assert.equal(versioned.headers.get("x-astrix-api-version"), "1");
    assert.equal(legacy.headers.get("x-astrix-api-version"), "1");
  });
});

test("versioned CORS preflight returns the API version", async () => {
  await withApiEnvironment(async () => {
    const response = await neonFunction.fetch(apiRequest("/api/v1/assets", "OPTIONS"), {});
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://game.example");
    assert.equal(response.headers.get("x-astrix-api-version"), "1");
    assert.equal(response.headers.get("access-control-expose-headers"), "x-astrix-api-version");
  });
});

test("unsupported API versions fail explicitly and do not fall through to v1", async () => {
  await withApiEnvironment(async () => {
    const response = await neonFunction.fetch(apiRequest("/api/v2/worlds"), {});
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      error: "This API version is not supported.",
      code: "UNSUPPORTED_API_VERSION",
      requestedVersion: 2,
      supportedVersions: [1]
    });
    assert.equal(response.headers.get("x-astrix-api-version"), null);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://game.example");
  });
});

test("untrusted origins cannot use either versioned or legacy API routes", async () => {
  await withApiEnvironment(async () => {
    const versioned = await neonFunction.fetch(new Request("https://api.example/api/v1/worlds", {
      headers: { origin: "https://evil.example" }
    }), {});
    const legacy = await neonFunction.fetch(new Request("https://api.example/api/worlds", {
      headers: { origin: "https://evil.example" }
    }), {});
    assert.equal(versioned.status, 403);
    assert.equal(legacy.status, 403);
    assert.equal((await versioned.json()).code, "ORIGIN_NOT_ALLOWED");
    assert.equal((await legacy.json()).code, "ORIGIN_NOT_ALLOWED");
  });
});

test("versioned player safety routes keep the API version and require verified accounts", async () => {
  await withApiEnvironment(async () => {
    const blocks = await neonFunction.fetch(apiRequest("/api/v1/moderation/blocks"), {});
    const reports = await neonFunction.fetch(apiRequest("/api/v1/moderation/reports", "POST"), {});
    assert.equal(blocks.status, 401);
    assert.equal(reports.status, 401);
    assert.equal((await blocks.json()).code, "AUTH_REQUIRED");
    assert.equal((await reports.json()).code, "AUTH_REQUIRED");
    assert.equal(blocks.headers.get("x-astrix-api-version"), "1");
    assert.equal(reports.headers.get("x-astrix-api-version"), "1");
  });
});
test("versioned public player identity requires verified authentication", async () => {
  await withApiEnvironment(async () => {
    const response = await neonFunction.fetch(apiRequest("/api/v1/moderation/identity"), {});
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "AUTH_REQUIRED");
    assert.equal(response.headers.get("x-astrix-api-version"), "1");
  });
});

test("rewrites versioned POST routes without dropping a streamed JSON body", async () => {
  await withApiEnvironment(async () => {
    const response = await neonFunction.fetch(new Request("https://api.example/api/v1/moderation/reports", {
      method: "POST",
      headers: {
        origin: "https://game.example",
        "content-type": "application/json"
      },
      body: JSON.stringify({
        accountId: "pw_" + "a".repeat(32),
        reason: "harassment",
        details: "test"
      })
    }), {});
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "AUTH_REQUIRED");
    assert.equal(response.headers.get("x-astrix-api-version"), "1");
  });
});

test("versioned Nexus AI task route is mounted and requires a verified session", async () => {
  await withApiEnvironment(async () => {
    const response = await neonFunction.fetch(new Request("https://api.example/api/v1/ai/tasks", {
      method: "POST",
      headers: {
        origin: "https://game.example",
        "content-type": "application/json"
      },
      body: JSON.stringify({ task: "Review the Nexus City architecture" })
    }), {});
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "AUTH_REQUIRED");
    assert.equal(response.headers.get("x-astrix-api-version"), "1");
    assert.equal(response.headers.get("access-control-allow-origin"), "https://game.example");
  });
});


test("versioned Nexus AI task polling route is mounted behind the session guard", async () => {
  await withApiEnvironment(async () => {
    const response = await neonFunction.fetch(apiRequest(
      "/api/v1/ai/tasks/00000000-0000-0000-0000-000000000001", "GET"
    ), {});
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "AUTH_REQUIRED");
    assert.equal(response.headers.get("x-astrix-api-version"), "1");
  });
});


test("versioned Nexus AI task polling route is mounted behind the session guard", async () => {
  await withApiEnvironment(async () => {
    const response = await neonFunction.fetch(apiRequest(
      "/api/v1/ai/tasks/00000000-0000-0000-0000-000000000001", "GET"
    ), {});
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "AUTH_REQUIRED");
    assert.equal(response.headers.get("x-astrix-api-version"), "1");
  });
});


test("database readiness diagnostics log safe target metadata without credentials or error messages", async () => {
  const { getDatabaseReadinessDiagnostics } = await import("./index.js");
  const error = Object.assign(new Error("password=must-not-be-logged"), { code: "42P01" });
  const diagnostics = getDatabaseReadinessDiagnostics(
    "postgresql://dbuser:super-secret@db.example:5432/pocket_worlds?sslmode=require",
    error
  );

  assert.deepEqual(diagnostics, {
    databaseUrlConfigured: true,
    databaseHost: "db.example",
    databasePort: 5432,
    databaseName: "pocket_worlds",
    errorType: "Error",
    errorCode: "42P01"
  });
  assert.doesNotMatch(JSON.stringify(diagnostics), /dbuser|super-secret|password|must-not-be-logged|sslmode|postgresql:/);
});

test("database readiness diagnostics identify a missing or malformed URL without exposing it", async () => {
  const { getDatabaseReadinessDiagnostics } = await import("./index.js");
  assert.deepEqual(getDatabaseReadinessDiagnostics("", new TypeError("missing url")), {
    databaseUrlConfigured: false,
    errorType: "TypeError"
  });
  assert.deepEqual(
    getDatabaseReadinessDiagnostics("not a database url with secret", new Error("invalid")),
    {
      databaseUrlConfigured: true,
      databaseUrlParseable: false,
      errorType: "Error"
    }
  );
});
