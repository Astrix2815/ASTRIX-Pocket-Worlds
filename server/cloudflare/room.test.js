import test from "node:test";
import assert from "node:assert/strict";
import { PocketWorldRoom, normalizeRoomId, safeSignal } from "./src/room.js";

class FakeSocket {
  constructor(id, channel, roomId) {
    this.readyState = 1;
    this.sent = [];
    this.closed = null;
    this.serializeAttachment({
      id, channel, roomId, joined: false, displayName: "Wanderer",
      x: 24, y: 18, messageWindowStarted: Date.now(), messageCount: 0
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

function createRoom(env = {}) {
  const sockets = [];
  const state = {
    acceptWebSocket(socket) { sockets.push(socket); },
    getWebSockets() { return sockets.filter((socket) => socket.readyState === 1); }
  };
  return { room: new PocketWorldRoom(state, env), sockets, state };
}

function lastMessage(socket, type) {
  return socket.sent.filter((message) => message.type === type).at(-1);
}

function send(room, socket, message) {
  room.webSocketMessage(socket, JSON.stringify(message));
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

test("isolates lobby players by Durable Object room and synchronizes join, movement, emotes and leave", () => {
  const { room, state } = createRoom({ MAX_LOBBY_SIZE: "32" });
  const first = new FakeSocket("p1", "lobby", "friends-room");
  const second = new FakeSocket("p2", "lobby", "friends-room");
  const elsewhere = new FakeSocket("p3", "lobby", "another-room");
  state.acceptWebSocket(first);
  state.acceptWebSocket(second);
  state.acceptWebSocket(elsewhere);

  send(room, first, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "friends-room",
    displayName: " Mira ", x: 24, y: 18
  });
  assert.deepEqual(lastMessage(first, "lobby-joined").players, []);
  assert.equal(first.state.joined, true);

  send(room, second, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "friends-room",
    displayName: "Pip", x: 20, y: 18
  });
  assert.deepEqual(lastMessage(second, "lobby-joined").players, [
    { id: "p1", displayName: "Mira", x: 24, y: 18 }
  ]);
  assert.equal(lastMessage(first, "player-joined").player.id, "p2");
  assert.equal(elsewhere.sent.length, 0);

  send(room, first, { type: "move", x: 25, y: 19 });
  assert.deepEqual(lastMessage(second, "player-moved"), {
    type: "player-moved", playerId: "p1", x: 25, y: 19
  });
  assert.equal(first.state.x, 25);
  send(room, first, { type: "move", x: 25, y: 19 });
  assert.equal(second.sent.filter((message) => message.type === "player-moved").length, 1);

  send(room, first, { type: "emote", emote: "wave" });
  assert.deepEqual(lastMessage(second, "player-emote"), {
    type: "player-emote", playerId: "p1", emote: "wave"
  });

  room.webSocketClose(first);
  assert.deepEqual(lastMessage(second, "player-left"), { type: "player-left", playerId: "p1" });
});

test("rejects invalid lobby actions and enforces the per-room participant cap", () => {
  const { room, state } = createRoom({ MAX_LOBBY_SIZE: "2" });
  const first = new FakeSocket("p1", "lobby", "room-one");
  const second = new FakeSocket("p2", "lobby", "room-one");
  const third = new FakeSocket("p3", "lobby", "room-one");
  [first, second, third].forEach((socket) => state.acceptWebSocket(socket));

  send(room, first, { type: "join", worldId: "wrong-world", roomId: "room-one" });
  assert.equal(lastMessage(first, "error").code, "UNKNOWN_WORLD");
  send(room, first, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "different-room" });
  assert.equal(lastMessage(first, "error").code, "ROOM_MISMATCH");

  for (const socket of [first, second]) {
    send(room, socket, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one" });
  }
  send(room, third, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one" });
  assert.equal(lastMessage(third, "error").code, "LOBBY_FULL");
  assert.equal(third.closed.code, 1008);

  send(room, first, { type: "move", x: 48, y: 10 });
  assert.equal(lastMessage(first, "error").code, "INVALID_POSITION");
});

test("voice signaling remains scoped to the same room and caps participants", () => {
  const { room, state } = createRoom({ MAX_VOICE_SIZE: "2" });
  const first = new FakeSocket("v1", "voice", "voice-room");
  const second = new FakeSocket("v2", "voice", "voice-room");
  const third = new FakeSocket("v3", "voice", "voice-room");
  [first, second, third].forEach((socket) => state.acceptWebSocket(socket));

  send(room, first, { type: "join", roomId: "voice-room", displayName: "Mira" });
  send(room, second, { type: "join", roomId: "voice-room", displayName: "Pip" });
  assert.equal(lastMessage(first, "peer-joined").peer.id, "v2");
  send(room, first, {
    type: "signal", to: "v2", signalType: "offer", data: { type: "offer", sdp: "v=0" }
  });
  assert.deepEqual(lastMessage(second, "signal"), {
    type: "signal", from: "v1", fromName: "Mira",
    signalType: "offer", data: { type: "offer", sdp: "v=0" }
  });

  send(room, first, {
    type: "signal", to: "v2", signalType: "offer", data: { type: "answer", sdp: "v=0" }
  });
  assert.equal(lastMessage(first, "error").code, "INVALID_SIGNAL");

  send(room, third, { type: "join", roomId: "voice-room", displayName: "Guest" });
  assert.equal(lastMessage(third, "error").code, "ROOM_FULL");
  assert.equal(third.closed.code, 1008);
});

test("a leave message removes only that connection and acknowledges departure", () => {
  const { room, state } = createRoom();
  const first = new FakeSocket("p1", "lobby", "room-one");
  const second = new FakeSocket("p2", "lobby", "room-one");
  [first, second].forEach((socket) => state.acceptWebSocket(socket));
  for (const socket of [first, second]) {
    send(room, socket, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one" });
  }

  send(room, first, { type: "leave" });
  assert.equal(lastMessage(first, "left").type, "left");
  assert.equal(first.state.joined, false);
  assert.deepEqual(lastMessage(second, "player-left"), { type: "player-left", playerId: "p1" });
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

test("rejects oversized messages and closes sockets that exceed the message rate limit", () => {
  const { room } = createRoom();
  const large = new FakeSocket("large", "lobby", "room-one");
  room.webSocketMessage(large, "x".repeat(16 * 1024 + 1));
  assert.equal(lastMessage(large, "error").code, "PAYLOAD_TOO_LARGE");
  assert.equal(large.closed.code, 1009);

  const spammer = new FakeSocket("spammer", "lobby", "room-one");
  for (let index = 0; index < 151; index += 1) {
    send(room, spammer, { type: "unknown" });
  }
  assert.equal(lastMessage(spammer, "error").code, "RATE_LIMITED");
  assert.equal(spammer.closed.code, 1008);
});
