export interface LobbyPlayer {
  id: string;
  displayName: string;
  x: number;
  y: number;
  self?: boolean;
  accountId?: string;
}

export type LobbyAccessTokenProvider = () => Promise<string | null>;

export type LobbyCoopActivityId =
  | 'festival-parade'
  | 'garden-tending'
  | 'photo-expedition'
  | 'scavenger-relay'
  | 'arcade-party'
  | 'community-cleanup';

export type LobbyCoopSessionState = 'recruiting' | 'active' | 'completed' | 'cancelled';

export interface LobbyCoopParticipant {
  playerId: string;
  displayName: string;
  checkedIn: boolean;
  connected: boolean;
}

export interface LobbyCoopSessionSnapshot {
  sessionId: string;
  activityId: LobbyCoopActivityId;
  state: LobbyCoopSessionState;
  version: number;
  hostPlayerId: string | null;
  participants: LobbyCoopParticipant[];
  participantCount: number;
  minPlayers: number;
  maxPlayers: number;
  allCheckedIn: boolean;
  createdAt: number;
  startedAt: number | null;
  completedAt: number | null;
  expiresAt: number;
}

const LOBBY_COOP_ACTIVITIES: readonly LobbyCoopActivityId[] = [
  'festival-parade', 'garden-tending', 'photo-expedition',
  'scavenger-relay', 'arcade-party', 'community-cleanup'
];

export function normalizeLobbyCoopSession(value: unknown): LobbyCoopSessionSnapshot | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const session = value as Record<string, unknown>;
  if (typeof session.sessionId !== 'string' || session.sessionId.length < 1 ||
      session.sessionId.length > 64 ||
      !LOBBY_COOP_ACTIVITIES.includes(session.activityId as LobbyCoopActivityId) ||
      !['recruiting', 'active', 'completed', 'cancelled'].includes(String(session.state)) ||
      !Number.isInteger(session.version) || (session.version as number) < 1 ||
      !Array.isArray(session.participants) || session.participants.length < 1 ||
      session.participants.length > 8 ||
      !Number.isInteger(session.participantCount) || (session.participantCount as number) < 1 ||
      (session.participantCount as number) > 8 ||
      !Number.isFinite(session.createdAt) || !Number.isFinite(session.expiresAt)) return null;

  const participants: LobbyCoopParticipant[] = [];
  for (const raw of session.participants) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const participant = raw as Record<string, unknown>;
    if (typeof participant.playerId !== 'string' || participant.playerId.length < 1 ||
        participant.playerId.length > 64 || typeof participant.displayName !== 'string' ||
        typeof participant.checkedIn !== 'boolean' || typeof participant.connected !== 'boolean') return null;
    participants.push({
      playerId: participant.playerId,
      displayName: sanitizeLobbyDisplayName(participant.displayName),
      checkedIn: participant.checkedIn,
      connected: participant.connected
    });
  }
  if (participants.length !== session.participantCount) return null;

  return {
    sessionId: session.sessionId,
    activityId: session.activityId as LobbyCoopActivityId,
    state: session.state as LobbyCoopSessionState,
    version: session.version as number,
    hostPlayerId: typeof session.hostPlayerId === 'string' ? session.hostPlayerId : null,
    participants,
    participantCount: session.participantCount as number,
    minPlayers: 2,
    maxPlayers: 8,
    allCheckedIn: session.allCheckedIn === true,
    createdAt: session.createdAt as number,
    startedAt: Number.isFinite(session.startedAt) ? session.startedAt as number : null,
    completedAt: Number.isFinite(session.completedAt) ? session.completedAt as number : null,
    expiresAt: session.expiresAt as number
  };
}


export interface LobbyPresenceCallbacks {
  onStatus?: (message: string) => void;
  onPlayers?: (players: LobbyPlayer[]) => void;
  onPlayerJoined?: (player: LobbyPlayer) => void;
  onPlayerMoved?: (player: LobbyPlayer) => void;
  onPlayerLeft?: (playerId: string) => void;
  onPlayerEmote?: (playerId: string, emote: LobbyEmote) => void;
  onCoopSession?: (session: LobbyCoopSessionSnapshot | null) => void;
  onError?: (message: string) => void;
}

export type LobbyEmote = 'wave' | 'heart' | 'dance' | 'cheer';

interface LobbyServerMessage {
  type?: string;
  [key: string]: unknown;
}

export const CENTRAL_LOBBY_WORLD_ID = 'astrix-multiverse-lobby' as const;
export const DEFAULT_LOBBY_ROOM_ID = 'central-atrium' as const;
export const CENTRAL_LOBBY_WIDTH = 120;
export const CENTRAL_LOBBY_HEIGHT = 120;
export const CENTRAL_LOBBY_SPAWN = Object.freeze({ x: 65, y: 65 });
export const CENTRAL_LOBBY_MAX_PLAYERS = 32;
export const CENTRAL_LOBBY_MAX_VOICE_PARTICIPANTS = 8;
export const LOBBY_POSITION_UPDATE_INTERVAL_MS = 100;

export function normalizeLobbyRoomId(value: string): string | null {
  const normalized = String(value ?? '').trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{2,31}$/.test(normalized) ? normalized : null;
}

export function resolveLobbyPresenceUrl(value: string): string {
  const raw = String(value ?? '').trim();
  if (!raw) throw new Error('Online lobby is not configured yet.');
  let url: URL;
  try { url = new URL(raw); }
  catch { throw new Error('The online lobby URL is invalid.'); }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'wss:' && !(url.protocol === 'ws:' && local)) {
    throw new Error('Online lobby connections must use secure WSS in production.');
  }
  if (url.pathname === '/' || url.pathname === '/voice') url.pathname = '/lobby';
  if (url.pathname !== '/lobby') throw new Error('The online lobby endpoint must end with /lobby.');
  url.search = '';
  url.hash = '';
  return url.toString();
}

export function normalizeLobbyPlayer(value: unknown): LobbyPlayer | null {
  if (!value || typeof value !== 'object') return null;
  const player = value as Record<string, unknown>;
  if (typeof player.id !== 'string' || typeof player.displayName !== 'string' ||
      !Number.isInteger(player.x) || !Number.isInteger(player.y)) return null;
  const x = player.x as number;
  const y = player.y as number;
  if (x < 0 || x >= CENTRAL_LOBBY_WIDTH || y < 0 || y >= CENTRAL_LOBBY_HEIGHT) return null;
  return {
    id: player.id.slice(0, 64),
    displayName: sanitizeLobbyDisplayName(player.displayName),
    x,
    y,
    ...(typeof player.accountId === "string" && /^pw_[0-9a-f]{32}$/.test(player.accountId)
      ? { accountId: player.accountId }
      : {})
  };
}

export function sanitizeLobbyDisplayName(value: string): string {
  const cleaned = String(value ?? '').normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ').trim().slice(0, 24);
  return cleaned || 'Wanderer';
}

/**
 * Presence for the public Central Lobby. It carries positions and emotes only;
 * voice uses a separate opt-in WebRTC connection and microphone permission.
 */
export class LobbyPresenceClient {
  private readonly endpoint: string;
  private readonly callbacks: LobbyPresenceCallbacks;
  private socket: WebSocket | null = null;
  private playerId: string | null = null;
  private displayName = 'Wanderer';
  private lobbyRoomId: string | null = null;
  private playersById = new Map<string, LobbyPlayer>();
  private lastPosition: { x: number; y: number } | null = null;
  private pendingPosition: { x: number; y: number } | null = null;
  private moveFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMoveSentAt = 0;
  private joinPromise: { resolve: () => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> } | null = null;
  private shouldReconnect = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private authRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private authPromise: { resolve: () => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> } | null = null;
  private inviteActionPromise: {
    expected: "invite-created" | "invite-revoked" | "room-public";
    resolve: (message: LobbyServerMessage) => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private coopSessionState: LobbyCoopSessionSnapshot | null = null;
  private coopActionPromise: {
    requestId: string;
    resolve: (session: LobbyCoopSessionSnapshot | null) => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private invitationCode: string | null = null;
  private readonly getAccessToken: LobbyAccessTokenProvider;
  private readonly getBlockedAccountIds: () => Promise<string[]>;

  constructor(
    baseUrl: string,
    callbacks: LobbyPresenceCallbacks = {},
    getAccessToken: LobbyAccessTokenProvider = async () => null,
    getBlockedAccountIds: () => Promise<string[]> = async () => []
  ) {
    this.endpoint = resolveLobbyPresenceUrl(baseUrl);
    this.callbacks = callbacks;
    this.getAccessToken = getAccessToken;
    this.getBlockedAccountIds = getBlockedAccountIds;
  }

  get isConnected(): boolean {
    return Boolean(this.socket && this.socket.readyState === WebSocket.OPEN && this.playerId);
  }

  get players(): LobbyPlayer[] {
    return [...this.playersById.values()];
  }

  get roomId(): string | null {
    return this.lobbyRoomId;
  }

  get selfPlayerId(): string | null {
    return this.playerId;
  }

  /** Whether this client joined using a server-issued private-room invitation. */
  get joinedWithPrivateInvitation(): boolean {
    return Boolean(this.invitationCode);
  }

  get isConnecting(): boolean {
    return Boolean(this.socket) && !this.isConnected && !this.shouldReconnect;
  }

  get isReconnecting(): boolean {
    return this.shouldReconnect && !this.isConnected;
  }

  async join(
    displayName: string,
    startX: number = CENTRAL_LOBBY_SPAWN.x,
    startY: number = CENTRAL_LOBBY_SPAWN.y,
    roomId: string = DEFAULT_LOBBY_ROOM_ID,
    invitationCode?: string
  ): Promise<void> {
    if (this.socket) throw new Error('You are already connecting to the shared lobby.');
    if (!Number.isInteger(startX) || !Number.isInteger(startY) ||
        startX < 0 || startX >= CENTRAL_LOBBY_WIDTH || startY < 0 || startY >= CENTRAL_LOBBY_HEIGHT) {
      throw new Error('The starting lobby position is invalid.');
    }
    const normalizedRoomId = normalizeLobbyRoomId(roomId);
    if (!normalizedRoomId) {
      throw new Error('Lobby room codes must be 3–32 letters, numbers, dashes or underscores.');
    }

    this.cancelReconnect();
    this.shouldReconnect = false;
    this.reconnectAttempt = 0;
    this.displayName = sanitizeLobbyDisplayName(displayName);
    this.lobbyRoomId = normalizedRoomId;
    const normalizedInvite = invitationCode?.trim() ?? "";
    if (normalizedInvite && !/^[0-9a-f]{64}$/.test(normalizedInvite)) {
      throw new Error("Lobby invitation codes must contain 64 lowercase hexadecimal characters.");
    }
    this.invitationCode = normalizedInvite || null;
    this.cancelPendingMove();
    this.lastPosition = { x: startX, y: startY };
    this.lastMoveSentAt = 0;
    try {
      await this.connectAndJoin(startX, startY);
      this.shouldReconnect = true;
      this.reconnectAttempt = 0;
      this.callbacks.onStatus?.('Connected to the shared Central Lobby.');
    } catch (error) {
      this.leave();
      throw error instanceof Error ? error : new Error('Could not join the shared lobby.');
    }
  }

  private resolvePendingAuthentication(): void {
    const pending = this.authPromise;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.authPromise = null;
    pending.resolve();
  }

  private rejectPendingAuthentication(error: Error): void {
    const pending = this.authPromise;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.authPromise = null;
    pending.reject(error);
  }

  private async authenticateSocket(token: string): Promise<void> {
    const authenticated = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.rejectPendingAuthentication(new Error('Account authentication timed out. Please reconnect.'));
      }, 10_000);
      this.authPromise = { resolve, reject, timer };
    });
    this.send({ type: 'authenticate', token });
    await authenticated;
    this.scheduleAuthRefresh();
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
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    try {
      const token = await this.getAccessToken();
      if (!token) {
        const reason = 'Your account session ended. Sign in again to stay online.';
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
        try { socket.close(1011, 'Temporary authentication refresh failure'); }
        catch { this.leave(); }
      } else {
        this.leave();
      }
    }
  }

  private async connectAndJoin(startX: number, startY: number): Promise<void> {
    if (this.socket) throw new Error('A lobby connection is already active.');
    const roomId = this.lobbyRoomId;
    if (!roomId) throw new Error('Choose a lobby room before connecting.');
    // Obtain the account token before opening a socket so signed-out clients
    // cannot consume a room's unauthenticated connection slots.
    const accessToken = await this.getAccessToken();
    if (!accessToken) {
      const reason = this.shouldReconnect
        ? 'Your account session ended. Sign in again to stay online.'
        : 'Sign in to your ASTRIX account before joining the online lobby.';
      if (this.shouldReconnect) {
        this.callbacks.onError?.(reason);
        this.leave();
        this.callbacks.onStatus?.(reason);
      }
      throw new Error(reason);
    }
    const socketUrl = new URL(this.endpoint);
    socketUrl.searchParams.set('roomId', roomId);
    const socket = new WebSocket(socketUrl.toString());
    this.socket = socket;
    socket.onmessage = (event) => {
      if (this.socket !== socket) return;
      this.handleMessage(event.data);
    };
    socket.onclose = () => this.handleUnexpectedClose(socket);
    socket.onerror = () => this.callbacks.onError?.('The online lobby connection failed.');

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Could not connect to the online lobby service.')), 10_000);
      socket.addEventListener('open', () => { clearTimeout(timeout); resolve(); }, { once: true });
      socket.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('Could not connect to the online lobby service.')); }, { once: true });
      socket.addEventListener('close', () => { clearTimeout(timeout); reject(new Error('The online lobby service closed the connection.')); }, { once: true });
    });

    await this.authenticateSocket(accessToken);
    const blockedAccountIds = await this.getBlockedAccountIds();
    if (!Array.isArray(blockedAccountIds) || blockedAccountIds.length > 500 ||
        !blockedAccountIds.every((id) => typeof id === "string" && /^pw_[0-9a-f]{32}$/.test(id))) {
      throw new Error("Your player safety settings could not be loaded. Refresh them before joining.");
    }

    const joined = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.rejectPendingJoin(new Error('The shared lobby did not respond. Please try again.'));
      }, 10_000);
      this.joinPromise = { resolve, reject, timer };
    });
    this.send({
      type: 'join',
      worldId: CENTRAL_LOBBY_WORLD_ID,
      roomId,
      displayName: this.displayName,
      x: startX,
      y: startY,
      blockedAccountIds,
      ...(this.invitationCode ? { invitationCode: this.invitationCode } : {})
    });
    await joined;
  }

  private scheduleReconnect(): void {
    if (!this.shouldReconnect || this.reconnectTimer || !this.lobbyRoomId) return;
    const delay = Math.min(500 * (2 ** this.reconnectAttempt), 15_000);
    this.reconnectAttempt = Math.min(this.reconnectAttempt + 1, 6);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.shouldReconnect || this.socket || !this.lobbyRoomId) return;
      const startX = this.lastPosition?.x ?? 24;
      const startY = this.lastPosition?.y ?? 18;
      this.callbacks.onStatus?.('Reconnecting to shared lobby…');
      void this.connectAndJoin(startX, startY).then(() => {
        if (!this.shouldReconnect) return;
        this.reconnectAttempt = 0;
        this.callbacks.onStatus?.('Shared lobby reconnected.');
      }).catch(() => {
        if (!this.shouldReconnect) return;
        const failedSocket = this.socket;
        this.socket = null;
        if (failedSocket && failedSocket.readyState < WebSocket.CLOSING) {
          failedSocket.close(1001, 'Lobby reconnect retry');
        }
        this.clearDisconnectedPlayers();
        this.callbacks.onStatus?.('Shared lobby disconnected. Reconnecting…');
        this.scheduleReconnect();
      });
    }, delay);
  }

  private cancelReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private clearDisconnectedPlayers(): void {
    this.playerId = null;
    this.playersById.clear();
    // Preserve a tile reached during the throttle window so a reconnect joins
    // at the last locally confirmed position instead of the previous packet.
    if (this.pendingPosition) this.lastPosition = { ...this.pendingPosition };
    this.cancelPendingMove();
    this.lastMoveSentAt = 0;
    this.callbacks.onPlayers?.([]);
  }

  updatePosition(x: number, y: number): void {
    if (!this.isConnected || !Number.isInteger(x) || !Number.isInteger(y) ||
        x < 0 || x >= CENTRAL_LOBBY_WIDTH || y < 0 || y >= CENTRAL_LOBBY_HEIGHT) return;
    if (this.pendingPosition?.x === x && this.pendingPosition.y === y) return;
    if (!this.pendingPosition && this.lastPosition?.x === x && this.lastPosition.y === y) return;

    const now = Date.now();
    const elapsed = now - this.lastMoveSentAt;
    if (elapsed >= LOBBY_POSITION_UPDATE_INTERVAL_MS) {
      this.sendPosition(x, y, now);
      return;
    }

    // Keep only the newest tile and send it once the throttle window expires.
    // This bounds network traffic without losing the final stopped position.
    this.pendingPosition = { x, y };
    this.updateLocalPosition(x, y);
    if (!this.moveFlushTimer) {
      this.moveFlushTimer = setTimeout(() => this.flushPendingMove(), Math.max(0, LOBBY_POSITION_UPDATE_INTERVAL_MS - elapsed));
    }
  }

  sendEmote(emote: LobbyEmote): void {
    if (!this.isConnected) return;
    this.send({ type: 'emote', emote });
  }

  leave(): void {
    this.rejectCoopAction(new Error("Lobby connection was closed."));
    this.rejectInviteAction(new Error("Lobby connection was closed."));
    this.invitationCode = null;
    this.shouldReconnect = false;
    this.reconnectAttempt = 0;
    this.cancelReconnect();
    this.cancelPendingMove();
    if (this.authRefreshTimer) clearTimeout(this.authRefreshTimer);
    this.authRefreshTimer = null;
    this.rejectPendingAuthentication(new Error('Online lobby connection was closed.'));
    const socket = this.socket;
    this.socket = null;
    if (socket?.readyState === WebSocket.OPEN) {
      try { socket.send(JSON.stringify({ type: 'leave' })); } catch { /* Socket is closing. */ }
    }
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close(1000, 'Player left the lobby');
    this.rejectPendingJoin(new Error('Online lobby connection was closed.'));
    this.resetPlayers();
    this.callbacks.onStatus?.('Left the shared lobby.');
  }

  private handleMessage(raw: unknown): void {
    if (typeof raw !== 'string') return;
    let message: LobbyServerMessage;
    try { message = JSON.parse(raw) as LobbyServerMessage; }
    catch { return; }

    if (message.type === 'authenticated') {
      this.resolvePendingAuthentication();
      return;
    }

    if (message.type === 'error') {
      const reason = typeof message.message === 'string' ? message.message : 'The online lobby returned an error.';
      this.callbacks.onError?.(reason);
      if (this.authPromise) this.rejectPendingAuthentication(new Error(reason));
      if (this.joinPromise) this.rejectPendingJoin(new Error(reason));
      if (this.inviteActionPromise) this.rejectInviteAction(new Error(reason));
      if (this.coopActionPromise) this.rejectCoopAction(new Error(reason));
      return;
    }

    if (["invite-created", "invite-revoked", "room-public"].includes(String(message.type)) &&
        this.inviteActionPromise?.expected === message.type) {
      this.resolveInviteAction(message);
      return;
    }

    if (message.type === 'coop-session-state') {
      const session = message.session === null ? null : normalizeLobbyCoopSession(message.session);
      if (message.session !== null && !session) return;
      this.coopSessionState = session;
      this.callbacks.onCoopSession?.(session);
      return;
    }

    if (message.type === 'coop-action-result') {
      if (typeof message.requestId !== 'string') return;
      const session = message.session === null ? null : normalizeLobbyCoopSession(message.session);
      if (message.session !== null && !session) return;
      this.coopSessionState = session;
      this.callbacks.onCoopSession?.(session);
      const pending = this.coopActionPromise;
      if (!pending || pending.requestId !== message.requestId) return;
      clearTimeout(pending.timer);
      this.coopActionPromise = null;
      if (message.ok === true) pending.resolve(session);
      else pending.reject(new Error(
        typeof message.code === 'string'
          ? message.code.replace(/_/g, ' ').toLowerCase()
          : 'The co-op action could not be completed.'
      ));
      return;
    }

    if (message.type === 'coop-session-unavailable') {
      this.coopSessionState = null;
      this.callbacks.onCoopSession?.(null);
      this.callbacks.onStatus?.(
        message.code === 'COOP_SESSION_FULL_OR_STARTED'
          ? 'The co-op group is full or has already started.'
          : 'The co-op session has expired.'
      );
      return;
    }

    if (message.type === 'lobby-joined') {
      if (message.worldId !== CENTRAL_LOBBY_WORLD_ID || message.roomId !== this.lobbyRoomId ||
          typeof message.playerId !== 'string' || !Array.isArray(message.players)) {
        this.rejectPendingJoin(new Error('The online lobby returned an invalid response.'));
        return;
      }
      this.playerId = message.playerId;
      this.playersById.clear();
      this.playersById.set(this.playerId, {
        id: this.playerId,
        accountId: typeof message.accountId === "string" && /^pw_[0-9a-f]{32}$/.test(message.accountId)
          ? message.accountId
          : undefined,
        displayName: this.displayName,
        x: this.lastPosition?.x ?? 24,
        y: this.lastPosition?.y ?? 18,
        self: true
      });
      for (const rawPlayer of message.players) {
        const player = normalizeLobbyPlayer(rawPlayer);
        if (player) this.playersById.set(player.id, player);
      }
      this.callbacks.onPlayers?.(this.players);
      this.resolvePendingJoin();
      return;
    }

    if (message.type === 'player-joined') {
      const player = normalizeLobbyPlayer(message.player);
      if (!player || player.id === this.playerId) return;
      this.playersById.set(player.id, { ...player, self: false });
      this.callbacks.onPlayerJoined?.(player);
      this.callbacks.onPlayers?.(this.players);
      return;
    }

    if (message.type === 'player-moved') {
      if (typeof message.playerId !== 'string' || !Number.isInteger(message.x) || !Number.isInteger(message.y)) return;
      const previous = this.playersById.get(message.playerId);
      if (!previous) return;
      const player = normalizeLobbyPlayer({
        id: previous.id, accountId: previous.accountId, displayName: previous.displayName, x: message.x, y: message.y
      });
      if (!player) return;
      this.playersById.set(player.id, { ...player, self: previous.self });
      this.callbacks.onPlayerMoved?.(player);
      return;
    }

    if (message.type === 'player-emote') {
      const allowed: LobbyEmote[] = ['wave', 'heart', 'dance', 'cheer'];
      if (typeof message.playerId === 'string' && allowed.includes(message.emote as LobbyEmote)) {
        this.callbacks.onPlayerEmote?.(message.playerId, message.emote as LobbyEmote);
      }
      return;
    }

    if (message.type === 'blocked-by-player' && typeof message.accountId === 'string') {
      for (const [id, player] of this.playersById) {
        if (!player.self && player.accountId === message.accountId) {
          this.playersById.delete(id);
          this.callbacks.onPlayerLeft?.(id);
        }
      }
      this.callbacks.onPlayers?.(this.players);
      return;
    }

    if (message.type === 'block-list-updated' && Array.isArray(message.peers)) {
      const previous = new Map(this.playersById);
      const self = this.playerId ? previous.get(this.playerId) : undefined;
      this.playersById.clear();
      if (self && this.playerId) this.playersById.set(this.playerId, self);
      for (const rawPlayer of message.peers) {
        const player = normalizeLobbyPlayer(rawPlayer);
        if (!player || player.id === this.playerId) continue;
        this.playersById.set(player.id, { ...player, self: false });
        if (!previous.has(player.id)) this.callbacks.onPlayerJoined?.(player);
      }
      for (const [id, player] of previous) {
        if (!player.self && !this.playersById.has(id)) this.callbacks.onPlayerLeft?.(id);
      }
      this.callbacks.onPlayers?.(this.players);
      return;
    }

    if (message.type === 'player-left' && typeof message.playerId === 'string') {
      this.playersById.delete(message.playerId);
      this.callbacks.onPlayerLeft?.(message.playerId);
      this.callbacks.onPlayers?.(this.players);
    }
  }

  private resolveInviteAction(message: LobbyServerMessage): void {
    const pending = this.inviteActionPromise;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.inviteActionPromise = null;
    pending.resolve(message);
  }

  private rejectInviteAction(error: Error): void {
    const pending = this.inviteActionPromise;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.inviteActionPromise = null;
    pending.reject(error);
  }

  private requestInviteAction(
    expected: "invite-created" | "invite-revoked" | "room-public",
    payload: Record<string, unknown>
  ): Promise<LobbyServerMessage> {
    if (!this.isConnected) return Promise.reject(new Error("Join the lobby before changing invitation settings."));
    if (this.inviteActionPromise) return Promise.reject(new Error("Another lobby invitation action is still running."));
    const result = new Promise<LobbyServerMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.rejectInviteAction(new Error("The lobby did not confirm the invitation action. Please retry."));
      }, 10_000);
      this.inviteActionPromise = { expected, resolve, reject, timer };
    });
    this.send(payload);
    return result;
  }

  async createInvite(options: { ttlSeconds?: number; maxUses?: number } = {}): Promise<{
    code: string; expiresAt: number; maxUses: number; roomId: string;
  }> {
    const message = await this.requestInviteAction("invite-created", {
      type: "create-invite",
      ...(options.ttlSeconds !== undefined ? { ttlSeconds: options.ttlSeconds } : {}),
      ...(options.maxUses !== undefined ? { maxUses: options.maxUses } : {})
    });
    if (typeof message.code !== "string" || !/^[0-9a-f]{64}$/.test(message.code) ||
        typeof message.expiresAt !== "number" || typeof message.maxUses !== "number" ||
        typeof message.roomId !== "string") {
      throw new Error("The lobby returned an invalid invitation.");
    }
    return { code: message.code, expiresAt: message.expiresAt, maxUses: message.maxUses, roomId: message.roomId };
  }

  async revokeInvite(code: string): Promise<void> {
    const normalized = String(code ?? "").trim();
    if (!/^[0-9a-f]{64}$/.test(normalized)) throw new Error("Enter a valid invitation code.");
    await this.requestInviteAction("invite-revoked", { type: "revoke-invite", code: normalized });
  }

  async makeRoomPublic(): Promise<void> {
    await this.requestInviteAction("room-public", { type: "make-room-public" });
  }

  private rejectCoopAction(error: Error): void {
    const pending = this.coopActionPromise;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.coopActionPromise = null;
    pending.reject(error);
  }

  private requestCoopAction(
    type: string,
    extras: Record<string, unknown> = {}
  ): Promise<LobbyCoopSessionSnapshot | null> {
    if (!this.isConnected) return Promise.reject(new Error('Join the lobby before using co-op activities.'));
    if (this.coopActionPromise) return Promise.reject(new Error('Another co-op action is still running.'));
    const requestId = typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) =>
          value.toString(16).padStart(2, '0')
        ).join('');
    return new Promise<LobbyCoopSessionSnapshot | null>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.rejectCoopAction(new Error('The co-op session did not respond. Please retry.'));
      }, 10_000);
      this.coopActionPromise = { requestId, resolve, reject, timer };
      this.send({
        type,
        requestId,
        ...extras,
        ...(type === 'check-in-coop-session' || !this.coopSessionState
          ? {}
          : { expectedVersion: this.coopSessionState.version })
      });
    });
  }

  createCoopSession(activityId: LobbyCoopActivityId): Promise<LobbyCoopSessionSnapshot | null> {
    return this.requestCoopAction('create-coop-session', { activityId });
  }

  startCoopSession(): Promise<LobbyCoopSessionSnapshot | null> {
    return this.requestCoopAction('start-coop-session');
  }

  checkInCoopSession(): Promise<LobbyCoopSessionSnapshot | null> {
    return this.requestCoopAction('check-in-coop-session');
  }

  finishCoopSession(): Promise<LobbyCoopSessionSnapshot | null> {
    return this.requestCoopAction('finish-coop-session');
  }

  cancelCoopSession(): Promise<LobbyCoopSessionSnapshot | null> {
    return this.requestCoopAction('cancel-coop-session');
  }

  updateBlockedAccountIds(accountIds: string[]): void {
    const valid = Array.isArray(accountIds)
      ? [...new Set(accountIds.filter((id) => typeof id === "string" && /^pw_[0-9a-f]{32}$/.test(id)))].slice(0, 500)
      : [];
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.send({ type: "set-block-list", blockedAccountIds: valid });
    }
    for (const [id, player] of this.playersById) {
      if (!player.self && player.accountId && valid.includes(player.accountId)) {
        this.playersById.delete(id);
        this.callbacks.onPlayerLeft?.(id);
      }
    }
    this.callbacks.onPlayers?.(this.players);
  }

  private updateLocalPosition(x: number, y: number): void {
    if (!this.playerId) return;
    const own = this.playersById.get(this.playerId);
    if (own) this.playersById.set(this.playerId, { ...own, x, y });
  }

  private sendPosition(x: number, y: number, sentAt = Date.now()): void {
    this.lastMoveSentAt = sentAt;
    this.lastPosition = { x, y };
    this.updateLocalPosition(x, y);
    this.send({ type: 'move', x, y });
  }

  private flushPendingMove(): void {
    this.moveFlushTimer = null;
    const pending = this.pendingPosition;
    this.pendingPosition = null;
    if (!pending || !this.isConnected) return;
    if (this.lastPosition?.x === pending.x && this.lastPosition.y === pending.y) return;
    this.sendPosition(pending.x, pending.y);
  }

  private cancelPendingMove(): void {
    if (this.moveFlushTimer) clearTimeout(this.moveFlushTimer);
    this.moveFlushTimer = null;
    this.pendingPosition = null;
  }

  private send(value: Record<string, unknown>): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(value));
  }

  private resolvePendingJoin(): void {
    if (!this.joinPromise) return;
    clearTimeout(this.joinPromise.timer);
    const resolve = this.joinPromise.resolve;
    this.joinPromise = null;
    resolve();
  }

  private rejectPendingJoin(error: Error): void {
    if (!this.joinPromise) return;
    clearTimeout(this.joinPromise.timer);
    const reject = this.joinPromise.reject;
    this.joinPromise = null;
    reject(error);
  }

  private resetPlayers(): void {
    this.playerId = null;
    this.lobbyRoomId = null;
    this.coopSessionState = null;
    this.callbacks.onCoopSession?.(null);
    this.playersById.clear();
    this.cancelPendingMove();
    this.lastPosition = null;
    this.lastMoveSentAt = 0;
    this.callbacks.onPlayers?.([]);
  }

  private handleUnexpectedClose(socket: WebSocket): void {
    if (this.socket !== socket) return;
    this.socket = null;
    if (this.authRefreshTimer) clearTimeout(this.authRefreshTimer);
    this.authRefreshTimer = null;
    this.rejectPendingAuthentication(new Error('The shared lobby connection was lost.'));
    this.rejectPendingJoin(new Error('The shared lobby connection was lost.'));
    this.rejectInviteAction(new Error('The shared lobby connection was lost before the invitation action was confirmed.'));
    this.rejectCoopAction(new Error('The shared lobby connection was lost before the co-op action was confirmed.'));
    if (this.shouldReconnect) {
      this.clearDisconnectedPlayers();
      this.callbacks.onStatus?.('Shared lobby disconnected. Reconnecting…');
      this.scheduleReconnect();
      return;
    }
    this.resetPlayers();
    this.callbacks.onStatus?.('Shared lobby disconnected.');
  }
}
