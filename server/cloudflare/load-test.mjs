import WebSocket from "ws";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";
import { parseLoadTestTokens } from "./load-test-utils.js";

export function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith("--")) continue;
    values[key.slice(2)] = argv[index + 1] && !argv[index + 1].startsWith("--")
      ? argv[++index] : "true";
  }
  return values;
}

export function numberArg(args, key, fallback, minimum, maximum) {
  const value = Number(args[key] ?? fallback);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`--${key} must be an integer from ${minimum} to ${maximum}.`);
  }
  return value;
}

function wait(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

function percentile(values, fraction) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

async function readTokens(args, clientCount) {
  let raw = process.env.POCKET_WORLDS_LOAD_TEST_TOKENS ?? "";
  if (args["token-file"]) raw = await readFile(resolve(args["token-file"]), "utf8");
  if (!raw.trim()) {
    throw new Error(
      "Provide one short-lived JWT per test account using --token-file <json> or POCKET_WORLDS_LOAD_TEST_TOKENS. " +
      "Use distinct accounts; a single account is limited to two connections per room."
    );
  }
  let tokens;
  try {
    tokens = parseLoadTestTokens(raw);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : "Load-test token data is invalid.");
  }
  if (tokens.length !== clientCount) {
    throw new Error(`Expected exactly ${clientCount} distinct account tokens, received ${tokens.length}.`);
  }
  return tokens;
}

async function connectClient({ index, token, endpoint, origin, roomId, errors, activeSockets }) {
  return new Promise((resolvePromise, rejectPromise) => {
    const socket = new WebSocket(endpoint, {
      headers: { Origin: origin },
      handshakeTimeout: 10_000,
      perMessageDeflate: false,
      maxPayload: 16 * 1024
    });
    activeSockets.push(socket);
    const state = {
      index, socket, playerId: null, pending: new Map(),
      joined: false, authenticated: false, onMove: null
    };
    let settled = false;
    const timeout = setTimeout(() => {
      fail(new Error(`Client ${index + 1} did not authenticate and join within 15 seconds.`));
      socket.close(1008, "Load test join timeout");
    }, 15_000);

    function finish() {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolvePromise(state);
    }
    function fail(error) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try { socket.close(1008, "Load test client failed"); } catch { /* already closed */ }
      rejectPromise(error);
    }

    socket.once("open", () => {
      socket.send(JSON.stringify({ type: "authenticate", token }));
    });
    socket.on("message", (raw) => {
      let message;
      try { message = JSON.parse(raw.toString()); }
      catch { errors.push(`Client ${index + 1} received invalid JSON.`); return; }

      if (message.type === "authenticated") {
        state.authenticated = true;
        socket.send(JSON.stringify({
          type: "join",
          worldId: "astrix-multiverse-lobby",
          roomId,
          displayName: "Load " + String(index + 1).padStart(2, "0"),
          x: 24 + (index % 4),
          y: 18 + (index % 3)
        }));
      } else if (message.type === "lobby-joined") {
        state.playerId = message.playerId;
        state.joined = true;
        finish();
      } else if (message.type === "error") {
        const detail = `Client ${index + 1}: ${message.code ?? "ERROR"} — ${message.message ?? "unknown error"}`;
        errors.push(detail);
        if (!state.joined) fail(new Error(detail));
      } else if (message.type === "player-moved") {
        state.onMove?.(message);
      }
    });
    socket.once("error", (error) => fail(error));
    socket.once("close", (code, reason) => {
      if (!state.joined) fail(new Error(`Client ${index + 1} closed before joining (${code}: ${reason.toString()}).`));
    });
  });
}

export async function runLoadTest(args, dependencies = {}) {
  if (!args.url || !args.origin) {
    throw new Error(
      "Usage: npm run load-test -- --url wss://worker.example/lobby --origin https://game.example " +
      "--token-file ./load-test-tokens.json [--clients 8] [--seconds 30] [--hz 1]"
    );
  }
  const endpoint = new URL(args.url);
  if (endpoint.protocol !== "wss:" && endpoint.protocol !== "ws:") {
    throw new Error("--url must use ws:// or wss://.");
  }
  if (!["/lobby", "/"].includes(endpoint.pathname)) {
    throw new Error("--url must point to the Worker /lobby endpoint (or its root origin).");
  }
  if (endpoint.pathname === "/") endpoint.pathname = "/lobby";
  const appOrigin = new URL(args.origin);
  if (appOrigin.protocol !== "https:" && appOrigin.hostname !== "localhost" && appOrigin.hostname !== "127.0.0.1") {
    throw new Error("--origin must use HTTPS outside localhost.");
  }

  const clientCount = numberArg(args, "clients", 8, 2, 32);
  const seconds = numberArg(args, "seconds", 30, 5, 900);
  const hz = numberArg(args, "hz", 1, 1, 10);
  const roomId = String(args.room ?? ("load-" + Date.now().toString(36))).toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(roomId)) {
    throw new Error("--room must be 3–32 lowercase letters, numbers, _ or -.");
  }

  const rawTokens = dependencies.tokens
    ? JSON.stringify(dependencies.tokens)
    : await readTokens(args, clientCount);
  const tokens = parseLoadTestTokens(rawTokens);
  if (tokens.length !== clientCount) {
    throw new Error(`Expected exactly ${clientCount} distinct account tokens, received ${tokens.length}.`);
  }

  endpoint.searchParams.set("roomId", roomId);
  const activeSockets = [];
  const latencies = [];
  const errors = [];
  let receivedBroadcasts = 0;
  let sentMoves = 0;

  try {
    const connected = await Promise.all(Array.from({ length: clientCount }, async (_, index) => {
      const state = await connectClient({
        index, token: tokens[index], endpoint, origin: appOrigin.origin, roomId, errors, activeSockets
      });
      return state;
    }));

    for (const receiver of connected) {
      receiver.onMove = (message) => {
        receivedBroadcasts += 1;
        const queue = receiver.pending.get(message.playerId);
        if (queue?.length) {
          latencies.push(performance.now() - queue.shift());
          if (queue.length === 0) receiver.pending.delete(message.playerId);
        }
      };
    }

    const periodMs = 1000 / hz;
    const startedAt = performance.now();
    let tick = 0;
    while (performance.now() - startedAt < seconds * 1000) {
      const sentAt = performance.now();
      for (const sender of connected) {
        if (sender.socket.readyState !== WebSocket.OPEN || !sender.playerId) continue;
        for (const receiver of connected) {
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
      await wait(Math.max(0, periodMs - (performance.now() - sentAt)));
    }

    await wait(750);
    const elapsedSeconds = (performance.now() - startedAt) / 1000;
    const expectedBroadcasts = sentMoves * (clientCount - 1);
    const report = {
      roomId, clients: clientCount, authenticatedAccounts: tokens.length,
      durationSeconds: Number(elapsedSeconds.toFixed(2)),
      messagesPerClientPerSecond: hz, sentMoves, receivedBroadcasts, expectedBroadcasts,
      broadcastDeliveryPercent: expectedBroadcasts
        ? Number((receivedBroadcasts / expectedBroadcasts * 100).toFixed(2)) : 0,
      matchedBroadcasts: latencies.length,
      latencyMs: {
        p50: percentile(latencies, 0.50) === null ? null : Number(percentile(latencies, 0.50).toFixed(2)),
        p95: percentile(latencies, 0.95) === null ? null : Number(percentile(latencies, 0.95).toFixed(2)),
        max: latencies.length
          ? Number(latencies.reduce((maximum, value) => Math.max(maximum, value), 0).toFixed(2)) : null
      },
      errors: errors.slice(0, 20)
    };
    console.log(JSON.stringify(report, null, 2));
    if (receivedBroadcasts !== expectedBroadcasts || errors.length > 0) process.exitCode = 1;
    return report;
  } finally {
    for (const socket of activeSockets) {
      try { socket.close(1000, "Load test complete"); }
      catch { /* Socket already closed. */ }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runLoadTest(parseArgs(process.argv.slice(2))).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
