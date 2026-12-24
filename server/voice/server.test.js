import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createVoiceServer, normalizeRoomId, sanitizeDisplayName } from './server.js';

const services = [];

async function startService(options = {}) {
  const service = createVoiceServer({ allowedOrigins: ['https://game.example.test'], ...options });
  const address = await service.listen(0, '127.0.0.1');
  services.push(service);
  return 'ws://127.0.0.1:' + address.port + '/voice';
}

function connect(url) {
  return new WebSocket(url, { headers: { Origin: 'https://game.example.test' } });
}

function nextMessage(socket, predicate = () => true, timeoutMs = 1500) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off('message', onMessage);
      reject(new Error('Timed out waiting for a signaling message.'));
    }, timeoutMs);
    const onMessage = (raw) => {
      let message;
      try { message = JSON.parse(raw.toString()); } catch { return; }
      if (!predicate(message)) return;
      clearTimeout(timeout);
      socket.off('message', onMessage);
      resolve(message);
    };
    socket.on('message', onMessage);
  });
}

async function join(socket, roomId, displayName) {
  const response = nextMessage(socket, (message) => message.type === 'joined' || message.type === 'error');
  socket.send(JSON.stringify({ type: 'join', roomId, displayName }));
  return response;
}

afterEach(async () => {
  await Promise.all(services.splice(0).map((service) => service.close()));
});

test('normalizes room codes and strips unsafe display-name characters', () => {
  assert.equal(normalizeRoomId('  Central-Atrium  '), 'central-atrium');
  assert.equal(normalizeRoomId('a'), null);
  assert.equal(normalizeRoomId('room with spaces'), null);
  assert.equal(sanitizeDisplayName('  <Mira>   Visitor  '), 'Mira Visitor');
  assert.equal(sanitizeDisplayName('   '), 'Wanderer');
});

test('allows a small group to join and announces arrival and departure', async () => {
  const url = await startService();
  const first = connect(url);
  const second = connect(url);
  await Promise.all([
    new Promise((resolve, reject) => { first.once('open', resolve); first.once('error', reject); }),
    new Promise((resolve, reject) => { second.once('open', resolve); second.once('error', reject); })
  ]);

  const firstJoined = await join(first, 'Central-Atrium', 'Mira');
  assert.equal(firstJoined.type, 'joined');
  assert.equal(firstJoined.roomId, 'central-atrium');
  assert.equal(firstJoined.peers.length, 0);

  const arrival = nextMessage(first, (message) => message.type === 'peer-joined');
  const secondJoined = await join(second, 'central-atrium', 'Pip');
  assert.equal(secondJoined.type, 'joined');
  assert.equal(secondJoined.peers.length, 1);
  assert.equal(secondJoined.peers[0]?.displayName, 'Mira');
  const peerJoined = await arrival;
  assert.equal(peerJoined.peer.displayName, 'Pip');

  const peerLeft = nextMessage(second, (message) => message.type === 'peer-left');
  first.close();
  const left = await peerLeft;
  assert.equal(left.peerId, firstJoined.selfId);
});

test('relays only validated signaling data to peers in the same room', async () => {
  const url = await startService();
  const first = connect(url);
  const second = connect(url);
  await Promise.all([
    new Promise((resolve, reject) => { first.once('open', resolve); first.once('error', reject); }),
    new Promise((resolve, reject) => { second.once('open', resolve); second.once('error', reject); })
  ]);
  const [firstJoined, secondJoined] = await Promise.all([
    join(first, 'friends-123', 'Mira'),
    join(second, 'friends-123', 'Pip')
  ]);
  const received = nextMessage(second, (message) => message.type === 'signal');
  first.send(JSON.stringify({
    type: 'signal',
    to: secondJoined.selfId,
    signalType: 'offer',
    data: { type: 'offer', sdp: 'v=0\\r\\n' }
  }));
  const signal = await received;
  assert.equal(signal.from, firstJoined.selfId);
  assert.equal(signal.signalType, 'offer');
  assert.equal(signal.data.sdp, 'v=0\\r\\n');
});

test('enforces the room participant cap instead of silently growing a mesh forever', async () => {
  const url = await startService({ maxRoomSize: 2 });
  const sockets = [connect(url), connect(url), connect(url)];
  await Promise.all(sockets.map((socket) => new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  })));
  assert.equal((await join(sockets[0], 'busy-room', 'A')).type, 'joined');
  assert.equal((await join(sockets[1], 'busy-room', 'B')).type, 'joined');
  const rejected = await join(sockets[2], 'busy-room', 'C');
  assert.equal(rejected.type, 'error');
  assert.equal(rejected.code, 'ROOM_FULL');
  sockets.forEach((socket) => socket.close());
});

test('syncs shared central-lobby presence and movement without joining voice', async () => {
  const voiceUrl = await startService();
  const lobbyUrl = voiceUrl.replace('/voice', '/lobby');
  const first = connect(lobbyUrl);
  const second = connect(lobbyUrl);
  await Promise.all([
    new Promise((resolve, reject) => { first.once('open', resolve); first.once('error', reject); }),
    new Promise((resolve, reject) => { second.once('open', resolve); second.once('error', reject); })
  ]);

  const firstJoinedPromise = nextMessage(first, (message) => message.type === 'lobby-joined');
  first.send(JSON.stringify({
    type: 'join', worldId: 'astrix-multiverse-lobby', displayName: 'Mira', x: 24, y: 18
  }));
  const firstJoined = await firstJoinedPromise;
  assert.equal(firstJoined.worldId, 'astrix-multiverse-lobby');
  assert.deepEqual(
    [...services[services.length - 1].lobbyRooms.values()][0] && 
      [...[...services[services.length - 1].lobbyRooms.values()][0].values()][0] && 
      { x: [...[...services[services.length - 1].lobbyRooms.values()][0].values()][0].x,
        y: [...[...services[services.length - 1].lobbyRooms.values()][0].values()][0].y },
    { x: 119, y: 119 }
  );
  assert.equal(firstJoined.players.length, 0);

  const joinedNotice = nextMessage(first, (message) => message.type === 'player-joined');
  const secondJoinedPromise = nextMessage(second, (message) => message.type === 'lobby-joined');
  second.send(JSON.stringify({
    type: 'join', worldId: 'astrix-multiverse-lobby', displayName: 'Pip', x: 20, y: 20
  }));
  const secondJoined = await secondJoinedPromise;
  assert.equal(secondJoined.players.length, 1);
  assert.equal(secondJoined.players[0]?.displayName, 'Mira');
  assert.equal((await joinedNotice).player.displayName, 'Pip');

  const movedPromise = nextMessage(first, (message) => message.type === 'player-moved');
  second.send(JSON.stringify({ type: 'move', x: 21, y: 20 }));
  const moved = await movedPromise;
  assert.equal(moved.playerId, secondJoined.playerId);
  assert.equal(moved.x, 21);
  assert.equal(moved.y, 20);

  const leftPromise = nextMessage(first, (message) => message.type === 'player-left');
  second.close();
  assert.equal((await leftPromise).playerId, secondJoined.playerId);
});

test('keeps separate lobby room codes isolated and enforces the cap per room', async () => {
  const voiceUrl = await startService({ maxLobbySize: 2 });
  const lobbyUrl = voiceUrl.replace('/voice', '/lobby');
  const sockets = Array.from({ length: 5 }, () => connect(lobbyUrl));
  await Promise.all(sockets.map((socket) => new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  })));
  const joinLobby = (socket, roomId, name) => {
    const response = nextMessage(socket, (message) => message.type === 'lobby-joined' || message.type === 'error');
    socket.send(JSON.stringify({
      type: 'join',
      worldId: 'astrix-multiverse-lobby',
      roomId,
      displayName: name,
      x: 24,
      y: 18
    }));
    return response;
  };
  const [a1, a2, b1, b2] = await Promise.all([
    joinLobby(sockets[0], 'central-atrium', 'Mira'),
    joinLobby(sockets[1], 'central-atrium', 'Pip'),
    joinLobby(sockets[2], 'quiet-garden', 'Lumi'),
    joinLobby(sockets[3], 'quiet-garden', 'Mochi')
  ]);
  assert.equal(a1.type, 'lobby-joined');
  assert.equal(a2.type, 'lobby-joined');
  assert.equal(b1.type, 'lobby-joined');
  assert.equal(b2.type, 'lobby-joined');
  assert.equal(a1.roomId, 'central-atrium');
  assert.equal(b1.roomId, 'quiet-garden');
  assert.equal(a1.players.length, 0);
  assert.equal(b1.players.length, 0);
  assert.equal(a2.players[0]?.displayName, 'Mira');
  assert.equal(b2.players[0]?.displayName, 'Lumi');
  assert.equal(services[services.length - 1]?.lobbyRooms.size, 2);
  const full = await joinLobby(sockets[4], 'central-atrium', 'Guest');
  assert.equal(full.type, 'error');
  assert.equal(full.code, 'LOBBY_FULL');
  assert.equal(services[services.length - 1]?.lobbyRooms.get('quiet-garden')?.size, 2);
  sockets.forEach((socket) => socket.close());
});

test('rejects unknown shared worlds and out-of-bounds lobby movement', async () => {
  const voiceUrl = await startService();
  const lobbyUrl = voiceUrl.replace('/voice', '/lobby');
  const socket = connect(lobbyUrl);
  await new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  });

  const unknown = nextMessage(socket, (message) => message.type === 'error');
  socket.send(JSON.stringify({ type: 'join', worldId: 'private-world', displayName: 'Guest' }));
  assert.equal((await unknown).code, 'UNKNOWN_WORLD');

  const joined = nextMessage(socket, (message) => message.type === 'lobby-joined');
  socket.send(JSON.stringify({ type: 'join', worldId: 'astrix-multiverse-lobby', displayName: 'Guest', x: 119, y: 119 }));
  const response = await joined;

  const invalid = nextMessage(socket, (message) => message.type === 'error');
  socket.send(JSON.stringify({ type: 'move', x: 120, y: 20 }));
  assert.equal((await invalid).code, 'INVALID_POSITION');
  assert.ok(response.playerId);
  socket.close();
});


test('does not relay voice signaling across different rooms', async () => {
  const url = await startService();
  const first = connect(url);
  const second = connect(url);
  await Promise.all([
    new Promise((resolve, reject) => { first.once('open', resolve); first.once('error', reject); }),
    new Promise((resolve, reject) => { second.once('open', resolve); second.once('error', reject); })
  ]);
  const firstJoined = await join(first, 'private-one', 'Mira');
  const secondJoined = await join(second, 'private-two', 'Pip');
  const rejected = nextMessage(first, (message) => message.type === 'error');
  first.send(JSON.stringify({
    type: 'signal',
    to: secondJoined.selfId,
    signalType: 'offer',
    data: { type: 'offer', sdp: 'v=0\\r\\n' }
  }));
  assert.equal((await rejected).code, 'PEER_NOT_FOUND');
  assert.ok(firstJoined.selfId);
  first.close();
  second.close();
});

test('rejects malformed signaling payloads before they reach another participant', async () => {
  const url = await startService();
  const first = connect(url);
  const second = connect(url);
  await Promise.all([
    new Promise((resolve, reject) => { first.once('open', resolve); first.once('error', reject); }),
    new Promise((resolve, reject) => { second.once('open', resolve); second.once('error', reject); })
  ]);
  const firstJoined = await join(first, 'safe-room', 'Mira');
  await join(second, 'safe-room', 'Pip');
  const rejected = nextMessage(first, (message) => message.type === 'error');
  first.send(JSON.stringify({
    type: 'signal',
    to: 'not-a-peer',
    signalType: 'offer',
    data: { type: 'answer', sdp: 'v=0\\r\\n' }
  }));
  assert.equal((await rejected).code, 'INVALID_SIGNAL');
  assert.ok(firstJoined.selfId);
  first.close();
  second.close();
});

test('enforces the central lobby capacity and broadcasts player emotes', async () => {
  const voiceUrl = await startService({ maxLobbySize: 2 });
  const lobbyUrl = voiceUrl.replace('/voice', '/lobby');
  const sockets = [connect(lobbyUrl), connect(lobbyUrl), connect(lobbyUrl)];
  await Promise.all(sockets.map((socket) => new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  })));
  const joinLobby = (socket, name) => {
    const response = nextMessage(socket, (message) => message.type === 'lobby-joined' || message.type === 'error');
    socket.send(JSON.stringify({
      type: 'join', worldId: 'astrix-multiverse-lobby', displayName: name, x: 24, y: 18
    }));
    return response;
  };
  const first = await joinLobby(sockets[0], 'Mira');
  assert.equal(first.type, 'lobby-joined');
  const emote = nextMessage(sockets[0], (message) => message.type === 'player-emote');
  const second = await joinLobby(sockets[1], 'Pip');
  assert.equal(second.type, 'lobby-joined');
  sockets[1].send(JSON.stringify({ type: 'emote', emote: 'wave' }));
  assert.equal((await emote).emote, 'wave');
  const full = await joinLobby(sockets[2], 'Guest');
  assert.equal(full.type, 'error');
  assert.equal(full.code, 'LOBBY_FULL');
  sockets.forEach((socket) => socket.close());
});

test('rejects WebSocket upgrades from unapproved browser origins', async () => {
  const url = await startService();
  const rejected = new WebSocket(url, { headers: { Origin: 'https://attacker.example' } });
  await new Promise((resolve, reject) => {
    rejected.once('unexpected-response', (_request, response) => {
      assert.equal(response.statusCode, 403);
      resolve();
    });
    rejected.once('open', () => reject(new Error('An unapproved origin was allowed to connect.')));
    rejected.once('error', (error) => {
      if (!String(error.message).includes('Unexpected server response')) reject(error);
    });
  });
});
