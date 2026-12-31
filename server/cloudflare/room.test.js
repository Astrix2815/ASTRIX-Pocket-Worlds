import test from "node:test";
import assert from "node:assert/strict";
import { PocketWorldRoom, normalizeRoomId, safeSignal } from "./src/room.js";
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


test("creates a private co-op session, synchronizes invited members and gates session transitions", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host-socket", "lobby", "friends-room");
  const guest = new FakeSocket("guest-socket", "lobby", "friends-room");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "user-host");
  await authenticate(room, guest, "user-guest");

  await send(room, host, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "friends-room", displayName: "Mira"
  });
  await send(room, host, { type: "create-invite", maxUses: 8 });
  const invite = lastMessage(host, "invite-created");
  assert.equal(typeof invite.code, "string");

  await send(room, guest, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "friends-room",
    displayName: "Pip", invitationCode: invite.code
  });
  assert.equal(lastMessage(guest, "coop-session-state").session, null);

  await send(room, host, {
    type: "create-coop-session", activityId: "garden-tending", requestId: "create-session-001"
  });
  assert.equal(lastMessage(host, "coop-action-result").ok, true);
  assert.equal(lastMessage(host, "coop-action-result").session.state, "recruiting");
  assert.equal(lastMessage(host, "coop-action-result").session.participantCount, 2);
  assert.equal(lastMessage(guest, "coop-session-state").session.participantCount, 2);
  assert.deepEqual(
    lastMessage(guest, "coop-session-state").session.participants.map((item) => item.displayName).sort(),
    ["Mira", "Pip"]
  );

  await send(room, guest, { type: "start-coop-session", requestId: "guest-start-0001" });
  assert.equal(lastMessage(guest, "coop-action-result").ok, false);
  assert.equal(lastMessage(guest, "coop-action-result").code, "HOST_ONLY");

  await send(room, host, { type: "start-coop-session", requestId: "host-start-0001" });
  assert.equal(lastMessage(host, "coop-action-result").ok, true);
  assert.equal(lastMessage(guest, "coop-session-state").session.state, "active");

  await send(room, guest, { type: "check-in-coop-session", requestId: "guest-checkin-001" });
  const afterGuestCheckIn = lastMessage(guest, "coop-action-result").session;
  assert.equal(afterGuestCheckIn.allCheckedIn, false);
  const versionAfterFirstCheckIn = afterGuestCheckIn.version;
  await send(room, guest, { type: "check-in-coop-session", requestId: "guest-checkin-001" });
  assert.equal(lastMessage(guest, "coop-action-result").session.version, versionAfterFirstCheckIn);

  await send(room, guest, { type: "finish-coop-session", requestId: "guest-finish-0001" });
  assert.equal(lastMessage(guest, "coop-action-result").code, "HOST_ONLY");
  await send(room, host, {
    type: "finish-coop-session", requestId: "host-stale-finish-001", expectedVersion: 3
  });
  assert.equal(lastMessage(host, "coop-action-result").code, "STALE_VERSION");
  await send(room, host, { type: "finish-coop-session", requestId: "host-finish-0001" });
  assert.equal(lastMessage(host, "coop-action-result").ok, false);
  assert.equal(lastMessage(host, "coop-action-result").code, "CHECK_INS_INCOMPLETE");

  await send(room, host, { type: "check-in-coop-session", requestId: "host-checkin-0001" });
  assert.equal(lastMessage(host, "coop-action-result").session.allCheckedIn, true);
  await send(room, host, { type: "finish-coop-session", requestId: "host-finish-0002" });
  assert.equal(lastMessage(host, "coop-action-result").session.state, "completed");
  assert.equal(lastMessage(guest, "coop-session-state").session.state, "completed");
});

test("requires a private room and rejects non-host session creation", async () => {
  const { room, state } = createRoom();
  const first = new FakeSocket("first", "lobby", "room-one");
  const second = new FakeSocket("second", "lobby", "room-one");
  [first, second].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, first, "user-first");
  await authenticate(room, second, "user-second");
  await send(room, first, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one"
  });
  await send(room, first, {
    type: "create-coop-session", activityId: "festival-parade", requestId: "public-create-0001"
  });
  assert.equal(lastMessage(first, "coop-action-result").code, "PRIVATE_ROOM_REQUIRED");
  assert.equal(await state.storage.get("lobby:coop-session"), undefined);

  await send(room, first, { type: "create-invite", maxUses: 4 });
  const invite = lastMessage(first, "invite-created");
  await send(room, first, {
    type: "create-coop-session", activityId: "festival-parade", requestId: "host-create-0001"
  });
  await send(room, second, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "room-one",
    invitationCode: invite.code
  });
  await send(room, second, {
    type: "create-coop-session", activityId: "garden-tending", requestId: "guest-create-0001"
  });
  assert.equal(lastMessage(second, "coop-action-result").code, "ROOM_OWNER_REQUIRED");
  assert.equal((await state.storage.get("lobby:coop-session")).activityId, "festival-parade");
});

test("limits co-op enrollment to eight while preserving the 32-player lobby", async () => {
  const { room, state } = createRoom({ MAX_LOBBY_SIZE: "32" });
  const sockets = Array.from({ length: 9 }, (_, index) =>
    new FakeSocket("member-" + index, "lobby", "co-op-room")
  );
  sockets.forEach((socket) => state.acceptWebSocket(socket));
  for (let index = 0; index < sockets.length; index += 1) {
    await authenticate(room, sockets[index], "co-op-user-" + index);
  }
  await send(room, sockets[0], {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "co-op-room"
  });
  await send(room, sockets[0], { type: "create-invite", maxUses: 16 });
  const invite = lastMessage(sockets[0], "invite-created");
  await send(room, sockets[0], {
    type: "create-coop-session", activityId: "photo-expedition", requestId: "session-owner-001"
  });
  for (let index = 1; index < sockets.length; index += 1) {
    await send(room, sockets[index], {
      type: "join", worldId: "astrix-multiverse-lobby", roomId: "co-op-room",
      invitationCode: invite.code
    });
  }
  const session = await state.storage.get("lobby:coop-session");
  assert.equal(session.participants.length, 8);
  assert.equal(sockets[8].state.joined, true);
  assert.equal(lastMessage(sockets[8], "coop-session-unavailable").code, "COOP_SESSION_FULL_OR_STARTED");
  assert.equal(lastMessage(sockets[0], "coop-session-state").session.participantCount, 8);
});

test("restores an invited participant after reconnect without losing check-in state", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host", "lobby", "reconnect-room");
  const guest = new FakeSocket("guest-old", "lobby", "reconnect-room");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "user-host");
  await authenticate(room, guest, "user-guest");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "reconnect-room" });
  await send(room, host, { type: "create-invite", maxUses: 8 });
  const invite = lastMessage(host, "invite-created");
  await send(room, host, {
    type: "create-coop-session", activityId: "community-cleanup", requestId: "reconnect-create-01"
  });
  await send(room, guest, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "reconnect-room",
    invitationCode: invite.code
  });
  await send(room, host, { type: "start-coop-session", requestId: "reconnect-start-01" });
  await send(room, guest, { type: "check-in-coop-session", requestId: "reconnect-checkin-01" });
  guest.close(1000, "Reconnect test");
  await room.webSocketClose(guest);

  const guestNew = new FakeSocket("guest-new", "lobby", "reconnect-room");
  state.acceptWebSocket(guestNew);
  await authenticate(room, guestNew, "user-guest");
  await send(room, guestNew, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "reconnect-room",
    invitationCode: invite.code
  });
  const snapshot = lastMessage(guestNew, "coop-session-state").session;
  assert.equal(snapshot.state, "active");
  assert.equal(snapshot.participantCount, 2);
  assert.equal(snapshot.participants.find((item) => item.playerId === "guest-new").checkedIn, true);
});

test("expires co-op sessions through the Durable Object alarm and clears live snapshots", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host", "lobby", "expiry-room");
  state.acceptWebSocket(host);
  await authenticate(room, host, "expiry-host");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "expiry-room" });
  await send(room, host, { type: "create-invite", maxUses: 4 });
  await send(room, host, {
    type: "create-coop-session", activityId: "arcade-party", requestId: "expiry-create-01"
  });
  const stored = await state.storage.get("lobby:coop-session");
  await state.storage.put("lobby:coop-session", { ...stored, expiresAt: Date.now() - 1 });
  await room.alarm();
  assert.equal(await state.storage.get("lobby:coop-session"), undefined);
  assert.equal(lastMessage(host, "coop-session-state").session, null);
});

test("filters blocked co-op participants from snapshots without exposing account identifiers", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host", "lobby", "block-room");
  const guest = new FakeSocket("guest", "lobby", "block-room");
  [host, guest].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "block-host");
  await authenticate(room, guest, "block-guest");
  const hostAccount = await createPublicPlayerAccountId("block-host");
  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "block-room" });
  await send(room, host, { type: "create-invite", maxUses: 4 });
  const invite = lastMessage(host, "invite-created");
  await send(room, host, {
    type: "create-coop-session", activityId: "garden-tending", requestId: "block-create-001"
  });
  await send(room, guest, {
    type: "join", worldId: "astrix-multiverse-lobby", roomId: "block-room",
    invitationCode: invite.code, blockedAccountIds: [hostAccount]
  });
  const snapshot = lastMessage(guest, "coop-session-state").session;
  assert.equal(snapshot.participantCount, 1);
  assert.equal(snapshot.participants.length, 1);
  assert.equal(snapshot.hostPlayerId, null);
  assert.equal(JSON.stringify(snapshot).includes(hostAccount), false);
});

test("removes co-op members who leave or lose their private invitation access", async () => {
  const { room, state } = createRoom();
  const host = new FakeSocket("host", "lobby", "membership-room");
  const leaving = new FakeSocket("leaving", "lobby", "membership-room");
  const revoked = new FakeSocket("revoked", "lobby", "membership-room");
  [host, leaving, revoked].forEach((socket) => state.acceptWebSocket(socket));
  await authenticate(room, host, "membership-host");
  await authenticate(room, leaving, "membership-leaving");
  await authenticate(room, revoked, "membership-revoked");

  await send(room, host, { type: "join", worldId: "astrix-multiverse-lobby", roomId: "membership-room" });
  await send(room, host, { type: "create-invite", maxUses: 4 });
  const invite = lastMessage(host, "invite-created");
  await send(room, host, {
    type: "create-coop-session", activityId: "garden-tending", requestId: "membership-create-01"
  });
  for (const socket of [leaving, revoked]) {
    await send(room, socket, {
      type: "join", worldId: "astrix-multiverse-lobby", roomId: "membership-room",
      invitationCode: invite.code
    });
  }
  assert.equal((await state.storage.get("lobby:coop-session")).participants.length, 3);

  await send(room, leaving, { type: "leave" });
  assert.equal((await state.storage.get("lobby:coop-session")).participants.length, 2);
  assert.equal(leaving.state.joined, false);

  await send(room, host, { type: "revoke-invite", code: invite.code });
  const session = await state.storage.get("lobby:coop-session");
  assert.equal(session.participants.length, 1);
  assert.deepEqual(session.participants.map((item) => item.accountId), [
    await createPublicPlayerAccountId("membership-host")
  ]);
  assert.equal(revoked.closed.code, 1008);
  assert.equal(session.state, "recruiting");
});

