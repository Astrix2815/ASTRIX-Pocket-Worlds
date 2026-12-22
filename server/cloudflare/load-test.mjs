import WebSocket from "ws";
import { performance } from "node:perf_hooks";

function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith("--")) continue;
    values[key.slice(2)] = argv[index + 1] && !argv[index + 1].startsWith("--")
      ? argv[++index] : "true";
  }
  return values;
}

function numberArg(args, key, fallback, minimum, maximum) {
  const value = Number(args[key] ?? fallback);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`--${key} must be an integer from ${minimum} to ${maximum}.`);
  }
  return value;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function percentile(values, fraction) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rawUrl = args.url;
  const origin = args.origin;
  if (!rawUrl || !origin) {
    throw new Error("Usage: npm run load-test -- --url wss://worker.example/lobby --origin https://game.example [--clients 8] [--seconds 30] [--hz 1]");
  }
  const endpoint = new URL(rawUrl);
  if (endpoint.protocol !== "wss:" && endpoint.protocol !== "ws:") {
    throw new Error("--url must use ws:// or wss://.");
  }
  const appOrigin = new URL(origin);
  if (appOrigin.protocol !== "https:" && appOrigin.hostname !== "localhost" && appOrigin.hostname !== "127.0.0.1") {
    throw new Error("--origin must use HTTPS outside localhost.");
  }

  const clientCount = numberArg(args, "clients", 8, 2, 32);
  const seconds = numberArg(args, "seconds", 30, 5, 900);
  const hz = numberArg(args, "hz", 1, 1, 10);
  const roomId = String(args.room ?? ("load-" + Date.now().toString(36))).toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(roomId)) throw new Error("--room must be 3–32 lowercase letters, numbers, _ or -.");

  endpoint.searchParams.set("roomId", roomId);
  const clients = [];
  const latencies = [];
  const errors = [];
  let receivedBroadcasts = 0;
  let sentMoves = 0;

  function connect(index) {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(endpoint, {
        headers: { Origin: appOrigin.origin },
        handshakeTimeout: 10_000,
        perMessageDeflate: false
      });
      const state = {
        index,
        socket,
        playerId: null,
        pending: new Map(),
        joined: false
      };
      clients.push(state);

      const timeout = setTimeout(() => reject(new Error(`Client ${index + 1} did not join within 10 seconds.`)), 10_000);
      socket.once("open", () => {
        socket.send(JSON.stringify({
          type: "join",
          worldId: "astrix-multiverse-lobby",
          roomId,
          displayName: "Load " + String(index + 1).padStart(2, "0"),
          x: 24 + (index % 4),
          y: 18 + (index % 3)
        }));
      });
      socket.on("message", (raw) => {
        let message;
        try { message = JSON.parse(raw.toString()); }
        catch { errors.push(`Client ${index + 1} received invalid JSON.`); return; }

        if (message.type === "lobby-joined") {
          state.playerId = message.playerId;
          state.joined = true;
          clearTimeout(timeout);
          resolve(state);
        } else if (message.type === "player-moved") {
          receivedBroadcasts += 1;
          const queue = state.pending.get(message.playerId);
          if (queue?.length) {
            const sentAt = queue.shift();
            latencies.push(performance.now() - sentAt);
            if (queue.length === 0) state.pending.delete(message.playerId);
          }
        } else if (message.type === "error") {
          errors.push(`Client ${index + 1}: ${message.code ?? "ERROR"} — ${message.message ?? "unknown error"}`);
          if (!state.joined) {
            clearTimeout(timeout);
            reject(new Error(errors.at(-1)));
          }
        }
      });
      socket.once("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      socket.once("close", (code, reason) => {
        if (!state.joined) {
          clearTimeout(timeout);
          reject(new Error(`Client ${index + 1} closed before joining (${code}: ${reason.toString()}).`));
        }
      });
    });
  }

  try {
    await Promise.all(Array.from({ length: clientCount }, (_, index) => connect(index)));
    const periodMs = 1000 / hz;
    const startedAt = performance.now();
    let tick = 0;
    while (performance.now() - startedAt < seconds * 1000) {
      const sentAt = performance.now();
      for (const sender of clients) {
        if (sender.socket.readyState !== WebSocket.OPEN || !sender.playerId) continue;
        for (const receiver of clients) {
          if (receiver === sender) continue;
          const queue = receiver.pending.get(sender.playerId) ?? [];
          queue.push(sentAt);
          receiver.pending.set(sender.playerId, queue);
        }
        sender.socket.send(JSON.stringify({
          type: "move",
          x: (sender.index + tick) % 48,
          y: (sender.index * 3 + tick) % 36
        }));
        sentMoves += 1;
      }
      tick += 1;
      const elapsed = performance.now() - sentAt;
      await wait(Math.max(0, periodMs - elapsed));
    }

    await wait(750);
    const elapsedSeconds = (performance.now() - startedAt) / 1000;
    console.log(JSON.stringify({
      roomId,
      clients: clientCount,
      durationSeconds: Number(elapsedSeconds.toFixed(2)),
      messagesPerClientPerSecond: hz,
      sentMoves,
      receivedBroadcasts,
      expectedBroadcasts: sentMoves * (clientCount - 1),
      measuredLatencySamples: latencies.length,
      latencyMs: {
        p50: percentile(latencies, 0.50) === null ? null : Number(percentile(latencies, 0.50).toFixed(2)),
        p95: percentile(latencies, 0.95) === null ? null : Number(percentile(latencies, 0.95).toFixed(2)),
        max: latencies.length ? Number(latencies.reduce((maximum, value) => Math.max(maximum, value), 0).toFixed(2)) : null
      },
      errors: errors.slice(0, 20)
    }, null, 2));
    if (receivedBroadcasts === 0) process.exitCode = 1;
  } finally {
    for (const client of clients) {
      try { client.socket.close(1000, "Load test complete"); }
      catch { /* already closed */ }
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
