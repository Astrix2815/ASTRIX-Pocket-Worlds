export interface VoiceParticipant {
  id: string;
  displayName: string;
  self: boolean;
}

export type VoiceAccessTokenProvider = () => Promise<string | null>;

export interface VoiceChatCallbacks {
  onStatus?: (message: string) => void;
  onParticipants?: (participants: VoiceParticipant[]) => void;
  onMutedChange?: (muted: boolean) => void;
  onError?: (message: string) => void;
}

interface PeerConnectionEntry {
  id: string;
  displayName: string;
  connection: RTCPeerConnection;
  audio: HTMLAudioElement | null;
  muted: boolean;
  pendingCandidates: RTCIceCandidateInit[];
}

interface ServerMessage {
  type?: string;
  [key: string]: unknown;
}

const PUBLIC_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
];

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
  private muted = false;
  private peers = new Map<string, PeerConnectionEntry>();
  private participantsById = new Map<string, VoiceParticipant>();
  private resolveJoin: (() => void) | null = null;
  private rejectJoin: ((error: Error) => void) | null = null;
  private joinTimer: ReturnType<typeof setTimeout> | null = null;
  private joinGeneration = 0;
  private readonly getAccessToken: VoiceAccessTokenProvider;
  private resolveAuth: (() => void) | null = null;
  private rejectAuth: ((error: Error) => void) | null = null;
  private authTimer: ReturnType<typeof setTimeout> | null = null;
  private authRefreshTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    signalingUrl: string,
    callbacks: VoiceChatCallbacks = {},
    getAccessToken: VoiceAccessTokenProvider = async () => null
  ) {
    this.signalingUrl = resolveVoiceSignalingUrl(signalingUrl);
    this.callbacks = callbacks;
    this.getAccessToken = getAccessToken;
  }

  get isJoined(): boolean {
    return Boolean(this.socket && this.socket.readyState === WebSocket.OPEN && this.roomId);
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get participants(): VoiceParticipant[] {
    return [...this.participantsById.values()];
  }

  async join(roomCode: string, displayName: string): Promise<void> {
    if (this.socket || this.localStream) throw new Error('You are already connecting to voice.');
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
    this.callbacks.onMutedChange?.(false);

    try {
      // Construct the socket inside the cleanup boundary: an invalid browser
      // transport must not leave the microphone captured after getUserMedia.
      const socketUrl = new URL(this.signalingUrl);
      socketUrl.searchParams.set('roomId', roomId);
      const socket = new WebSocket(socketUrl.toString());
      this.socket = socket;
      socket.onmessage = (event) => { void this.handleSocketMessage(event.data); };
      socket.onclose = () => this.handleUnexpectedClose(socket);
      socket.onerror = () => this.callbacks.onError?.('The voice signaling connection failed.');

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Could not connect to the voice service.')), 10_000);
        socket.addEventListener('open', () => { clearTimeout(timeout); resolve(); }, { once: true });
        socket.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('Could not connect to the voice service.')); }, { once: true });
        socket.addEventListener('close', () => { clearTimeout(timeout); reject(new Error('The voice service closed the connection.')); }, { once: true });
      });
      await this.authenticateSocket(accessToken);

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
        displayName: sanitizeVoiceDisplayName(displayName)
      }));
      await joined;
      this.callbacks.onStatus?.('Connected to voice room ' + roomId + '.');
    } catch (error) {
      this.leave();
      throw error instanceof Error ? error : new Error('Could not join the voice room.');
    }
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
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || !this.isJoined) return;
    try {
      const token = await this.getAccessToken();
      if (!token) throw new Error('Your account session ended. Sign in again to stay in voice.');
      this.socket.send(JSON.stringify({ type: 'authenticate', token }));
      this.scheduleAuthRefresh();
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Your account session expired.';
      this.callbacks.onError?.(reason);
      this.leave();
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
    if (this.authRefreshTimer) clearTimeout(this.authRefreshTimer);
    this.authRefreshTimer = null;
    this.rejectPendingAuthentication(new Error('Voice connection was closed.'));
    const socket = this.socket;
    this.socket = null;
    if (socket && socket.readyState === WebSocket.OPEN) {
      try { socket.send(JSON.stringify({ type: 'leave' })); } catch { /* Socket is closing. */ }
    }
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close(1000, 'Player left voice');
    this.rejectPendingJoin(new Error('Voice connection was closed.'));
    this.cleanupMediaAndPeers();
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
        displayName: typeof message.displayName === 'string' ? message.displayName : 'You',
        self: true
      });
      for (const item of message.peers) {
        if (!item || typeof item.id !== 'string' || typeof item.displayName !== 'string') continue;
        this.participantsById.set(item.id, { id: item.id, displayName: item.displayName, self: false });
        this.ensurePeer(item.id, item.displayName);
      }
      this.emitParticipants();
      this.resolvePendingJoin();
      return;
    }

    if (message.type === 'peer-joined') {
      const peer = message.peer as { id?: unknown; displayName?: unknown } | undefined;
      if (!peer || typeof peer.id !== 'string' || typeof peer.displayName !== 'string') return;
      this.participantsById.set(peer.id, { id: peer.id, displayName: peer.displayName, self: false });
      this.emitParticipants();
      const entry = this.ensurePeer(peer.id, peer.displayName);
      void this.createOffer(entry);
      return;
    }

    if (message.type === 'peer-left' && typeof message.peerId === 'string') {
      this.removePeer(message.peerId);
      return;
    }

    if (message.type === 'signal' && typeof message.from === 'string' && typeof message.signalType === 'string') {
      const fromName = typeof message.fromName === 'string' ? message.fromName : 'Player';
      const entry = this.ensurePeer(message.from, fromName);
      await this.handlePeerSignal(entry, message.signalType, message.data);
    }
  }

  private ensurePeer(id: string, displayName: string): PeerConnectionEntry {
    const existing = this.peers.get(id);
    if (existing) {
      existing.displayName = displayName;
      return existing;
    }
    const connection = new RTCPeerConnection({ iceServers: PUBLIC_STUN_SERVERS });
    const entry: PeerConnectionEntry = {
      id,
      displayName,
      connection,
      audio: null,
      muted: false,
      pendingCandidates: []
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
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'failed') {
        this.callbacks.onError?.('Could not establish an audio connection with ' + entry.displayName + '. Their network may require TURN.');
      }
    };
    return entry;
  }

  private async createOffer(entry: PeerConnectionEntry): Promise<void> {
    try {
      const offer = await entry.connection.createOffer();
      await entry.connection.setLocalDescription(offer);
      if (entry.connection.localDescription) this.sendSignal(entry.id, 'offer', entry.connection.localDescription.toJSON());
    } catch {
      this.callbacks.onError?.('Could not start the voice connection with ' + entry.displayName + '.');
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
        await entry.connection.setRemoteDescription(description);
        await this.flushPendingCandidates(entry);
        if (signalType === 'offer') {
          const answer = await entry.connection.createAnswer();
          await entry.connection.setLocalDescription(answer);
          if (entry.connection.localDescription) this.sendSignal(entry.id, 'answer', entry.connection.localDescription.toJSON());
        }
        return;
      }
      if (signalType === 'ice') {
        const candidate = data as RTCIceCandidateInit;
        if (!candidate || typeof candidate.candidate !== 'string') return;
        if (entry.connection.remoteDescription) await entry.connection.addIceCandidate(candidate);
        else entry.pendingCandidates.push(candidate);
      }
    } catch {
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
      entry.connection.onicecandidate = null;
      entry.connection.ontrack = null;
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

  private cleanupMediaAndPeers(): void {
    for (const entry of this.peers.values()) {
      entry.connection.close();
      if (entry.audio) {
        entry.audio.pause();
        entry.audio.srcObject = null;
        entry.audio.remove();
      }
    }
    this.peers.clear();
    this.participantsById.clear();
    for (const track of this.localStream?.getTracks() ?? []) track.stop();
    this.localStream = null;
    this.selfId = null;
    this.roomId = null;
    this.muted = false;
    this.callbacks.onMutedChange?.(false);
    this.emitParticipants();
  }

  private handleUnexpectedClose(socket: WebSocket): void {
    if (this.socket !== socket) return;
    this.socket = null;
    if (this.authRefreshTimer) clearTimeout(this.authRefreshTimer);
    this.authRefreshTimer = null;
    this.rejectPendingAuthentication(new Error('The voice signaling service disconnected.'));
    this.rejectPendingJoin(new Error('The voice signaling service disconnected.'));
    this.cleanupMediaAndPeers();
    this.callbacks.onStatus?.('Voice disconnected. Rejoin to talk again.');
  }
}
