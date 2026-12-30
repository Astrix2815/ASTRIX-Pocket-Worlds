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
const COOP_SESSION_KEY = "lobby:coop-session";
const COOP_SESSION_TTL_MS = 6 * 60 * 60 * 1000;
const COOP_MAX_PARTICIPANTS = 8;
const COOP_ACTIVITY_IDS = new Set([
  "festival-parade", "garden-tending", "photo-expedition",
  "scavenger-relay", "arcade-party", "community-cleanup"
]);
const COOP_REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;
const INVITE_CODE_PATTERN = /^[0-9a-f]{64}$/;
const MAX_ROOM_INVITES = 20;
const DEFAULT_INVITE_TTL_SECONDS = 24 * 60 * 60;
const DEFAULT_INVITE_USES = 5;
const MAX_INVITE_USES = 32;

function normalizeBlockedAccountIds(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_BLOCKED_ACCOUNT_IDS ||
      !value.every((item) => typeof item === "string" && PUBLIC_ACCOUNT_ID_PATTERN.test(item))) {
    return null;
  }
  return [...new Set(value)];
}

function playersAreBlocked(left, right) {
  if (!left?.publicAccountId || !right?.publicAccountId) return false;
  return (Array.isArray(left.blockedAccountIds) && left.blockedAccountIds.includes(right.publicAccountId)) ||
    (Array.isArray(right.blockedAccountIds) && right.blockedAccountIds.includes(left.publicAccountId));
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
      ? boundedInteger(this.env.MAX_LOBBY_CONNECTIONS, 64, 32, 64)
      : boundedInteger(this.env.MAX_VOICE_CONNECTIONS, 16, 8, 16);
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
      await txn.delete(COOP_SESSION_KEY);
      return true;
    });
    if (!changed) {
      sendJson(socket, { type: "error", code: "ROOM_OWNER_REQUIRED", message: "Only the room owner can change this lobby's privacy." });
      return;
    }
    this.broadcastCoopSession(null);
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
      if (meta.channel === "lobby") {
        const coopSession = await this.getCoopSession();
        if (coopSession) this.broadcastCoopSession(coopSession);
      }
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
      if (meta.channel === "lobby") await this.removeCoopParticipants([meta.publicAccountId]);
      sendJson(socket, { type: "left" });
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

    const coopSession = await storage.get(COOP_SESSION_KEY);
    if (Number.isFinite(coopSession?.expiresAt) && coopSession.expiresAt > Date.now()) {
      deadlines.push(coopSession.expiresAt);
    }
    if (deadlines.length === 0) {
      await storage.deleteAlarm?.();
      return;
    }
    await storage.setAlarm(Math.min(...deadlines));
  }

  async alarm() {
    const now = Date.now();
    await this.expireCoopSession(now);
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
    if (meta?.joined) await this.removeConnection(socket, meta);
    await this.scheduleAuthenticationDeadline();
  }

  async webSocketError(socket) {
    const meta = attachment(socket);
    if (meta?.joined) await this.removeConnection(socket, meta);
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

  async getCoopSession(now = Date.now()) {
    const session = await this.state.storage.get(COOP_SESSION_KEY);
    if (!session || typeof session !== "object" || Array.isArray(session)) return null;
    if (!Number.isFinite(session.expiresAt) || session.expiresAt <= now) {
      await this.state.storage.delete(COOP_SESSION_KEY);
      return null;
    }
    return session;
  }

  buildCoopSessionSnapshot(session, viewerMeta) {
    if (!session) return null;
    const activePeers = this.joinedPeers("lobby");
    const participants = [];
    for (const participant of session.participants) {
      if (viewerMeta?.blockedAccountIds?.includes(participant.accountId)) continue;
      const peer = activePeers.find(({ meta }) => meta.publicAccountId === participant.accountId);
      if (peer && playersAreBlocked(viewerMeta, peer.meta)) continue;
      participants.push({
        playerId: String(participant.playerId).slice(0, 64),
        displayName: sanitizeDisplayName(participant.displayName),
        checkedIn: Boolean(participant.checkedInAt),
        connected: Boolean(peer)
      });
    }
    const visibleHost = participants.find((participant) =>
      participant.playerId === session.participants.find((item) => item.accountId === session.hostAccountId)?.playerId
    );
    return {
      sessionId: session.sessionId,
      activityId: session.activityId,
      state: session.state,
      version: session.version,
      hostPlayerId: visibleHost?.playerId ?? null,
      participants,
      // Counts and completion flags are viewer-scoped so blocked members' presence
      // and check-in state are not disclosed through aggregate fields.
      participantCount: participants.length,
      minPlayers: 2,
      maxPlayers: COOP_MAX_PARTICIPANTS,
      allCheckedIn: participants.length === session.participants.length &&
        participants.length >= 2 &&
        participants.every((participant) => Boolean(participant.checkedIn)),
      createdAt: session.createdAt,
      startedAt: session.startedAt,
      completedAt: session.completedAt,
      expiresAt: session.expiresAt
    };
  }

  sendCoopSessionState(socket, meta, session) {
    sendJson(socket, {
      type: "coop-session-state",
      session: this.buildCoopSessionSnapshot(session, meta)
    });
  }

  broadcastCoopSession(session, exceptSocket = null) {
    for (const { socket, meta } of this.joinedPeers("lobby", exceptSocket)) {
      sendJson(socket, {
        type: "coop-session-state",
        session: this.buildCoopSessionSnapshot(session, meta)
      });
    }
  }

  sendCoopActionResult(socket, requestId, ok, session, meta, code = null) {
    sendJson(socket, {
      type: "coop-action-result",
      requestId,
      ok,
      code,
      session: this.buildCoopSessionSnapshot(session, meta)
    });
  }

  async syncCoopParticipant(socket, meta) {
    const session = await this.getCoopSession();
    if (!session || !(await this.isLobbyPrivate())) {
      this.sendCoopSessionState(socket, meta, null);
      return;
    }

    const outcome = await this.state.storage.transaction(async (txn) => {
      const current = await txn.get(COOP_SESSION_KEY);
      if (!current || current.expiresAt <= Date.now()) {
        await txn.delete(COOP_SESSION_KEY);
        return { session: null, enrolled: false };
      }
      const index = current.participants.findIndex((participant) =>
        participant.accountId === meta.publicAccountId
      );
      if (index >= 0) {
        current.participants[index] = {
          ...current.participants[index],
          playerId: meta.id,
          displayName: sanitizeDisplayName(meta.displayName)
        };
        current.version += 1;
        current.updatedAt = Date.now();
        await txn.put(COOP_SESSION_KEY, current);
        return { session: current, enrolled: true };
      }
      if (current.state !== "recruiting" || current.participants.length >= COOP_MAX_PARTICIPANTS) {
        return { session: current, enrolled: false };
      }
      current.participants.push({
        accountId: meta.publicAccountId,
        playerId: meta.id,
        displayName: sanitizeDisplayName(meta.displayName),
        joinedAt: Date.now(),
        checkedInAt: null,
        lastCheckInRequestId: null
      });
      current.version += 1;
      current.updatedAt = Date.now();
      await txn.put(COOP_SESSION_KEY, current);
      return { session: current, enrolled: true };
    });

    if (!outcome.enrolled) {
      sendJson(socket, {
        type: "coop-session-unavailable",
        code: outcome.session ? "COOP_SESSION_FULL_OR_STARTED" : "COOP_SESSION_EXPIRED"
      });
      this.sendCoopSessionState(socket, meta, null);
      return;
    }
    this.sendCoopSessionState(socket, meta, outcome.session);
    this.broadcastCoopSession(outcome.session, socket);
  }

  async createCoopSession(socket, meta, message) {
    const requestId = message.requestId;
    const reject = (code) => this.sendCoopActionResult(socket, requestId, false, null, meta, code);
    if (!COOP_REQUEST_ID_PATTERN.test(String(requestId ?? ""))) {
      reject("INVALID_REQUEST_ID");
      return;
    }
    if (!COOP_ACTIVITY_IDS.has(message.activityId)) {
      reject("INVALID_ACTIVITY");
      return;
    }
    const ownerAccountId = await this.resolveLobbyOwnerAccountId(meta);
    if (!ownerAccountId || ownerAccountId !== meta.publicAccountId) {
      reject("ROOM_OWNER_REQUIRED");
      return;
    }
    if (!(await this.isLobbyPrivate())) {
      reject("PRIVATE_ROOM_REQUIRED");
      return;
    }

    const now = Date.now();
    const created = await this.state.storage.transaction(async (txn) => {
      const existing = await txn.get(COOP_SESSION_KEY);
      if (existing && existing.expiresAt > now &&
          existing.state !== "completed" && existing.state !== "cancelled") {
        return { status: existing.creationRequestId === requestId ? "created" : "exists", session: existing };
      }
      const session = {
        sessionId: crypto.randomUUID(),
        creationRequestId: requestId,
        activityId: message.activityId,
        roomId: meta.roomId,
        hostAccountId: meta.publicAccountId,
        state: "recruiting",
        version: 1,
        createdAt: now,
        updatedAt: now,
        startedAt: null,
        completedAt: null,
        expiresAt: now + COOP_SESSION_TTL_MS,
        participants: [{
          accountId: meta.publicAccountId,
          playerId: meta.id,
          displayName: sanitizeDisplayName(meta.displayName),
          joinedAt: now,
          checkedInAt: null,
          lastCheckInRequestId: null
        }]
      };
      await txn.put(COOP_SESSION_KEY, session);
      return { status: "created", session };
    });
    if (created.status !== "created") {
      this.sendCoopActionResult(socket, requestId, false, created.session, meta, "SESSION_ALREADY_EXISTS");
      return;
    }
    // Reuse the private room's already-authorized members when a host starts
    // another activity without asking everyone to leave and rejoin the room.
    for (const peer of this.joinedPeers("lobby")) {
      if (peer.meta.publicAccountId === meta.publicAccountId) continue;
      await this.syncCoopParticipant(peer.socket, peer.meta);
    }
    const finalSession = await this.getCoopSession() ?? created.session;
    await this.scheduleAuthenticationDeadline();
    this.broadcastCoopSession(finalSession);
    this.sendCoopActionResult(socket, requestId, true, finalSession, meta);
  }

  async startCoopSession(socket, meta, message) {
    const requestId = message.requestId;
    if (!COOP_REQUEST_ID_PATTERN.test(String(requestId ?? ""))) {
      this.sendCoopActionResult(socket, requestId, false, null, meta, "INVALID_REQUEST_ID");
      return;
    }
    const session = await this.getCoopSession();
    if (!session) {
      this.sendCoopActionResult(socket, requestId, false, null, meta, "SESSION_NOT_FOUND");
      return;
    }
    const isHost = meta.publicAccountId === session.hostAccountId &&
      meta.publicAccountId === await this.resolveLobbyOwnerAccountId(meta);
    if (!isHost) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "HOST_ONLY");
      return;
    }
    if (session.state === "active" && session.lastStartRequestId === requestId) {
      this.sendCoopActionResult(socket, requestId, true, session, meta);
      return;
    }
    if (Number.isInteger(message.expectedVersion) && message.expectedVersion !== session.version) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "STALE_VERSION");
      return;
    }
    const connectedAccounts = new Set(this.joinedPeers("lobby").map(({ meta: peer }) => peer.publicAccountId));
    connectedAccounts.add(meta.publicAccountId);
    const connectedCount = session.participants.filter((participant) =>
      connectedAccounts.has(participant.accountId)
    ).length;
    if (session.state !== "recruiting" || session.participants.length < 2 ||
        session.participants.length > COOP_MAX_PARTICIPANTS || connectedCount < 2) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "GROUP_NOT_READY");
      return;
    }
    const updated = await this.state.storage.transaction(async (txn) => {
      const current = await txn.get(COOP_SESSION_KEY);
      if (!current || current.sessionId !== session.sessionId || current.state !== "recruiting") return null;
      current.state = "active";
      current.startedAt = Date.now();
      current.updatedAt = current.startedAt;
      current.lastStartRequestId = requestId;
      current.version += 1;
      await txn.put(COOP_SESSION_KEY, current);
      return current;
    });
    if (!updated) {
      this.sendCoopActionResult(socket, requestId, false, await this.getCoopSession(), meta, "SESSION_CHANGED");
      return;
    }
    this.broadcastCoopSession(updated);
    this.sendCoopActionResult(socket, requestId, true, updated, meta);
  }

  async checkInCoopSession(socket, meta, message) {
    const requestId = message.requestId;
    if (!COOP_REQUEST_ID_PATTERN.test(String(requestId ?? ""))) {
      this.sendCoopActionResult(socket, requestId, false, null, meta, "INVALID_REQUEST_ID");
      return;
    }
    const session = await this.getCoopSession();
    if (!session || session.state !== "active") {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "SESSION_NOT_ACTIVE");
      return;
    }
    const updated = await this.state.storage.transaction(async (txn) => {
      const current = await txn.get(COOP_SESSION_KEY);
      if (!current || current.sessionId !== session.sessionId || current.state !== "active") return null;
      const participant = current.participants.find((item) => item.accountId === meta.publicAccountId);
      if (!participant) return false;
      if (!participant.checkedInAt) {
        participant.checkedInAt = Date.now();
        participant.lastCheckInRequestId = requestId;
        current.version += 1;
        current.updatedAt = participant.checkedInAt;
        await txn.put(COOP_SESSION_KEY, current);
      } else if (participant.lastCheckInRequestId !== requestId) {
        participant.lastCheckInRequestId = requestId;
        await txn.put(COOP_SESSION_KEY, current);
      }
      return current;
    });
    if (updated === false) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "NOT_A_PARTICIPANT");
      return;
    }
    if (!updated) {
      this.sendCoopActionResult(socket, requestId, false, await this.getCoopSession(), meta, "SESSION_CHANGED");
      return;
    }
    this.broadcastCoopSession(updated);
    this.sendCoopActionResult(socket, requestId, true, updated, meta);
  }

  async finishCoopSession(socket, meta, message) {
    const requestId = message.requestId;
    if (!COOP_REQUEST_ID_PATTERN.test(String(requestId ?? ""))) {
      this.sendCoopActionResult(socket, requestId, false, null, meta, "INVALID_REQUEST_ID");
      return;
    }
    const session = await this.getCoopSession();
    if (!session) {
      this.sendCoopActionResult(socket, requestId, false, null, meta, "SESSION_NOT_FOUND");
      return;
    }
    const isHost = meta.publicAccountId === session.hostAccountId &&
      meta.publicAccountId === await this.resolveLobbyOwnerAccountId(meta);
    if (!isHost) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "HOST_ONLY");
      return;
    }
    if (session.state === "completed" && session.lastFinishRequestId === requestId) {
      this.sendCoopActionResult(socket, requestId, true, session, meta);
      return;
    }
    if (Number.isInteger(message.expectedVersion) && message.expectedVersion !== session.version) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "STALE_VERSION");
      return;
    }
    if (session.state !== "active" || session.participants.length < 2 ||
        !session.participants.every((participant) => Boolean(participant.checkedInAt))) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "CHECK_INS_INCOMPLETE");
      return;
    }
    const updated = await this.state.storage.transaction(async (txn) => {
      const current = await txn.get(COOP_SESSION_KEY);
      if (!current || current.sessionId !== session.sessionId || current.state !== "active" ||
          !current.participants.every((participant) => Boolean(participant.checkedInAt))) return null;
      current.state = "completed";
      current.completedAt = Date.now();
      current.updatedAt = current.completedAt;
      current.lastFinishRequestId = requestId;
      current.version += 1;
      await txn.put(COOP_SESSION_KEY, current);
      return current;
    });
    if (!updated) {
      this.sendCoopActionResult(socket, requestId, false, await this.getCoopSession(), meta, "SESSION_CHANGED");
      return;
    }
    this.broadcastCoopSession(updated);
    this.sendCoopActionResult(socket, requestId, true, updated, meta);
  }

  async cancelCoopSession(socket, meta, message) {
    const requestId = message.requestId;
    if (!COOP_REQUEST_ID_PATTERN.test(String(requestId ?? ""))) {
      this.sendCoopActionResult(socket, requestId, false, null, meta, "INVALID_REQUEST_ID");
      return;
    }
    const session = await this.getCoopSession();
    if (!session) {
      this.sendCoopActionResult(socket, requestId, false, null, meta, "SESSION_NOT_FOUND");
      return;
    }
    const isHost = meta.publicAccountId === session.hostAccountId &&
      meta.publicAccountId === await this.resolveLobbyOwnerAccountId(meta);
    if (!isHost) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "HOST_ONLY");
      return;
    }
    if (session.state === "cancelled" && session.lastCancelRequestId === requestId) {
      this.sendCoopActionResult(socket, requestId, true, session, meta);
      return;
    }
    if (Number.isInteger(message.expectedVersion) && message.expectedVersion !== session.version) {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "STALE_VERSION");
      return;
    }
    if (session.state === "completed" || session.state === "cancelled") {
      this.sendCoopActionResult(socket, requestId, false, session, meta, "SESSION_CLOSED");
      return;
    }
    const updated = await this.state.storage.transaction(async (txn) => {
      const current = await txn.get(COOP_SESSION_KEY);
      if (!current || current.sessionId !== session.sessionId) return null;
      current.state = "cancelled";
      current.updatedAt = Date.now();
      current.lastCancelRequestId = requestId;
      current.version += 1;
      await txn.put(COOP_SESSION_KEY, current);
      return current;
    });
    if (!updated) {
      this.sendCoopActionResult(socket, requestId, false, await this.getCoopSession(), meta, "SESSION_CHANGED");
      return;
    }
    this.broadcastCoopSession(updated);
    this.sendCoopActionResult(socket, requestId, true, updated, meta);
  }

  async removeCoopParticipants(accountIds) {
    const removing = new Set(accountIds.filter((value) =>
      typeof value === "string" && PUBLIC_ACCOUNT_ID_PATTERN.test(value)
    ));
    if (!removing.size) return;
    const updated = await this.state.storage.transaction(async (txn) => {
      const current = await txn.get(COOP_SESSION_KEY);
      if (!current) return null;
      const nextParticipants = current.participants.filter((participant) => !removing.has(participant.accountId));
      if (nextParticipants.length === current.participants.length) return current;
      if (removing.has(current.hostAccountId)) {
        current.state = "cancelled";
        current.updatedAt = Date.now();
        current.version += 1;
        await txn.put(COOP_SESSION_KEY, current);
        return current;
      }
      current.participants = nextParticipants;
      if (current.state === "active" && current.participants.length < 2) {
        current.state = "recruiting";
        current.startedAt = null;
        for (const participant of current.participants) {
          participant.checkedInAt = null;
          participant.lastCheckInRequestId = null;
        }
      }
      current.updatedAt = Date.now();
      current.version += 1;
      await txn.put(COOP_SESSION_KEY, current);
      return current;
    });
    if (updated) this.broadcastCoopSession(updated);
  }
  async expireCoopSession(now = Date.now()) {
    const session = await this.state.storage.get(COOP_SESSION_KEY);
    if (!session || !Number.isFinite(session.expiresAt) || session.expiresAt > now) return false;
    await this.state.storage.delete(COOP_SESSION_KEY);
    this.broadcastCoopSession(null);
    return true;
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
      await this.syncCoopParticipant(socket, next);
      return;
    }

    if (!meta.joined) {
      sendJson(socket, { type: "error", code: "NOT_IN_LOBBY", message: "Join the lobby before sending presence updates." });
      return;
    }

    if (message.type === "create-coop-session") {
      await this.createCoopSession(socket, meta, message);
      return;
    }
    if (message.type === "start-coop-session") {
      await this.startCoopSession(socket, meta, message);
      return;
    }
    if (message.type === "check-in-coop-session") {
      await this.checkInCoopSession(socket, meta, message);
      return;
    }
    if (message.type === "finish-coop-session") {
      await this.finishCoopSession(socket, meta, message);
      return;
    }
    if (message.type === "cancel-coop-session") {
      await this.cancelCoopSession(socket, meta, message);
      return;
    }

    if (message.type === "move") {
      if (!Number.isInteger(message.x) || !Number.isInteger(message.y) ||
          message.x < 0 || message.x >= CENTRAL_LOBBY_WIDTH || message.y < 0 || message.y >= CENTRAL_LOBBY_HEIGHT) {
        sendJson(socket, { type: "error", code: "INVALID_POSITION", message: "Lobby position is outside the shared map." });
        return;
      }
      if (meta.x === message.x && meta.y === message.y) return;
      const next = { ...meta, x: message.x, y: message.y };
      updateAttachment(socket, next);
      this.broadcast("lobby", { type: "player-moved", playerId: meta.id, accountId: meta.publicAccountId ?? null, x: next.x, y: next.y }, socket);
      return;
    }

    if (message.type === "emote") {
      const allowed = ["wave", "heart", "dance", "cheer"];
      if (!allowed.includes(message.emote)) return;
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

  async removeConnection(socket, meta) {
    if (!meta?.joined) return;
    if (meta.channel === "lobby") {
      this.broadcast("lobby", { type: "player-left", playerId: meta.id, accountId: meta.publicAccountId ?? null }, socket);
    } else if (meta.channel === "voice") {
      this.broadcast("voice", { type: "peer-left", peerId: meta.id, accountId: meta.publicAccountId ?? null }, socket);
    }
    updateAttachment(socket, { ...meta, joined: false });
    if (meta.channel === "lobby") {
      const session = await this.getCoopSession();
      if (session?.participants.some((participant) => participant.accountId === meta.publicAccountId)) {
        this.broadcastCoopSession(session, socket);
      }
    }
  }
}
