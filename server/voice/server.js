import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

export const VOICE_PATH = '/voice';
export const DEFAULT_MAX_ROOM_SIZE = 8;
export const DEFAULT_MAX_LOBBY_SIZE = 32;
export const LOBBY_WORLD_ID = 'astrix-multiverse-lobby';
export const DEFAULT_LOBBY_ROOM_ID = 'central-atrium';
export const CENTRAL_LOBBY_WIDTH = 120;
export const CENTRAL_LOBBY_HEIGHT = 120;
export const CENTRAL_LOBBY_SPAWN = Object.freeze({ x: 65, y: 65 });
const MAX_PAYLOAD_BYTES = 16 * 1024;
const RATE_WINDOW_MS = 10_000;
const MAX_MESSAGES_PER_WINDOW = 150;

export function normalizeRoomId(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{2,31}$/.test(normalized) ? normalized : null;
}

export function sanitizeDisplayName(value) {
  if (typeof value !== 'string') return 'Wanderer';
  const cleaned = value.normalize('NFKC').replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ').trim().slice(0, 24);
  return cleaned || 'Wanderer';
}

function sendJson(socket, value) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(value));
}

function rejectUpgrade(socket, status, message) {
  socket.write('HTTP/1.1 ' + status + '\r\nConnection: close\r\nContent-Type: text/plain\r\n\r\n' + message);
  socket.destroy();
}

function safeSignal(signalType, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (signalType === 'offer' || signalType === 'answer') {
    return data.type === signalType && typeof data.sdp === 'string' && data.sdp.length > 0 && data.sdp.length <= 12_000;
  }
  if (signalType === 'ice') {
    return typeof data.candidate === 'string' && data.candidate.length <= 4_096 &&
      (data.sdpMid === null || data.sdpMid === undefined || typeof data.sdpMid === 'string') &&
      (data.sdpMLineIndex === null || data.sdpMLineIndex === undefined || Number.isInteger(data.sdpMLineIndex));
  }
  return false;
}

export function createVoiceServer(options = {}) {
  const allowedOrigins = new Set(options.allowedOrigins ?? (process.env.VOICE_ALLOWED_ORIGINS ?? '')
    .split(',').map((value) => value.trim()).filter(Boolean));
  const requestedRoomSize = Number(options.maxRoomSize ?? process.env.VOICE_MAX_ROOM_SIZE ?? DEFAULT_MAX_ROOM_SIZE);
  const maxRoomSize = Number.isFinite(requestedRoomSize)
    ? Math.max(2, Math.min(8, Math.trunc(requestedRoomSize)))
    : DEFAULT_MAX_ROOM_SIZE;
  const requestedLobbySize = Number(options.maxLobbySize ?? process.env.VOICE_MAX_LOBBY_SIZE ?? DEFAULT_MAX_LOBBY_SIZE);
  const maxLobbySize = Number.isFinite(requestedLobbySize)
    ? Math.max(2, Math.min(32, Math.trunc(requestedLobbySize)))
    : DEFAULT_MAX_LOBBY_SIZE;
  const rooms = new Map();
  const lobbyRooms = new Map();

  const httpServer = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname === '/health') {
      const roomCount = rooms.size;
      const participantCount = [...rooms.values()].reduce((total, room) => total + room.size, 0);
      const lobbyRoomCount = lobbyRooms.size;
      const lobbyPlayerCount = [...lobbyRooms.values()].reduce((total, room) => total + room.size, 0);
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      response.end(JSON.stringify({ ok: true, service: 'astrix-pocket-worlds-realtime', roomCount, participantCount, lobbyRoomCount, lobbyPlayerCount }));
      return;
    }
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  });

  const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES, perMessageDeflate: false });

  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname !== VOICE_PATH && url.pathname !== '/lobby') return rejectUpgrade(socket, '404 Not Found', 'Not found');
    const origin = request.headers.origin ?? '';
    const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const isDevelopment = process.env.NODE_ENV !== 'production';
    if (allowedOrigins.size > 0 ? !allowedOrigins.has(origin) : !(isDevelopment && localOrigin)) {
      return rejectUpgrade(socket, '403 Forbidden', 'Origin not allowed');
    }
    webSocketServer.handleUpgrade(request, socket, head, (client) => {
      webSocketServer.emit('connection', client, request);
    });
  });

  function removeLobbyClient(client) {
    if (!client.lobbyRoomId) return;
    const room = lobbyRooms.get(client.lobbyRoomId);
    if (!room) {
      client.lobbyRoomId = null;
      return;
    }
    room.delete(client.id);
    for (const peer of room.values()) sendJson(peer.socket, { type: 'player-left', playerId: client.id });
    if (room.size === 0) lobbyRooms.delete(client.lobbyRoomId);
    client.lobbyRoomId = null;
  }

  function removeClient(client) {
    if (!client.roomId) return;
    const room = rooms.get(client.roomId);
    if (!room) {
      client.roomId = null;
      return;
    }
    room.delete(client.id);
    for (const peer of room.values()) sendJson(peer.socket, {
      type: 'peer-left',
      peerId: client.id
    });
    if (room.size === 0) rooms.delete(client.roomId);
    client.roomId = null;
  }

  webSocketServer.on('connection', (socket, request) => {
    const channel = new URL(request.url ?? '/', 'http://localhost').pathname;
    const client = {
      id: randomUUID(),
      displayName: 'Wanderer',
      roomId: null,
      lobbyRoomId: null,
      x: CENTRAL_LOBBY_SPAWN.x,
      y: CENTRAL_LOBBY_SPAWN.y,
      messageWindowStarted: Date.now(),
      messageCount: 0,
      socket
    };

    socket.on('message', (raw) => {
      const now = Date.now();
      if (now - client.messageWindowStarted >= RATE_WINDOW_MS) {
        client.messageWindowStarted = now;
        client.messageCount = 0;
      }
      client.messageCount += 1;
      if (client.messageCount > MAX_MESSAGES_PER_WINDOW) {
        sendJson(socket, { type: 'error', code: 'RATE_LIMITED', message: 'Too many signaling messages. Please slow down.' });
        socket.close(1008, 'Rate limited');
        return;
      }

      let message;
      try { message = JSON.parse(raw.toString()); }
      catch {
        sendJson(socket, { type: 'error', code: 'INVALID_JSON', message: 'Invalid signaling message.' });
        return;
      }

      if (!message || typeof message !== 'object' || Array.isArray(message)) return;

      if (channel === '/lobby') {
        if (message.type === 'join') {
          if (client.lobbyRoomId) {
            sendJson(socket, { type: 'error', code: 'ALREADY_JOINED', message: 'You are already in a shared lobby.' });
            return;
          }
          if (message.worldId !== LOBBY_WORLD_ID) {
            sendJson(socket, { type: 'error', code: 'UNKNOWN_WORLD', message: 'This world is not available for shared lobby presence.' });
            return;
          }
          const lobbyRoomId = normalizeRoomId(message.roomId ?? DEFAULT_LOBBY_ROOM_ID);
          if (!lobbyRoomId) {
            sendJson(socket, { type: 'error', code: 'INVALID_ROOM', message: 'Lobby room codes must be 3–32 letters, numbers, dashes or underscores.' });
            return;
          }
          const room = lobbyRooms.get(lobbyRoomId) ?? new Map();
          if (room.size >= maxLobbySize) {
            sendJson(socket, { type: 'error', code: 'LOBBY_FULL', message: 'This lobby room is full. Try another room code.' });
            return;
          }
          client.lobbyRoomId = lobbyRoomId;
          client.displayName = sanitizeDisplayName(message.displayName);
          client.x = Number.isInteger(message.x) && message.x >= 0 && message.x < CENTRAL_LOBBY_WIDTH ? message.x : CENTRAL_LOBBY_SPAWN.x;
          client.y = Number.isInteger(message.y) && message.y >= 0 && message.y < CENTRAL_LOBBY_HEIGHT ? message.y : CENTRAL_LOBBY_SPAWN.y;
          const existingPlayers = [...room.values()].map((player) => ({
            id: player.id, displayName: player.displayName, x: player.x, y: player.y
          }));
          room.set(client.id, client);
          lobbyRooms.set(lobbyRoomId, room);
          sendJson(socket, {
            type: 'lobby-joined', worldId: LOBBY_WORLD_ID, roomId: lobbyRoomId, playerId: client.id,
            players: existingPlayers, maxPlayers: maxLobbySize
          });
          for (const peer of room.values()) {
            if (peer.id === client.id) continue;
            sendJson(peer.socket, { type: 'player-joined', player: {
              id: client.id, displayName: client.displayName, x: client.x, y: client.y
            }});
          }
          return;
        }
        if (message.type === 'move') {
          if (!client.lobbyRoomId || !Number.isInteger(message.x) || !Number.isInteger(message.y) ||
              message.x < 0 || message.x >= CENTRAL_LOBBY_WIDTH || message.y < 0 || message.y >= CENTRAL_LOBBY_HEIGHT) {
            sendJson(socket, { type: 'error', code: 'INVALID_POSITION', message: 'Lobby position is outside the shared map.' });
            return;
          }
          client.x = message.x;
          client.y = message.y;
          const room = lobbyRooms.get(client.lobbyRoomId);
          for (const peer of room?.values() ?? []) {
            if (peer.id !== client.id) sendJson(peer.socket, {
              type: 'player-moved', playerId: client.id, x: client.x, y: client.y
            });
          }
          return;
        }
        if (message.type === 'emote') {
          const allowed = ['wave', 'heart', 'dance', 'cheer'];
          if (!client.lobbyRoomId || !allowed.includes(message.emote)) return;
          const room = lobbyRooms.get(client.lobbyRoomId);
          for (const peer of room?.values() ?? []) {
            if (peer.id !== client.id) sendJson(peer.socket, {
              type: 'player-emote', playerId: client.id, emote: message.emote
            });
          }
          return;
        }
        if (message.type === 'leave') {
          removeLobbyClient(client);
          sendJson(socket, { type: 'left' });
          return;
        }
        sendJson(socket, { type: 'error', code: 'UNKNOWN_MESSAGE', message: 'Unsupported lobby message.' });
        return;
      }

      if (message.type === 'join') {
        if (client.roomId) {
          sendJson(socket, { type: 'error', code: 'ALREADY_JOINED', message: 'Leave the current voice room before joining another.' });
          return;
        }
        const roomId = normalizeRoomId(message.roomId);
        if (!roomId) {
          sendJson(socket, { type: 'error', code: 'INVALID_ROOM', message: 'Room codes must be 3–32 letters, numbers, dashes or underscores.' });
          return;
        }
        const room = rooms.get(roomId) ?? new Map();
        if (room.size >= maxRoomSize) {
          sendJson(socket, { type: 'error', code: 'ROOM_FULL', message: 'This voice room is full.' });
          socket.close(1008, 'Room full');
          return;
        }
        client.roomId = roomId;
        client.displayName = sanitizeDisplayName(message.displayName);
        const existingPeers = [...room.values()].map((peer) => ({ id: peer.id, displayName: peer.displayName }));
        room.set(client.id, client);
        rooms.set(roomId, room);
        sendJson(socket, {
          type: 'joined',
          selfId: client.id,
          roomId,
          displayName: client.displayName,
          maxRoomSize,
          peers: existingPeers
        });
        for (const peer of room.values()) {
          if (peer.id === client.id) continue;
          sendJson(peer.socket, {
            type: 'peer-joined',
            peer: { id: client.id, displayName: client.displayName }
          });
        }
        return;
      }

      if (message.type === 'leave') {
        removeClient(client);
        sendJson(socket, { type: 'left' });
        return;
      }

      if (message.type === 'signal') {
        if (!client.roomId || typeof message.to !== 'string' ||
            !safeSignal(message.signalType, message.data)) {
          sendJson(socket, { type: 'error', code: 'INVALID_SIGNAL', message: 'Invalid peer signaling payload.' });
          return;
        }
        const room = rooms.get(client.roomId);
        const target = room?.get(message.to);
        if (!target || target.id === client.id) {
          sendJson(socket, { type: 'error', code: 'PEER_NOT_FOUND', message: 'The other player is no longer in this voice room.' });
          return;
        }
        sendJson(target.socket, {
          type: 'signal',
          from: client.id,
          fromName: client.displayName,
          signalType: message.signalType,
          data: message.data
        });
        return;
      }

      sendJson(socket, { type: 'error', code: 'UNKNOWN_MESSAGE', message: 'Unsupported signaling message.' });
    });

    socket.on('close', () => { removeClient(client); removeLobbyClient(client); });
    socket.on('error', () => { removeClient(client); removeLobbyClient(client); });
  });

  const heartbeat = setInterval(() => {
    for (const socket of webSocketServer.clients) {
      if (socket.isAlive === false) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, 30_000);
  heartbeat.unref();

  webSocketServer.on('connection', (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => { socket.isAlive = true; });
  });

  return {
    httpServer,
    webSocketServer,
    rooms,
    maxRoomSize,
    lobbyRooms,
    maxLobbySize,
    listen(port = Number(process.env.PORT ?? 8080), host = '0.0.0.0') {
      return new Promise((resolve, reject) => {
        const onError = (error) => { httpServer.off('listening', onListening); reject(error); };
        const onListening = () => { httpServer.off('error', onError); resolve(httpServer.address()); };
        httpServer.once('error', onError);
        httpServer.once('listening', onListening);
        httpServer.listen(port, host);
      });
    },
    close() {
      clearInterval(heartbeat);
      for (const socket of webSocketServer.clients) socket.terminate();
      return new Promise((resolve) => {
        webSocketServer.close(() => httpServer.close(() => resolve()));
      });
    }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const service = createVoiceServer();
  const port = Number(process.env.PORT ?? 8080);
  service.listen(port).then(() => {
    process.stdout.write('ASTRIX Pocket Worlds voice signaling listening on port ' + port + '\n');
  }).catch((error) => {
    process.stderr.write(String(error) + '\n');
    process.exitCode = 1;
  });
}
