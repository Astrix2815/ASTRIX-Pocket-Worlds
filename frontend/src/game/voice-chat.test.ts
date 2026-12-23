import { afterEach, describe, expect, it, vi } from 'vitest';
import { VoiceChatClient } from './voice-chat';
import {
  normalizeVoiceRoomId,
  resolveVoiceIceServers,
  resolveVoiceSignalingUrl,
  sanitizeVoiceDisplayName,
  VOICE_ICE_DISCONNECTED_GRACE_MS,
  VOICE_ICE_REFRESH_INTERVAL_MS
} from './voice-chat';


const originalGlobals = new Map<string, PropertyDescriptor | undefined>();
const testAccessToken = async (): Promise<string> => 'test-neon-jwt';

class MockWebSocket {
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static instances: MockWebSocket[] = [];
  static joinPeers: Array<{ id: string; displayName: string; accountId?: string }> = [];
  sent: Array<{
    type: string;
    roomId?: string;
    displayName?: string;
    token?: string;
    to?: string;
    signalType?: string;
    data?: unknown;
  }> = [];
  readyState = 0;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private listeners = new Map<string, Array<() => void>>();

  constructor(readonly url: string) {
    MockWebSocket.instances.push(this);
    queueMicrotask(() => {
      this.readyState = MockWebSocket.OPEN;
      this.emit('open');
    });
  }

  addEventListener(type: string, callback: () => void): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(callback);
    this.listeners.set(type, listeners);
  }

  send(raw: string): void {
    const message = JSON.parse(raw) as {
      type: string;
      roomId?: string;
      displayName?: string;
      token?: string;
      to?: string;
      signalType?: string;
      data?: unknown;
    };
    this.sent.push(message);
    if (message.type === 'authenticate') {
      queueMicrotask(() => this.onmessage?.({
        data: JSON.stringify({ type: 'authenticated', expiresAt: Date.now() + 900_000 })
      }));
    }
    if (message.type === 'join') {
      queueMicrotask(() => this.onmessage?.({
        data: JSON.stringify({
          type: 'joined',
          selfId: 'player-1',
          roomId: message.roomId,
          displayName: message.displayName,
          maxRoomSize: 8,
          peers: MockWebSocket.joinPeers
        })
      }));
    }
  }

  receive(message: Record<string, unknown>): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  close(): void {
    this.readyState = 3;
    this.onclose?.();
    this.emit('close');
  }

  private emit(type: string): void {
    for (const callback of this.listeners.get(type) ?? []) callback();
  }
}

class MockPeerConnection {
  static configurations: RTCConfiguration[] = [];
  static reconfigurations: RTCConfiguration[] = [];
  static instances: MockPeerConnection[] = [];
  static offerOptions: Array<RTCOfferOptions | undefined> = [];
  connectionState = 'new';
  iceConnectionState = 'new';
  signalingState = 'stable';
  localDescription: (RTCSessionDescriptionInit & { toJSON: () => RTCSessionDescriptionInit }) | null = null;
  remoteDescription: RTCSessionDescriptionInit | null = null;
  localDescriptions: RTCSessionDescriptionInit[] = [];
  remoteDescriptions: RTCSessionDescriptionInit[] = [];
  addedCandidates: RTCIceCandidateInit[] = [];
  oniceconnectionstatechange: (() => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;

  constructor(configuration?: RTCConfiguration) {
    if (configuration) MockPeerConnection.configurations.push(configuration);
    MockPeerConnection.instances.push(this);
  }

  addTrack(): void {}

  setConfiguration(configuration: RTCConfiguration): void {
    MockPeerConnection.reconfigurations.push(configuration);
  }

  async createOffer(options?: RTCOfferOptions): Promise<RTCSessionDescriptionInit> {
    MockPeerConnection.offerOptions.push(options);
    return { type: 'offer', sdp: 'v=0\r\nmock-offer' };
  }

  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    return { type: 'answer', sdp: 'v=0\r\nmock-answer' };
  }

  async setLocalDescription(description?: RTCSessionDescriptionInit): Promise<void> {
    const next = description ?? { type: 'offer', sdp: 'v=0\r\nmock-offer' };
    this.localDescriptions.push(next);
    if (next.type === 'rollback') {
      this.localDescription = null;
      this.signalingState = 'stable';
      return;
    }
    this.localDescription = {
      ...next,
      toJSON: () => ({ type: next.type, sdp: next.sdp })
    } as RTCSessionDescriptionInit & { toJSON: () => RTCSessionDescriptionInit };
    this.signalingState = next.type === 'offer' ? 'have-local-offer' : 'stable';
  }

  async setRemoteDescription(description: RTCSessionDescriptionInit): Promise<void> {
    this.remoteDescriptions.push(description);
    this.remoteDescription = description;
    this.signalingState = description.type === 'offer' ? 'have-remote-offer' : 'stable';
  }

  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    this.addedCandidates.push(candidate);
  }

  setIceState(state: string): void {
    this.iceConnectionState = state;
    this.oniceconnectionstatechange?.();
  }

  close(): void {
    this.connectionState = 'closed';
    this.iceConnectionState = 'closed';
    this.signalingState = 'closed';
  }
}

function installVoiceBrowserMocks(getUserMedia: ReturnType<typeof vi.fn>): void {
  for (const name of ['navigator', 'WebSocket', 'RTCPeerConnection']) {
    if (!originalGlobals.has(name)) originalGlobals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  }
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { mediaDevices: { getUserMedia } }
  });
  Object.defineProperty(globalThis, 'WebSocket', { configurable: true, value: MockWebSocket });
  Object.defineProperty(globalThis, 'RTCPeerConnection', { configurable: true, value: MockPeerConnection });
  MockWebSocket.instances = [];
  MockPeerConnection.configurations = [];
  MockPeerConnection.reconfigurations = [];
  MockPeerConnection.instances = [];
  MockPeerConnection.offerOptions = [];
}

afterEach(() => {
  for (const [name, descriptor] of originalGlobals.entries()) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
  originalGlobals.clear();
  MockWebSocket.instances = [];
  MockWebSocket.joinPeers = [];
  MockPeerConnection.configurations = [];
  MockPeerConnection.reconfigurations = [];
  MockPeerConnection.instances = [];
  MockPeerConnection.offerOptions = [];
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('voice room input safety', () => {
  it('normalizes a room code case-insensitively and rejects unsafe values', () => {
    expect(normalizeVoiceRoomId('  CENTRAL-Atrium  ')).toBe('central-atrium');
    expect(normalizeVoiceRoomId('abc')).toBe('abc');
    expect(normalizeVoiceRoomId('a')).toBeNull();
    expect(normalizeVoiceRoomId('room with spaces')).toBeNull();
    expect(normalizeVoiceRoomId('<script>alert(1)</script>')).toBeNull();
  });

  it('sanitizes player names for the shared participant list', () => {
    expect(sanitizeVoiceDisplayName('  <Mira>    Visitor ')).toBe('Mira Visitor');
    expect(sanitizeVoiceDisplayName('')).toBe('Wanderer');
    expect(sanitizeVoiceDisplayName('a'.repeat(40))).toHaveLength(24);
  });


  it('validates short-lived ICE server configurations and rejects unsafe URLs', () => {
    expect(resolveVoiceIceServers([
      { urls: ['stun:stun.cloudflare.com:3478'] },
      { urls: 'turn:turn.cloudflare.com:3478?transport=udp', username: 'short-user', credential: 'short-password' }
    ])).toHaveLength(2);
    expect(() => resolveVoiceIceServers([{ urls: 'javascript:alert(1)' }])).toThrow(/URLs/);
    expect(() => resolveVoiceIceServers([{ urls: 'turn:relay.example:3478' }])).toThrow(/credentials/);
    expect(() => resolveVoiceIceServers([])).toThrow(/ICE server list/);
  });

  it('fetches fresh TURN credentials for a voice session and uses them for peer connections', async () => {
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    installVoiceBrowserMocks(getUserMedia);
    MockWebSocket.joinPeers = [{ id: 'peer-2', displayName: 'Pip' }];
    const getIceServers = vi.fn(async (token: string) => {
      expect(token).toBe('test-neon-jwt');
      return [{ urls: 'turn:turn.cloudflare.com:3478?transport=udp', username: 'ephemeral-user', credential: 'ephemeral-pass' }];
    });
    const client = new VoiceChatClient(
      'ws://localhost:8080/voice',
      {},
      testAccessToken,
      getIceServers
    );

    await client.join('central-atrium', 'Mira');
    expect(getIceServers).toHaveBeenCalledTimes(1);
    expect(MockPeerConnection.configurations[0]?.iceServers?.[0]).toMatchObject({
      urls: ['turn:turn.cloudflare.com:3478?transport=udp'],
      username: 'ephemeral-user',
      credential: 'ephemeral-pass'
    });
    client.leave();
  });


  it('refreshes TURN credentials before expiry and updates active peer connections', async () => {
    vi.useFakeTimers();
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    installVoiceBrowserMocks(vi.fn(async () => stream));
    MockWebSocket.joinPeers = [{ id: 'peer-2', displayName: 'Pip' }];
    let credentialVersion = 0;
    const getIceServers = vi.fn(async () => {
      credentialVersion += 1;
      return [{
        urls: 'turn:turn.cloudflare.com:3478?transport=udp',
        username: 'ephemeral-user-' + credentialVersion,
        credential: 'ephemeral-pass-' + credentialVersion
      }];
    });
    const client = new VoiceChatClient(
      'ws://localhost:8080/voice',
      {},
      testAccessToken,
      getIceServers
    );

    await client.join('central-atrium', 'Mira');
    expect(getIceServers).toHaveBeenCalledTimes(1);
    expect(MockPeerConnection.configurations[0]?.iceServers?.[0]).toMatchObject({
      username: 'ephemeral-user-1',
      credential: 'ephemeral-pass-1'
    });

    await vi.advanceTimersByTimeAsync(VOICE_ICE_REFRESH_INTERVAL_MS);

    expect(getIceServers).toHaveBeenCalledTimes(2);
    expect(MockPeerConnection.reconfigurations[0]?.iceServers?.[0]).toMatchObject({
      username: 'ephemeral-user-2',
      credential: 'ephemeral-pass-2'
    });
    expect(client.isJoined).toBe(true);
    client.leave();
    await vi.advanceTimersByTimeAsync(VOICE_ICE_REFRESH_INTERVAL_MS * 2);
    expect(getIceServers).toHaveBeenCalledTimes(2);
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('restarts a failed peer ICE connection using a fresh offer', async () => {
    vi.useFakeTimers();
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    installVoiceBrowserMocks(vi.fn(async () => stream));
    MockWebSocket.joinPeers = [{ id: 'peer-2', displayName: 'Pip' }];
    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, testAccessToken);
    await client.join('central-atrium', 'Mira');

    const peer = MockPeerConnection.instances[0];
    const socket = MockWebSocket.instances[0];
    expect(peer).toBeDefined();
    peer!.setIceState('failed');
    await vi.advanceTimersByTimeAsync(0);

    expect(MockPeerConnection.offerOptions).toContainEqual({ iceRestart: true });
    expect(socket?.sent.some((message) =>
      message.type === 'signal' && message.signalType === 'offer'
    )).toBe(true);

    client.leave();
    await vi.advanceTimersByTimeAsync(VOICE_ICE_DISCONNECTED_GRACE_MS * 2);
    expect(peer?.iceConnectionState).toBe('closed');
  });

  it('waits for a transient disconnect to recover before restarting ICE', async () => {
    vi.useFakeTimers();
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    installVoiceBrowserMocks(vi.fn(async () => stream));
    MockWebSocket.joinPeers = [{ id: 'peer-2', displayName: 'Pip' }];
    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, testAccessToken);
    await client.join('central-atrium', 'Mira');

    const peer = MockPeerConnection.instances[0]!;
    peer.setIceState('disconnected');
    await vi.advanceTimersByTimeAsync(VOICE_ICE_DISCONNECTED_GRACE_MS - 1);
    expect(MockPeerConnection.offerOptions).toHaveLength(0);

    peer.setIceState('connected');
    await vi.advanceTimersByTimeAsync(1);
    expect(MockPeerConnection.offerOptions).toHaveLength(0);

    peer.setIceState('disconnected');
    await vi.advanceTimersByTimeAsync(VOICE_ICE_DISCONNECTED_GRACE_MS);
    expect(MockPeerConnection.offerOptions).toContainEqual({ iceRestart: true });

    client.leave();
  });

  it('uses the polite peer to roll back a colliding offer and answer the remote offer', async () => {
    installVoiceBrowserMocks(vi.fn(async () => ({
      getTracks: () => [],
      getAudioTracks: () => []
    } as unknown as MediaStream)));
    MockWebSocket.joinPeers = [{ id: 'a-peer', displayName: 'Pip' }];
    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, testAccessToken);
    await client.join('central-atrium', 'Mira');

    const peer = MockPeerConnection.instances[0]!;
    const socket = MockWebSocket.instances[0]!;
    peer.signalingState = 'have-local-offer';
    peer.localDescription = {
      type: 'offer',
      sdp: 'v=0\\r\\nlocal-offer',
      toJSON: () => ({ type: 'offer', sdp: 'v=0\\r\\nlocal-offer' })
    };

    socket.receive({
      type: 'signal',
      from: 'a-peer',
      signalType: 'offer',
      data: { type: 'offer', sdp: 'v=0\\r\\nremote-offer' }
    });
    await vi.waitFor(() => expect(peer.remoteDescriptions).toHaveLength(1));

    expect(peer.localDescriptions.some((description) => description.type === 'rollback')).toBe(true);
    expect(socket.sent.some((message) => message.type === 'signal' && message.signalType === 'answer')).toBe(true);
    client.leave();
  });

  it('ignores a colliding offer on the deterministic impolite peer', async () => {
    installVoiceBrowserMocks(vi.fn(async () => ({
      getTracks: () => [],
      getAudioTracks: () => []
    } as unknown as MediaStream)));
    MockWebSocket.joinPeers = [{ id: 'z-peer', displayName: 'Pip' }];
    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, testAccessToken);
    await client.join('central-atrium', 'Mira');

    const peer = MockPeerConnection.instances[0]!;
    const socket = MockWebSocket.instances[0]!;
    peer.signalingState = 'have-local-offer';
    peer.localDescription = {
      type: 'offer',
      sdp: 'v=0\\r\\nlocal-offer',
      toJSON: () => ({ type: 'offer', sdp: 'v=0\\r\\nlocal-offer' })
    };

    socket.receive({
      type: 'signal',
      from: 'z-peer',
      signalType: 'offer',
      data: { type: 'offer', sdp: 'v=0\\r\\nremote-offer' }
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(peer.remoteDescriptions).toHaveLength(0);
    expect(socket.sent.some((message) => message.type === 'signal' && message.signalType === 'answer')).toBe(false);
    client.leave();
  });

  it('falls back to public STUN and retries TURN after an initial provider failure', async () => {
    vi.useFakeTimers();
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    installVoiceBrowserMocks(getUserMedia);
    MockWebSocket.joinPeers = [{ id: 'peer-2', displayName: 'Pip' }];
    const onStatus = vi.fn();
    const getIceServers = vi.fn()
      .mockRejectedValueOnce(new Error('TURN unavailable'))
      .mockResolvedValueOnce([{
        urls: 'turn:turn.cloudflare.com:3478?transport=udp',
        username: 'retry-user',
        credential: 'retry-secret'
      }]);
    const client = new VoiceChatClient(
      'ws://localhost:8080/voice',
      { onStatus },
      testAccessToken,
      getIceServers
    );

    await client.join('central-atrium', 'Mira');
    expect(MockPeerConnection.configurations[0]?.iceServers?.[0]?.urls).toBe('stun:stun.l.google.com:19302');
    expect(onStatus).toHaveBeenCalledWith('TURN relay is unavailable; trying direct peer-to-peer audio.');

    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(getIceServers).toHaveBeenCalledTimes(2);
    expect(MockPeerConnection.reconfigurations[0]?.iceServers?.[0]).toMatchObject({
      username: 'retry-user',
      credential: 'retry-secret'
    });

    client.leave();
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('requires secure WSS except on localhost development', () => {
    expect(resolveVoiceSignalingUrl('wss://voice.example.test')).toBe('wss://voice.example.test/voice');
    expect(resolveVoiceSignalingUrl('ws://localhost:8080/voice')).toBe('ws://localhost:8080/voice');
    expect(() => resolveVoiceSignalingUrl('http://voice.example.test')).toThrow(/WSS/);
    expect(() => resolveVoiceSignalingUrl('ws://voice.example.test')).toThrow(/WSS/);
    expect(() => resolveVoiceSignalingUrl('wss://voice.example.test/socket')).toThrow(/\/voice/);
    expect(() => resolveVoiceSignalingUrl('')).toThrow(/not configured/);
  });

  it('rejects voice access without an account token before requesting the microphone', async () => {
    const getUserMedia = vi.fn();
    installVoiceBrowserMocks(getUserMedia);
    const client = new VoiceChatClient('ws://localhost:8080/voice');
    await expect(client.join('central-atrium', 'Mira')).rejects.toThrow(/Sign in/);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it('requests the microphone only on join, mutes tracks and stops them on leave', async () => {
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    installVoiceBrowserMocks(getUserMedia);

    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, testAccessToken);
    expect(getUserMedia).not.toHaveBeenCalled();
    await client.join('central-atrium', 'Mira');
    expect(new URL(MockWebSocket.instances[0]!.url).searchParams.get('roomId')).toBe('central-atrium');

    expect(client.isJoined).toBe(true);
    expect(client.isActive).toBe(true);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    client.setMuted(true);
    expect(track.enabled).toBe(false);
    client.setMuted(false);
    expect(track.enabled).toBe(true);

    client.leave();
    expect(client.isJoined).toBe(false);
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('reconnects voice signaling with a fresh token without requesting the microphone again', async () => {
    vi.useFakeTimers();
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    const getAccessToken = vi.fn()
      .mockResolvedValueOnce('first-neon-jwt')
      .mockResolvedValueOnce('refreshed-neon-jwt');
    installVoiceBrowserMocks(getUserMedia);
    const onStatus = vi.fn();
    const client = new VoiceChatClient('ws://localhost:8080/voice', { onStatus }, getAccessToken);

    await client.join('central-atrium', 'Mira');
    const firstSocket = MockWebSocket.instances[0];
    expect(client.isJoined).toBe(true);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(firstSocket?.sent.map((message) => message.type)).toEqual(['authenticate', 'join']);

    firstSocket?.close();
    expect(client.isJoined).toBe(false);
    expect(client.isActive).toBe(true);
    expect(client.isReconnecting).toBe(true);
    client.setMuted(true);
    expect(track.enabled).toBe(false);
    client.setMuted(false);
    expect(track.enabled).toBe(true);
    expect(track.stop).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith('Voice signaling disconnected. Reconnecting…');

    await vi.advanceTimersByTimeAsync(500);
    expect(MockWebSocket.instances).toHaveLength(2);
    const secondSocket = MockWebSocket.instances[1];
    expect(secondSocket?.sent[0]).toMatchObject({
      type: 'authenticate',
      token: 'refreshed-neon-jwt'
    });
    expect(secondSocket?.sent[1]).toMatchObject({
      type: 'join',
      roomId: 'central-atrium',
      displayName: 'Mira'
    });
    expect(client.isJoined).toBe(true);
    expect(client.isReconnecting).toBe(false);
    firstSocket?.onmessage?.({ data: JSON.stringify({
      type: 'joined',
      selfId: 'stale-player',
      roomId: 'wrong-room',
      peers: []
    }) });
    expect(client.participants.some((participant) => participant.id === 'stale-player')).toBe(false);
    expect(getAccessToken).toHaveBeenCalledTimes(2);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(track.stop).not.toHaveBeenCalled();

    client.leave();
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(client.isJoined).toBe(false);
    expect(client.isActive).toBe(false);
  });

  it('stops the microphone when the account session expires during voice reconnect', async () => {
    vi.useFakeTimers();
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    const getAccessToken = vi.fn()
      .mockResolvedValueOnce('first-neon-jwt')
      .mockResolvedValueOnce(null);
    installVoiceBrowserMocks(getUserMedia);
    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, getAccessToken);
    await client.join('central-atrium', 'Mira');

    MockWebSocket.instances[0]?.close();
    await vi.advanceTimersByTimeAsync(500);

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(client.isActive).toBe(false);
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('does not reconnect voice after the player explicitly leaves', async () => {
    vi.useFakeTimers();
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    installVoiceBrowserMocks(getUserMedia);
    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, testAccessToken);
    await client.join('central-atrium', 'Mira');

    MockWebSocket.instances[0]?.close();
    client.leave();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('mutes one incoming participant locally without muting the microphone or other peers', async () => {
    const stream = { getTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream;
    installVoiceBrowserMocks(vi.fn(async () => stream));
    MockWebSocket.joinPeers = [{ id: 'peer-pip', displayName: 'Pip' }];
    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, testAccessToken);

    await client.join('central-atrium', 'Mira');
    expect(client.isPeerMuted('peer-pip')).toBe(false);
    expect(client.setPeerMuted('peer-pip', true)).toBe(true);
    expect(client.isPeerMuted('peer-pip')).toBe(true);
    expect(client.isMuted).toBe(false);
    expect(client.setPeerMuted('peer-pip', false)).toBe(true);
    expect(client.isPeerMuted('peer-pip')).toBe(false);
    expect(client.setPeerMuted('peer-that-left', true)).toBe(false);

    client.leave();
  });

  it('stops a microphone stream that resolves after the player already left the lobby', async () => {
    let resolveStream: ((stream: MediaStream) => void) | undefined;
    const getUserMedia = vi.fn(() => new Promise<MediaStream>((resolve) => { resolveStream = resolve; }));
    installVoiceBrowserMocks(getUserMedia);
    const client = new VoiceChatClient('ws://localhost:8080/voice', {}, testAccessToken);
    const joining = client.join('central-atrium', 'Mira');
    await Promise.resolve();
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    client.leave();
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    resolveStream?.(stream);

    await expect(joining).rejects.toThrow(/cancelled/);
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(MockWebSocket.instances).toHaveLength(0);
  });


  it('sends the account block list to voice and closes a blocked peer immediately', async () => {
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    installVoiceBrowserMocks(vi.fn(async () => stream));
    const blockedAccountId = 'pw_' + 'b'.repeat(32);
    MockWebSocket.joinPeers = [{
      id: 'peer-2',
      accountId: blockedAccountId,
      displayName: 'Pip'
    }];
    const client = new VoiceChatClient(
      'ws://localhost:8080/voice',
      {},
      testAccessToken,
      null,
      async () => [blockedAccountId]
    );

    await client.join('central-atrium', 'Mira');
    const socket = MockWebSocket.instances[0]!;
    expect(socket.sent.find((message) => message.type === 'join')).toMatchObject({
      type: 'join',
      blockedAccountIds: [blockedAccountId]
    });
    expect(client.participants.some((participant) => participant.accountId === blockedAccountId)).toBe(true);
    const remotePeer = MockPeerConnection.instances[0];
    expect(remotePeer).toBeDefined();

    client.updateBlockedAccountIds([blockedAccountId]);
    expect(socket.sent.find((message) => message.type === 'set-block-list')).toMatchObject({
      type: 'set-block-list',
      blockedAccountIds: [blockedAccountId]
    });
    expect(client.participants.some((participant) => participant.accountId === blockedAccountId)).toBe(false);
    expect(remotePeer?.connectionState).toBe('closed');

    client.updateBlockedAccountIds([]);
    socket.receive({
      type: 'block-list-updated',
      count: 0,
      peers: [{
        id: 'peer-2',
        accountId: blockedAccountId,
        displayName: 'Pip'
      }]
    });
    expect(client.participants.some((participant) => participant.accountId === blockedAccountId)).toBe(true);
    expect(MockPeerConnection.instances).toHaveLength(2);
    expect(MockPeerConnection.instances[1]?.connectionState).not.toBe('closed');
    client.leave();
  });

  it('fails closed and releases microphone tracks when player safety settings are invalid', async () => {
    const track = { enabled: true, stop: vi.fn() };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    installVoiceBrowserMocks(vi.fn(async () => stream));
    const client = new VoiceChatClient(
      'ws://localhost:8080/voice',
      {},
      testAccessToken,
      null,
      async () => ['raw-user-subject']
    );

    await expect(client.join('central-atrium', 'Mira')).rejects.toThrow(/safety settings/);
    expect(client.isJoined).toBe(false);
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(MockWebSocket.instances[0]?.readyState).toBe(3);
  });

});
