import test from "node:test";
import { webcrypto } from "node:crypto";
import assert from "node:assert/strict";
import worker, { generateTurnCredentials, originAllowed } from "./src/index.js";
import { clearAuthKeyCacheForTests } from "./src/auth.js";

test("reports the canonical production Worker identity from its health endpoint", async () => {
  const response = await worker.fetch(new Request("https://worker.example/health"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    service: "astrix-pocket-worlds",
    architecture: "cloudflare-durable-objects",
    roomScoped: true
  });
});

test("matches only configured production origins and local development origins", () => {
  const production = { ENVIRONMENT: "production", ALLOWED_ORIGINS: "https://game.example,https://staging.example" };
  assert.equal(originAllowed("https://game.example", production), true);
  assert.equal(originAllowed("https://evil.example", production), false);
  assert.equal(originAllowed("https://game.example.evil.example", production), false);
  assert.equal(originAllowed("", production), false);
  assert.equal(originAllowed("http://localhost:5173", production), false);

  const development = { ENVIRONMENT: "development", ALLOWED_ORIGINS: "" };
  assert.equal(originAllowed("http://localhost:5173", development), true);
  assert.equal(originAllowed("http://127.0.0.1:4173", development), true);
  assert.equal(originAllowed("http://192.168.1.4:5173", development), false);
});

test("keeps world persistence API outside the realtime Worker", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/worlds", {
    headers: { origin: "https://game.example" }
  }), {
    ENVIRONMENT: "production",
    ALLOWED_ORIGINS: "https://game.example"
  });
  assert.equal(response.status, 404);
});

test("routes lobby and voice WebSockets to independent room identities", async () => {
  const names = [];
  const workerEnv = {
    ENVIRONMENT: "production",
    ALLOWED_ORIGINS: "https://game.example",
    ROOMS: {
      idFromName(name) {
        names.push(name);
        return name;
      },
      get(id) {
        return {
          async fetch(request) {
            assert.equal(new URL(request.url).searchParams.get("roomId"), "room-one");
            return new Response(id);
          }
        };
      }
    }
  };

  const lobby = await worker.fetch(new Request("https://worker.example/lobby?roomId=room-one", {
    headers: { origin: "https://game.example", upgrade: "websocket" }
  }), workerEnv);
  const voice = await worker.fetch(new Request("https://worker.example/voice?roomId=room-one", {
    headers: { origin: "https://game.example", upgrade: "websocket" }
  }), workerEnv);

  assert.equal(await lobby.text(), "lobby:room-one");
  assert.equal(await voice.text(), "voice:room-one");
  assert.deepEqual(names, ["lobby:room-one", "voice:room-one"]);
});

test("rejects non-WebSocket or invalid room requests before hitting a Durable Object", async () => {
  let called = false;
  const workerEnv = {
    ENVIRONMENT: "production",
    ALLOWED_ORIGINS: "https://game.example",
    ROOMS: {
      idFromName() { called = true; return "unexpected"; },
      get() { called = true; return { fetch: async () => new Response("unexpected") }; }
    }
  };
  const notSocket = await worker.fetch(new Request("https://worker.example/lobby?roomId=room-one", {
    headers: { origin: "https://game.example" }
  }), workerEnv);
  assert.equal(notSocket.status, 426);

  const invalidRoom = await worker.fetch(new Request("https://worker.example/lobby?roomId=bad%20room", {
    headers: { origin: "https://game.example", upgrade: "websocket" }
  }), workerEnv);
  assert.equal(invalidRoom.status, 400);
  assert.equal(called, false);
});

test("serves the Vite-built game shell and static assets from the same Worker origin", async () => {
  const served = [];
  const workerEnv = {
    ENVIRONMENT: "production",
    ALLOWED_ORIGINS: "https://game.example",
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        served.push(url.pathname);
        if (url.pathname === "/" || url.pathname === "/index.html") {
          return new Response("<!doctype html><title>ASTRIX Pocket Worlds</title>", {
            headers: { "content-type": "text/html; charset=utf-8" }
          });
        }
        if (url.pathname === "/assets/game.js") {
          return new Response("console.log('game');", {
            headers: { "content-type": "text/javascript" }
          });
        }
        return new Response("Not found", { status: 404 });
      }
    }
  };

  const home = await worker.fetch(new Request("https://game.example/"), workerEnv);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /ASTRIX Pocket Worlds/);

  const script = await worker.fetch(new Request("https://game.example/assets/game.js"), workerEnv);
  assert.equal(script.status, 200);
  assert.match(await script.text(), /console\.log/);

  assert.deepEqual(served, ["/", "/assets/game.js"]);
});

test("does not send writes or realtime routes to the static asset binding", async () => {
  let staticCalls = 0;
  const workerEnv = {
    ENVIRONMENT: "production",
    ALLOWED_ORIGINS: "https://game.example",
    ASSETS: { async fetch() { staticCalls += 1; return new Response("static"); } }
  };
  const post = await worker.fetch(new Request("https://game.example/anything", {
    method: "POST"
  }), workerEnv);
  assert.equal(post.status, 404);
  assert.equal(staticCalls, 0);
});


test("generates short-lived TURN credentials with a server-only key and opaque user identifier", async () => {
  let requestUrl = "";
  let requestInit;
  const payload = {
    iceServers: [
      { urls: ["stun:stun.cloudflare.com:3478"] },
      { urls: ["turn:turn.cloudflare.com:3478?transport=udp"], username: "short-user", credential: "short-password" }
    ]
  };
  const result = await generateTurnCredentials(
    { TURN_KEY_ID: "turn-key-id", TURN_KEY_API_TOKEN: "server-secret" },
    { sub: "neon-user-123" },
    async (url, init) => {
      requestUrl = url;
      requestInit = init;
      return Response.json(payload, { status: 201 });
    }
  );

  assert.match(requestUrl, /generate-ice-servers$/);
  assert.equal(requestInit.method, "POST");
  assert.equal(requestInit.headers.authorization, "Bearer server-secret");
  const body = JSON.parse(requestInit.body);
  assert.equal(body.ttl, 3600);
  assert.equal(body.customIdentifier.length, 32);
  assert.notEqual(body.customIdentifier, "neon-user-123");
  assert.deepEqual(result, payload);
});

test("rejects malformed or failed TURN provider responses", async () => {
  const env = { TURN_KEY_ID: "key", TURN_KEY_API_TOKEN: "secret" };
  await assert.rejects(
    generateTurnCredentials(env, { sub: "player" }, async () => new Response("no", { status: 503 })),
    /generation failed/
  );
  await assert.rejects(
    generateTurnCredentials(env, { sub: "player" }, async () => Response.json({ iceServers: [{ urls: ["javascript:alert(1)"] }] })),
    /ICE server URLs/
  );
  await assert.rejects(
    generateTurnCredentials({ TURN_KEY_ID: "key" }, { sub: "player" }, async () => Response.json({ iceServers: [] })),
    /not configured/
  );
});

test("TURN credentials endpoint enforces origin, method and authenticated session", async () => {
  const env = {
    ENVIRONMENT: "production",
    ALLOWED_ORIGINS: "https://game.example",
    NEON_AUTH_JWKS_URL: "",
    NEON_AUTH_BASE_URL: "https://auth.example"
  };
  const badOrigin = await worker.fetch(new Request("https://worker.example/turn-credentials", {
    method: "POST",
    headers: { origin: "https://evil.example" }
  }), env);
  assert.equal(badOrigin.status, 403);

  const wrongMethod = await worker.fetch(new Request("https://worker.example/turn-credentials", {
    method: "GET",
    headers: { origin: "https://game.example" }
  }), env);
  assert.equal(wrongMethod.status, 405);

  const noAuth = await worker.fetch(new Request("https://worker.example/turn-credentials", {
    method: "POST",
    headers: { origin: "https://game.example" }
  }), env);
  assert.equal(noAuth.status, 401);
});

test("TURN endpoint accepts a valid Bearer JWT and returns short-lived relay credentials", async () => {
  clearAuthKeyCacheForTests();
  const pair = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const publicJwk = await webcrypto.subtle.exportKey("jwk", pair.publicKey);
  const key = { ...publicJwk, kid: "turn-test-key", alg: "EdDSA", use: "sig" };
  const encode = (value) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "EdDSA", typ: "JWT", kid: "turn-test-key" });
  const payload = encode({
    iss: "https://auth.example",
    sub: "player-turn-test",
    role: "authenticated",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 300
  });
  const signingInput = header + "." + payload;
  const signature = await webcrypto.subtle.sign(
    { name: "Ed25519" }, pair.privateKey, new TextEncoder().encode(signingInput)
  );
  const token = signingInput + "." + Buffer.from(signature).toString("base64url");
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url) === "https://auth.example/jwks") {
      return Response.json({ keys: [key] });
    }
    if (String(url).includes("/generate-ice-servers")) {
      return Response.json({
        iceServers: [{
          urls: ["turn:turn.cloudflare.com:3478?transport=udp"],
          username: "temporary-player",
          credential: "temporary-secret"
        }]
      }, { status: 201 });
    }
    throw new Error("Unexpected fetch target: " + String(url));
  };

  try {
    const response = await worker.fetch(new Request("https://worker.example/turn-credentials", {
      method: "POST",
      headers: {
        origin: "https://game.example",
        authorization: "Bearer " + token
      }
    }), {
      ENVIRONMENT: "production",
      ALLOWED_ORIGINS: "https://game.example",
      NEON_AUTH_JWKS_URL: "https://auth.example/jwks",
      NEON_AUTH_BASE_URL: "https://auth.example",
      TURN_KEY_ID: "turn-key-id",
      TURN_KEY_API_TOKEN: "server-only-token"
    });

    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    const result = await response.json();
    assert.equal(result.iceServers[0].username, "temporary-player");
    assert.equal(calls.length, 2);
    assert.equal(calls[1].init.headers.authorization, "Bearer server-only-token");
    assert.equal(JSON.stringify(result).includes("server-only-token"), false);
  } finally {
    globalThis.fetch = originalFetch;
    clearAuthKeyCacheForTests();
  }
});
