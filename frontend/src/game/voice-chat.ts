export interface VoiceParticipant {
  id: string;
  displayName: string;
  self: boolean;
  accountId?: string;
}

export type VoiceAccessTokenProvider = () => Promise<string | null>;
export type VoiceIceServersProvider = (accessToken: string) => Promise<unknown>;

export interface VoiceChatCallbacks {
  onStatus?: (message: string) => void;
  onParticipants?: (participants: VoiceParticipant[]) => void;
  onMutedChange?: (muted: boolean) => void;
  onError?: (message: string) => void;
}

interface PeerConnectionEntry {
  id: string;
  displayName: string;
  accountId?: string;
  connection: RTCPeerConnection;
  audio: HTMLAudioElement | null;
  muted: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  restartTimer: ReturnType<typeof setTimeout> | null;
  restartAttempts: number;
  recoveryExhausted: boolean;
}

interface ServerMessage {
  type?: string;
  [key: string]: unknown;
}

export const VOICE_ICE_REFRESH_INTERVAL_MS = 45 * 60 * 1000;
export const VOICE_ICE_REFRESH_RETRY_MS = 5 * 60 * 1000;
export const VOICE_ICE_DISCONNECTED_GRACE_MS = 8_000;
export const VOICE_ICE_RESTART_RETRY_MS = 5_000;
export const MAX_VOICE_ICE_RESTART_ATTEMPTS = 3;

const PUBLIC_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
];

export function resolveVoiceIceServers(value: unknown): RTCIceServer[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) {
    throw new Error('The voice service returned an invalid ICE server list.');
  }
  const servers: RTCIceServer[] = [];
  for (const candidate of value) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      throw new Error('The voice service returned an invalid ICE server entry.');
    }
    const server = candidate as Record<string, unknown>;
    const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
    if (urls.length < 1 || urls.length > 8 ||
        !urls.every((url) => typeof url === 'string' && url.length <= 256 &&
          /^(stun|stuns|turn|turns):/i.test(url))) {
      throw new Error('The voice service returned invalid ICE server URLs.');
    }
    if (server.username !== undefined &&
        (typeof server.username !== 'string' || server.username.length > 256)) {
      throw new Error('The voice service returned an invalid ICE username.');
    }
    if (server.credential !== undefined &&
        (typeof server.credential !== 'string' || server.credential.length > 512)) {
      throw new Error('The voice service returned an invalid ICE credential.');
    }
    if (urls.some((url) => /^(turn|turns):/i.test(url)) &&
        (typeof server.username !== 'string' || typeof server.credential !== 'string')) {
      throw new Error('TURN relay credentials are missing.');
    }
    servers.push({
      urls: urls as string[],
      ...(typeof server.username === 'string' ? { username: server.username } : {}),
      ...(typeof server.credential === 'string' ? { credential: server.credential } : {}),
      ...(server.credentialType === 'oauth' ? { credentialType: 'oauth' as const } : {})
    });
  }
  return servers;
}

export function normalizeVoiceRoomId(value: string): string | null {
  const normalized = String(value ?? '').trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{2,31}$/.test(normalized) ? normalized : null;
}

export function sanitizeVoiceDisplayName(value: string): string {
  const cleaned = String(value ?? '').normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ').trim().slice(0, 24);
  return cleaned || 'Wanderer';
}

export function resolveVoiceSignalingUrl(value: string): string {
  const raw = String(value ?? '').trim();
  if (!raw) throw new Error('Voice is not configured yet.');
  let url: URL;
  try { url = new URL(raw); }
  catch { throw new Error('The voice signaling URL is invalid.'); }
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'wss:' && !(url.protocol === 'ws:' && isLocal)) {
    throw new Error('Voice signaling must use secure WSS in production.');
  }
  if (url.pathname === '/' || !url.pathname) url.pathname = '/voice';
  if (url.pathname !== '/voice') throw new Error('The voice signaling endpoint must end with /voice.');
  return url.toString();
}

/**
 * Small-group, peer-to-peer WebRTC audio. The signaling service exchanges only
 * room presence and WebRTC setup messages; microphone media bypasses it.
 */
export class VoiceChatClient {
  private readonly signalingUrl: string;
  private readonly callbacks: VoiceChatCallbacks;
  private socket: WebSocket | null = null;
  private localStream: MediaStream | null = null;
  private selfId: string | null = null;
  private roomId: string | null = null;
  private desiredRoomId: string | null = null;
  private displayName = 'Wanderer';
  private shouldReconnect = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private muted = false;
  private peers = new Map<string, PeerConnectionEntry>();
  private participantsById = new Map<string, VoiceParticipant>();
  private resolveJoin: (() => void) | null = null;
  private rejectJoin: ((error: Error) => void) | null = null;
  private joinTimer: ReturnType<typeof setTimeout> | null = null;
  private joinGeneration = 0;
  private readonly getAccessToken: VoiceAccessTokenProvider;
  private readonly getIceServers: VoiceIceServersProvider | null;
  private readonly getBlockedAccountIds: () => Promise<string[]>;
  private iceServers: RTCIceServer[] = PUBLIC_STUN_SERVERS;
  private resolveAuth: (() => void) | null = null;
  private rejectAuth: ((error: Error) => void) | null = null;
  private authTimer: ReturnType<typeof setTimeout> | null = null;
  private authRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private iceRefreshTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    signalingUrl: string,
    callbacks: VoiceChatCallbacks = {},
    getAccessToken: VoiceAccessTokenProvider = async () => null,
    getIceServers: VoiceIceServersProvider | null = null,
    getBlockedAccountIds: () => Promise<string[]> = async () => []
  ) {
    this.signalingUrl = resolveVoiceSignalingUrl(signalingUrl);
    this.callbacks = callbacks;
    this.getAccessToken = getAccessToken;
    this.getIceServers = getIceServers;
    this.getBlockedAccountIds = getBlockedAccountIds;
  }

  get isJoined(): boolean {
    return Boolean(this.socket && this.socket.readyState === WebSocket.OPEN && this.roomId);
  }

  get isActive(): boolean {
    return this.shouldReconnect || Boolean(this.localStream);
  }

  get isReconnecting(): boolean {
    return this.shouldReconnect && Boolean(this.localStream) && !this.isJoined;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get participants(): VoiceParticipant[] {
    return [...this.participantsById.values()];
  }

  async join(roomCode: string, displayName: string): Promise<void> {
    if (this.socket || this.localStream || this.shouldReconnect) throw new Error('You are already connecting to voice.');
    const roomId = normalizeVoiceRoomId(roomCode);
    if (!roomId) throw new Error('Room codes must be 3–32 letters, numbers, dashes or underscores.');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser cannot access a microphone. Use a supported browser over HTTPS.');
    }
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('This browser does not support WebRTC voice.');
    }
    if (typeof window !== 'undefined' && !window.isSecureContext &&
        window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      throw new Error('Microphone access requires HTTPS.');
    }

    const generation = ++this.joinGeneration;
    const accessToken = await this.getAccessToken();
    if (!accessToken) throw new Error('Sign in to your ASTRIX account before joining voice.');
    this.callbacks.onStatus?.('Requesting microphone permission…');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Microphone access was denied.';
      throw new Error(reason);
    }
    if (generation !== this.joinGeneration) {
      for (const track of stream.getTracks()) track.stop();
      throw new Error('Voice connection was cancelled.');
    }

    this.localStream = stream;
    this.muted = false;
    this.desiredRoomId = roomId;
    this.displayName = sanitizeVoiceDisplayName(displayName);
    this.shouldReconnect = true;
    this.reconnectAttempt = 0;
    this.callbacks.onMutedChange?.(false);

    try {
      await this.connectSignalingAndJoin(accessToken, roomId, this.displayName);
      if (generation !== this.joinGeneration || !this.shouldReconnect) {
        throw new Error('Voice connection was cancelled.');
      }
      this.callbacks.onStatus?.('Connected to voice room ' + roomId + '.');
    } catch (error) {
      if (generation === this.joinGeneration) this.leave();
      throw error instanceof Error ? error : new Error('Could not join the voice room.');
    }
  }

  private async connectSignalingAndJoin(token: string, roomId: string, displayName: string): Promise<void> {
    if (this.socket) throw new Error('A voice signaling connection is already active.');
    this.clearIceRefreshTimer();
    let iceRefreshDelay = VOICE_ICE_REFRESH_INTERVAL_MS;
    if (this.getIceServers) {
      try {
        this.iceServers = resolveVoiceIceServers(await this.getIceServers(token));
      } catch {
        this.iceServers = PUBLIC_STUN_SERVERS;
        // TURN may be temporarily unconfigured or rate-limited. Retry sooner
        // than the normal pre-expiry refresh while keeping voice usable via STUN.
        iceRefreshDelay = VOICE_ICE_REFRESH_RETRY_MS;
        this.callbacks.onStatus?.('TURN relay is unavailable; trying direct peer-to-peer audio.');
      }
    }
    const socketUrl = new URL(this.signalingUrl);
    socketUrl.searchParams.set('roomId', roomId);
    const socket = new WebSocket(socketUrl.toString());
    this.socket = socket;
    socket.onmessage = (event) => {
      if (this.socket !== socket) return;
      void this.handleSocketMessage(event.data);
    };
    socket.onclose = () => this.handleUnexpectedClose(socket);
    socket.onerror = () => this.callbacks.onError?.('The voice signaling connection failed.');

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Could not connect to the voice service.')), 10_000);
      socket.addEventListener('open', () => { clearTimeout(timeout); resolve(); }, { once: true });
      socket.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('Could not connect to the voice service.')); }, { once: true });
      socket.addEventListener('close', () => { clearTimeout(timeout); reject(new Error('The voice service closed the connection.')); }, { once: true });
    });
    await this.authenticateSocket(token);
    const blockedAccountIds = await this.getBlockedAccountIds();
    if (!Array.isArray(blockedAccountIds) || blockedAccountIds.length > 500 ||
        !blockedAccountIds.every((id) => typeof id === "string" && /^pw_[0-9a-f]{32}$/.test(id))) {
      throw new Error("Your player safety settings could not be loaded. Refresh them before joining voice.");
    }

    const joined = new Promise<void>((resolve, reject) => {
      this.resolveJoin = resolve;
      this.rejectJoin = reject;
      this.joinTimer = setTimeout(() => {
        this.rejectPendingJoin(new Error('The voice room did not respond. Please try again.'));
      }, 10_000);
    });
    socket.send(JSON.stringify({
      type: 'join',
      roomId,
      displayName,
      blockedAccountIds
    }));
    await joined;
    this.scheduleIceServerRefresh(iceRefreshDelay);
  }
  private async authenticateSocket(token: string): Promise<void> {
    const authenticated = new Promise<void>((resolve, reject) => {
      this.resolveAuth = resolve;
      this.rejectAuth = reject;
      this.authTimer = setTimeout(() => {
        this.rejectPendingAuthentication(new Error('Account authentication timed out. Please reconnect.'));
      }, 10_000);
    });
    this.socket?.send(JSON.stringify({ type: 'authenticate', token }));
    await authenticated;
    this.scheduleAuthRefresh();
  }

  private resolvePendingAuthentication(): void {
    if (this.authTimer) clearTimeout(this.authTimer);
    this.authTimer = null;
    const resolve = this.resolveAuth;
    this.resolveAuth = null;
    this.rejectAuth = null;
    resolve?.();
  }

  private rejectPendingAuthentication(error: Error): void {
    if (this.authTimer) clearTimeout(this.authTimer);
    this.authTimer = null;
    const reject = this.rejectAuth;
    this.resolveAuth = null;
    this.rejectAuth = null;
    reject?.(error);
  }

  private scheduleAuthRefresh(): void {
    if (this.authRefreshTimer) clearTimeout(this.authRefreshTimer);
    this.authRefreshTimer = setTimeout(() => {
      this.authRefreshTimer = null;
      void this.refreshAuthentication();
    }, 10 * 60 * 1000);
  }

  private async refreshAuthentication(): Promise<void> {
    const socket = this.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN || !this.isJoined) return;
    try {
      const token = await this.getAccessToken();
      if (!token) {
        const reason = 'Your account session ended. Sign in again to stay in voice.';
        this.callbacks.onError?.(reason);
        this.leave();
        this.callbacks.onStatus?.(reason);
        return;
      }
      if (this.socket !== socket || socket.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify({ type: 'authenticate', token }));
      this.scheduleAuthRefresh();
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Could not refresh the account session.';
      this.callbacks.onError?.(reason);
      if (this.socket === socket && this.shouldReconnect) {
        try { socket.close(1011, 'Temporary authentication refresh failure'); } catch { this.leave(); }
      } else {
        this.leave();
      }
    }
  }

  updateBlockedAccountIds(accountIds: string[]): void {
    const valid = Array.isArray(accountIds)
      ? [...new Set(accountIds.filter((id) => typeof id === "string" && /^pw_[0-9a-f]{32}$/.test(id)))].slice(0, 500)
      : [];
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type: "set-block-list", blockedAccountIds: valid }));
    }
    for (const participant of [...this.participantsById.values()]) {
      if (!participant.self && participant.accountId && valid.includes(participant.accountId)) {
        this.removePeer(participant.id);
      }
    }
  }

  setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    for (const track of this.localStream?.getAudioTracks() ?? []) track.enabled = !this.muted;
    this.callbacks.onMutedChange?.(this.muted);
  }

  setPeerMuted(peerId: string, muted: boolean): boolean {
    const entry = this.peers.get(peerId);
    if (!entry) return false;
    entry.muted = Boolean(muted);
    if (entry.audio) entry.audio.muted = entry.muted;
    return true;
  }

  isPeerMuted(peerId: string): boolean {
    return this.peers.get(peerId)?.muted ?? false;
  }

  leave(): void {
    this.joinGeneration += 1;
    this.shouldReconnect = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.reconnectAttempt = 0;
    if (this.authRefreshTimer) clearTimeout(this.authRefreshTimer);
    this.authRefreshTimer = null;
    this.clearIceRefreshTimer();
    this.rejectPendingAuthentication(new Error('Voice connection was closed.'));
    const socket = this.socket;
    this.socket = null;
    if (socket && socket.readyState === WebSocket.OPEN) {
      try { socket.send(JSON.stringify({ type: 'leave' })); } catch { /* Socket is closing. */ }
    }
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close(1000, 'Player left voice');
    this.rejectPendingJoin(new Error('Voice connection was closed.'));
    this.cleanupMediaAndPeers();
    this.desiredRoomId = null;
    this.callbacks.onStatus?.('Left the voice room.');
  }

  private async handleSocketMessage(raw: unknown): Promise<void> {
    if (typeof raw !== 'string') return;
    let message: ServerMessage;
    try { message = JSON.parse(raw) as ServerMessage; }
    catch { return; }

    if (message.type === 'authenticated') {
      this.resolvePendingAuthentication();
      return;
    }

    if (message.type === 'error') {
      const error = typeof message.message === 'string' ? message.message : 'The voice service returned an error.';
      this.callbacks.onError?.(error);
      if (this.rejectAuth) this.rejectPendingAuthentication(new Error(error));
      if (this.rejectJoin) this.rejectPendingJoin(new Error(error));
      if (['AUTH_REQUIRED', 'AUTH_EXPIRED', 'AUTH_IDENTITY_CHANGED', 'ACCOUNT_SESSION_LIMIT'].includes(String(message.code))) {
        this.leave();
        this.callbacks.onStatus?.(error);
      }
      return;
    }

    if (message.type === 'joined') {
      if (typeof message.selfId !== 'string' || typeof message.roomId !== 'string' || !Array.isArray(message.peers)) {
        this.rejectPendingJoin(new Error('The voice service returned an invalid room response.'));
        return;
      }
      this.selfId = message.selfId;
      this.roomId = message.roomId;
      this.participantsById.clear();
      this.participantsById.set(this.selfId, {
        id: this.selfId,
        accountId: typeof message.selfAccountId === "string" && /^pw_[0-9a-f]{32}$/.test(message.selfAccountId)
          ? message.selfAccountId
          : undefined,
        displayName: typeof message.displayName === 'string' ? message.displayName : 'You',
        self: true
      });
      for (const item of message.peers) {
        if (!item || typeof item.id !== 'string' || typeof item.displayName !== 'string') continue;
        const accountId = typeof item.accountId === "string" && /^pw_[0-9a-f]{32}$/.test(item.accountId)
          ? item.accountId
          : undefined;
        this.participantsById.set(item.id, { id: item.id, accountId, displayName: item.displayName, self: false });
        this.ensurePeer(item.id, item.displayName, accountId);
      }
      this.emitParticipants();
      this.resolvePendingJoin();
      return;
    }

    if (message.type === 'block-list-updated' && Array.isArray(message.peers)) {
      const visiblePeers = new Map<string, { id: string; accountId?: string; displayName: string }>();
      for (const item of message.peers) {
        if (!item || typeof item.id !== 'string' || typeof item.displayName !== 'string') continue;
        const accountId = typeof item.accountId === 'string' && /^pw_[0-9a-f]{32}$/.test(item.accountId)
          ? item.accountId
          : undefined;
        visiblePeers.set(item.id, { id: item.id, accountId, displayName: item.displayName });
      }

      for (const participant of [...this.participantsById.values()]) {
        if (!participant.self && !visiblePeers.has(participant.id)) this.removePeer(participant.id);
      }
      for (const peer of visiblePeers.values()) {
        const existing = this.participantsById.get(peer.id);
        this.participantsById.set(peer.id, { ...peer, self: false });
        if (!existing) {
          const entry = this.ensurePeer(peer.id, peer.displayName, peer.accountId);
          void this.createOffer(entry);
        }
      }
      this.emitParticipants();
      return;
    }

    if (message.type === 'peer-joined') {
      const peer = message.peer as { id?: unknown; accountId?: unknown; displayName?: unknown } | undefined;
      if (!peer || typeof peer.id !== 'string' || typeof peer.displayName !== 'string') return;
      const accountId = typeof peer.accountId === "string" && /^pw_[0-9a-f]{32}$/.test(peer.accountId)
        ? peer.accountId
        : undefined;
      this.participantsById.set(peer.id, { id: peer.id, accountId, displayName: peer.displayName, self: false });
      this.emitParticipants();
      const entry = this.ensurePeer(peer.id, peer.displayName, accountId);
      void this.createOffer(entry);
      return;
    }

    if (message.type === 'blocked-by-player' && typeof message.accountId === 'string') {
      for (const participant of this.participantsById.values()) {
        if (!participant.self && participant.accountId === message.accountId) {
          this.removePeer(participant.id);
        }
      }
      return;
    }

    if (message.type === 'peer-left' && typeof message.peerId === 'string') {
      this.removePeer(message.peerId);
      return;
    }

    if (message.type === 'signal' && typeof message.from === 'string' && typeof message.signalType === 'string') {
      const fromName = typeof message.fromName === 'string' ? message.fromName : 'Player';
      const fromAccountId = typeof message.fromAccountId === "string" && /^pw_[0-9a-f]{32}$/.test(message.fromAccountId)
        ? message.fromAccountId
        : undefined;
      const entry = this.ensurePeer(message.from, fromName, fromAccountId);
      await this.handlePeerSignal(entry, message.signalType, message.data);
    }
  }

  private ensurePeer(id: string, displayName: string, accountId?: string): PeerConnectionEntry {
    const existing = this.peers.get(id);
    if (existing) {
      existing.displayName = displayName;
      if (accountId) existing.accountId = accountId;
      return existing;
    }
    const connection = new RTCPeerConnection({ iceServers: this.iceServers });
    const entry: PeerConnectionEntry = {
      id,
      displayName,
      ...(accountId ? { accountId } : {}),
      connection,
      audio: null,
      muted: false,
      pendingCandidates: [],
      // A deterministic tie-breaker gives exactly one side the polite role,
      // avoiding two peers repeatedly colliding during ICE restarts.
      polite: Boolean(this.selfId && this.selfId.localeCompare(id) > 0),
      makingOffer: false,
      ignoreOffer: false,
      isSettingRemoteAnswerPending: false,
      restartTimer: null,
      restartAttempts: 0,
      recoveryExhausted: false
    };
    this.peers.set(id, entry);

    for (const track of this.localStream?.getTracks() ?? []) connection.addTrack(track, this.localStream as MediaStream);
    connection.onicecandidate = (event) => {
      if (event.candidate) this.sendSignal(id, 'ice', event.candidate.toJSON());
    };
    connection.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      this.attachRemoteAudio(entry, stream);
    };
    connection.oniceconnectionstatechange = () => this.handlePeerIceConnectionState(entry);
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'failed' && connection.iceConnectionState === 'failed') {
        this.handlePeerIceConnectionState(entry);
      }
    };
    return entry;
  }

  private async createOffer(entry: PeerConnectionEntry, iceRestart = false): Promise<boolean> {
    const connection = entry.connection;
    if (entry.makingOffer || connection.signalingState !== 'stable' ||
        !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;

    entry.makingOffer = true;
    try {
      const offer = await connection.createOffer(iceRestart ? { iceRestart: true } : undefined);
      if (this.peers.get(entry.id) !== entry || !this.shouldReconnect ||
          !this.socket || this.socket.readyState !== WebSocket.OPEN ||
          connection.signalingState !== 'stable') return false;
      await connection.setLocalDescription(offer);
      if (connection.localDescription) {
        this.sendSignal(entry.id, 'offer', connection.localDescription.toJSON());
        return true;
      }
      return false;
    } catch {
      this.callbacks.onError?.(
        iceRestart
          ? 'Could not restart the audio connection with ' + entry.displayName + '.'
          : 'Could not start the voice connection with ' + entry.displayName + '.'
      );
      return false;
    } finally {
      entry.makingOffer = false;
    }
  }

  private handlePeerIceConnectionState(entry: PeerConnectionEntry): void {
    if (this.peers.get(entry.id) !== entry) return;
    const state = entry.connection.iceConnectionState;
    if (state === 'connected' || state === 'completed') {
      if (entry.restartTimer) clearTimeout(entry.restartTimer);
      entry.restartTimer = null;
      if (entry.restartAttempts > 0) {
        this.callbacks.onStatus?.('Voice connection restored with ' + entry.displayName + '.');
      }
      entry.restartAttempts = 0;
      entry.recoveryExhausted = false;
      return;
    }
    if (state === 'failed') {
      this.schedulePeerIceRecovery(entry, 0, true);
    } else if (state === 'disconnected') {
      this.schedulePeerIceRecovery(entry, VOICE_ICE_DISCONNECTED_GRACE_MS);
    }
  }

  private schedulePeerIceRecovery(
    entry: PeerConnectionEntry,
    delay: number,
    replaceExisting = false
  ): void {
    if (!this.shouldReconnect || !this.socket || this.socket.readyState !== WebSocket.OPEN ||
        !this.localStream || this.peers.get(entry.id) !== entry || entry.recoveryExhausted) return;
    if (entry.restartTimer) {
      if (!replaceExisting) return;
      clearTimeout(entry.restartTimer);
    }
    entry.restartTimer = setTimeout(() => {
      entry.restartTimer = null;
      void this.restartPeerIce(entry);
    }, delay);
  }

  private async restartPeerIce(entry: PeerConnectionEntry): Promise<void> {
    if (!this.shouldReconnect || !this.socket || this.socket.readyState !== WebSocket.OPEN ||
        !this.localStream || this.peers.get(entry.id) !== entry) return;
    const state = entry.connection.iceConnectionState;
    if (state === 'connected' || state === 'completed' ||
        (state !== 'failed' && state !== 'disconnected')) return;
    if (entry.connection.signalingState !== 'stable' || entry.makingOffer) {
      this.schedulePeerIceRecovery(entry, VOICE_ICE_RESTART_RETRY_MS);
      return;
    }
    if (entry.restartAttempts >= MAX_VOICE_ICE_RESTART_ATTEMPTS) {
      if (!entry.recoveryExhausted) {
        entry.recoveryExhausted = true;
        this.callbacks.onError?.(
          'The audio connection with ' + entry.displayName +
          ' could not recover after several attempts. Rejoin the voice room or check your network.'
        );
      }
      return;
    }

    entry.restartAttempts += 1;
    const restarted = await this.createOffer(entry, true);
    if (!restarted && entry.restartAttempts < MAX_VOICE_ICE_RESTART_ATTEMPTS) {
      this.schedulePeerIceRecovery(entry, VOICE_ICE_RESTART_RETRY_MS);
    } else if (!restarted && !entry.recoveryExhausted) {
      entry.recoveryExhausted = true;
      this.callbacks.onError?.(
        'The audio connection with ' + entry.displayName +
        ' could not be restarted. Rejoin the voice room or check your network.'
      );
    }
  }

  private async handlePeerSignal(
    entry: PeerConnectionEntry,
    signalType: string,
    data: unknown
  ): Promise<void> {
    try {
      if (signalType === 'offer' || signalType === 'answer') {
        const description = data as RTCSessionDescriptionInit;
        if (!description || description.type !== signalType || typeof description.sdp !== 'string') return;

        const connection = entry.connection;
        const readyForOffer = !entry.makingOffer &&
          (connection.signalingState === 'stable' || entry.isSettingRemoteAnswerPending);
        const offerCollision = description.type === 'offer' && !readyForOffer;
        entry.ignoreOffer = !entry.polite && offerCollision;
        if (entry.ignoreOffer) {
          // Candidates belonging to an ignored colliding offer must not leak
          // into the next negotiation.
          entry.pendingCandidates = [];
          return;
        }

        if (offerCollision) {
          await connection.setLocalDescription({ type: 'rollback' });
        }
        entry.isSettingRemoteAnswerPending = description.type === 'answer';
        await connection.setRemoteDescription(description);
        entry.isSettingRemoteAnswerPending = false;
        entry.ignoreOffer = false;
        await this.flushPendingCandidates(entry);

        if (description.type === 'offer') {
          const answer = await connection.createAnswer();
          await connection.setLocalDescription(answer);
          if (connection.localDescription) {
            this.sendSignal(entry.id, 'answer', connection.localDescription.toJSON());
          }
        }
        return;
      }
      if (signalType === 'ice') {
        const candidate = data as RTCIceCandidateInit;
        if (!candidate || typeof candidate.candidate !== 'string' || entry.ignoreOffer) return;
        if (entry.connection.remoteDescription) await entry.connection.addIceCandidate(candidate);
        else entry.pendingCandidates.push(candidate);
      }
    } catch {
      entry.isSettingRemoteAnswerPending = false;
      this.callbacks.onError?.('A voice connection update failed for ' + entry.displayName + '.');
    }
  }

  private async flushPendingCandidates(entry: PeerConnectionEntry): Promise<void> {
    const candidates = entry.pendingCandidates.splice(0);
    for (const candidate of candidates) await entry.connection.addIceCandidate(candidate);
  }

  private attachRemoteAudio(entry: PeerConnectionEntry, stream: MediaStream): void {
    if (!entry.audio) {
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', '');
      audio.dataset.voicePeerId = entry.id;
      audio.hidden = true;
      audio.muted = entry.muted;
      document.body.append(audio);
      entry.audio = audio;
    }
    entry.audio.srcObject = stream;
    void entry.audio.play().catch(() => {
      this.callbacks.onStatus?.('Tap the page once to allow incoming voice audio.');
    });
  }

  private sendSignal(to: string, signalType: 'offer' | 'answer' | 'ice', data: unknown): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify({ type: 'signal', to, signalType, data }));
  }

  private removePeer(id: string): void {
    const entry = this.peers.get(id);
    if (entry) {
      if (entry.restartTimer) clearTimeout(entry.restartTimer);
      entry.restartTimer = null;
      entry.connection.onicecandidate = null;
      entry.connection.ontrack = null;
      entry.connection.oniceconnectionstatechange = null;
      entry.connection.onconnectionstatechange = null;
      entry.connection.close();
      if (entry.audio) {
        entry.audio.pause();
        entry.audio.srcObject = null;
        entry.audio.remove();
      }
      this.peers.delete(id);
    }
    this.participantsById.delete(id);
    this.emitParticipants();
  }

  private emitParticipants(): void {
    this.callbacks.onParticipants?.(this.participants);
  }

  private resolvePendingJoin(): void {
    if (this.joinTimer) clearTimeout(this.joinTimer);
    this.joinTimer = null;
    const resolve = this.resolveJoin;
    this.resolveJoin = null;
    this.rejectJoin = null;
    resolve?.();
  }

  private rejectPendingJoin(error: Error): void {
    if (this.joinTimer) clearTimeout(this.joinTimer);
    this.joinTimer = null;
    const reject = this.rejectJoin;
    this.resolveJoin = null;
    this.rejectJoin = null;
    reject?.(error);
  }

  private cleanupPeerConnections(): void {
    for (const entry of this.peers.values()) {
      if (entry.restartTimer) clearTimeout(entry.restartTimer);
      entry.restartTimer = null;
      entry.connection.onicecandidate = null;
      entry.connection.ontrack = null;
      entry.connection.oniceconnectionstatechange = null;
      entry.connection.onconnectionstatechange = null;
      entry.connection.close();
      if (entry.audio) {
        entry.audio.pause();
        entry.audio.srcObject = null;
        entry.audio.remove();
      }
    }
    this.peers.clear();
    this.participantsById.clear();
    this.selfId = null;
    this.emitParticipants();
  }

  private cleanupMediaAndPeers(): void {
    this.cleanupPeerConnections();
    for (const track of this.localStream?.getTracks() ?? []) track.stop();
    this.localStream = null;
    this.roomId = null;
    this.muted = false;
    this.callbacks.onMutedChange?.(false);
  }

  private clearIceRefreshTimer(): void {
    if (this.iceRefreshTimer) clearTimeout(this.iceRefreshTimer);
    this.iceRefreshTimer = null;
  }

  private scheduleIceServerRefresh(delay = VOICE_ICE_REFRESH_INTERVAL_MS): void {
    this.clearIceRefreshTimer();
    if (!this.getIceServers || !this.shouldReconnect || !this.socket ||
        this.socket.readyState !== WebSocket.OPEN || !this.localStream) return;
    this.iceRefreshTimer = setTimeout(() => {
      this.iceRefreshTimer = null;
      void this.refreshIceServers();
    }, delay);
  }

  /**
   * Cloudflare TURN credentials expire after one hour. Refresh them before
   * expiry and update every active peer connection without restarting the
   * signaling session or asking the player for microphone permission again.
   */
  private async refreshIceServers(): Promise<void> {
    if (!this.getIceServers || !this.shouldReconnect || !this.socket ||
        this.socket.readyState !== WebSocket.OPEN || !this.localStream) return;
    try {
      const token = await this.getAccessToken();
      if (!token) {
        const reason = 'Your account session ended. Sign in again to stay in voice.';
        this.callbacks.onError?.(reason);
        this.leave();
        this.callbacks.onStatus?.(reason);
        return;
      }
      const servers = resolveVoiceIceServers(await this.getIceServers(token));
      if (!this.shouldReconnect || !this.socket || this.socket.readyState !== WebSocket.OPEN) return;
      this.iceServers = servers;
      for (const entry of this.peers.values()) {
        try {
          entry.connection.setConfiguration({ iceServers: servers });
          this.handlePeerIceConnectionState(entry);
        } catch {
          // A peer may close while credentials are being refreshed. Other
          // participants still receive the updated configuration.
        }
      }
      this.scheduleIceServerRefresh();
    } catch {
      this.callbacks.onError?.('TURN credentials could not be refreshed; the current voice connection will keep running.');
      this.scheduleIceServerRefresh(VOICE_ICE_REFRESH_RETRY_MS);
    }
  }

  private scheduleReconnect(): void {
    if (!this.shouldReconnect || this.reconnectTimer || !this.localStream || !this.desiredRoomId) return;
    const delay = Math.min(500 * (2 ** this.reconnectAttempt), 15_000);
    this.reconnectAttempt = Math.min(this.reconnectAttempt + 1, 6);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.reconnectSignaling();
    }, delay);
  }

  private async reconnectSignaling(): Promise<void> {
    if (!this.shouldReconnect || this.socket || !this.localStream || !this.desiredRoomId) return;
    const generation = this.joinGeneration;
    const roomId = this.desiredRoomId;
    const displayName = this.displayName;
    try {
      const token = await this.getAccessToken();
      if (!token) {
        const reason = 'Your account session ended. Sign in again to stay in voice.';
        this.callbacks.onError?.(reason);
        this.leave();
        this.callbacks.onStatus?.(reason);
        return;
      }
      if (generation !== this.joinGeneration || !this.shouldReconnect) return;
      await this.connectSignalingAndJoin(token, roomId, displayName);
      if (generation !== this.joinGeneration || !this.shouldReconnect) return;
      this.reconnectAttempt = 0;
      this.callbacks.onStatus?.('Voice reconnected to room ' + roomId + '.');
    } catch (error) {
      if (generation !== this.joinGeneration || !this.shouldReconnect) return;
      const failedSocket = this.socket as WebSocket | null;
      this.socket = null;
      if (failedSocket && failedSocket.readyState < WebSocket.CLOSING) {
        try { failedSocket.close(1011, 'Voice reconnect retry'); } catch { /* Socket already closed. */ }
      }
      this.rejectPendingAuthentication(new Error('Voice reconnect attempt failed.'));
      this.rejectPendingJoin(new Error('Voice reconnect attempt failed.'));
      this.roomId = null;
      this.cleanupPeerConnections();
      this.callbacks.onStatus?.('Voice reconnect failed. Retrying…');
      this.scheduleReconnect();
    }
  }

  private handleUnexpectedClose(socket: WebSocket): void {
    if (this.socket !== socket) return;
    this.socket = null;
    if (this.authRefreshTimer) clearTimeout(this.authRefreshTimer);
    this.authRefreshTimer = null;
    this.clearIceRefreshTimer();
    this.rejectPendingAuthentication(new Error('The voice signaling service disconnected.'));
    this.rejectPendingJoin(new Error('The voice signaling service disconnected.'));
    if (this.shouldReconnect && this.localStream && this.desiredRoomId) {
      this.roomId = null;
      this.cleanupPeerConnections();
      this.callbacks.onStatus?.('Voice signaling disconnected. Reconnecting…');
      this.scheduleReconnect();
      return;
    }
    this.cleanupMediaAndPeers();
    this.callbacks.onStatus?.('Voice disconnected. Rejoin to talk again.');
  }
}
