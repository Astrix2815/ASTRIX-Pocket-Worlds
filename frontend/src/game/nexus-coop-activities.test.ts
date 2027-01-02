import { describe, expect, it } from 'vitest';
import { createNexusCoopSession, getNexusCoopActivityForTownEvent, isNexusCoopLobbyCompatible, NEXUS_COOP_ACTIVITIES } from './nexus-coop-activities';
describe('Nexus co-op activities', () => {
  it('defines six cooperative activities compatible with the existing social lobby', () => {
    expect(NEXUS_COOP_ACTIVITIES).toHaveLength(6);
    expect(NEXUS_COOP_ACTIVITIES.every((item) => item.minPlayers === 2 && item.maxPlayers === 8)).toBe(true);
  });
  it('creates a stable group activity session with its host included', () => {
    const session = createNexusCoopSession('festival-parade', 'town-square', 'p1', ['p1', 'p2', 'p3'], '2027-01-01T10:00:00Z');
    expect(session).toMatchObject({ activityId: 'festival-parade', roomId: 'town-square', hostPlayerId: 'p1', state: 'active' });
    expect(session.participantIds).toHaveLength(3);
  });
  it('rejects under-sized groups, duplicate identities and invalid rooms', () => {
    expect(() => createNexusCoopSession('garden-tending', 'town-square', 'p1', ['p1'], '2027-01-01T10:00:00Z')).toThrow();
    expect(() => createNexusCoopSession('garden-tending', 'town-square', 'p1', ['p1', 'p1'], '2027-01-01T10:00:00Z')).toThrow();
    expect(() => createNexusCoopSession('garden-tending', '!', 'p1', ['p1', 'p2'], '2027-01-01T10:00:00Z')).toThrow();
  });
  it('maps recurring town gatherings to playable co-op activities', () => {
    const expected:Record<string,string>={
      'midweek-market':'scavenger-relay',
      'gardeners-circle':'garden-tending',
      'riverside-open-mic':'festival-parade',
      'stargazing-circle':'photo-expedition',
      'city-photo-walk':'photo-expedition',
      'arcade-social-night':'arcade-party',
      'community-cleanup':'community-cleanup',
      'companion-book-club':'photo-expedition'
    };
    for(const [eventId,activityId] of Object.entries(expected)){
      expect(getNexusCoopActivityForTownEvent(eventId)).toBe(activityId);
      expect(NEXUS_COOP_ACTIVITIES.some(item=>item.id===activityId)).toBe(true);
    }
    expect(getNexusCoopActivityForTownEvent('unknown-event')).toBeNull();
  });
  it('honors lobby capacity without enabling voice automatically', () => {
    expect(isNexusCoopLobbyCompatible(32)).toBe(true);
    expect(isNexusCoopLobbyCompatible(33)).toBe(false);
    expect(NEXUS_COOP_ACTIVITIES.every((item) => item.voiceOptional)).toBe(true);
  });
});
