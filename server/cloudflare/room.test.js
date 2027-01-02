import test from "node:test";
import assert from "node:assert/strict";
import { PocketWorldRoom, normalizeRoomId, safeSignal, COOP_OBJECTIVE_ACTIONS, COOP_OBJECTIVE_STATIONS } from "./src/room.js";
import { createPublicPlayerAccountId } from "./src/public-player-id.js";

class FakeSocket {
  constructor(id, channel, roomId) {
    this.readyState = 1;
    this.bufferedAmount = 0;
    this.sent = [];
    this.closed = null;
    this.serializeAttachment({
      id, channel, roomId, connectedAt: Date.now(), authenticated: false, userId: null, authExpiresAt: 0,
      joined: false, displayName: "Wanderer", x: 60, y: 60,
      messageWindowStarted: Date.now(), messageCount: 0
    });
  }
  send(value) {
    if (this.readyState !== 1) throw new Error("socket is not open");
    this.sent.push(JSON.parse(value));
  }
  close(code, reason) {
    this.closed = { code, reason };
    this.readyState = 3;
  }
  serializeAttachment(value) {
    this.state = structuredClone(value);
  }
  deserializeAttachment() {
    return this.state ? structuredClone(this.state) : null;
  }
}

function createRoom(env = {}, verifyToken = async (token) => {
  if (typeof token !== "string" || !token.startsWith("valid:")) return null;
  const userId = token.slice("valid:".length);
  if (!userId) return null;
  return { sub: userId, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 900 };
}) {
  const sockets = [];
  let storedValues = new Map();
  const storage = {
    alarmAt: null,
    async get(key) { return structuredClone(storedValues.get(key)); },
    async put(key, value) { storedValues.set(key, structuredClone(value)); },
    async delete(key) { return storedValues.delete(key); },
    async list(options = {}) {
      const prefix = String(options.prefix ?? "");
      return new Map([...storedValues.entries()]
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => [key, structuredClone(value)]));
    },
    async transaction(callback) {
      const staged = new Map([...storedValues.entries()].map(([key, value]) => [key, structuredClone(value)]));
      const txn = {
        async get(key) { return structuredClone(staged.get(key)); },
        async put(key, value) { staged.set(key, structuredClone(value)); },
        async delete(key) { return staged.delete(key); },
        async list(options = {}) {
          const prefix = String(options.prefix ?? "");
          return new Map([...staged.entries()]
            .filter(([key]) => key.startsWith(prefix))
            .map(([key, value]) => [key, structuredClone(value)]));
        }
      };
      const result = await callback(txn);
      storedValues = staged;
      return result;
    },
    async setAlarm(timestamp) { this.alarmAt = timestamp; },
    async deleteAlarm() { this.alarmAt = null; }
  };
  const state = {
    storage,
    acceptWebSocket(socket) { sockets.push(socket); },
    getWebSockets() { return sockets.filter((socket) => socket.readyState === 1); }
  };
  return { room: new PocketWorldRoom(state, env, verifyToken), sockets, state };
}


async function hashInviteCodeForTest(code) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function lastMessage(socket, type) {
  return socket.sent.filter((message) => message.type === type).at(-1);
}

async function send(room, socket, message) {
  await room.webSocketMessage(socket, JSON.stringify(message));
}

async function moveToCoopStation(room, socket, activityId, objectiveId) {
  const station = COOP_OBJECTIVE_STATIONS[activityId]?.[objectiveId];
  assert.ok(station, 'objective must have a server-owned station');
  for (let step = 0; step < 40; step += 1) {
    const meta = socket.deserializeAttachment();
    const distance = Math.abs(meta.x - station.x) + Math.abs(meta.y - station.y);
    if (distance <= station.radius) return;
    const x = meta.x === station.x ? meta.x : meta.x + Math.sign(station.x - meta.x);
    const y = x === meta.x && meta.y !== station.y ? meta.y + Math.sign(station.y - meta.y) : meta.y;
    await send(room, socket, { type: "move", x, y });
    const moved = socket.deserializeAttachment();
    assert.deepEqual(
      { x: moved.x, y: moved.y },
      { x, y },
      "the server must accept the next adjacent tile on the route"
    );
  }
  throw new Error("Could not reach co-op objective station " + activityId + ":" + objectiveId);
}

async function contributeCoopObjective(room, socket, sessionId, activityId, objectiveId, options = {}) {
  const requirement = COOP_OBJECTIVE_ACTIONS[activityId]?.[objectiveId];
  const station = COOP_OBJECTIVE_STATIONS[activityId]?.[objectiveId];
  assert.ok(requirement, 'objective must have a server action requirement');
  assert.ok(station, 'objective must have a server-owned station');
  await moveToCoopStation(room, socket, activityId, objectiveId);

  // Most tests model a cooperative partner accompanying the player to a new
  // station. Negative coverage passes { bringPartnerNear: false } explicitly.
  if (options.bringPartnerNear !== false) {
    const current = socket.deserializeAttachment();
    for (const peer of room.state.getWebSockets()) {
      if (peer === socket) continue;
      const peerMeta = peer.deserializeAttachment();
      if (peerMeta?.channel === "lobby" && peerMeta.joined &&
          peerMeta.publicAccountId !== current.publicAccountId) {
        peer.serializeAttachment({ ...peerMeta, x: current.x, y: current.y });
        break;
      }
    }
  }

  if (requirement.type === "move") {
    const meta = socket.deserializeAttachment();
    const candidates = [
      { x: meta.x + 1, y: meta.y }, { x: meta.x - 1, y: meta.y },
      { x: meta.x, y: meta.y + 1 }, { x: meta.x, y: meta.y - 1 }
    ].filter(point => point.x >= 0 && point.x < 120 && point.y >= 0 && point.y < 120 &&
      Math.abs(point.x - station.x) + Math.abs(point.y - station.y) <= station.radius);
    if (!candidates.length) throw new Error('No one-tile move remains inside the station radius.');
    const next = candidates[0];
    await send(room, socket, { type: "move", x: next.x, y: next.y });
  } else if (requirement.type === "emote") {
    await send(room, socket, { type: "emote", emote: requirement.emote });
  } else {
    await send(room, socket, { type: "coop-interact", objectId: requirement.objectId });
  }
  await send(room, socket, { type: "coop-objective", sessionId, objectiveId });
}


async function authenticate(room, socket, userId) {
  await send(room, socket, { type: "authenticate", token: "valid:" + userId });
  assert.equal(lastMessage(socket, "authenticated")?.type, "authenticated");
  assert.equal(socket.state.authenticated, true);
  assert.equal(socket.state.userId, userId);
}

test("normalizes bounded room ids and validates WebRTC signal payloads", () => {
  assert.equal(normalizeRoomId(" Friends-Room "), "friends-room");
  assert.equal(normalizeRoomId("ab"), null);
  assert.equal(normalizeRoomId("bad room"), null);
  assert.equal(safeSignal("offer", { type: "offer", sdp: "v=0" }), true);
  assert.equal(safeSignal("offer", { type: "answer", sdp: "v=0" }), false);
  assert.equal(safeSignal("ice", { candidate: "candidate:1" }), true);
  assert.equal(safeSignal("ice", { candidate: "x".repeat(4097) }), false);
});

test("requires a verified account token before allowing room joins", async () => {
  const { room } = createRoom();
  const missing = new FakeSocket("missing", "lobby", "room-one");
  await send(room, missing, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one"
  });
  assert.equal(lastMessage(missing, "error").code, "AUTH_REQUIRED");
  assert.equal(missing.closed.code, 1008);

  const invalid = new FakeSocket("invalid", "lobby", "room-one");
  const invalidResult = createRoom({}, async () => null);
  await send(invalidResult.room, invalid, {
    type: "authenticate", token: "invalid-token"
  });
  assert.equal(lastMessage(invalid, "error").code, "AUTH_REQUIRED");
  assert.equal(invalid.closed.code, 1008);
});

test("binds realtime sockets to the verified user and caps two sessions per account per room", async () => {
  const { room, state } = createRoom();
  const first = new FakeSocket("p1", "lobby", "room-one");
  const second = new FakeSocket("p2", "lobby", "room-one");
  const third = new FakeSocket("p3", "lobby", "room-one");
  [first, second, third].forEach((socket) => state.acceptWebSocket(socket));

  await authenticate(room, first, "user-1");
  await authenticate(room, second, "user-1");
  await send(room, third, { type: "authenticate", token: "valid:user-1" });
  assert.equal(lastMessage(third, "error").code, "ACCOUNT_SESSION_LIMIT");
  assert.equal(third.closed.code, 1008);

  await send(room, first, { type: "authenticate", token: "valid:user-2" });
  assert.equal(lastMessage(first, "error").code, "AUTH_IDENTITY_CHANGED");
  assert.equal(first.closed.code, 1008);
});

test("isolates lobby players by Durable Object room and synchronizes join, movement, emotes and leave", async () => {
  const { room, state } = createRoom({ MAX_LOBBY_SIZE: "32" });
  const first = new FakeSocket("p1", "lobby", "friends-room");
  const second = new FakeSocket("p2", "lobby", "friends-room");
  const elsewhere = new FakeSocket("p3", "lobby", "another-room");
  [first, second, elsewhere].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, first, "user-1");
  await authenticate(room, second, "user-2");
  await authenticate(room, elsewhere, "user-3");

  await send(room, first, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "friends-room",
    displayName: " Mira ", x: 60, y: 60
  });
  assert.deepEqual(lastMessage(first, "lobby-joined").players, []);
  assert.equal(first.state.joined, true);

  await send(room, second, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "friends-room",
    displayName: "Pip", x: 20, y: 18
  });
  assert.deepEqual(lastMessage(second, "lobby-joined").players, [
    {
      id: "p1",
      accountId: await createPublicPlayerAccountId("user-1"),
      displayName: "Mira",
      x: 60,
      y: 60
    }
  ]);
  assert.equal(lastMessage(first, "player-joined").player.id, "p2");
  assert.equal(elsewhere.sent.filter((message) => message.type === "player-joined").length, 0);

  await send(room, first, { type: "move", x: 119, y: 119 });
  assert.deepEqual(lastMessage(second, "player-moved"), {
    type: "player-moved", playerId: "p1",
    accountId: await createPublicPlayerAccountId("user-1"), x: 119, y: 119
  });
  assert.equal(first.state.x, 119);
  await send(room, first, { type: "move", x: 119, y: 119 });
  assert.equal(second.sent.filter((message) => message.type === "player-moved").length, 1);

  await send(room, first, { type: "emote", emote: "wave" });
  assert.deepEqual(lastMessage(second, "player-emote"), {
    type: "player-emote", playerId: "p1",
    accountId: await createPublicPlayerAccountId("user-1"), emote: "wave"
  });

  room.webSocketClose(first);
  assert.deepEqual(lastMessage(second, "player-left"), {
    type: "player-left", playerId: "p1", accountId: await createPublicPlayerAccountId("user-1")
  });
});

test("disconnects slow consumers before their outbound WebSocket queue grows without bound", async () => {
  const { room, state } = createRoom();
  const fast = new FakeSocket("fast", "lobby", "room-one");
  const slow = new FakeSocket("slow", "lobby", "room-one");
  [fast, slow].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, fast, "user-fast");
  await authenticate(room, slow, "user-slow");
  for (const socket of [fast, slow]) {
    await send(room, socket, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one" });
  }

  slow.bufferedAmount = 256 * 1024 + 1;
  await send(room, fast, { type: "move", x: 25, y: 19 });

  assert.equal(slow.closed.code, 1013);
  assert.equal(slow.closed.reason, "Slow consumer");
  assert.equal(lastMessage(slow, "player-moved"), undefined);

  await room.webSocketClose(slow);
  assert.deepEqual(lastMessage(fast, "player-left"), {
    type: "player-left",
    playerId: "slow",
    accountId: await createPublicPlayerAccountId("user-slow")
  });
});

test("rejects invalid lobby actions and enforces the per-room participant cap", async () => {
  const { room, state } = createRoom({ MAX_LOBBY_SIZE: "2" });
  const first = new FakeSocket("p1", "lobby", "room-one");
  const second = new FakeSocket("p2", "lobby", "room-one");
  const third = new FakeSocket("p3", "lobby", "room-one");
  [first, second, third].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, first, "user-1");
  await authenticate(room, second, "user-2");
  await authenticate(room, third, "user-3");

  await send(room, first, { type: "join", worldId: "wrong-world", roomId: "room-one" });
  assert.equal(lastMessage(first, "error").code, "UNKNOWN_WORLD");
  await send(room, first, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "different-room" });
  assert.equal(lastMessage(first, "error").code, "ROOM_MISMATCH");

  for (const socket of [first, second]) {
    await send(room, socket, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one" });
  }
  await send(room, third, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one" });
  assert.equal(lastMessage(third, "error").code, "LOBBY_FULL");
  assert.equal(third.closed.code, 1008);

  await send(room, first, { type: "move", x: 120, y: 10 });
  assert.equal(lastMessage(first, "error").code, "INVALID_POSITION");
});

test("voice signaling remains scoped to the same room and caps participants", async () => {
  const { room, state } = createRoom({ MAX_VOICE_SIZE: "2" });
  const first = new FakeSocket("v1", "voice", "voice-room");
  const second = new FakeSocket("v2", "voice", "voice-room");
  const third = new FakeSocket("v3", "voice", "voice-room");
  [first, second, third].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, first, "user-1");
  await authenticate(room, second, "user-2");
  await authenticate(room, third, "user-3");

  await send(room, first, { type: "join", roomId: "voice-room", displayName: "Mira" });
  await send(room, second, { type: "join", roomId: "voice-room", displayName: "Pip" });
  assert.equal(lastMessage(first, "peer-joined").peer.id, "v2");
  await send(room, first, {
    type: "signal", to: "v2", signalType: "offer", data: { type: "offer", sdp: "v=0" }
  });
  assert.deepEqual(lastMessage(second, "signal"), {
    type: "signal", from: "v1",
    fromAccountId: await createPublicPlayerAccountId("user-1"),
    fromName: "Mira", signalType: "offer", data: { type: "offer", sdp: "v=0" }
  });

  await send(room, first, {
    type: "signal", to: "v2", signalType: "offer", data: { type: "answer", sdp: "v=0" }
  });
  assert.equal(lastMessage(first, "error").code, "INVALID_SIGNAL");

  await send(room, third, { type: "join", roomId: "voice-room", displayName: "Guest" });
  assert.equal(lastMessage(third, "error").code, "ROOM_FULL");
  assert.equal(third.closed.code, 1008);
});

test("a leave message removes only that connection and acknowledges departure", async () => {
  const { room, state } = createRoom();
  const first = new FakeSocket("p1", "lobby", "room-one");
  const second = new FakeSocket("p2", "lobby", "room-one");
  [first, second].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, first, "user-1");
  await authenticate(room, second, "user-2");
  for (const socket of [first, second]) {
    await send(room, socket, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one" });
  }

  await send(room, first, { type: "leave" });
  assert.equal(lastMessage(first, "left").type, "left");
  assert.equal(first.state.joined, false);
  assert.deepEqual(lastMessage(second, "player-left"), { type: "player-left", playerId: "p1", accountId: await createPublicPlayerAccountId("user-1") });
});

test("closes sockets that never authenticate and keeps an alarm for authenticated token expiry", async () => {
  const { room, state } = createRoom();
  const stale = new FakeSocket("stale", "lobby", "room-one");
  stale.state.connectedAt = Date.now() - 11_000;
  const signedIn = new FakeSocket("signed-in", "lobby", "room-one");
  state.acceptWebSocket(stale);
  state.acceptWebSocket(signedIn);

  await authenticate(room, signedIn, "user-1");
  assert.ok(state.storage.alarmAt <= Date.now());

  await room.scheduleAuthenticationDeadline();
  assert.ok(state.storage.alarmAt <= Date.now() + 1_000);
  await room.alarm();

  assert.equal(stale.closed.code, 1008);
  assert.equal(stale.closed.reason, "Authentication timeout");
  assert.equal(signedIn.readyState, 1);
  assert.ok(state.storage.alarmAt >= signedIn.state.authExpiresAt - 1_000);
  assert.ok(state.storage.alarmAt <= signedIn.state.authExpiresAt);
});

test("closes idle authenticated sockets when their JWT expires and broadcasts their departure", async () => {
  const { room, state } = createRoom();
  const expired = new FakeSocket("expired", "lobby", "room-one");
  const peer = new FakeSocket("peer", "lobby", "room-one");
  state.acceptWebSocket(expired);
  state.acceptWebSocket(peer);

  await authenticate(room, expired, "user-expired");
  await authenticate(room, peer, "user-peer");
  expired.state.joined = true;
  expired.state.authExpiresAt = Date.now() - 100;
  peer.state.joined = true;
  await room.scheduleAuthenticationDeadline();

  assert.ok(state.storage.alarmAt <= Date.now());
  await room.alarm();

  assert.equal(expired.closed.code, 1008);
  assert.equal(expired.closed.reason, "Authentication expired");
  assert.equal(expired.state.joined, false);
  assert.deepEqual(lastMessage(peer, "player-left"), {
    type: "player-left",
    playerId: "expired",
    accountId: await createPublicPlayerAccountId("user-expired")
  });
  assert.equal(peer.readyState, 1);
  assert.ok(state.storage.alarmAt > Date.now());
});

test("bounds unjoined WebSocket connections before accepting new sockets", async () => {
  const { room, state } = createRoom({ MAX_LOBBY_CONNECTIONS: "32" });
  for (let index = 0; index < 32; index += 1) {
    state.acceptWebSocket(new FakeSocket("pending-" + index, "lobby", "room-one"));
  }
  const response = await room.fetch(new Request("https://worker.example/lobby?roomId=room-one", {
    headers: { Upgrade: "websocket" }
  }));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("retry-after"), "5");
});

test("uses the conservative 32-lobby/8-voice default WebSocket connection caps", async () => {
  const { room, state } = createRoom();
  for (let index = 0; index < 32; index += 1) {
    state.acceptWebSocket(new FakeSocket("lobby-pending-" + index, "lobby", "room-one"));
  }
  const lobbyResponse = await room.fetch(new Request("https://worker.example/lobby?roomId=room-one", {
    headers: { Upgrade: "websocket" }
  }));
  assert.equal(lobbyResponse.status, 503);

  for (let index = 0; index < 8; index += 1) {
    state.acceptWebSocket(new FakeSocket("voice-pending-" + index, "voice", "voice-room"));
  }
  const voiceResponse = await room.fetch(new Request("https://worker.example/voice?roomId=voice-room", {
    headers: { Upgrade: "websocket" }
  }));
  assert.equal(voiceResponse.status, 503);
});

test("rejects oversized messages and closes sockets that exceed the message rate limit", async () => {
  const { room } = createRoom();
  const large = new FakeSocket("large", "lobby", "room-one");
  await room.webSocketMessage(large, "x".repeat(16 * 1024 + 1));
  assert.equal(lastMessage(large, "error").code, "PAYLOAD_TOO_LARGE");
  assert.equal(large.closed.code, 1009);

  const spammer = new FakeSocket("spammer", "lobby", "room-one");
  await authenticate(room, spammer, "spammer");
  for (let index = 0; index < 151; index += 1) {
    await send(room, spammer, { type: "unknown" });
  }
  assert.equal(lastMessage(spammer, "error").code, "RATE_LIMITED");
  assert.equal(spammer.closed.code, 1008);
});

test("keeps raw JWT subjects private and enforces blocked-player filtering in lobby rooms", async () => {
  const { room, state } = createRoom();
  const first = new FakeSocket("p1", "lobby", "safety-room");
  const second = new FakeSocket("p2", "lobby", "safety-room");
  [first, second].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, first, "raw-subject-one");
  await authenticate(room, second, "raw-subject-two");
  const secondPublicId = await createPublicPlayerAccountId("raw-subject-two");
  await send(room, first, {
    type: "join",
    worldId: "astrix-multiverse-lobby",
    roomId: "safety-room",
    blockedAccountIds: [secondPublicId]
  });
  await send(room, second, {
    type: "join",
    worldId: "astrix-multiverse-lobby",
    roomId: "safety-room"
  });
  assert.deepEqual(lastMessage(second, "lobby-joined").players, []);
  assert.equal(first.sent.some((message) => JSON.stringify(message).includes("raw-subject-two")), false);
  assert.equal(second.sent.some((message) => JSON.stringify(message).includes("raw-subject-one")), false);

  const before = first.sent.filter((message) => message.type === "player-moved").length;
  await send(room, second, { type: "move", x: 25, y: 19 });
  assert.equal(first.sent.filter((message) => message.type === "player-moved").length, before);

  await send(room, first, { type: "set-block-list", blockedAccountIds: [] });
  assert.equal(lastMessage(first, "block-list-updated").peers[0].id, "p2");
  assert.equal(lastMessage(second, "player-joined").player.id, "p1");
  await send(room, second, { type: "move", x: 26, y: 19 });
  assert.equal(first.sent.filter((message) => message.type === "player-moved").length, before + 1);
});

test("updates block lists while connected and rejects voice signaling between blocked accounts", async () => {
  const { room, state } = createRoom();
  const first = new FakeSocket("v1", "voice", "safety-voice");
  const second = new FakeSocket("v2", "voice", "safety-voice");
  [first, second].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, first, "raw-voice-one");
  await authenticate(room, second, "raw-voice-two");
  await send(room, first, { type: "join", roomId: "safety-voice", displayName: "Mira" });
  await send(room, second, { type: "join", roomId: "safety-voice", displayName: "Pip" });
  const secondPublicId = await createPublicPlayerAccountId("raw-voice-two");
  await send(room, first, { type: "set-block-list", blockedAccountIds: [secondPublicId] });
  assert.deepEqual(lastMessage(first, "block-list-updated"), {
    type: "block-list-updated",
    count: 1,
    peers: []
  });
  await send(room, second, {
    type: "signal",
    to: "v1",
    signalType: "offer",
    data: { type: "offer", sdp: "v=0" }
  });
  assert.equal(lastMessage(second, "error").code, "PLAYER_BLOCKED");
  assert.equal(lastMessage(first, "signal"), undefined);

  await send(room, first, { type: "set-block-list", blockedAccountIds: [] });
  assert.equal(lastMessage(first, "block-list-updated").peers[0].id, "v2");
  assert.equal(lastMessage(second, "peer-joined").peer.id, "v1");
  await send(room, second, {
    type: "signal",
    to: "v1",
    signalType: "offer",
    data: { type: "offer", sdp: "v=0\\r\\nrestored-offer" }
  });
  assert.equal(lastMessage(first, "signal").from, "v2");
});

test("rejects malformed block lists before joining a social room", async () => {
  const { room, state } = createRoom();
  const socket = new FakeSocket("p1", "lobby", "safety-room");
  state.acceptWebSocket(socket);
  await authenticate(room, socket, "account-one");
  await send(room, socket, {
    type: "join",
    worldId: "astrix-multiverse-lobby",
    roomId: "safety-room",
    blockedAccountIds: ["raw-user-subject"]
  });
  assert.equal(lastMessage(socket, "error").code, "INVALID_BLOCK_LIST");
  assert.equal(socket.state.joined, false);
});



test("the first Lobby participant owns a room and can lock it with expiring, use-limited invitations", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner", "lobby", "private-room");
  const guestBeforeLock = new FakeSocket("guest-before", "lobby", "private-room");
  const invitee = new FakeSocket("invitee", "lobby", "private-room");
  [owner, guestBeforeLock, invitee].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, owner, "owner-user");
  await authenticate(room, guestBeforeLock, "guest-user");
  await authenticate(room, invitee, "invitee-user");

  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "private-room" });
  await send(room, guestBeforeLock, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "private-room" });
  await send(room, owner, { type: "create-invite", ttlSeconds: 3600, maxUses: 1 });

  const invite = lastMessage(owner, "invite-created");
  assert.match(invite.code, /^[0-9a-f]{64}$/);
  assert.equal(invite.maxUses, 1);
  assert.equal(await state.storage.get("lobby:private"), true);
  assert.equal(guestBeforeLock.closed.code, 1008);
  assert.equal(lastMessage(guestBeforeLock, "error").code, "ROOM_BECAME_PRIVATE");

  await send(room, invitee, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "private-room" });
  assert.equal(lastMessage(invitee, "error").code, "INVITE_REQUIRED");
  assert.equal(invitee.state.joined, false);

  await send(room, invitee, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "private-room",
    invitationCode: invite.code
  });
  assert.equal(invitee.state.joined, true);
  assert.equal(lastMessage(invitee, "lobby-joined").roomId, "private-room");
  const inviteHash = await hashInviteCodeForTest(invite.code);
  const storedInvite = await state.storage.get("lobby:invite:" + inviteHash);
  assert.equal(storedInvite.remainingUses, 0);
  assert.ok(await state.storage.get("lobby:access:" + await createPublicPlayerAccountId("invitee-user")));
});

test("only the room owner may create or revoke private lobby invitations", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner", "lobby", "owned-room");
  const guest = new FakeSocket("guest", "lobby", "owned-room");
  [owner, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, owner, "owner-user");
  await authenticate(room, guest, "guest-user");
  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "owned-room" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "owned-room" });

  await send(room, guest, { type: "create-invite" });
  assert.equal(lastMessage(guest, "error").code, "ROOM_OWNER_REQUIRED");
  await send(room, guest, { type: "revoke-invite", code: "a".repeat(64) });
  assert.equal(lastMessage(guest, "error").code, "ROOM_OWNER_REQUIRED");
  assert.equal(await state.storage.get("lobby:private"), undefined);
});

test("revoking a private invitation also removes that account from an active co-op session", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner-coop-revoke", "lobby", "coop-revoke-room");
  const invitee = new FakeSocket("invitee-coop-revoke", "lobby", "coop-revoke-room");
  [owner, invitee].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, owner, "owner-coop-revoke");
  await authenticate(room, invitee, "invitee-coop-revoke");
  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-revoke-room", displayName: "Owner" });
  await send(room, owner, { type: "create-invite", maxUses: 2 });
  const code = lastMessage(owner, "invite-created").code;
  await send(room, invitee, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-revoke-room",
    displayName: "Guest", invitationCode: code
  });
  await send(room, owner, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(owner, "coop-session-state").session.sessionId;
  await send(room, invitee, { type: "coop-join", sessionId });
  assert.equal(lastMessage(owner, "coop-session-state").session.participants.length, 2);

  await send(room, owner, { type: "revoke-invite", code });
  assert.equal(invitee.closed.code, 1008);
  const session = lastMessage(owner, "coop-session-state").session;
  assert.equal(session.participants.length, 1);
  assert.equal(session.participants[0].displayName, "Owner");
  assert.equal(session.state, "waiting");
});

test("making a public lobby private removes kicked guests from its active co-op session", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner-lock-coop", "lobby", "lock-coop-room");
  const guest = new FakeSocket("guest-lock-coop", "lobby", "lock-coop-room");
  [owner, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, owner, "owner-lock-coop");
  await authenticate(room, guest, "guest-lock-coop");
  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "lock-coop-room", displayName: "Owner" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "lock-coop-room", displayName: "Guest" });
  await send(room, owner, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(owner, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  assert.equal(lastMessage(owner, "coop-session-state").session.participants.length, 2);

  await send(room, owner, { type: "create-invite", maxUses: 2 });
  assert.equal(guest.closed.code, 1008);
  const session = lastMessage(owner, "coop-session-state").session;
  assert.equal(session.participants.length, 1);
  assert.equal(session.participants[0].displayName, "Owner");
  assert.equal(session.state, "waiting");
});

test("leaving a lobby removes the account from its active co-op session", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner-coop-leave", "lobby", "coop-leave-room");
  const guest = new FakeSocket("guest-coop-leave", "lobby", "coop-leave-room");
  [owner, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, owner, "owner-coop-leave");
  await authenticate(room, guest, "guest-coop-leave");
  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-leave-room", displayName: "Owner" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-leave-room", displayName: "Guest" });
  await send(room, owner, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(owner, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, guest, { type: "leave" });

  const session = lastMessage(owner, "coop-session-state").session;
  assert.equal(session.participants.length, 1);
  assert.equal(session.participants[0].displayName, "Owner");
  assert.equal(session.state, "waiting");
  assert.equal(guest.state.joined, false);
});

test("an explicit host Lobby leave cancels the co-op session instead of leaving a ghost host", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host-explicit-coop-leave", "lobby", "coop-explicit-leave");
  const guest = new FakeSocket("guest-explicit-coop-leave", "lobby", "coop-explicit-leave");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "host-explicit-coop-leave");
  await authenticate(room, guest, "guest-explicit-coop-leave");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-explicit-leave", displayName: "Host" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-explicit-leave", displayName: "Guest" });
  await send(room, host, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, host, { type: "coop-ready", sessionId, ready: true });
  await send(room, guest, { type: "coop-ready", sessionId, ready: true });
  assert.equal(lastMessage(host, "coop-session-state").session.state, "active");

  await send(room, host, { type: "leave" });
  const persisted = await state.storage.get("lobby:coop-session");
  assert.equal(persisted.state, "cancelled");
  assert.equal(persisted.participants.length, 1);
  assert.equal(persisted.participants[0].displayName, "Guest");
  assert.equal(lastMessage(guest, "coop-session-state").session.state, "cancelled");
});

test("a co-op participant remains in the session when all sockets disconnect for reconnect", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner-coop-two-sockets", "lobby", "coop-two-sockets");
  const guest = new FakeSocket("guest-coop-two-sockets", "lobby", "coop-two-sockets");
  const guestSecond = new FakeSocket("guest-coop-two-sockets-second", "lobby", "coop-two-sockets");
  [owner, guest, guestSecond].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, owner, "owner-coop-two-sockets");
  await authenticate(room, guest, "guest-coop-two-sockets");
  await authenticate(room, guestSecond, "guest-coop-two-sockets");
  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-two-sockets", displayName: "Owner" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-two-sockets", displayName: "Guest" });
  await send(room, guestSecond, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-two-sockets", displayName: "Guest" });
  await send(room, owner, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(owner, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });

  await room.webSocketClose(guest);
  assert.equal(lastMessage(owner, "coop-session-state").session.participants.length, 2);
  await room.webSocketClose(guestSecond);
  const session = lastMessage(owner, "coop-session-state").session;
  assert.equal(session.participants.length, 2);
  assert.equal(session.participants.some((item) =>
    item.displayName === "Guest" && item.playerId === "guest-coop-two-sockets"
  ), true);
});

test("private invitation codes can be revoked and remove access already granted by that code", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner", "lobby", "revoke-room");
  const invitee = new FakeSocket("invitee", "lobby", "revoke-room");
  [owner, invitee].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, owner, "owner-user");
  await authenticate(room, invitee, "invitee-user");
  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "revoke-room" });
  await send(room, owner, { type: "create-invite", maxUses: 2 });
  const inviteCode = lastMessage(owner, "invite-created").code;
  await send(room, invitee, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "revoke-room",
    invitationCode: inviteCode
  });
  assert.equal(invitee.state.joined, true);

  await send(room, owner, { type: "revoke-invite", code: inviteCode });
  assert.equal(lastMessage(owner, "invite-revoked").type, "invite-revoked");
  assert.equal(invitee.closed.code, 1008);
  assert.equal(await state.storage.get("lobby:access:" + await createPublicPlayerAccountId("invitee-user")), undefined);
  assert.equal(await state.storage.get("lobby:private"), true);
});

test("room owner can make a private Lobby public again and revoke its invitation set", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner", "lobby", "public-again");
  const stranger = new FakeSocket("stranger", "lobby", "public-again");
  [owner, stranger].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, owner, "owner-user");
  await authenticate(room, stranger, "stranger-user");
  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "public-again" });
  await send(room, owner, { type: "create-invite" });
  await send(room, owner, { type: "make-room-public" });
  assert.equal(lastMessage(owner, "room-public").type, "room-public");
  assert.equal(await state.storage.get("lobby:private"), false);
  assert.equal((await state.storage.list({ prefix: "lobby:invite:" })).size, 0);
  await send(room, stranger, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "public-again" });
  assert.equal(stranger.state.joined, true);
  assert.equal(lastMessage(stranger, "lobby-joined").roomId, "public-again");
});




test("synchronizes co-op meetup readiness and requires distinct participants for each shared objective", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host", "lobby", "coop-room");
  const guest = new FakeSocket("guest", "lobby", "coop-room");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "coop-host");
  await authenticate(room, guest, "coop-guest");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-room" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-room" });

  await send(room, host, { type: "coop-create", activityId: "garden-tending" });
  const created = lastMessage(host, "coop-session-state").session;
  assert.equal(created.state, "waiting");
  assert.equal(created.activityId, "garden-tending");
  assert.equal(created.participants.length, 1);
  assert.equal(created.selfJoined, true);
  assert.equal(created.isHost, true);
  assert.equal(lastMessage(guest, "coop-session-state").session.sessionId, created.sessionId);

  await send(room, guest, { type: "coop-join", sessionId: created.sessionId });
  await send(room, host, { type: "coop-ready", sessionId: created.sessionId, ready: true });
  assert.equal(lastMessage(host, "coop-session-state").session.state, "waiting");
  await send(room, guest, { type: "coop-ready", sessionId: created.sessionId, ready: true });
  assert.equal(lastMessage(host, "coop-session-state").session.state, "active");

  await send(room, host, { type: "move", x: 61, y: 66 });
  assert.equal(lastMessage(host, "error").code, "COOP_STEP_REQUIRED");
  assert.deepEqual({ x: host.state.x, y: host.state.y }, { x: 65, y: 65 });
  await send(room, host, { type: "coop-objective", sessionId: created.sessionId, objectiveId: "prepare-soil" });
  assert.equal(lastMessage(host, "error").code, "COOP_STATION_REQUIRED");
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[0].contributions, 0);
  await contributeCoopObjective(room, host, created.sessionId, "garden-tending", "prepare-soil");
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[0].contributions, 1);
  await moveToCoopStation(room, host, "garden-tending", "water-plots");
  guest.serializeAttachment({ ...guest.deserializeAttachment(), x: host.state.x, y: host.state.y });
  await send(room, host, { type: "coop-objective", sessionId: created.sessionId, objectiveId: "water-plots" });
  assert.equal(lastMessage(host, "error").code, "COOP_ACTION_REQUIRED");
  await send(room, host, { type: "coop-interact", objectId: "heartroot-planter-west" });
  await send(room, host, { type: "coop-objective", sessionId: created.sessionId, objectiveId: "water-plots" });
  assert.equal(lastMessage(host, "error").code, "COOP_ACTION_REQUIRED");
  await send(room, host, { type: "coop-interact", objectId: "heartroot-planter-east" });
  await send(room, host, { type: "coop-objective", sessionId: created.sessionId, objectiveId: "water-plots" });
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[1].contributions, 1);
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[0].complete, false);
  await send(room, host, { type: "coop-objective", sessionId: created.sessionId, objectiveId: "prepare-soil" });
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[0].contributions, 1);
  await contributeCoopObjective(room, guest, created.sessionId, "garden-tending", "prepare-soil");
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[0].complete, true);
  assert.equal(lastMessage(guest, "coop-session-state").session.objectives[0].complete, true);
});

test("validates each co-op check-in at its station with one-tile movement and a nearby partner", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("station-host", "lobby", "station-room");
  const guest = new FakeSocket("station-guest", "lobby", "station-room");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "station-host-account");
  await authenticate(room, guest, "station-guest-account");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "station-room" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "station-room" });
  await send(room, host, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, host, { type: "coop-ready", sessionId, ready: true });
  await send(room, guest, { type: "coop-ready", sessionId, ready: true });

  const objective = lastMessage(host, "coop-session-state").session.objectives[0];
  assert.deepEqual(objective.station, {
    x: 56, y: 76, radius: 1, actionType: "object",
    objectId: "heartroot-planter-west", objectType: "planter"
  });
  await send(room, host, { type: "coop-objective", sessionId, objectiveId: "prepare-soil" });
  assert.equal(lastMessage(host, "error").code, "COOP_STATION_REQUIRED");

  await send(room, host, { type: "move", x: 61, y: 66 });
  assert.equal(lastMessage(host, "error").code, "COOP_STEP_REQUIRED");
  assert.deepEqual({ x: host.state.x, y: host.state.y }, { x: 65, y: 65 });

  await moveToCoopStation(room, host, "garden-tending", "prepare-soil");
  guest.serializeAttachment({ ...guest.deserializeAttachment(), x: 100, y: 100 });
  await contributeCoopObjective(room, host, sessionId, "garden-tending", "prepare-soil", { bringPartnerNear: false });
  assert.equal(lastMessage(host, "error").code, "COOP_PARTNER_REQUIRED");
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[0].contributions, 0);

  guest.serializeAttachment({ ...guest.deserializeAttachment(), x: 55, y: 76 });
  await contributeCoopObjective(room, host, sessionId, "garden-tending", "prepare-soil");
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[0].contributions, 1);
  assert.deepEqual(lastMessage(host, "coop-session-state").session.objectives[0].station, {
    x: 56, y: 76, radius: 1, actionType: "object",
    objectId: "heartroot-planter-west", objectType: "planter"
  });
});

test("defines a bounded server station and an action for every objective in all eight co-op activities", () => {
  const activities = [
    "festival-parade", "garden-tending", "photo-expedition",
    "scavenger-relay", "arcade-party", "community-cleanup", "open-mic", "book-club"
  ];
  for (const activityId of activities) {
    const objectives = Object.keys(COOP_OBJECTIVE_ACTIONS[activityId]);
    assert.equal(objectives.length, 3, activityId);
    assert.deepEqual(Object.keys(COOP_OBJECTIVE_STATIONS[activityId]).sort(), [...objectives].sort());
    for (const objectiveId of objectives) {
      const station = COOP_OBJECTIVE_STATIONS[activityId][objectiveId];
      const requirement = COOP_OBJECTIVE_ACTIONS[activityId][objectiveId];
      assert.ok(Number.isInteger(station.x) && station.x >= 0 && station.x < 120, activityId + ":" + objectiveId);
      assert.ok(Number.isInteger(station.y) && station.y >= 0 && station.y < 120, activityId + ":" + objectiveId);
      assert.equal(station.radius, 1, activityId + ":" + objectiveId);
      assert.ok(["move", "emote", "object"].includes(requirement.type), activityId + ":" + objectiveId);
      if (requirement.type === "emote") assert.ok(["wave", "heart", "dance", "cheer"].includes(requirement.emote));
      if (requirement.type === "object") {
        assert.equal(station.objectId, requirement.objectId, activityId + ":" + objectiveId);
        assert.equal(station.objectType, requirement.objectType, activityId + ":" + objectiveId);
        assert.match(requirement.objectId, /^[a-z0-9-]{3,64}$/);
      }
    }
  }
});

test("requires the host to cancel a co-op session and rejects objectives outside the activity", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host", "lobby", "coop-room-two");
  const guest = new FakeSocket("guest", "lobby", "coop-room-two");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "coop-host-two");
  await authenticate(room, guest, "coop-guest-two");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-room-two" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-room-two" });
  await send(room, host, { type: "coop-create", activityId: "photo-expedition" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, host, { type: "coop-ready", sessionId, ready: true });
  await send(room, guest, { type: "coop-ready", sessionId, ready: true });
  await send(room, guest, { type: "coop-cancel", sessionId });
  assert.equal(lastMessage(guest, "error").code, "COOP_HOST_REQUIRED");
  await send(room, host, { type: "coop-objective", sessionId, objectiveId: "water-plots" });
  assert.equal(lastMessage(host, "error").code, "INVALID_COOP_OBJECTIVE");
  await send(room, host, { type: "coop-cancel", sessionId });
  assert.equal(lastMessage(host, "coop-session-state").session.state, "cancelled");
});

test("prevents non-participants and extra players from changing a co-op session", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host", "lobby", "coop-room-three");
  const guest = new FakeSocket("guest", "lobby", "coop-room-three");
  const stranger = new FakeSocket("stranger", "lobby", "coop-room-three");
  [host, guest, stranger].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "coop-host-three");
  await authenticate(room, guest, "coop-guest-three");
  await authenticate(room, stranger, "coop-stranger-three");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-room-three" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-room-three" });
  await send(room, stranger, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-room-three" });
  await send(room, host, { type: "coop-create", activityId: "community-cleanup" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, stranger, { type: "coop-ready", sessionId, ready: true });
  assert.equal(lastMessage(stranger, "error").code, "COOP_NOT_PARTICIPANT");
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, stranger, { type: "coop-join", sessionId });
  const snapshot = lastMessage(host, "coop-session-state").session;
  assert.equal(snapshot.participants.length, 3);
  assert.equal(snapshot.participants.some((item) => item.playerId === "stranger"), true);
});

test("removes a co-op participant immediately when either account blocks them", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("block-coop-host", "lobby", "block-coop-room");
  const guest = new FakeSocket("block-coop-guest", "lobby", "block-coop-room");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "block-coop-host-account");
  await authenticate(room, guest, "block-coop-guest-account");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "block-coop-room" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "block-coop-room" });
  await send(room, host, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, host, { type: "coop-ready", sessionId, ready: true });
  await send(room, guest, { type: "coop-ready", sessionId, ready: true });
  assert.equal(lastMessage(host, "coop-session-state").session.state, "active");

  const guestAccountId = await createPublicPlayerAccountId("block-coop-guest-account");
  await send(room, host, { type: "set-block-list", blockedAccountIds: [guestAccountId] });

  const persisted = await state.storage.get("lobby:coop-session");
  assert.equal(persisted.participants.length, 1);
  assert.equal(persisted.participants[0].accountId, await createPublicPlayerAccountId("block-coop-host-account"));
  assert.equal(persisted.state, "waiting");
  assert.deepEqual(persisted.participants[0].blockedAccountIds, [guestAccountId]);
  assert.equal(lastMessage(host, "coop-session-state").session.participants.length, 1);
  await send(room, guest, { type: "coop-join", sessionId });
  assert.equal(lastMessage(guest, "error")?.code, "COOP_PLAYER_BLOCKED");

  // The block must still hold if the blocker temporarily disconnects.
  host.close(1006, "temporary network loss");
  await room.webSocketClose(host);
  await send(room, guest, { type: "coop-join", sessionId });
  assert.equal(lastMessage(guest, "error")?.code, "COOP_PLAYER_BLOCKED");
});

test("completes every supported co-op activity only after two distinct accounts contribute to every objective", async () => {
  const activities = [
    ["festival-parade", ["route-markers", "float-ready", "crowd-cheer"]],
    ["garden-tending", ["prepare-soil", "water-plots", "collect-seeds"]],
    ["photo-expedition", ["landmark-shot", "wildlife-shot", "group-photo"]],
    ["scavenger-relay", ["find-first-clue", "find-second-clue", "return-relic"]],
    ["arcade-party", ["choose-arcade-game", "complete-round", "share-result"]],
    ["community-cleanup", ["collect-litter", "sort-recycling", "restore-square"]],
    ["open-mic", ["choose-song", "perform-set", "cheer-performer"]],
    ["book-club", ["pick-story", "share-thought", "recommend-book"]]
  ];

  for (const [activityId, objectiveIds] of activities) {
    const { room, state } = createRoom();
    const host = new FakeSocket("host-" + activityId, "lobby", "room-" + activityId);
    const guest = new FakeSocket("guest-" + activityId, "lobby", "room-" + activityId);
    [host, guest].forEach((socket) => state.acceptWebSocket(socket));
    await authenticate(room, host, "host-account-" + activityId);
    await authenticate(room, guest, "guest-account-" + activityId);
    await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-" + activityId });
    await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-" + activityId });
    await send(room, host, { type: "coop-create", activityId });
    const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
    await send(room, guest, { type: "coop-join", sessionId });
    await send(room, host, { type: "coop-ready", sessionId, ready: true });
    await send(room, guest, { type: "coop-ready", sessionId, ready: true });
    assert.equal(lastMessage(host, "coop-session-state").session.state, "active", activityId);

    for (const objectiveId of objectiveIds) {
      // Both players travel to the same server-owned station before either
      // contributes, matching the live co-op route rather than teleporting.
      await moveToCoopStation(room, host, activityId, objectiveId);
      await moveToCoopStation(room, guest, activityId, objectiveId);
      await contributeCoopObjective(room, host, sessionId, activityId, objectiveId);
      assert.equal(
        lastMessage(host, "coop-session-state").session.objectives.find((item) => item.id === objectiveId).complete,
        false,
        activityId + ":" + objectiveId + " must require a second account"
      );
      await contributeCoopObjective(room, guest, sessionId, activityId, objectiveId);
    }
    assert.equal(lastMessage(host, "coop-session-state").session.state, "completed", activityId);
    assert.equal(lastMessage(guest, "coop-session-state").session.state, "completed", activityId);
  }
});

test("filters persisted co-op participants using accountId-shaped block records", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("persisted-block-host", "lobby", "persisted-block-room");
  const guest = new FakeSocket("persisted-block-guest", "lobby", "persisted-block-room");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "persisted-block-host-account");
  await authenticate(room, guest, "persisted-block-guest-account");
  const hostAccountId = await createPublicPlayerAccountId("persisted-block-host-account");
  const guestAccountId = await createPublicPlayerAccountId("persisted-block-guest-account");
  await state.storage.put("lobby:coop-session", {
    sessionId: "persisted-block-session",
    roomId: "persisted-block-room",
    activityId: "garden-tending",
    state: "waiting",
    hostAccountId,
    createdAt: Date.now(),
    expiresAt: Date.now() + 60_000,
    participants: [
      { accountId: hostAccountId, playerId: host.id, displayName: "Host", blockedAccountIds: [guestAccountId], ready: false },
      { accountId: guestAccountId, playerId: guest.id, displayName: "Guest", blockedAccountIds: [], ready: false }
    ],
    contributions: { "prepare-soil": [], "water-plots": [], "collect-seeds": [] }
  });
  await send(room, guest, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "persisted-block-room"
  });
  const snapshot = lastMessage(guest, "coop-session-state").session;
  assert.equal(snapshot.participants.some((participant) => participant.displayName === "Host"), false);
  assert.equal(snapshot.participants.some((participant) => participant.displayName === "Guest"), true);
});

test("limits stored private invitation records to 20 until each expires or is revoked", async () => {
  const { room, state } = createRoom();
  const owner = new FakeSocket("owner", "lobby", "invite-limit");
  state.acceptWebSocket(owner);
  await authenticate(room, owner, "owner-user");
  await send(room, owner, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "invite-limit" });

  for (let index = 0; index < 20; index += 1) {
    await send(room, owner, { type: "create-invite", ttlSeconds: 3600, maxUses: 1 });
    assert.equal(lastMessage(owner, "invite-created")?.type, "invite-created");
  }
  assert.equal((await state.storage.list({ prefix: "lobby:invite:" })).size, 20);

  await send(room, owner, { type: "create-invite", ttlSeconds: 3600, maxUses: 1 });
  assert.equal(lastMessage(owner, "error")?.code, "INVITE_LIMIT_REACHED");
  assert.equal((await state.storage.list({ prefix: "lobby:invite:" })).size, 20);
});


test("preserves a guest's co-op readiness and contributions across a transient disconnect and reconnect", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("guest-reconnect-host", "lobby", "coop-guest-reconnect");
  const guest = new FakeSocket("guest-before-reconnect", "lobby", "coop-guest-reconnect");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "guest-reconnect-host-account");
  await authenticate(room, guest, "guest-reconnect-account");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-guest-reconnect" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-guest-reconnect" });
  await send(room, host, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, host, { type: "coop-ready", sessionId, ready: true });
  await send(room, guest, { type: "coop-ready", sessionId, ready: true });
  await contributeCoopObjective(room, host, sessionId, "garden-tending", "prepare-soil");
  assert.equal(lastMessage(host, "coop-session-state").session.objectives[0].contributions, 1);

  guest.close(1006, "temporary network loss");
  await room.webSocketClose(guest);
  const disconnected = await state.storage.get("lobby:coop-session");
  assert.equal(disconnected.participants.length, 2);
  const guestAccountId = await createPublicPlayerAccountId("guest-reconnect-account");
  const hostAccountId = await createPublicPlayerAccountId("guest-reconnect-host-account");
  assert.equal(disconnected.participants.find((item) => item.accountId === guestAccountId)?.ready, true);
  assert.deepEqual(disconnected.contributions["prepare-soil"], [hostAccountId]);

  const reconnectedRoom = new PocketWorldRoom(state, {}, async (token) => {
    if (typeof token !== "string" || !token.startsWith("valid:")) return null;
    return { sub: token.slice("valid:".length), role: "authenticated", exp: Math.floor(Date.now() / 1000) + 900 };
  });
  const reconnectedGuest = new FakeSocket("guest-after-reconnect", "lobby", "coop-guest-reconnect");
  state.acceptWebSocket(reconnectedGuest);
  await authenticate(reconnectedRoom, reconnectedGuest, "guest-reconnect-account");
  await send(reconnectedRoom, reconnectedGuest, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-guest-reconnect"
  });
  await send(reconnectedRoom, reconnectedGuest, { type: "coop-join", sessionId });
  const restored = lastMessage(reconnectedGuest, "coop-session-state").session;
  assert.equal(restored.sessionId, sessionId);
  assert.equal(restored.state, "active");
  assert.equal(restored.selfJoined, true);
  assert.equal(restored.selfReady, true);
  assert.equal(restored.participants.length, 2);
  assert.equal(restored.objectives[0].contributions, 1);
  assert.equal(restored.objectives[0].selfContributed, false);
});

test("removes a co-op guest after an explicit lobby leave while preserving transient reconnects", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("explicit-leave-host", "lobby", "coop-explicit-guest-leave");
  const guest = new FakeSocket("explicit-leave-guest", "lobby", "coop-explicit-guest-leave");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "explicit-leave-host-account");
  await authenticate(room, guest, "explicit-leave-guest-account");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-explicit-guest-leave" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-explicit-guest-leave" });
  await send(room, host, { type: "coop-create", activityId: "photo-expedition" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, guest, { type: "leave" });

  const persisted = await state.storage.get("lobby:coop-session");
  assert.equal(persisted.participants.length, 1);
  assert.equal(persisted.participants[0].accountId, await createPublicPlayerAccountId("explicit-leave-host-account"));
  assert.equal(lastMessage(guest, "left")?.type, "left");
  assert.equal(lastMessage(host, "coop-session-state").session.participants.length, 1);
});

test("restores a persisted co-op session after the room instance restarts and the host reconnects", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host-before-restart", "lobby", "coop-reconnect-room");
  const guest = new FakeSocket("guest", "lobby", "coop-reconnect-room");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "coop-reconnect-host");
  await authenticate(room, guest, "coop-reconnect-guest");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-reconnect-room" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-reconnect-room" });
  await send(room, host, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });
  await send(room, host, { type: "coop-ready", sessionId, ready: true });
  await send(room, guest, { type: "coop-ready", sessionId, ready: true });
  assert.equal(lastMessage(host, "coop-session-state").session.state, "active");
  assert.equal((await state.storage.get("lobby:coop-session")).sessionId, sessionId);

  host.close(1000, "network reconnect");
  await room.webSocketClose(host);
  const restartedRoom = new PocketWorldRoom(state, {}, async (token) => {
    if (typeof token !== "string" || !token.startsWith("valid:")) return null;
    return { sub: token.slice("valid:".length), role: "authenticated", exp: Math.floor(Date.now() / 1000) + 900 };
  });
  const reconnectedHost = new FakeSocket("host-after-restart", "lobby", "coop-reconnect-room");
  state.acceptWebSocket(reconnectedHost);
  await authenticate(restartedRoom, reconnectedHost, "coop-reconnect-host");
  await send(restartedRoom, reconnectedHost, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-reconnect-room"
  });

  const restored = lastMessage(reconnectedHost, "coop-session-state").session;
  assert.equal(restored.sessionId, sessionId);
  assert.equal(restored.state, "active");
  assert.equal(restored.selfJoined, true);
  assert.equal(restored.selfReady, true);
  assert.equal(restored.participants.length, 2);
});


test("removing co-op participants also clears their objective contribution history", async () => {
  const { room, state } = createRoom();
  const removedAccount = "pw_" + "1".repeat(32);
  const retainedAccount = "pw_" + "2".repeat(32);
  await state.storage.put("lobby:coop-session", {
    sessionId: "coop-contribution-cleanup",
    roomId: "coop-cleanup-room",
    activityId: "garden-tending",
    state: "waiting",
    hostAccountId: retainedAccount,
    createdAt: Date.now(),
    expiresAt: Date.now() + 60_000,
    participants: [
      { accountId: retainedAccount, playerId: "host", displayName: "Host", ready: false },
      { accountId: removedAccount, playerId: "guest", displayName: "Guest", ready: false }
    ],
    contributions: {
      "prepare-soil": [removedAccount, retainedAccount],
      "water-plots": [removedAccount],
      "collect-seeds": [retainedAccount]
    }
  });

  await room.removeCoopParticipants([removedAccount]);

  const session = await state.storage.get("lobby:coop-session");
  assert.deepEqual(session.participants.map((item) => item.accountId), [retainedAccount]);
  assert.deepEqual(session.contributions, {
    "prepare-soil": [retainedAccount],
    "water-plots": [],
    "collect-seeds": [retainedAccount]
  });
});


test("leaving a co-op activity removes the player's previous objective contributions", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host-coop-activity-leave", "lobby", "coop-activity-leave");
  const guest = new FakeSocket("guest-coop-activity-leave", "lobby", "coop-activity-leave");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "host-coop-activity-leave");
  await authenticate(room, guest, "guest-coop-activity-leave");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-activity-leave", displayName: "Host" });
  await send(room, guest, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "coop-activity-leave", displayName: "Guest" });
  await send(room, host, { type: "coop-create", activityId: "garden-tending" });
  const sessionId = lastMessage(host, "coop-session-state").session.sessionId;
  await send(room, guest, { type: "coop-join", sessionId });

  const stored = await state.storage.get("lobby:coop-session");
  stored.contributions = {
    "prepare-soil": [host.state.publicAccountId, guest.state.publicAccountId],
    "water-plots": [guest.state.publicAccountId],
    "collect-seeds": [host.state.publicAccountId]
  };
  await state.storage.put("lobby:coop-session", stored);
  await send(room, guest, { type: "coop-leave", sessionId });

  const session = await state.storage.get("lobby:coop-session");
  assert.deepEqual(session.participants.map((item) => item.accountId), [host.state.publicAccountId]);
  assert.deepEqual(session.contributions, {
    "prepare-soil": [host.state.publicAccountId],
    "water-plots": [],
    "collect-seeds": [host.state.publicAccountId]
  });
});


test("removing a player after completion cannot reopen a terminal co-op session", async () => {
  const { room, state } = createRoom();
  const hostAccount = "pw_" + "3".repeat(32);
  const departingAccount = "pw_" + "4".repeat(32);
  await state.storage.put("lobby:coop-session", {
    sessionId: "coop-completed-cleanup",
    roomId: "coop-completed-room",
    activityId: "garden-tending",
    state: "completed",
    hostAccountId: hostAccount,
    createdAt: Date.now(),
    expiresAt: Date.now() + 60_000,
    participants: [
      { accountId: hostAccount, playerId: "host", displayName: "Host", ready: true },
      { accountId: departingAccount, playerId: "guest", displayName: "Guest", ready: true }
    ],
    contributions: {
      "prepare-soil": [hostAccount, departingAccount],
      "water-plots": [hostAccount, departingAccount],
      "collect-seeds": [hostAccount, departingAccount]
    }
  });

  await room.removeCoopParticipants([departingAccount]);

  const session = await state.storage.get("lobby:coop-session");
  assert.equal(session.state, "completed");
  assert.deepEqual(session.participants.map((item) => item.accountId), [hostAccount]);
  assert.deepEqual(session.contributions, {
    "prepare-soil": [hostAccount],
    "water-plots": [hostAccount],
    "collect-seeds": [hostAccount]
  });
});


test("revoking a host after completion preserves the completed co-op result", async () => {
  const { room, state } = createRoom();
  const hostAccount = "pw_" + "5".repeat(32);
  const guestAccount = "pw_" + "6".repeat(32);
  await state.storage.put("lobby:coop-session", {
    sessionId: "coop-completed-host-revoked",
    roomId: "coop-completed-host-room",
    activityId: "garden-tending",
    state: "completed",
    hostAccountId: hostAccount,
    createdAt: Date.now(),
    expiresAt: Date.now() + 60_000,
    participants: [
      { accountId: hostAccount, playerId: "host", displayName: "Host", ready: true },
      { accountId: guestAccount, playerId: "guest", displayName: "Guest", ready: true }
    ],
    contributions: {
      "prepare-soil": [hostAccount, guestAccount],
      "water-plots": [hostAccount, guestAccount],
      "collect-seeds": [hostAccount, guestAccount]
    }
  });

  await room.removeCoopParticipants([hostAccount]);

  const session = await state.storage.get("lobby:coop-session");
  assert.equal(session.state, "completed");
  assert.deepEqual(session.participants.map((item) => item.accountId), [guestAccount]);
  assert.deepEqual(session.contributions, {
    "prepare-soil": [guestAccount],
    "water-plots": [guestAccount],
    "collect-seeds": [guestAccount]
  });
});
