import test from "node:test";
import assert from "node:assert/strict";
import worker, { originAllowed } from "./src/index.js";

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

test("answers API preflight without invoking authentication or the database", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/worlds", {
    method: "OPTIONS",
    headers: {
      origin: "https://game.example",
      "access-control-request-method": "POST",
      "access-control-request-headers": "authorization,content-type"
    }
  }), {
    ENVIRONMENT: "production",
    ALLOWED_ORIGINS: "https://game.example"
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://game.example");
  assert.match(response.headers.get("access-control-allow-methods") ?? "", /PUT/);
});

test("returns a fail-closed cloud configuration response with CORS for an allowed app", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/worlds", {
    headers: { origin: "https://game.example" }
  }), {
    ENVIRONMENT: "production",
    ALLOWED_ORIGINS: "https://game.example"
  });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://game.example");
  assert.equal((await response.json()).code, "CLOUD_NOT_CONFIGURED");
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
