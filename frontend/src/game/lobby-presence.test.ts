import { afterEach, describe, expect, it, vi } from 'vitest';
import { LobbyPresenceClient } from './lobby-presence';
import {
  CENTRAL_LOBBY_WORLD_ID,
  DEFAULT_LOBBY_ROOM_ID,
  LOBBY_POSITION_UPDATE_INTERVAL_MS,
  CENTRAL_LOBBY_WIDTH,
  CENTRAL_LOBBY_HEIGHT,
  CENTRAL_LOBBY_SPAWN,
  CENTRAL_LOBBY_MAX_PLAYERS,
  CENTRAL_LOBBY_MAX_VOICE_PARTICIPANTS,
  getLobbyReconnectDelay,
  getLobbyCoopObjectiveIdsForAction,
  normalizeLobbyRoomId,
  normalizeLobbyPlayer,
  resolveLobbyPresenceUrl,
  sanitizeLobbyDisplayName
} from './lobby-presence';


const originalWebSocket = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket');
const testAccessToken = async (): Promise<string> => 'test-neon-jwt';

class MockLobbyWebSocket {
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static instances: MockLobbyWebSocket[] = [];
  readyState = 0;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  sent: Array<Record<string, unknown>> = [];
  private listeners = new Map<string, Array<() => void>>();

  constructor(readonly url: string) {
    MockLobbyWebSocket.instances.push(this);
    queueMicrotask(() => {
      this.readyState = MockLobbyWebSocket.OPEN;
      this.emit('open');
    });
  }

  addEventListener(type: string, callback: () => void): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(callback);
    this.listeners.set(type, listeners);
  }

  send(raw: string): void {
    const message = JSON.parse(raw) as Record<string, unknown>;
    this.sent.push(message);
    if (message.type === 'authenticate') {
      queueMicrotask(() => this.onmessage?.({
        data: JSON.stringify({ type: 'authenticated', expiresAt: Date.now() + 900_000 })
      }));
    }
    if (message.type === 'join') {
      queueMicrotask(() => this.onmessage?.({
        data: JSON.stringify({
          type: 'lobby-joined',
          worldId: 'astrix-multiverse-lobby',
          roomId: message.roomId ?? DEFAULT_LOBBY_ROOM_ID,
          playerId: 'local-player',
          x: 65,
          y: 65,
          maxPlayers: 32,
          players: [{ id: 'remote-player', displayName: 'Pip', x: 20, y: 18 }]
        })
      }));
    }
    if (message.type === 'create-invite') {
      queueMicrotask(() => this.onmessage?.({
        data: JSON.stringify({
          type: 'invite-created',
          code: 'a'.repeat(64),
          expiresAt: Date.now() + 3600_000,
          maxUses: message.maxUses ?? 5,
          roomId: 'friends-room'
        })
      }));
    }
    if (message.type === 'revoke-invite') {
      queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ type: 'invite-revoked' }) }));
    }
    if (message.type === 'make-room-public') {
      queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ type: 'room-public', roomId: 'friends-room' }) }));
    }
  }

  close(): void {
    this.readyState = 3;
    this.onclose?.();
    this.emit('close');
  }

  simulateUnexpectedClose(): void {
    this.readyState = 3;
    this.onclose?.();
  }

  private emit(type: string): void {
    for (const callback of this.listeners.get(type) ?? []) callback();
  }
}

afterEach(() => {
  if (originalWebSocket) Object.defineProperty(globalThis, 'WebSocket', originalWebSocket);
  else Reflect.deleteProperty(globalThis, 'WebSocket');
  MockLobbyWebSocket.instances = [];
  vi.useRealTimers();
  vi.restoreAllMocks();


});

describe('lobby reconnect backoff', () => {
  it('uses bounded jitter for exponential reconnect delays and tolerates entropy failures', () => {
    expect(getLobbyReconnectDelay(0, () => 0)).toBe(400);
    expect(getLobbyReconnectDelay(0, () => 0.5)).toBe(500);
    expect(getLobbyReconnectDelay(0, () => 1)).toBe(600);
    expect(getLobbyReconnectDelay(1, () => 0.5)).toBe(1000);
    expect(getLobbyReconnectDelay(3, () => 0.5)).toBe(4000);
    expect(getLobbyReconnectDelay(6, () => 0)).toBe(12_000);
    expect(getLobbyReconnectDelay(6, () => 1)).toBe(15_000);
    expect(getLobbyReconnectDelay(-10, () => 0.5)).toBe(500);
    expect(getLobbyReconnectDelay(Number.NaN, () => Number.NaN)).toBe(500);
    expect(getLobbyReconnectDelay(0, () => { throw new Error('entropy unavailable'); })).toBe(500);
  });
});

describe('co-op objective action matching', () => {
  const activeSession = {
    sessionId: 'coop:garden-tending:friends-room:1',
    activityId: 'garden-tending' as const,
    state: 'active' as const,
    createdAt: 1,
    expiresAt: 10_000,
    isHost: true,
    selfJoined: true,
    selfReady: true,
    participants: [{ playerId: 'local-player', displayName: 'Mira', ready: true }],
    objectives: [
      {
        id: 'prepare-soil', contributions: 0, required: 2, complete: false, selfContributed: false,
        station: {
          x: 56, y: 76, radius: 1, actionType: 'object' as const,
          objectId: 'heartroot-planter-west', objectType: 'planter'
        }
      },
      {
        id: 'water-plots', contributions: 0, required: 2, complete: false, selfContributed: false,
        station: {
          x: 72, y: 78, radius: 1, actionType: 'object' as const,
          objectId: 'heartroot-planter-east', objectType: 'planter'
        }
      },
      {
        id: 'collect-seeds', contributions: 0, required: 2, complete: false, selfContributed: false,
        station: {
          x: 56, y: 56, radius: 1, actionType: 'object' as const,
          objectId: 'heartroot-flower-bed-west', objectType: 'flower-bed'
        }
      },
      {
        id: 'already-done', contributions: 2, required: 2, complete: true, selfContributed: true,
        station: { x: 65, y: 64, radius: 1, actionType: 'move' as const }
      }
    ]
  };

  it('matches only the exact required world object at its server-authored station', () => {
    expect(getLobbyCoopObjectiveIdsForAction(
      activeSession, { type: 'object', objectId: 'heartroot-planter-west' }, { x: 56, y: 76 }
    )).toEqual(['prepare-soil']);
    expect(getLobbyCoopObjectiveIdsForAction(
      activeSession, { type: 'object', objectId: 'heartroot-planter-east' }, { x: 56, y: 76 }
    )).toEqual([]);
    expect(getLobbyCoopObjectiveIdsForAction(
      activeSession, { type: 'object', objectId: 'heartroot-planter-west' }, { x: 58, y: 76 }
    )).toEqual([]);
    expect(getLobbyCoopObjectiveIdsForAction(
      activeSession, { type: 'object', objectId: 'heartroot-flower-bed-west' }, { x: 56, y: 56 }
    )).toEqual(['collect-seeds']);
  });

  it('retains movement and emote matching for activities that do not yet have real task objects', () => {
    const legacySession = {
      ...activeSession,
      objectives: [
        {
          id: 'legacy-move', contributions: 0, required: 2, complete: false, selfContributed: false,
          station: { x: 65, y: 64, radius: 1, actionType: 'move' as const }
        },
        {
          id: 'legacy-emote', contributions: 0, required: 2, complete: false, selfContributed: false,
          station: { x: 68, y: 68, radius: 1, actionType: 'emote' as const, emote: 'heart' as const }
        }
      ]
    };
    expect(getLobbyCoopObjectiveIdsForAction(legacySession, { type: 'move' }, { x: 65, y: 63 }))
      .toEqual(['legacy-move']);
    expect(getLobbyCoopObjectiveIdsForAction(legacySession, { type: 'emote', emote: 'wave' }, { x: 68, y: 68 }))
      .toEqual([]);
    expect(getLobbyCoopObjectiveIdsForAction(legacySession, { type: 'emote', emote: 'heart' }, { x: 68, y: 68 }))
      .toEqual(['legacy-emote']);
  });

  it('does not contribute before the session and player are active, joined and ready', () => {
    expect(getLobbyCoopObjectiveIdsForAction(
      { ...activeSession, state: 'waiting' }, { type: 'object', objectId: 'heartroot-planter-west' }, { x: 56, y: 76 }
    )).toEqual([]);
    expect(getLobbyCoopObjectiveIdsForAction(
      { ...activeSession, selfReady: false }, { type: 'object', objectId: 'heartroot-planter-west' }, { x: 56, y: 76 }
    )).toEqual([]);
    expect(getLobbyCoopObjectiveIdsForAction(
      { ...activeSession, selfJoined: false }, { type: 'object', objectId: 'heartroot-planter-west' }, { x: 56, y: 76 }
    )).toEqual([]);
  });
});

describe('public Central Lobby presence', () => {
  it('targets the shared lobby endpoint without changing the deployment host', () => {
    expect(resolveLobbyPresenceUrl('wss://voice.example.test/voice'))
      .toBe('wss://voice.example.test/lobby');
    expect(resolveLobbyPresenceUrl('ws://localhost:8080/voice'))
      .toBe('ws://localhost:8080/lobby');
    expect(CENTRAL_LOBBY_WORLD_ID).toBe('astrix-multiverse-lobby');
    expect(DEFAULT_LOBBY_ROOM_ID).toBe('central-atrium');
    expect([CENTRAL_LOBBY_WIDTH, CENTRAL_LOBBY_HEIGHT]).toEqual([120, 120]);
    expect(CENTRAL_LOBBY_SPAWN).toEqual({ x: 65, y: 65 });
    expect(CENTRAL_LOBBY_MAX_PLAYERS).toBe(32);
    expect(CENTRAL_LOBBY_MAX_VOICE_PARTICIPANTS).toBe(8);
    expect(normalizeLobbyRoomId('  Friends_01  ')).toBe('friends_01');
    expect(normalizeLobbyRoomId('not a room')).toBeNull();
    expect(normalizeLobbyRoomId('ab')).toBeNull();
  });

  it('joins a separately named lobby room and keeps that room identity on the client', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Mira', 119, 119, 'friends-room');
    expect(MockLobbyWebSocket.instances[0]?.sent.find((message) => message.type === 'join'))
      .toMatchObject({ x: 119, y: 119 });
    expect(client.roomId).toBe('friends-room');
    expect(new URL(MockLobbyWebSocket.instances[0]!.url).searchParams.get('roomId')).toBe('friends-room');
    expect(MockLobbyWebSocket.instances[0]?.sent.find((message) => message.type === 'join')).toMatchObject({
      type: 'join',
      worldId: CENTRAL_LOBBY_WORLD_ID,
      roomId: 'friends-room'
    });
    client.leave();
    expect(client.roomId).toBeNull();
  });

  it('rejects online lobby access when the account token is unavailable', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby');
    await expect(client.join('Wanderer')).rejects.toThrow(/Sign in/);
    expect(MockLobbyWebSocket.instances).toHaveLength(0);
    expect(client.isConnected).toBe(false);
  });

  it('requires secure WebSockets in production', () => {
    expect(() => resolveLobbyPresenceUrl('https://voice.example.test')).toThrow(/WSS/);
    expect(() => resolveLobbyPresenceUrl('ws://voice.example.test/voice')).toThrow(/WSS/);
    expect(() => resolveLobbyPresenceUrl('wss://voice.example.test/voice/other')).toThrow(/\/lobby/);
    expect(() => resolveLobbyPresenceUrl('')).toThrow(/not configured/);
  });

  it('normalizes bounded, display-safe player snapshots', () => {
    expect(sanitizeLobbyDisplayName('  <Mira>   Visitor  ')).toBe('Mira Visitor');
    expect(sanitizeLobbyDisplayName('')).toBe('Wanderer');
    expect(sanitizeLobbyDisplayName('A'.repeat(40))).toHaveLength(24);
    expect(normalizeLobbyPlayer({ id: 'p1', displayName: 'Mira', x: 4, y: 9 }))
      .toEqual({ id: 'p1', displayName: 'Mira', x: 4, y: 9 });
    expect(normalizeLobbyPlayer({ id: 'p2', displayName: 'Guest', x: 119, y: 119 }))
      .toMatchObject({ x: 119, y: 119 });
    expect(normalizeLobbyPlayer({ id: 'p3', displayName: 'Guest', x: 120, y: 9 })).toBeNull();
    expect(normalizeLobbyPlayer({ id: 'p6', displayName: 'Guest', x: 3, y: 120 })).toBeNull();
    expect(normalizeLobbyPlayer({ id: 'p4', displayName: 'Guest', x: 1.5, y: 2 })).toBeNull();
    expect(normalizeLobbyPlayer({ id: 'p5', displayName: 'Guest', x: 1, y: 2 })).not.toBeNull();
  });

  it('joins the shared lobby and syncs positions, emotes and clean departure', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const onPlayers = vi.fn();
    const onPlayerJoined = vi.fn();
    const onPlayerMoved = vi.fn();
    const onPlayerEmote = vi.fn();
    const onPlayerLeft = vi.fn();
    const client = new LobbyPresenceClient('ws://localhost:8080/voice', {
      onPlayers,
      onPlayerJoined,
      onPlayerMoved,
      onPlayerEmote,
      onPlayerLeft
    }, testAccessToken);

    expect(client.isConnected).toBe(false);
    await client.join('Mira', 24, 18);
    expect(client.isConnected).toBe(true);
    expect(client.joinedWithPrivateInvitation).toBe(false);
    expect(client.players).toEqual([
      { id: 'local-player', displayName: 'Mira', x: 65, y: 65, self: true },
      { id: 'remote-player', displayName: 'Pip', x: 20, y: 18 }
    ]);
    expect(onPlayers).toHaveBeenCalledWith(client.players);

    client.updatePosition(66, 65);
    client.sendEmote('wave');
    const socket = MockLobbyWebSocket.instances[0];
    expect(socket?.sent.filter((message) => ['join', 'move', 'emote'].includes(String(message.type)))
      .map((message) => message.type)).toEqual(['join', 'move', 'emote']);
    expect(socket?.sent.find((message) => message.type === 'move')).toMatchObject({ x: 66, y: 65 });
    expect(client.players.find((player) => player.self)).toMatchObject({ x: 66, y: 65 });
    expect(socket?.sent.find((message) => message.type === 'emote')).toMatchObject({ emote: 'wave' });

    socket?.onmessage?.({ data: JSON.stringify({
      type: 'player-joined',
      player: { id: 'new-player', displayName: 'Mochi', x: 12, y: 12 }
    }) });
    socket?.onmessage?.({ data: JSON.stringify({
      type: 'player-moved', playerId: 'remote-player', x: 21, y: 18
    }) });
    socket?.onmessage?.({ data: JSON.stringify({
      type: 'player-emote', playerId: 'remote-player', emote: 'heart'
    }) });
    expect(onPlayerJoined).toHaveBeenCalledWith({ id: 'new-player', displayName: 'Mochi', x: 12, y: 12 });
    expect(onPlayerMoved).toHaveBeenCalledWith({ id: 'remote-player', displayName: 'Pip', x: 21, y: 18 });
    expect(onPlayerEmote).toHaveBeenCalledWith('remote-player', 'heart');

    socket?.onmessage?.({ data: JSON.stringify({ type: 'player-left', playerId: 'remote-player' }) });
    expect(onPlayerLeft).toHaveBeenCalledWith('remote-player');
    expect(client.players.some((player) => player.id === 'remote-player')).toBe(false);

    client.leave();
    expect(client.isConnected).toBe(false);
    expect(socket?.sent.at(-1)).toMatchObject({ type: 'leave' });
  });

  it('auto-submits a co-op objective after the real server-ordered move reaches its station', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Mira');
    const socket = MockLobbyWebSocket.instances[0]!;
    socket.onmessage?.({ data: JSON.stringify({
      type: 'coop-session-state',
      session: {
        sessionId: 'coop:garden-tending:friends-room:1',
        activityId: 'garden-tending',
        state: 'active',
        createdAt: 1,
        expiresAt: Date.now() + 60_000,
        isHost: true,
        selfJoined: true,
        selfReady: true,
        participants: [{ playerId: 'local-player', displayName: 'Mira', ready: true }],
        objectives: [{
          id: 'prepare-soil', contributions: 0, required: 2,
          complete: false, selfContributed: false,
          station: { x: 66, y: 65, radius: 0, actionType: 'move' }
        }]
      }
    }) });

    client.updatePosition(66, 65);

    expect(socket.sent.slice(-2)).toEqual([
      { type: 'move', x: 66, y: 65 },
      { type: 'coop-objective', sessionId: 'coop:garden-tending:friends-room:1', objectiveId: 'prepare-soil' }
    ]);
    client.leave();
  });

  it('auto-submits an emote objective after flushing the latest queued player position', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Mira');
    const socket = MockLobbyWebSocket.instances[0]!;
    socket.onmessage?.({ data: JSON.stringify({
      type: 'coop-session-state',
      session: {
        sessionId: 'coop:festival-parade:friends-room:2',
        activityId: 'festival-parade',
        state: 'active',
        createdAt: 1,
        expiresAt: Date.now() + 60_000,
        isHost: true,
        selfJoined: true,
        selfReady: true,
        participants: [{ playerId: 'local-player', displayName: 'Mira', ready: true }],
        objectives: [{
          id: 'crowd-cheer', contributions: 0, required: 2,
          complete: false, selfContributed: false,
          station: { x: 65, y: 65, radius: 0, actionType: 'emote', emote: 'cheer' }
        }]
      }
    }) });

    client.updatePosition(65, 66);
    vi.useFakeTimers();
    client.updatePosition(65, 65);
    client.sendEmote('cheer');

    const messages = socket.sent.slice(-3).map((item) => item.type);
    expect(messages).toEqual(['move', 'emote', 'coop-objective']);
    expect(socket.sent.at(-1)).toMatchObject({
      type: 'coop-objective',
      sessionId: 'coop:festival-parade:friends-room:2',
      objectiveId: 'crowd-cheer'
    });
    client.leave();
  });

  it('reconnects automatically to the same room and restores the last position', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.setSystemTime(new Date(1_000));
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const onStatus = vi.fn();
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', { onStatus }, testAccessToken);
    await client.join('Mira', 24, 18, 'friends-room');
    const firstSocket = MockLobbyWebSocket.instances[0];
    client.updatePosition(66, 65);
    vi.advanceTimersByTime(20);
    client.updatePosition(27, 19);
    expect(firstSocket?.sent.filter((message) => message.type === 'move')).toHaveLength(1);
    firstSocket?.simulateUnexpectedClose();

    expect(client.isConnected).toBe(false);
    expect(client.isReconnecting).toBe(true);
    expect(client.isConnecting).toBe(false);
    expect(onStatus).toHaveBeenCalledWith('Shared lobby disconnected. Reconnecting…');

    await vi.advanceTimersByTimeAsync(500);
    expect(MockLobbyWebSocket.instances).toHaveLength(2);
    const secondSocket = MockLobbyWebSocket.instances[1];
    expect(secondSocket?.sent.find((message) => message.type === 'join')).toMatchObject({
      type: 'join',
      roomId: 'friends-room',
      x: 27,
      y: 19
    });
    expect(client.isConnected).toBe(true);
    expect(client.isReconnecting).toBe(false);
    expect(client.roomId).toBe('friends-room');
    expect(onStatus).toHaveBeenCalledWith('Shared lobby reconnected.');
    firstSocket?.onmessage?.({ data: JSON.stringify({
      type: 'lobby-joined',
      worldId: CENTRAL_LOBBY_WORLD_ID,
      roomId: 'stale-room',
      playerId: 'stale-player',
      players: []
    }) });
    expect(client.roomId).toBe('friends-room');
    expect(client.players.some((player) => player.id === 'stale-player')).toBe(false);
    client.leave();
  });

  it('does not reconnect after the player explicitly leaves', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.setSystemTime(new Date(1_000));
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Mira');
    MockLobbyWebSocket.instances[0]?.simulateUnexpectedClose();
    client.leave();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(MockLobbyWebSocket.instances).toHaveLength(1);
    expect(client.roomId).toBeNull();
  });

  it('reconnects Lobby after a transient token-refresh network failure', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const getAccessToken = vi.fn()
      .mockResolvedValueOnce('initial-neon-jwt')
      .mockRejectedValueOnce(new Error('Temporary auth network failure'))
      .mockResolvedValueOnce('refreshed-neon-jwt');
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const onStatus = vi.fn();
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', { onStatus }, getAccessToken);
    await client.join('Mira', 24, 18, 'friends-room');
    const firstSocket = MockLobbyWebSocket.instances[0];
    expect(client.isConnected).toBe(true);

    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    expect(client.isReconnecting).toBe(true);
    expect(onStatus).toHaveBeenCalledWith('Shared lobby disconnected. Reconnecting…');

    await vi.advanceTimersByTimeAsync(500);
    expect(MockLobbyWebSocket.instances).toHaveLength(2);
    const secondSocket = MockLobbyWebSocket.instances[1];
    expect(secondSocket?.sent.find((message) => message.type === 'authenticate')).toMatchObject({
      token: 'refreshed-neon-jwt'
    });
    expect(secondSocket?.sent.find((message) => message.type === 'join')).toMatchObject({
      roomId: 'friends-room',
      displayName: 'Mira'
    });
    expect(client.isConnected).toBe(true);
    expect(getAccessToken).toHaveBeenCalledTimes(3);
    firstSocket?.onmessage?.({ data: JSON.stringify({ type: 'left' }) });
    expect(client.isConnected).toBe(true);
    client.leave();
  });

  it('coalesces rapid movement and flushes the final position after the 100ms network throttle', async () => {
    expect(LOBBY_POSITION_UPDATE_INTERVAL_MS).toBe(100);
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.setSystemTime(new Date(1_000));
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Wanderer', 119, 119);
    const socket = MockLobbyWebSocket.instances[0];

    client.updatePosition(66, 65);
    vi.advanceTimersByTime(20);
    client.updatePosition(26, 18);
    client.updatePosition(27, 18);

    expect(socket?.sent.filter((message) => message.type === 'move')).toHaveLength(1);
    expect(client.players.find((player) => player.self)).toMatchObject({ x: 27, y: 18 });

    vi.advanceTimersByTime(80);
    const moves = socket?.sent.filter((message) => message.type === 'move') ?? [];
    expect(moves).toHaveLength(2);
    expect(moves[1]).toMatchObject({ x: 27, y: 18 });

    client.leave();
  });

  it('stops Lobby reconnect when the account session has expired', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const getAccessToken = vi.fn()
      .mockResolvedValueOnce('first-neon-jwt')
      .mockResolvedValueOnce(null);
    const onError = vi.fn();
    const onStatus = vi.fn();
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', { onError, onStatus }, getAccessToken);

    await client.join('Mira', 24, 18, 'friends-room');
    expect(client.isConnected).toBe(true);
    MockLobbyWebSocket.instances[0]?.simulateUnexpectedClose();

    await vi.advanceTimersByTimeAsync(500);
    expect(MockLobbyWebSocket.instances).toHaveLength(1);
    expect(client.roomId).toBeNull();
    expect(client.isReconnecting).toBe(false);
    expect(onError).toHaveBeenCalledWith('Your account session ended. Sign in again to stay online.');
    expect(onStatus).toHaveBeenCalledWith('Your account session ended. Sign in again to stay online.');
  });

  it('cancels a queued position flush when leaving the lobby', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.setSystemTime(new Date(1_000));
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Wanderer');
    const socket = MockLobbyWebSocket.instances[0];

    client.updatePosition(66, 65);
    vi.advanceTimersByTime(10);
    client.updatePosition(26, 18);
    client.leave();
    vi.advanceTimersByTime(300);

    expect(socket?.sent.filter((message) => message.type === 'move')).toHaveLength(1);
  });

  it('throttles repeated position events and ignores positions outside the lobby', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Wanderer');
    const socket = MockLobbyWebSocket.instances[0];
    client.updatePosition(66, 65);
    client.updatePosition(66, 65);
    client.updatePosition(48, 18);
    expect(socket?.sent.filter((message) => message.type === 'move')).toHaveLength(1);
    client.leave();
  });


  it('sends the signed-in account block list and removes newly blocked lobby players', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const blockedAccountId = 'pw_' + 'a'.repeat(32);
    const onPlayerLeft = vi.fn();
    const client = new LobbyPresenceClient(
      'ws://localhost:8080/lobby',
      { onPlayerLeft },
      testAccessToken,
      async () => [blockedAccountId]
    );

    await client.join('Mira', 24, 18, 'safe-room');
    const socket = MockLobbyWebSocket.instances[0]!;
    expect(socket.sent.find((message) => message.type === 'join')?.blockedAccountIds)
      .toEqual([blockedAccountId]);

    socket.onmessage?.({ data: JSON.stringify({
      type: 'player-joined',
      player: {
        id: 'blocked-peer',
        accountId: blockedAccountId,
        displayName: 'Pip',
        x: 20,
        y: 18
      }
    }) });
    expect(client.players.some((player) => player.id === 'blocked-peer')).toBe(true);

    client.updateBlockedAccountIds([blockedAccountId]);
    expect(socket.sent.at(-1)).toMatchObject({
      type: 'set-block-list',
      blockedAccountIds: [blockedAccountId]
    });
    expect(client.players.some((player) => player.id === 'blocked-peer')).toBe(false);
    expect(onPlayerLeft).toHaveBeenCalledWith('blocked-peer');

    client.updateBlockedAccountIds([]);
    socket.onmessage?.({ data: JSON.stringify({
      type: 'block-list-updated',
      count: 0,
      peers: [{
        id: 'blocked-peer',
        accountId: blockedAccountId,
        displayName: 'Pip',
        x: 20,
        y: 18
      }]
    }) });
    expect(client.players.some((player) => player.id === 'blocked-peer')).toBe(true);
    client.leave();
  });

  it('fails closed and releases the lobby socket when block settings are invalid', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient(
      'ws://localhost:8080/lobby',
      {},
      testAccessToken,
      async () => ['raw-user-subject']
    );
    await expect(client.join('Mira')).rejects.toThrow(/safety settings/);
    expect(client.isConnected).toBe(false);
    expect(client.roomId).toBeNull();
    expect(MockLobbyWebSocket.instances[0]?.readyState).toBe(3);
  });

  it('joins a private lobby with an invitation code and preserves it across reconnects', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const code = 'b'.repeat(64);
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Mira', 24, 18, 'friends-room', code);
    expect(client.joinedWithPrivateInvitation).toBe(true);
    expect(MockLobbyWebSocket.instances[0]?.sent.find(message => message.type === 'join'))
      .toMatchObject({ roomId: 'friends-room', invitationCode: code });

    MockLobbyWebSocket.instances[0]?.simulateUnexpectedClose();
    await vi.advanceTimersByTimeAsync(500);
    expect(MockLobbyWebSocket.instances).toHaveLength(2);
    expect(MockLobbyWebSocket.instances[1]?.sent.find(message => message.type === 'join'))
      .toMatchObject({ roomId: 'friends-room', invitationCode: code });
    client.leave();
    expect(client.joinedWithPrivateInvitation).toBe(false);
  });

  it('validates invitation codes before opening a WebSocket', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await expect(client.join('Mira', 24, 18, 'friends-room', 'not-a-code'))
      .rejects.toThrow(/64 lowercase hexadecimal/);
    expect(MockLobbyWebSocket.instances).toHaveLength(0);
  });

  it('syncs co-op session snapshots and sends only the typed participant actions', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const onCoopSession = vi.fn();
    const onError = vi.fn();
    const client = new LobbyPresenceClient(
      'ws://localhost:8080/lobby',
      { onCoopSession, onError },
      testAccessToken
    );
    await client.join('Mira', 24, 18, 'friends-room');
    const socket = MockLobbyWebSocket.instances[0]!;

    client.createCoopSession('garden-tending');
    expect(socket.sent.at(-1)).toMatchObject({ type: 'coop-create', activityId: 'garden-tending' });

    const session = {
      sessionId: 'coop-session-01',
      activityId: 'garden-tending',
      state: 'waiting',
      createdAt: Date.now(),
      expiresAt: Date.now() + 21_600_000,
      isHost: true,
      selfJoined: true,
      selfReady: false,
      participants: [{ playerId: 'local-player', displayName: 'Mira', ready: false }],
      objectives: [{
        id: 'prepare-soil', contributions: 0, required: 2, complete: false, selfContributed: false,
        station: { x: 61, y: 66, radius: 1, actionType: 'move' }
      }]
    };
    socket.onmessage?.({ data: JSON.stringify({ type: 'coop-session-state', session }) });
    expect(client.coopSession).toMatchObject({
      sessionId: 'coop-session-01',
      activityId: 'garden-tending',
      state: 'waiting',
      isHost: true,
      selfJoined: true
    });
    expect(onCoopSession).toHaveBeenLastCalledWith(client.coopSession);
    expect(client.coopSession?.objectives[0]?.station).toEqual({
      x: 61, y: 66, radius: 1, actionType: 'move'
    });

    const invalidStationSession = {
      ...session,
      objectives: [{
        id: 'prepare-soil', contributions: 0, required: 2, complete: false, selfContributed: false,
        station: { x: 120, y: 66, radius: 1, actionType: 'move' }
      }]
    };
    const lastValidSession = client.coopSession;
    socket.onmessage?.({ data: JSON.stringify({ type: 'coop-session-state', session: invalidStationSession }) });
    // A malformed/untrusted snapshot must not erase a valid in-memory session.
    expect(client.coopSession).toEqual(lastValidSession);
    expect(onError).toHaveBeenLastCalledWith('The co-op session state returned by the server is invalid.');

    socket.onmessage?.({ data: JSON.stringify({ type: 'coop-session-state', session }) });
    client.joinCoopSession();
    expect(socket.sent.at(-1)).toMatchObject({ type: 'coop-join', sessionId: 'coop-session-01' });
    client.setCoopReady(true);
    expect(socket.sent.at(-1)).toMatchObject({ type: 'coop-ready', sessionId: 'coop-session-01', ready: true });
    client.contributeCoopObjective('prepare-soil');
    expect(socket.sent.at(-1)).toMatchObject({
      type: 'coop-objective',
      sessionId: 'coop-session-01',
      objectiveId: 'prepare-soil'
    });
    client.cancelCoopSession();
    expect(socket.sent.at(-1)).toMatchObject({ type: 'coop-cancel', sessionId: 'coop-session-01' });

    socket.onmessage?.({ data: JSON.stringify({ type: 'coop-session-state', session: null }) });
    expect(client.coopSession).toBeNull();
    client.leave();
  });

  it('creates, revokes and removes private lobby invitations through confirmed server actions', async () => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      value: MockLobbyWebSocket
    });
    const client = new LobbyPresenceClient('ws://localhost:8080/lobby', {}, testAccessToken);
    await client.join('Mira', 24, 18, 'friends-room');

    const invite = await client.createInvite({ ttlSeconds: 3600, maxUses: 2 });
    expect(invite.code).toBe('a'.repeat(64));
    expect(invite.maxUses).toBe(2);
    expect(MockLobbyWebSocket.instances[0]?.sent.at(-1))
      .toMatchObject({ type: 'create-invite', ttlSeconds: 3600, maxUses: 2 });

    await client.revokeInvite(invite.code);
    expect(MockLobbyWebSocket.instances[0]?.sent.at(-1))
      .toMatchObject({ type: 'revoke-invite', code: invite.code });

    await client.makeRoomPublic();
    expect(MockLobbyWebSocket.instances[0]?.sent.at(-1))
      .toMatchObject({ type: 'make-room-public' });
    client.leave();
  });

});