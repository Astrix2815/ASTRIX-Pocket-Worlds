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
