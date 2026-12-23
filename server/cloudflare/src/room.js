import { verifyManagedAuthToken } from "./auth.js";
import { createPublicPlayerAccountId } from "./public-player-id.js";

const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_BUFFERED_BYTES = 256 * 1024;
const RATE_WINDOW_MS = 10_000;
const MAX_MESSAGES_PER_WINDOW = 150;
const AUTHENTICATION_TIMEOUT_MS = 10_000;
const OPEN = 1;
const PUBLIC_ACCOUNT_ID_PATTERN = /^pw_[0-9a-f]{32}$/;
const MAX_BLOCKED_ACCOUNT_IDS = 500;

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
      x: 24,
      y: 18,
      messageWindowStarted: Date.now(),
      messageCount: 0
    });
    this.state.acceptWebSocket(server);
    await this.scheduleAuthenticationDeadline();
    return new Response(null, { status: 101, webSocket: client });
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
      return;
    }

    if (message.type === "leave") {
      this.removeConnection(socket, meta);
      sendJson(socket, { type: "left" });
      return;
    }

    if (meta.channel === "lobby") this.handleLobbyMessage(socket, meta, message);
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
        if (meta.joined) this.removeConnection(socket, meta);
        socket.close(1008, "Authentication expired");
      }
    }
    await this.scheduleAuthenticationDeadline();
  }

  async webSocketClose(socket) {
    const meta = attachment(socket);
    if (meta?.joined) this.removeConnection(socket, meta);
    await this.scheduleAuthenticationDeadline();
  }

  async webSocketError(socket) {
    const meta = attachment(socket);
    if (meta?.joined) this.removeConnection(socket, meta);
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

  handleLobbyMessage(socket, meta, message) {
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
        x: Number.isInteger(message.x) && message.x >= 0 && message.x < 48 ? message.x : 24,
        y: Number.isInteger(message.y) && message.y >= 0 && message.y < 36 ? message.y : 18,
        blockedAccountIds
      };
      const peers = this.joinedPeers("lobby", socket);
      const maxPlayers = boundedInteger(this.env.MAX_LOBBY_SIZE, 32, 2, 32);
      if (peers.length >= maxPlayers) {
        sendJson(socket, { type: "error", code: "LOBBY_FULL", message: "This lobby room is full. Try another room code." });
        socket.close(1008, "Lobby full");
        return;
      }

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
      return;
    }

    if (!meta.joined) {
      sendJson(socket, { type: "error", code: "NOT_IN_LOBBY", message: "Join the lobby before sending presence updates." });
      return;
    }

    if (message.type === "move") {
      if (!Number.isInteger(message.x) || !Number.isInteger(message.y) ||
          message.x < 0 || message.x >= 48 || message.y < 0 || message.y >= 36) {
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

  removeConnection(socket, meta) {
    if (!meta?.joined) return;
    if (meta.channel === "lobby") {
      this.broadcast("lobby", { type: "player-left", playerId: meta.id, accountId: meta.publicAccountId ?? null }, socket);
    } else if (meta.channel === "voice") {
      this.broadcast("voice", { type: "peer-left", peerId: meta.id, accountId: meta.publicAccountId ?? null }, socket);
    }
    updateAttachment(socket, { ...meta, joined: false });
  }
}
