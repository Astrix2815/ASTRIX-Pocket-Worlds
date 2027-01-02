import { describe, expect, it } from 'vitest';
import {
  createNexusCoopSession,
  getNexusCoopActivityForTownEvent,
  isNexusCoopLobbyCompatible,
  NEXUS_COOP_ACTIVITIES
} from './nexus-coop-activities';

describe('Nexus co-op activities', () => {
  it('defines eight bounded cooperative activities compatible with the social lobby', () => {
    expect(NEXUS_COOP_ACTIVITIES).toHaveLength(8);
    expect(NEXUS_COOP_ACTIVITIES.every((item) => item.minPlayers === 2 && item.maxPlayers === 8)).toBe(true);
    expect(NEXUS_COOP_ACTIVITIES.every((item) => item.voiceOptional)).toBe(true);
  });

  it('creates a stable group activity session with its host included', () => {
    const session = createNexusCoopSession('festival-parade', 'town-square', 'p1', ['p1', 'p2', 'p3'], '2027-01-01T10:00:00Z');
    expect(session).toMatchObject({ activityId: 'festival-parade', roomId: 'town-square', hostPlayerId: 'p1', state: 'active' });
    expect(session.participantIds).toHaveLength(3);
  });

  it('rejects under-sized groups, duplicate-only identities and invalid rooms', () => {
    expect(() => createNexusCoopSession('garden-tending', 'town-square', 'p1', ['p1'], '2027-01-01T10:00:00Z')).toThrow();
    expect(() => createNexusCoopSession('garden-tending', 'town-square', 'p1', ['p1', 'p1'], '2027-01-01T10:00:00Z')).toThrow();
    expect(() => createNexusCoopSession('garden-tending', '!', 'p1', ['p1', 'p2'], '2027-01-01T10:00:00Z')).toThrow();
  });

  it('maps every recurring town gathering to a matching playable co-op activity', () => {
    const expected: Record<string, string> = {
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
    for (const [eventId, activityId] of Object.entries(expected)) {
      expect(getNexusCoopActivityForTownEvent(eventId)).toBe(activityId);
      expect(NEXUS_COOP_ACTIVITIES.some((item) => item.id === activityId)).toBe(true);
    }
    expect(getNexusCoopActivityForTownEvent('unknown-event')).toBeNull();
  });

  it('provides dedicated sessions for open mic and book club instead of reusing unrelated activity types', () => {
    const openMic = createNexusCoopSession('open-mic', 'town-square', 'p1', ['p1', 'p2'], '2027-01-01T10:00:00Z');
    const bookClub = createNexusCoopSession('book-club', 'town-square', 'p1', ['p1', 'p2'], '2027-01-01T10:00:00Z');
    expect(openMic.activityId).toBe('open-mic');
    expect(bookClub.activityId).toBe('book-club');
  });

  it('honors lobby capacity independently from the eight-player activity cap', () => {
    expect(isNexusCoopLobbyCompatible(2)).toBe(true);
    expect(isNexusCoopLobbyCompatible(8)).toBe(true);
    expect(isNexusCoopLobbyCompatible(32)).toBe(true);
    expect(isNexusCoopLobbyCompatible(33)).toBe(false);
  });
});
