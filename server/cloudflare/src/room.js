import { verifyManagedAuthToken } from "./auth.js";
import { createPublicPlayerAccountId } from "./public-player-id.js";

const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_BUFFERED_BYTES = 256 * 1024;
const RATE_WINDOW_MS = 10_000;
const MAX_MESSAGES_PER_WINDOW = 150;
const CENTRAL_LOBBY_WIDTH = 120;
const CENTRAL_LOBBY_HEIGHT = 120;
const CENTRAL_LOBBY_SPAWN = Object.freeze({ x: 65, y: 65 });
const AUTHENTICATION_TIMEOUT_MS = 10_000;
const OPEN = 1;
const PUBLIC_ACCOUNT_ID_PATTERN = /^pw_[0-9a-f]{32}$/;
const MAX_BLOCKED_ACCOUNT_IDS = 500;
const ROOM_OWNER_KEY = "lobby:owner";
const ROOM_PRIVATE_KEY = "lobby:private";
const ROOM_INVITE_PREFIX = "lobby:invite:";
const ROOM_ACCESS_PREFIX = "lobby:access:";
const INVITE_CODE_PATTERN = /^[0-9a-f]{64}$/;
const MAX_ROOM_INVITES = 20;
const DEFAULT_INVITE_TTL_SECONDS = 24 * 60 * 60;
const DEFAULT_INVITE_USES = 5;
const MAX_INVITE_USES = 32;
const COOP_SESSION_KEY = "lobby:coop-session";
const COOP_SESSION_TTL_MS = 6 * 60 * 60 * 1000;
const COOP_MAX_PARTICIPANTS = 8;
const COOP_OBJECTIVES = Object.freeze({
  "festival-parade": ["route-markers", "float-ready", "crowd-cheer"],
  "garden-tending": ["prepare-soil", "water-plots", "collect-seeds"],
  "photo-expedition": ["landmark-shot", "wildlife-shot", "group-photo"],
  "scavenger-relay": ["find-first-clue", "find-second-clue", "return-relic"],
  "arcade-party": ["choose-arcade-game", "complete-round", "share-result"],
  "community-cleanup": ["collect-litter", "sort-recycling", "restore-square"],
  "open-mic": ["choose-song", "perform-set", "cheer-performer"],
  "book-club": ["pick-story", "share-thought", "recommend-book"]
});
export const COOP_OBJECTIVE_ACTIONS = Object.freeze({
  "festival-parade": Object.freeze({ "route-markers": { type: "move" }, "float-ready": { type: "emote", emote: "dance" }, "crowd-cheer": { type: "emote", emote: "cheer" } }),
  // These objectives require interacting with a real, stable Nexus City fixture.
  // The server validates the fixture ID and its authored map coordinate.
  "garden-tending": Object.freeze({
    "prepare-soil": { type: "object", objectId: "heartroot-planter-west", objectType: "planter" },
    "water-plots": { type: "object", objectId: "heartroot-planter-east", objectType: "planter" },
    "collect-seeds": { type: "object", objectId: "heartroot-flower-bed-west", objectType: "flower-bed" }
  }),
  "photo-expedition": Object.freeze({
    "landmark-shot": { type: "object", objectId: "nexus-world-tree", objectType: "world-tree" },
    "wildlife-shot": { type: "object", objectId: "world-tree-songbird", objectType: "songbird" },
    "group-photo": { type: "object", objectId: "world-tree-bird-nest", objectType: "bird-nest" }
  }),
  "scavenger-relay": Object.freeze({
    "find-first-clue": { type: "object", objectId: "heartroot-wish-sign", objectType: "sign" },
    "find-second-clue": { type: "object", objectId: "meadow-east-stone-garden", objectType: "rock" },
    "return-relic": { type: "object", objectId: "heartroot-garden-rock", objectType: "mossy-stone" }
  }),
  "arcade-party": Object.freeze({ "choose-arcade-game": { type: "move" }, "complete-round": { type: "emote", emote: "dance" }, "share-result": { type: "emote", emote: "cheer" } }),
  "community-cleanup": Object.freeze({ "collect-litter": { type: "move" }, "sort-recycling": { type: "emote", emote: "wave" }, "restore-square": { type: "emote", emote: "cheer" } }),
  "open-mic": Object.freeze({ "choose-song": { type: "move" }, "perform-set": { type: "emote", emote: "dance" }, "cheer-performer": { type: "emote", emote: "cheer" } }),
  "book-club": Object.freeze({ "pick-story": { type: "move" }, "share-thought": { type: "emote", emote: "heart" }, "recommend-book": { type: "emote", emote: "wave" } })
});
/**
 * Server-owned meetup stations are placed around Central Atrium. A check-in
 * is valid only when the participant is physically at its station, performs
 * the activity-specific lobby action there, and has another unblocked
 * participant within eight tiles. Coordinates are zero-based world tiles.
 */
export const COOP_OBJECTIVE_STATIONS = Object.freeze({
  "festival-parade": Object.freeze({
    "route-markers": Object.freeze({ x: 61, y: 64, radius: 1 }),
    "float-ready": Object.freeze({ x: 65, y: 61, radius: 1 }),
    "crowd-cheer": Object.freeze({ x: 69, y: 64, radius: 1 })
  }),
  "garden-tending": Object.freeze({
    "prepare-soil": Object.freeze({ x: 56, y: 76, radius: 1, actionType: "object", objectId: "heartroot-planter-west", objectType: "planter" }),
    "water-plots": Object.freeze({ x: 72, y: 78, radius: 1, actionType: "object", objectId: "heartroot-planter-east", objectType: "planter" }),
    "collect-seeds": Object.freeze({ x: 56, y: 56, radius: 1, actionType: "object", objectId: "heartroot-flower-bed-west", objectType: "flower-bed" })
  }),
  "photo-expedition": Object.freeze({
    "landmark-shot": Object.freeze({ x: 68, y: 68, radius: 1, actionType: "object", objectId: "nexus-world-tree", objectType: "world-tree" }),
    "wildlife-shot": Object.freeze({ x: 68, y: 56, radius: 1, actionType: "object", objectId: "world-tree-songbird", objectType: "songbird" }),
    "group-photo": Object.freeze({ x: 74, y: 60, radius: 1, actionType: "object", objectId: "world-tree-bird-nest", objectType: "bird-nest" })
  }),
  "scavenger-relay": Object.freeze({
    "find-first-clue": Object.freeze({ x: 68, y: 78, radius: 1, actionType: "object", objectId: "heartroot-wish-sign", objectType: "sign" }),
    "find-second-clue": Object.freeze({ x: 36, y: 30, radius: 1, actionType: "object", objectId: "meadow-east-stone-garden", objectType: "rock" }),
    "return-relic": Object.freeze({ x: 52, y: 76, radius: 1, actionType: "object", objectId: "heartroot-garden-rock", objectType: "mossy-stone" })
  }),
  "arcade-party": Object.freeze({
    "choose-arcade-game": Object.freeze({ x: 61, y: 62, radius: 1 }),
    "complete-round": Object.freeze({ x: 69, y: 62, radius: 1 }),
    "share-result": Object.freeze({ x: 65, y: 70, radius: 1 })
  }),
  "community-cleanup": Object.freeze({
    "collect-litter": Object.freeze({ x: 61, y: 68, radius: 1 }),
    "sort-recycling": Object.freeze({ x: 65, y: 72, radius: 1 }),
    "restore-square": Object.freeze({ x: 69, y: 68, radius: 1 })
  }),
  "open-mic": Object.freeze({
    "choose-song": Object.freeze({ x: 58, y: 60, radius: 1 }),
    "perform-set": Object.freeze({ x: 65, y: 57, radius: 1 }),
    "cheer-performer": Object.freeze({ x: 72, y: 60, radius: 1 })
  }),
  "book-club": Object.freeze({
    "pick-story": Object.freeze({ x: 58, y: 72, radius: 1 }),
    "share-thought": Object.freeze({ x: 65, y: 75, radius: 1 }),
    "recommend-book": Object.freeze({ x: 72, y: 72, radius: 1 })
  })
});

function normalizeBlockedAccountIds(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_BLOCKED_ACCOUNT_IDS ||
      !value.every((item) => typeof item === "string" && PUBLIC_ACCOUNT_ID_PATTERN.test(item))) {
    return null;
  }
  return [...new Set(value)];
}

function playersAreBlocked(left, right) {
  // Lobby socket metadata uses publicAccountId; persisted co-op participants
  // use accountId. Normalize both shapes so the same safety rule applies to
  // live presence, restored sessions and reconnect attempts.
  const leftAccountId = left?.publicAccountId ?? left?.accountId;
  const rightAccountId = right?.publicAccountId ?? right?.accountId;
  if (!leftAccountId || !rightAccountId) return false;
  return (Array.isArray(left.blockedAccountIds) && left.blockedAccountIds.includes(rightAccountId)) ||
    (Array.isArray(right.blockedAccountIds) && right.blockedAccountIds.includes(leftAccountId));
}

export function normalizeRoomId(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{2,31}$/.test(normalized) ? normalized : null;
}

export function sanitizeDisplayName(value) {
  if (typeof value !== "string") return "Wanderer";
  const cleaned = value.normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ").trim().slice(0, 24);
  return cleaned || "Wanderer";
}

export function safeSignal(signalType, data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  if (signalType === "offer" || signalType === "answer") {
    return data.type === signalType && typeof data.sdp === "string" &&
      data.sdp.length > 0 && data.sdp.length <= 12_000;
  }
  if (signalType === "ice") {
    return typeof data.candidate === "string" && data.candidate.length <= 4_096 &&
      (data.sdpMid === null || data.sdpMid === undefined || typeof data.sdpMid === "string") &&
      (data.sdpMLineIndex === null || data.sdpMLineIndex === undefined || Number.isInteger(data.sdpMLineIndex));
  }
  return false;
}

function boundedInteger(value, fallback, minimum, maximum) {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.max(minimum, Math.min(maximum, Math.trunc(parsed))) : fallback;
}


function bytesToHex(bytes) {
  return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function generateInviteCode() {
  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  return bytesToHex(random);
}

async function hashInviteCode(code) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return bytesToHex(new Uint8Array(digest));
}

function isValidInviteCode(value) {
  return typeof value === "string" && INVITE_CODE_PATTERN.test(value);
}

function sendJson(socket, message) {
  try {
    if (socket.readyState !== OPEN) return;
    const bufferedBytes = Number(socket.bufferedAmount ?? 0);
    if (Number.isFinite(bufferedBytes) && bufferedBytes > MAX_BUFFERED_BYTES) {
      // Do not let one slow browser retain an unbounded outbound queue or
      // delay movement delivery to every other player in the room.
      socket.close(1013, "Slow consumer");
      return;
    }
    socket.send(JSON.stringify(message));
  } catch {
    // A closing peer is removed by the Durable Object close/error callback.
  }
}

function attachment(socket) {
  try {
    return socket.deserializeAttachment() ?? null;
  } catch {
    return null;
  }
}

function updateAttachment(socket, value) {
  socket.serializeAttachment(value);
}

function lobbyPlayer(meta) {
  return { id: meta.id, accountId: meta.publicAccountId ?? null, displayName: meta.displayName, x: meta.x, y: meta.y };
}

export class PocketWorldRoom {
  constructor(state, env, verifyToken = verifyManagedAuthToken) {
    this.state = state;
    this.env = env;
    this.verifyToken = verifyToken;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const channel = url.pathname === "/lobby" ? "lobby" : url.pathname === "/voice" ? "voice" : null;
    if (!channel) return new Response("Not found", { status: 404 });

    const roomId = normalizeRoomId(url.searchParams.get("roomId") ?? "");
    if (!roomId) return new Response("A valid roomId query parameter is required.", { status: 400 });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("WebSocket upgrade required.", { status: 426 });
    }

    const channelConnections = this.state.getWebSockets().filter((socket) => {
      const meta = attachment(socket);
      return meta?.channel === channel;
    }).length;
    const maxConnections = channel === "lobby"
      ? boundedInteger(this.env.MAX_LOBBY_CONNECTIONS, 32, 32, 64)
      : boundedInteger(this.env.MAX_VOICE_CONNECTIONS, 8, 8, 16);
    if (channelConnections >= maxConnections) {
      return new Response("This room is temporarily at its connection limit. Please retry shortly.", {
        status: 503,
        headers: { "retry-after": "5", "cache-control": "no-store" }
      });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.serializeAttachment({
      id: crypto.randomUUID(),
      channel,
      roomId,
      connectedAt: Date.now(),
      authenticated: false,
      userId: null,
      authExpiresAt: 0,
      joined: false,
      displayName: "Wanderer",
      x: channel === "lobby" ? CENTRAL_LOBBY_SPAWN.x : 0,
      y: channel === "lobby" ? CENTRAL_LOBBY_SPAWN.y : 0,
      messageWindowStarted: Date.now(),
      messageCount: 0
    });
    this.state.acceptWebSocket(server);
    await this.scheduleAuthenticationDeadline();
    return new Response(null, { status: 101, webSocket: client });
  }

  async resolveLobbyOwnerAccountId(meta) {
    const storage = this.state.storage;
    const existing = await storage.get(ROOM_OWNER_KEY);
    if (typeof existing === "string" && PUBLIC_ACCOUNT_ID_PATTERN.test(existing)) return existing;

    const peers = this.joinedPeers("lobby")
      .sort((left, right) =>
        (left.meta.joinedAt ?? left.meta.connectedAt ?? 0) -
        (right.meta.joinedAt ?? right.meta.connectedAt ?? 0)
      );
    const candidate = peers[0]?.meta.publicAccountId ?? meta.publicAccountId ?? null;
    if (typeof candidate !== "string" || !PUBLIC_ACCOUNT_ID_PATTERN.test(candidate)) return null;

    return storage.transaction(async (txn) => {
      const current = await txn.get(ROOM_OWNER_KEY);
      if (typeof current === "string" && PUBLIC_ACCOUNT_ID_PATTERN.test(current)) return current;
      await txn.put(ROOM_OWNER_KEY, candidate);
      return candidate;
    });
  }

  async isLobbyPrivate() {
    return (await this.state.storage.get(ROOM_PRIVATE_KEY)) === true;
  }

  async consumeLobbyInvite(meta, invitationCode, ownerAccountId) {
    const validCode = isValidInviteCode(invitationCode);
    const inviteHash = validCode ? await hashInviteCode(invitationCode) : null;
    const inviteKey = inviteHash ? ROOM_INVITE_PREFIX + inviteHash : null;
    const accessKey = ROOM_ACCESS_PREFIX + meta.publicAccountId;
    const now = Date.now();

    return this.state.storage.transaction(async (txn) => {
      const isPrivate = (await txn.get(ROOM_PRIVATE_KEY)) === true;
      if (!isPrivate) return true;
      const storedOwner = await txn.get(ROOM_OWNER_KEY);
      if (storedOwner !== ownerAccountId) return false;
      if (meta.publicAccountId === storedOwner) return true;

      const existingAccess = await txn.get(accessKey);
      if (existingAccess && existingAccess.expiresAt > now) {
        const existingInvite = await txn.get(ROOM_INVITE_PREFIX + existingAccess.inviteHash);
        if (existingInvite && existingInvite.ownerAccountId === storedOwner &&
            existingInvite.expiresAt > now) {
          return true;
        }
        await txn.delete(accessKey);
      } else if (existingAccess) {
        await txn.delete(accessKey);
      }

      if (!inviteKey) return false;
      const invite = await txn.get(inviteKey);
      if (!invite || invite.ownerAccountId !== storedOwner ||
          !Number.isFinite(invite.expiresAt) || invite.expiresAt <= now ||
          !Number.isInteger(invite.remainingUses) || invite.remainingUses < 1) {
        if (invite && invite.expiresAt <= now) await txn.delete(inviteKey);
        return false;
      }

      await txn.put(ROOM_ACCESS_PREFIX + meta.publicAccountId, {
        inviteHash,
        expiresAt: invite.expiresAt
      });
      await txn.put(inviteKey, { ...invite, remainingUses: invite.remainingUses - 1 });
      return true;
    });
  }

  async createLobbyInvite(socket, meta, message) {
    if (meta.channel !== "lobby" || !meta.joined) {
      sendJson(socket, { type: "error", code: "NOT_IN_LOBBY", message: "Join your lobby before creating an invitation." });
      return;
    }
    const ownerAccountId = await this.resolveLobbyOwnerAccountId(meta);
    if (!ownerAccountId || ownerAccountId !== meta.publicAccountId) {
      sendJson(socket, { type: "error", code: "ROOM_OWNER_REQUIRED", message: "Only the player who created this room can invite others." });
      return;
    }

    const ttlSeconds = boundedInteger(message.ttlSeconds, DEFAULT_INVITE_TTL_SECONDS, 60, DEFAULT_INVITE_TTL_SECONDS);
    const maxUses = boundedInteger(message.maxUses, DEFAULT_INVITE_USES, 1, MAX_INVITE_USES);
    const code = generateInviteCode();
    const inviteHash = await hashInviteCode(code);
    const inviteKey = ROOM_INVITE_PREFIX + inviteHash;
    const now = Date.now();
    const expiresAt = now + ttlSeconds * 1000;

    const outcome = await this.state.storage.transaction(async (txn) => {
      if (await txn.get(ROOM_OWNER_KEY) !== ownerAccountId) return { status: "not-owner" };
      const currentInvites = await txn.list({ prefix: ROOM_INVITE_PREFIX });
      const currentAccess = await txn.list({ prefix: ROOM_ACCESS_PREFIX });
      let activeCount = 0;
      for (const [key, invite] of currentInvites) {
        if (!invite || invite.expiresAt <= now) {
          await txn.delete(key);
          for (const [accessKey, access] of currentAccess) {
            if (access?.inviteHash === key.slice(ROOM_INVITE_PREFIX.length)) await txn.delete(accessKey);
          }
        } else {
          // Exhausted invitations still back valid, account-bound reconnect grants
          // and must remain revocable until expiry, so count them toward storage limits.
          activeCount += 1;
        }
      }
      if (activeCount >= MAX_ROOM_INVITES) return { status: "limit" };
      const wasPrivate = (await txn.get(ROOM_PRIVATE_KEY)) === true;
      await txn.put(ROOM_PRIVATE_KEY, true);
      await txn.put(inviteKey, {
        ownerAccountId,
        expiresAt,
        remainingUses: maxUses,
        maxUses,
        createdAt: now
      });
      return { status: "created", newlyPrivate: !wasPrivate };
    });

    if (outcome.status === "not-owner") {
      sendJson(socket, { type: "error", code: "ROOM_OWNER_REQUIRED", message: "Only the room owner can create invitations." });
      return;
    }
    if (outcome.status === "limit") {
      sendJson(socket, { type: "error", code: "INVITE_LIMIT_REACHED", message: "This room already has 20 active invitations. Revoke or wait for one to expire." });
      return;
    }

    if (outcome.newlyPrivate) {
      for (const peer of this.joinedPeers("lobby", socket)) {
        if (peer.meta.publicAccountId === ownerAccountId) continue;
        sendJson(peer.socket, { type: "error", code: "ROOM_BECAME_PRIVATE", message: "The room owner made this lobby private. Join again with a valid invitation." });
        await this.removeConnection(peer.socket, peer.meta);
        peer.socket.close(1008, "Private lobby invitation required");
      }
    }

    sendJson(socket, { type: "invite-created", code, expiresAt, maxUses, roomId: meta.roomId });
  }

  async revokeLobbyInvite(socket, meta, message) {
    if (meta.channel !== "lobby" || !meta.joined) {
      sendJson(socket, { type: "error", code: "NOT_IN_LOBBY", message: "Join your lobby before revoking an invitation." });
      return;
    }
    const ownerAccountId = await this.resolveLobbyOwnerAccountId(meta);
    if (!ownerAccountId || ownerAccountId !== meta.publicAccountId) {
      sendJson(socket, { type: "error", code: "ROOM_OWNER_REQUIRED", message: "Only the room owner can revoke invitations." });
      return;
    }
    const code = message.code;
    if (!isValidInviteCode(code)) {
      sendJson(socket, { type: "error", code: "INVALID_INVITE_CODE", message: "Enter the invitation code you want to revoke." });
      return;
    }
    const inviteHash = await hashInviteCode(code);
    const inviteKey = ROOM_INVITE_PREFIX + inviteHash;
    const revoked = await this.state.storage.transaction(async (txn) => {
      if (await txn.get(ROOM_OWNER_KEY) !== ownerAccountId) return null;
      const invite = await txn.get(inviteKey);
      if (!invite || invite.ownerAccountId !== ownerAccountId) return null;
      await txn.delete(inviteKey);
      const accounts = [];
      const accesses = await txn.list({ prefix: ROOM_ACCESS_PREFIX });
      for (const [key, access] of accesses) {
        if (access?.inviteHash === inviteHash) {
          accounts.push(key.slice(ROOM_ACCESS_PREFIX.length));
          await txn.delete(key);
        }
      }
      return accounts;
    });
    if (revoked === null) {
      sendJson(socket, { type: "error", code: "INVITE_NOT_FOUND", message: "That invitation is already expired or revoked." });
      return;
    }
    for (const peer of this.joinedPeers("lobby", socket)) {
      if (revoked.includes(peer.meta.publicAccountId)) {
        sendJson(peer.socket, { type: "error", code: "INVITE_REVOKED", message: "Your invitation to this private lobby was revoked." });
        await this.removeConnection(peer.socket, peer.meta);
        peer.socket.close(1008, "Private lobby invitation revoked");
      }
    }
    await this.removeCoopParticipants(revoked);
    sendJson(socket, { type: "invite-revoked" });
  }

  async makeLobbyPublic(socket, meta) {
    if (meta.channel !== "lobby" || !meta.joined) {
      sendJson(socket, { type: "error", code: "NOT_IN_LOBBY", message: "Join your lobby before changing its privacy." });
      return;
    }
    const ownerAccountId = await this.resolveLobbyOwnerAccountId(meta);
    if (!ownerAccountId || ownerAccountId !== meta.publicAccountId) {
      sendJson(socket, { type: "error", code: "ROOM_OWNER_REQUIRED", message: "Only the room owner can make this lobby public." });
      return;
    }
    const changed = await this.state.storage.transaction(async (txn) => {
      if (await txn.get(ROOM_OWNER_KEY) !== ownerAccountId) return false;
      await txn.put(ROOM_PRIVATE_KEY, false);
      const invites = await txn.list({ prefix: ROOM_INVITE_PREFIX });
      for (const key of invites.keys()) await txn.delete(key);
      const accesses = await txn.list({ prefix: ROOM_ACCESS_PREFIX });
      for (const key of accesses.keys()) await txn.delete(key);
      return true;
    });
    if (!changed) {
      sendJson(socket, { type: "error", code: "ROOM_OWNER_REQUIRED", message: "Only the room owner can change this lobby's privacy." });
      return;
    }
    sendJson(socket, { type: "room-public", roomId: meta.roomId });
  }

  async webSocketMessage(socket, rawMessage) {
    const meta = attachment(socket);
    if (!meta || (meta.channel !== "lobby" && meta.channel !== "voice")) return;

    let raw;
    if (typeof rawMessage === "string") raw = rawMessage;
    else if (rawMessage instanceof ArrayBuffer) raw = new TextDecoder().decode(rawMessage);
    else {
      sendJson(socket, { type: "error", code: "INVALID_MESSAGE", message: "Unsupported message format." });
      return;
    }

    if (new TextEncoder().encode(raw).byteLength > MAX_PAYLOAD_BYTES) {
      sendJson(socket, { type: "error", code: "PAYLOAD_TOO_LARGE", message: "Message is too large." });
      socket.close(1009, "Payload too large");
      return;
    }

    const now = Date.now();
    if (now - meta.messageWindowStarted >= RATE_WINDOW_MS) {
      meta.messageWindowStarted = now;
      meta.messageCount = 0;
    }
    meta.messageCount += 1;
    updateAttachment(socket, meta);
    if (meta.messageCount > MAX_MESSAGES_PER_WINDOW) {
      sendJson(socket, { type: "error", code: "RATE_LIMITED", message: "Too many messages. Please slow down." });
      socket.close(1008, "Rate limited");
      return;
    }

    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      sendJson(socket, { type: "error", code: "INVALID_JSON", message: "Invalid message." });
      return;
    }
    if (!message || typeof message !== "object" || Array.isArray(message)) return;

    if (message.type === "authenticate") {
      const current = attachment(socket);
      const token = typeof message.token === "string" ? message.token : "";
      const user = token ? await this.verifyToken(token, this.env) : null;
      if (!user || typeof user.sub !== "string" || !Number.isFinite(user.exp)) {
        sendJson(socket, {
          type: "error",
          code: "AUTH_REQUIRED",
          message: "Sign in to your ASTRIX account before joining online rooms."
        });
        socket.close(1008, "Authentication required");
        return;
      }
      if (current.authenticated && current.userId !== user.sub) {
        sendJson(socket, {
          type: "error",
          code: "AUTH_IDENTITY_CHANGED",
          message: "This socket cannot switch accounts. Reconnect to change accounts."
        });
        socket.close(1008, "Identity changed");
        return;
      }
      const sameUserSockets = this.state.getWebSockets().filter((candidate) => {
        if (candidate === socket) return false;
        const candidateMeta = attachment(candidate);
        return candidateMeta?.channel === current.channel &&
          candidateMeta?.roomId === current.roomId &&
          candidateMeta?.authenticated &&
          candidateMeta?.userId === user.sub;
      }).length;
      if (!current.authenticated && sameUserSockets >= 2) {
        sendJson(socket, {
          type: "error",
          code: "ACCOUNT_SESSION_LIMIT",
          message: "This account already has two active connections in this room."
        });
        socket.close(1008, "Account session limit");
        return;
      }
      const publicAccountId = await createPublicPlayerAccountId(user.sub);
      updateAttachment(socket, {
        ...current,
        authenticated: true,
        userId: user.sub,
        publicAccountId,
        authExpiresAt: user.exp * 1000
      });
      await this.scheduleAuthenticationDeadline();
      sendJson(socket, {
        type: "authenticated",
        expiresAt: user.exp * 1000
      });
      return;
    }

    if (!meta.authenticated || !meta.userId) {
      sendJson(socket, {
        type: "error",
        code: "AUTH_REQUIRED",
        message: "Authenticate before joining or using an online room."
      });
      socket.close(1008, "Authentication required");
      return;
    }
    if (meta.authExpiresAt <= Date.now()) {
      sendJson(socket, {
        type: "error",
        code: "AUTH_EXPIRED",
        message: "Your online session expired. Reconnect with a fresh account token."
      });
      socket.close(1008, "Authentication expired");
      return;
    }

    if (message.type === "set-block-list") {
      const blockedAccountIds = normalizeBlockedAccountIds(message.blockedAccountIds);
      if (!blockedAccountIds) {
        sendJson(socket, { type: "error", code: "INVALID_BLOCK_LIST", message: "Your blocked-player list is invalid. Refresh your safety settings and reconnect." });
        return;
      }
      const previousBlockedAccountIds = meta.blockedAccountIds ?? [];
      const newlyBlocked = blockedAccountIds.filter((accountId) =>
        !previousBlockedAccountIds.includes(accountId)
      );
      const newlyUnblocked = previousBlockedAccountIds.filter((accountId) =>
        !blockedAccountIds.includes(accountId)
      );
      const next = { ...meta, blockedAccountIds };
      updateAttachment(socket, next);
      if (meta.channel === "lobby") {
        // Persist the updated block list in the account-bound co-op participant
        // record as well as removing any newly blocked participants. This keeps
        // the safety decision effective while the blocker is temporarily offline.
        await this.updateCoopParticipantBlockList(meta.publicAccountId, blockedAccountIds);
      }
      for (const peer of this.joinedPeers(meta.channel, socket)) {
        const peerAccountId = peer.meta.publicAccountId;
        if (!peerAccountId) continue;
        if (newlyBlocked.includes(peerAccountId)) {
          sendJson(peer.socket, {
            type: "blocked-by-player",
            accountId: meta.publicAccountId ?? null
          });
        } else if (newlyUnblocked.includes(peerAccountId) && !playersAreBlocked(next, peer.meta)) {
          sendJson(peer.socket, meta.channel === "lobby"
            ? { type: "player-joined", player: lobbyPlayer(next) }
            : { type: "peer-joined", peer: {
                id: next.id,
                accountId: next.publicAccountId ?? null,
                displayName: next.displayName
              } });
        }
      }
      const visiblePeers = this.joinedPeers(meta.channel, socket)
        .filter(({ meta: peer }) => !playersAreBlocked(next, peer));
      const peers = meta.channel === "lobby"
        ? visiblePeers.map(({ meta: peer }) => lobbyPlayer(peer))
        : visiblePeers.map(({ meta: peer }) => ({
            id: peer.id,
            accountId: peer.publicAccountId ?? null,
            displayName: peer.displayName
          }));
      sendJson(socket, {
        type: "block-list-updated",
        count: blockedAccountIds.length,
        peers
      });
      return;
    }

    if (message.type === "create-invite") {
      await this.createLobbyInvite(socket, meta, message);
      return;
    }
    if (message.type === "revoke-invite") {
      await this.revokeLobbyInvite(socket, meta, message);
      return;
    }
    if (message.type === "make-room-public") {
      await this.makeLobbyPublic(socket, meta);
      return;
    }

    if (message.type === "leave") {
      await this.removeConnection(socket, meta);
      sendJson(socket, { type: "left" });
      return;
    }

    if (meta.channel === "lobby" && typeof message.type === "string" && message.type.startsWith("coop-")) {
      await this.handleCoopMessage(socket, meta, message);
      return;
    }

    if (meta.channel === "lobby") await this.handleLobbyMessage(socket, meta, message);
    else this.handleVoiceMessage(socket, meta, message);
  }

  async scheduleAuthenticationDeadline() {
    const storage = this.state.storage;
    if (!storage?.setAlarm) return;

    const deadlines = [];
    for (const socket of this.state.getWebSockets()) {
      if (socket.readyState !== OPEN) continue;
      const meta = attachment(socket);
      if (!meta) continue;

      if (meta.authenticated) {
        if (Number.isFinite(meta.authExpiresAt) && meta.authExpiresAt > 0) {
          deadlines.push(meta.authExpiresAt);
        }
      } else {
        const connectedAt = Number.isFinite(meta.connectedAt) ? meta.connectedAt : Date.now();
        deadlines.push(connectedAt + AUTHENTICATION_TIMEOUT_MS);
      }
    }

    if (deadlines.length === 0) {
      await storage.deleteAlarm?.();
      return;
    }
    await storage.setAlarm(Math.min(...deadlines));
  }

  async alarm() {
    const now = Date.now();
    for (const socket of this.state.getWebSockets()) {
      if (socket.readyState !== OPEN) continue;
      const meta = attachment(socket);
      if (!meta) continue;

      if (!meta.authenticated) {
        const connectedAt = Number.isFinite(meta.connectedAt) ? meta.connectedAt : now;
        if (connectedAt + AUTHENTICATION_TIMEOUT_MS <= now) {
          socket.close(1008, "Authentication timeout");
        }
        continue;
      }

      if (Number.isFinite(meta.authExpiresAt) && meta.authExpiresAt <= now) {
        if (meta.joined) await this.removeConnection(socket, meta);
        socket.close(1008, "Authentication expired");
      }
    }
    await this.scheduleAuthenticationDeadline();
  }

  async webSocketClose(socket) {
    const meta = attachment(socket);
    if (meta?.joined) await this.removeConnection(socket, meta, true);
    await this.scheduleAuthenticationDeadline();
  }

  async webSocketError(socket) {
    const meta = attachment(socket);
    if (meta?.joined) await this.removeConnection(socket, meta, true);
    await this.scheduleAuthenticationDeadline();
  }

  joinedPeers(channel, exceptSocket = null) {
    const peers = [];
    for (const socket of this.state.getWebSockets()) {
      if (socket === exceptSocket) continue;
      const meta = attachment(socket);
      if (meta?.joined && meta.channel === channel) peers.push({ socket, meta });
    }
    return peers;
  }

  broadcast(channel, message, exceptSocket = null) {
    const sourceAccountId = message.accountId ??
      message.player?.accountId ??
      message.peer?.accountId ??
      message.fromAccountId ??
      null;
    const source = sourceAccountId
      ? this.joinedPeers(channel).find(({ meta }) => meta.publicAccountId === sourceAccountId)?.meta
      : null;
    for (const { socket, meta } of this.joinedPeers(channel, exceptSocket)) {
      if (source && playersAreBlocked(source, meta)) continue;
      if (sourceAccountId && Array.isArray(meta.blockedAccountIds) &&
          meta.blockedAccountIds.includes(sourceAccountId)) continue;
      sendJson(socket, message);
    }
  }

  async sendCoopSessionState(socket, recipient, suppliedSession = undefined) {
    let session = suppliedSession;
    if (session === undefined) session = await this.state.storage.get(COOP_SESSION_KEY);
    if (!session || !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) {
      if (session) await this.state.storage.delete(COOP_SESSION_KEY);
      sendJson(socket, { type: "coop-session-state", session: null });
      return;
    }
    const visibleParticipants = (Array.isArray(session.participants) ? session.participants : [])
      .filter((participant) => !playersAreBlocked(recipient, participant));
    sendJson(socket, {
      type: "coop-session-state",
      session: {
        sessionId: session.sessionId,
        activityId: session.activityId,
        state: session.state,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        isHost: session.hostAccountId === recipient.publicAccountId,
        selfJoined: (session.participants ?? []).some((item) => item.accountId === recipient.publicAccountId),
        selfReady: Boolean((session.participants ?? []).find((item) => item.accountId === recipient.publicAccountId)?.ready),
        participants: visibleParticipants.map((item) => ({
          playerId: item.playerId,
          displayName: item.displayName,
          ready: Boolean(item.ready)
        })),
        objectives: (COOP_OBJECTIVES[session.activityId] ?? []).map((id) => {
          const station = COOP_OBJECTIVE_STATIONS[session.activityId]?.[id];
          const requirement = COOP_OBJECTIVE_ACTIONS[session.activityId]?.[id];
          return {
            id,
            contributions: Array.isArray(session.contributions?.[id]) ? session.contributions[id].length : 0,
            required: 2,
            complete: (session.contributions?.[id]?.length ?? 0) >= 2,
            selfContributed: Array.isArray(session.contributions?.[id]) &&
              session.contributions[id].includes(recipient.publicAccountId),
            station: station && requirement ? {
              x: station.x, y: station.y, radius: station.radius,
              actionType: requirement.type,
              ...(requirement.type === "emote" ? { emote: requirement.emote } : {}),
              ...(requirement.type === "object" ? {
                objectId: requirement.objectId,
                objectType: requirement.objectType
              } : {})
            } : null
          };
        })
      }
    });
  }

  async updateCoopParticipantBlockList(accountId, blockedAccountIds) {
    const nextSession = await this.state.storage.transaction(async (txn) => {
      const session = await txn.get(COOP_SESSION_KEY);
      if (!session || !Array.isArray(session.participants)) return null;
      const participants = session.participants.map((participant) =>
        participant.accountId === accountId
          ? { ...participant, blockedAccountIds: [...blockedAccountIds] }
          : participant
      ).filter((participant) => !playersAreBlocked(
        { publicAccountId: accountId, blockedAccountIds },
        participant
      ) || participant.accountId === accountId);
      if (participants.length === session.participants.length &&
          session.participants.every((participant, index) =>
            participant.blockedAccountIds?.join("|") === participants[index]?.blockedAccountIds?.join("|")
          )) return null;
      const hostRemoved = !participants.some((participant) => participant.accountId === session.hostAccountId);
      const updated = {
        ...session,
        participants,
        state: hostRemoved
          ? "cancelled"
          : participants.length >= 2 && participants.every((participant) => participant.ready)
            ? "active"
            : "waiting"
      };
      await txn.put(COOP_SESSION_KEY, updated);
      return updated;
    });
    if (nextSession) await this.broadcastCoopSession(nextSession);
  }

  async removeCoopParticipants(accountIds) {
    const revoked = new Set(Array.isArray(accountIds)
      ? accountIds.filter((id) => typeof id === "string" && id.length > 0)
      : []);
    if (!revoked.size) return;
    // Co-op messages also update this key inside a storage transaction. Apply
    // revocation transactionally so a concurrent ready/objective action cannot
    // overwrite the participant removal with an older session snapshot.
    const nextSession = await this.state.storage.transaction(async (txn) => {
      const session = await txn.get(COOP_SESSION_KEY);
      if (!session || !Array.isArray(session.participants)) return null;
      const participants = session.participants.filter((item) => !revoked.has(item.accountId));
      if (participants.length === session.participants.length) return null;
      const hostRemoved = revoked.has(session.hostAccountId);
      const contributions = Object.fromEntries(
        Object.entries(session.contributions ?? {}).map(([objectiveId, accountIds]) => [
          objectiveId,
          Array.isArray(accountIds) ? accountIds.filter((accountId) => !revoked.has(accountId)) : []
        ])
      );
      const updated = {
        ...session,
        participants,
        contributions,
        state: session.state === "completed" || session.state === "cancelled"
          ? session.state
          : hostRemoved
            ? "cancelled"
            : participants.length >= 2 && participants.every((item) => item.ready)
              ? "active"
              : "waiting"
      };
      await txn.put(COOP_SESSION_KEY, updated);
      return updated;
    });
    if (nextSession) await this.broadcastCoopSession(nextSession);
  }

  async broadcastCoopSession(session) {
    const peers = this.joinedPeers("lobby");
    if (!peers.length) return;
    for (const { socket, meta } of peers) {
      await this.sendCoopSessionState(socket, meta, session);
    }
  }

  async handleCoopMessage(socket, meta, message) {
    if (meta.channel !== "lobby" || !meta.joined || !meta.publicAccountId) {
      sendJson(socket, { type: "error", code: "COOP_NOT_IN_LOBBY", message: "Join the shared lobby before using co-op activities." });
      return;
    }
    const now = Date.now();
    const result = await this.state.storage.transaction(async (txn) => {
      let session = await txn.get(COOP_SESSION_KEY);
      if (session && (!Number.isFinite(session.expiresAt) || session.expiresAt <= now)) {
        await txn.delete(COOP_SESSION_KEY);
        session = null;
      }

      if (message.type === "coop-create") {
        if (!Object.prototype.hasOwnProperty.call(COOP_OBJECTIVES, message.activityId)) {
          return { error: "INVALID_COOP_ACTIVITY", message: "Choose a supported group activity." };
        }
        if (session && ["waiting", "active"].includes(session.state)) {
          return { error: "COOP_SESSION_EXISTS", message: "This room already has an active co-op session." };
        }
        session = {
          sessionId: crypto.randomUUID(),
          roomId: meta.roomId,
          activityId: message.activityId,
          state: "waiting",
          hostAccountId: meta.publicAccountId,
          createdAt: now,
          expiresAt: now + COOP_SESSION_TTL_MS,
          participants: [{
            accountId: meta.publicAccountId,
            playerId: meta.id,
            displayName: meta.displayName,
            blockedAccountIds: meta.blockedAccountIds ?? [],
            ready: false,
            readyAt: null,
            lastObjectiveActionAt: 0,
            joinedAt: now
          }],
          contributions: Object.fromEntries(COOP_OBJECTIVES[message.activityId].map((id) => [id, []]))
        };
        await txn.put(COOP_SESSION_KEY, session);
        return { session };
      }

      if (!session || session.roomId !== meta.roomId || session.sessionId !== message.sessionId) {
        return { error: "COOP_SESSION_NOT_FOUND", message: "The co-op session is no longer available. Refresh the meetup." };
      }
      if (["cancelled", "completed"].includes(session.state)) {
        return { error: "COOP_SESSION_CLOSED", message: "This co-op session has already ended." };
      }

      const participantIndex = session.participants.findIndex((item) => item.accountId === meta.publicAccountId);
      if (message.type === "coop-join") {
        const blockedParticipant = session.participants.find((participant) => {
          if (participant.accountId === meta.publicAccountId) return false;
          const connectedPeer = this.joinedPeers("lobby")
            .find((peer) => peer.meta.publicAccountId === participant.accountId);
          return playersAreBlocked(meta, connectedPeer?.meta ?? participant);
        });
        if (blockedParticipant) {
          return { error: "COOP_PLAYER_BLOCKED", message: "A player in this activity is blocked by you or has blocked you." };
        }
        if (participantIndex >= 0) {
          session.participants[participantIndex] = {
            ...session.participants[participantIndex],
            playerId: meta.id,
            displayName: meta.displayName,
            blockedAccountIds: meta.blockedAccountIds ?? []
          };
        } else {
          if (session.participants.length >= COOP_MAX_PARTICIPANTS) {
            return { error: "COOP_SESSION_FULL", message: "This co-op activity already has eight participants." };
          }
          session.participants.push({
            accountId: meta.publicAccountId,
            playerId: meta.id,
            displayName: meta.displayName,
            blockedAccountIds: meta.blockedAccountIds ?? [],
            ready: false,
            readyAt: null,
            lastObjectiveActionAt: 0,
            joinedAt: now
          });
        }
        session.state = session.participants.length >= 2 && session.participants.every((item) => item.ready)
          ? "active"
          : "waiting";
      } else {
        if (participantIndex < 0) {
          return { error: "COOP_NOT_PARTICIPANT", message: "Join this co-op activity before changing its state." };
        }
        if (message.type === "coop-ready") {
          const ready = message.ready === true;
          session.participants[participantIndex].ready = ready;
          session.participants[participantIndex].readyAt = ready ? now : null;
          session.participants[participantIndex].lastObjectiveActionAt = 0;
          session.participants[participantIndex].playerId = meta.id;
          session.state = session.participants.length >= 2 && session.participants.every((item) => item.ready)
            ? "active"
            : "waiting";
        } else if (message.type === "coop-objective") {
          if (session.state !== "active" || !session.participants[participantIndex].ready) {
            return { error: "COOP_NOT_ACTIVE", message: "All participants must be ready before check-ins can be recorded." };
          }
          const objectiveIds = COOP_OBJECTIVES[session.activityId] ?? [];
          if (typeof message.objectiveId !== "string" || !objectiveIds.includes(message.objectiveId)) {
            return { error: "INVALID_COOP_OBJECTIVE", message: "That objective is not part of this activity." };
          }
          const contributors = Array.isArray(session.contributions?.[message.objectiveId])
            ? session.contributions[message.objectiveId]
            : [];
          if (!contributors.includes(meta.publicAccountId)) {
            const requirement = COOP_OBJECTIVE_ACTIONS[session.activityId]?.[message.objectiveId];
            const station = COOP_OBJECTIVE_STATIONS[session.activityId]?.[message.objectiveId];
            const participant = session.participants[participantIndex];
            const action = meta.lastCoopAction;
            const lastObjectiveActionAt = Number.isFinite(participant.lastObjectiveActionAt)
              ? participant.lastObjectiveActionAt : 0;
            if (!requirement || !station) {
              return { error: "COOP_OBJECTIVE_UNCONFIGURED", message: "This activity station is not configured. Choose another group activity." };
            }
            const stationDistance = Math.abs(meta.x - station.x) + Math.abs(meta.y - station.y);
            if (stationDistance > station.radius) {
              return {
                error: "COOP_STATION_REQUIRED",
                message: "Reach the marked activity station before checking in."
              };
            }
            const readyPartnerAccounts = new Set(
              session.participants
                .filter((entry) => entry.ready && entry.accountId !== meta.publicAccountId)
                .map((entry) => entry.accountId)
            );
            const nearbyPartner = this.joinedPeers("lobby").some(({ meta: peer }) =>
              peer.id !== meta.id && peer.roomId === meta.roomId &&
              peer.publicAccountId && readyPartnerAccounts.has(peer.publicAccountId) &&
              !playersAreBlocked(meta, peer) &&
              Math.abs(peer.x - meta.x) + Math.abs(peer.y - meta.y) <= 8
            );
            if (!nearbyPartner) {
              return {
                error: "COOP_PARTNER_REQUIRED",
                message: "A second unblocked participant must be within eight tiles at the activity station."
              };
            }
            const actionDistance = action && Number.isInteger(action.x) && Number.isInteger(action.y)
              ? Math.abs(action.x - station.x) + Math.abs(action.y - station.y)
              : Number.POSITIVE_INFINITY;
            if (!action || !Number.isFinite(action.at) ||
                !Number.isFinite(participant.readyAt) || action.at <= participant.readyAt ||
                action.at <= lastObjectiveActionAt || action.type !== requirement.type ||
                actionDistance > station.radius ||
                (requirement.type === "emote" && action.emote !== requirement.emote) ||
                (requirement.type === "object" &&
                  (action.objectId !== requirement.objectId || action.objectType !== requirement.objectType))) {
              return {
                error: "COOP_ACTION_REQUIRED",
                message: requirement.type === "object"
                  ? "Interact with the exact marked town object after becoming ready."
                  : requirement.type === "emote"
                    ? "Perform the required emote at the marked station after becoming ready."
                    : "Walk into the marked station after becoming ready before checking in."
              };
            }
            participant.lastObjectiveActionAt = action.at;
            contributors.push(meta.publicAccountId);
          }
          session.contributions[message.objectiveId] = contributors;
          if (objectiveIds.every((id) => (session.contributions?.[id]?.length ?? 0) >= 2)) {
            session.state = "completed";
          }
        } else if (message.type === "coop-leave") {
          const leavingHost = meta.publicAccountId === session.hostAccountId;
          session.participants.splice(participantIndex, 1);
          session.contributions = Object.fromEntries(
            Object.entries(session.contributions ?? {}).map(([objectiveId, accountIds]) => [
              objectiveId,
              Array.isArray(accountIds) ? accountIds.filter((accountId) => accountId !== meta.publicAccountId) : []
            ])
          );
          if (leavingHost) {
            session.state = "cancelled";
          } else {
            session.state = session.participants.length >= 2 && session.participants.every((item) => item.ready)
              ? "active"
              : "waiting";
          }
        } else if (message.type === "coop-cancel") {
          if (meta.publicAccountId !== session.hostAccountId) {
            return { error: "COOP_HOST_REQUIRED", message: "Only the meetup host can end this activity." };
          }
          session.state = "cancelled";
        } else {
          return { error: "UNKNOWN_COOP_ACTION", message: "Unsupported co-op action." };
        }
      }
      await txn.put(COOP_SESSION_KEY, session);
      return { session };
    });

    if (result.error) {
      sendJson(socket, { type: "error", code: result.error, message: result.message });
      return;
    }
    await this.broadcastCoopSession(result.session);
  }

  async handleLobbyMessage(socket, meta, message) {
    if (message.type === "join") {
      if (meta.joined) {
        sendJson(socket, { type: "error", code: "ALREADY_JOINED", message: "You are already in this shared lobby." });
        return;
      }
      if (message.worldId !== "astrix-multiverse-lobby") {
        sendJson(socket, { type: "error", code: "UNKNOWN_WORLD", message: "This world is not available for shared lobby presence." });
        return;
      }
      const requestedRoom = normalizeRoomId(message.roomId ?? meta.roomId);
      if (!requestedRoom || requestedRoom !== meta.roomId) {
        sendJson(socket, { type: "error", code: "ROOM_MISMATCH", message: "The lobby room does not match this connection." });
        return;
      }
      const blockedAccountIds = normalizeBlockedAccountIds(message.blockedAccountIds);
      if (!blockedAccountIds) {
        sendJson(socket, { type: "error", code: "INVALID_BLOCK_LIST", message: "Your blocked-player list is invalid. Refresh your safety settings and reconnect." });
        return;
      }
      const next = {
        ...meta,
        joined: true,
        displayName: sanitizeDisplayName(message.displayName),
        x: Number.isInteger(message.x) && message.x >= 0 && message.x < CENTRAL_LOBBY_WIDTH ? message.x : CENTRAL_LOBBY_SPAWN.x,
        y: Number.isInteger(message.y) && message.y >= 0 && message.y < CENTRAL_LOBBY_HEIGHT ? message.y : CENTRAL_LOBBY_SPAWN.y,
        blockedAccountIds
      };
      const peers = this.joinedPeers("lobby", socket);
      const maxPlayers = boundedInteger(this.env.MAX_LOBBY_SIZE, 32, 2, 32);
      if (peers.length >= maxPlayers) {
        sendJson(socket, { type: "error", code: "LOBBY_FULL", message: "This lobby room is full. Try another room code." });
        socket.close(1008, "Lobby full");
        return;
      }

      const ownerAccountId = await this.resolveLobbyOwnerAccountId(meta);
      if (await this.isLobbyPrivate() && meta.publicAccountId !== ownerAccountId) {
        const allowed = await this.consumeLobbyInvite(meta, message.invitationCode, ownerAccountId);
        if (!allowed) {
          sendJson(socket, {
            type: "error",
            code: isValidInviteCode(message.invitationCode) ? "INVITE_INVALID" : "INVITE_REQUIRED",
            message: "This lobby is private. Join with an active invitation code from the room owner."
          });
          return;
        }
      }

      next.joinedAt = Date.now();
      updateAttachment(socket, next);
      sendJson(socket, {
        type: "lobby-joined",
        worldId: "astrix-multiverse-lobby",
        roomId: meta.roomId,
        playerId: meta.id,
        accountId: next.publicAccountId ?? null,
        players: peers.filter(({ meta: peer }) => !playersAreBlocked(next, peer))
          .map(({ meta: peer }) => lobbyPlayer(peer)),
        maxPlayers
      });
      this.broadcast("lobby", { type: "player-joined", player: lobbyPlayer(next) }, socket);
      await this.sendCoopSessionState(socket, next);
      return;
    }

    if (!meta.joined) {
      sendJson(socket, { type: "error", code: "NOT_IN_LOBBY", message: "Join the lobby before sending presence updates." });
      return;
    }

    if (message.type === "move") {
      if (!Number.isInteger(message.x) || !Number.isInteger(message.y) ||
          message.x < 0 || message.x >= CENTRAL_LOBBY_WIDTH || message.y < 0 || message.y >= CENTRAL_LOBBY_HEIGHT) {
        sendJson(socket, { type: "error", code: "INVALID_POSITION", message: "Lobby position is outside the shared map." });
        return;
      }
      if (meta.x === message.x && meta.y === message.y) return;
      const coopSession = await this.state.storage.get(COOP_SESSION_KEY);
      const isCoopParticipant = coopSession &&
        !["cancelled", "completed"].includes(coopSession.state) &&
        Array.isArray(coopSession.participants) &&
        coopSession.participants.some((participant) => participant.accountId === meta.publicAccountId);
      const stepDistance = Math.max(Math.abs(meta.x - message.x), Math.abs(meta.y - message.y));
      if (isCoopParticipant && stepDistance !== 1) {
        sendJson(socket, {
          type: "error",
          code: "COOP_STEP_REQUIRED",
          message: "Move one tile at a time while participating in a shared activity."
        });
        return;
      }
      const next = {
        ...meta, x: message.x, y: message.y,
        lastCoopAction: {
          type: "move", x: message.x, y: message.y,
          at: Math.max(Date.now(), (meta.lastCoopAction?.at ?? 0) + 1)
        }
      };
      updateAttachment(socket, next);
      this.broadcast("lobby", { type: "player-moved", playerId: meta.id, accountId: meta.publicAccountId ?? null, x: next.x, y: next.y }, socket);
      return;
    }

    if (message.type === "coop-interact") {
      const session = await this.state.storage.get(COOP_SESSION_KEY);
      const participant = session?.participants?.find((item) => item.accountId === meta.publicAccountId);
      if (!session || session.state !== "active" || !participant?.ready) {
        sendJson(socket, { type: "error", code: "COOP_NOT_ACTIVE", message: "Join and ready for an active co-op activity before interacting with its objective." });
        return;
      }
      const requirements = COOP_OBJECTIVE_ACTIONS[session.activityId] ?? {};
      const match = Object.values(requirements).find((item) =>
        item.type === "object" && item.objectId === message.objectId
      );
      const station = match && Object.values(COOP_OBJECTIVE_STATIONS[session.activityId] ?? {})
        .find((item) => item.objectId === match.objectId);
      if (!match || !station || typeof message.objectId !== "string") {
        sendJson(socket, { type: "error", code: "INVALID_COOP_OBJECT", message: "That object is not an objective in this co-op activity." });
        return;
      }
      const distance = Math.abs(meta.x - station.x) + Math.abs(meta.y - station.y);
      if (distance > station.radius) {
        sendJson(socket, { type: "error", code: "COOP_OBJECT_REQUIRED", message: "Move next to the exact objective object and interact with it." });
        return;
      }
      updateAttachment(socket, {
        ...meta,
        lastCoopAction: {
          type: "object", objectId: match.objectId, objectType: match.objectType,
          x: meta.x, y: meta.y,
          at: Math.max(Date.now(), (meta.lastCoopAction?.at ?? 0) + 1)
        }
      });
      return;
    }
    if (message.type === "emote") {
      const allowed = ["wave", "heart", "dance", "cheer"];
      if (!allowed.includes(message.emote)) return;
      updateAttachment(socket, {
        ...meta,
        lastCoopAction: {
          type: "emote", emote: message.emote, x: meta.x, y: meta.y,
          at: Math.max(Date.now(), (meta.lastCoopAction?.at ?? 0) + 1)
        }
      });
      this.broadcast("lobby", { type: "player-emote", playerId: meta.id, accountId: meta.publicAccountId ?? null, emote: message.emote }, socket);
      return;
    }

    sendJson(socket, { type: "error", code: "UNKNOWN_MESSAGE", message: "Unsupported lobby message." });
  }

  handleVoiceMessage(socket, meta, message) {
    if (message.type === "join") {
      if (meta.joined) {
        sendJson(socket, { type: "error", code: "ALREADY_JOINED", message: "You are already in this voice room." });
        return;
      }
      const requestedRoom = normalizeRoomId(message.roomId ?? "");
      if (!requestedRoom || requestedRoom !== meta.roomId) {
        sendJson(socket, { type: "error", code: "ROOM_MISMATCH", message: "The voice room does not match this connection." });
        return;
      }
      const blockedAccountIds = normalizeBlockedAccountIds(message.blockedAccountIds);
      if (!blockedAccountIds) {
        sendJson(socket, { type: "error", code: "INVALID_BLOCK_LIST", message: "Your blocked-player list is invalid. Refresh your safety settings and reconnect." });
        return;
      }
      const next = { ...meta, joined: true, displayName: sanitizeDisplayName(message.displayName), blockedAccountIds };
      const peers = this.joinedPeers("voice", socket);
      const maxParticipants = boundedInteger(this.env.MAX_VOICE_SIZE, 8, 2, 8);
      if (peers.length >= maxParticipants) {
        sendJson(socket, { type: "error", code: "ROOM_FULL", message: "This voice room is full." });
        socket.close(1008, "Voice room full");
        return;
      }

      updateAttachment(socket, next);
      sendJson(socket, {
        type: "joined",
        selfId: meta.id,
        selfAccountId: next.publicAccountId ?? null,
        roomId: meta.roomId,
        displayName: next.displayName,
        maxRoomSize: maxParticipants,
        peers: peers.filter(({ meta: peer }) => !playersAreBlocked(next, peer))
          .map(({ meta: peer }) => ({ id: peer.id, accountId: peer.publicAccountId ?? null, displayName: peer.displayName }))
      });
      this.broadcast("voice", {
        type: "peer-joined",
        peer: { id: next.id, accountId: next.publicAccountId ?? null, displayName: next.displayName }
      }, socket);
      return;
    }

    if (!meta.joined) {
      sendJson(socket, { type: "error", code: "NOT_IN_VOICE_ROOM", message: "Join a voice room before signaling peers." });
      return;
    }

    if (message.type === "signal") {
      if (typeof message.to !== "string" || !safeSignal(message.signalType, message.data)) {
        sendJson(socket, { type: "error", code: "INVALID_SIGNAL", message: "Invalid peer signaling payload." });
        return;
      }
      const target = this.joinedPeers("voice").find(({ meta: peer }) => peer.id === message.to);
      if (!target || target.meta.id === meta.id) {
        sendJson(socket, { type: "error", code: "PEER_NOT_FOUND", message: "The other player is no longer in this voice room." });
        return;
      }
      if (playersAreBlocked(meta, target.meta)) {
        sendJson(socket, { type: "error", code: "PLAYER_BLOCKED", message: "Voice signaling is disabled for a player in your block list." });
        return;
      }
      sendJson(target.socket, {
        type: "signal",
        from: meta.id,
        fromAccountId: meta.publicAccountId ?? null,
        fromName: meta.displayName,
        signalType: message.signalType,
        data: message.data
      });
      return;
    }

    sendJson(socket, { type: "error", code: "UNKNOWN_MESSAGE", message: "Unsupported signaling message." });
  }

  async removeConnection(socket, meta, preserveCoopParticipantsForReconnect = false) {
    if (!meta?.joined) return;
    if (meta.channel === "lobby") {
      this.broadcast("lobby", { type: "player-left", playerId: meta.id, accountId: meta.publicAccountId ?? null }, socket);
    } else if (meta.channel === "voice") {
      this.broadcast("voice", { type: "peer-left", peerId: meta.id, accountId: meta.publicAccountId ?? null }, socket);
    }
    updateAttachment(socket, { ...meta, joined: false });
    // Co-op tracks accounts, while lobby presence tracks sockets. Only remove
    // the participant after their final joined lobby connection has left.
    if (meta.channel === "lobby" && meta.publicAccountId) {
      const stillConnected = this.joinedPeers("lobby").some(
        (peer) => peer.meta.publicAccountId === meta.publicAccountId
      );
      if (!stillConnected) {
        // A socket close/error is not an explicit co-op leave. Preserve every
        // participant's account-bound readiness and contributions so a guest
        // can rejoin the same active session after a transient network loss or
        // Durable Object restart. Explicit Lobby leave, invite revocation and
        // authentication expiry still remove participants through their own paths.
        if (!preserveCoopParticipantsForReconnect) {
          await this.removeCoopParticipants([meta.publicAccountId]);
        }
      }
    }
  }
}
