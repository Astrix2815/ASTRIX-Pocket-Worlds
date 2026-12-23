import { describe, expect, it } from 'vitest';
import { createWorld, WorldDocumentStore } from '../src/core/world';
import {
  createDefaultPlayerProfile,
  getSavedPlayerPosition,
  isValidPlayerProfile,
  parsePlayerProfile,
  serializePlayerProfile,
  withPlayerAvatar,
  withPlayerDisplayName,
  withPlayerPosition
} from '../src/core/player-profile';

describe('local player profile', () => {
  it('round-trips a validated name, avatar reference and per-world position', () => {
    let profile = createDefaultPlayerProfile();
    profile = withPlayerDisplayName(profile, 'Moon Wanderer');
    profile = withPlayerAvatar(profile, 'character-image-123');
    profile = withPlayerPosition(profile, 'world-1', { x: 4, y: 7 });
    const parsed = parsePlayerProfile(serializePlayerProfile(profile));
    expect(parsed).toMatchObject({
      displayName: 'Moon Wanderer',
      avatarImageId: 'character-image-123',
      worldPositions: { 'world-1': { x: 4, y: 7 } }
    });
  });

  it('rejects malformed, oversized and invalid profile data', () => {
    expect(() => parsePlayerProfile('{')).toThrow('invalid JSON');
    expect(() => parsePlayerProfile(' '.repeat(64 * 1024 + 1))).toThrow('64 KB');
    expect(isValidPlayerProfile({ ...createDefaultPlayerProfile(), displayName: '   ' })).toBe(false);
    expect(isValidPlayerProfile({ ...createDefaultPlayerProfile(), worldPositions: { a: { x: -1, y: 0 } } })).toBe(false);
    expect(() => withPlayerDisplayName(createDefaultPlayerProfile(), 'x'.repeat(25))).toThrow();
  });

  it('uses a saved position only when it is in bounds and not occupied', () => {
    const store = new WorldDocumentStore(createWorld({ id: 'world-1', width: 5, height: 5 }));
    let profile = withPlayerPosition(createDefaultPlayerProfile(), 'world-1', { x: 2, y: 2 });
    expect(getSavedPlayerPosition(profile, store.getSnapshot())).toEqual({ x: 2, y: 2 });
    store.placeDecoration({ id: 'tree-1', type: 'tree', x: 2, y: 2, rotation: 0, scale: 1 });
    expect(getSavedPlayerPosition(profile, store.getSnapshot())).toBeUndefined();

    const houseStore = new WorldDocumentStore(createWorld({ id: 'house-world', width: 5, height: 5 }));
    houseStore.placeDecoration({ id: 'house-1', type: 'house', x: 2, y: 2, rotation: 0, scale: 1 });
    const houseProfile = withPlayerPosition(createDefaultPlayerProfile(), 'house-world', { x: 2, y: 1 });
    expect(getSavedPlayerPosition(houseProfile, houseStore.getSnapshot())).toBeUndefined();

    profile = withPlayerPosition(profile, 'world-1', { x: 99, y: 99 });
    expect(getSavedPlayerPosition(profile, store.getSnapshot())).toBeUndefined();
  });

  it('keeps the latest 20 world positions', () => {
    let profile = createDefaultPlayerProfile();
    for (let index = 0; index < 25; index += 1) {
      profile = withPlayerPosition(profile, 'world-' + index, { x: index, y: 0 });
    }
    expect(Object.keys(profile.worldPositions)).toHaveLength(20);
    expect(profile.worldPositions['world-0']).toBeUndefined();
    expect(profile.worldPositions['world-24']).toEqual({ x: 24, y: 0 });
  });
});
