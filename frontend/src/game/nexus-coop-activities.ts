import { CENTRAL_LOBBY_MAX_PLAYERS, CENTRAL_LOBBY_MAX_VOICE_PARTICIPANTS, normalizeLobbyRoomId } from './lobby-presence';
export type NexusCoopActivityId = 'festival-parade' | 'garden-tending' | 'photo-expedition' | 'scavenger-relay' | 'arcade-party' | 'community-cleanup' | 'open-mic' | 'book-club';
export interface NexusCoopActivityDefinition {
  id: NexusCoopActivityId;
  title: string;
  minPlayers: number;
  maxPlayers: number;
  voiceOptional: boolean;
  lobbyZone: 'social' | 'creative' | 'game';
}
export interface NexusCoopActivitySession {
  sessionId: string;
  activityId: NexusCoopActivityId;
  roomId: string;
  hostPlayerId: string;
  participantIds: readonly string[];
  startedAt: string;
  state: 'waiting' | 'active' | 'completed' | 'cancelled';
}
export const NEXUS_COOP_ACTIVITIES: readonly NexusCoopActivityDefinition[] = Object.freeze([
  { id: 'festival-parade', title: 'Festival Parade', minPlayers: 2, maxPlayers: 8, voiceOptional: true, lobbyZone: 'social' },
  { id: 'garden-tending', title: 'Community Garden', minPlayers: 2, maxPlayers: 8, voiceOptional: true, lobbyZone: 'social' },
  { id: 'photo-expedition', title: 'Photo Expedition', minPlayers: 2, maxPlayers: 8, voiceOptional: true, lobbyZone: 'creative' },
  { id: 'scavenger-relay', title: 'Scavenger Relay', minPlayers: 2, maxPlayers: 8, voiceOptional: true, lobbyZone: 'game' },
  { id: 'arcade-party', title: 'Astral Arcade Party', minPlayers: 2, maxPlayers: 8, voiceOptional: true, lobbyZone: 'game' },
  { id: 'community-cleanup', title: 'Community Cleanup', minPlayers: 2, maxPlayers: 8, voiceOptional: true, lobbyZone: 'social' },
  { id: 'open-mic', title: 'Riverside Open Mic', minPlayers: 2, maxPlayers: 8, voiceOptional: true, lobbyZone: 'creative' },
  { id: 'book-club', title: 'Companion Book Club', minPlayers: 2, maxPlayers: 8, voiceOptional: true, lobbyZone: 'social' }
]);
export function createNexusCoopSession(activityId: NexusCoopActivityId, roomId: string, hostPlayerId: string, participantIds: readonly string[], startedAt: string): NexusCoopActivitySession {
  const definition = NEXUS_COOP_ACTIVITIES.find((item) => item.id === activityId);
  const normalizedRoom = normalizeLobbyRoomId(roomId);
  const participants = [...new Set(participantIds)];
  if (!definition || !normalizedRoom || !hostPlayerId || hostPlayerId.length > 128 ||
      participants.length < definition.minPlayers || participants.length > Math.min(definition.maxPlayers, CENTRAL_LOBBY_MAX_VOICE_PARTICIPANTS) ||
      participants.some((id) => !id || id.length > 128) || !participants.includes(hostPlayerId) ||
      !Number.isFinite(Date.parse(startedAt))) throw new TypeError('Invalid co-op activity session');
  return {
    sessionId: 'coop:' + activityId + ':' + normalizedRoom + ':' + Date.parse(startedAt),
    activityId, roomId: normalizedRoom, hostPlayerId, participantIds: participants,
    startedAt, state: 'active'
  };
}
/** Map recurring town gatherings to a playable shared activity without guessing from translated titles. */
export function getNexusCoopActivityForTownEvent(eventId: string): NexusCoopActivityId | null {
  const mapping: Readonly<Record<string, NexusCoopActivityId>> = {
    'midweek-market': 'scavenger-relay',
    'gardeners-circle': 'garden-tending',
    'riverside-open-mic': 'open-mic',
    'stargazing-circle': 'photo-expedition',
    'city-photo-walk': 'photo-expedition',
    'arcade-social-night': 'arcade-party',
    'community-cleanup': 'community-cleanup',
    'companion-book-club': 'book-club',
    bloomlight: 'garden-tending',
    starfall: 'photo-expedition',
    harvest: 'scavenger-relay',
    snowglow: 'festival-parade'
  };
  return mapping[eventId] ?? null;
}

export function isNexusCoopLobbyCompatible(participantCount: number): boolean {
  return Number.isInteger(participantCount) && participantCount >= 2 && participantCount <= CENTRAL_LOBBY_MAX_PLAYERS;
}
