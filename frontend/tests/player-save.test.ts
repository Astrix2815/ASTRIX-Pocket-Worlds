import { describe, expect, it } from 'vitest';
import {
  LEGACY_PLAYER_PROFILE_STORAGE_KEY,
  PLAYER_SAVE_STORAGE_KEY,
  parsePlayerSave,
  readPlayerSave,
  serializePlayerSave,
  writePlayerSave
} from '../src/storage/player-save';
import {
  createDefaultPlayerProfile,
  withPlayerDisplayName,
  withPlayerPosition
} from '../src/core/player-profile';

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    values
  };
}

describe('versioned player save document', () => {
  it('round-trips a validated profile in one dedicated save document', () => {
    const profile = withPlayerPosition(
      withPlayerDisplayName(createDefaultPlayerProfile(), 'Mira'),
      'meadow',
      { x: 4, y: 7 }
    );
    const serialized = serializePlayerSave({
      schemaVersion: 1,
      updatedAt: '2026-12-22T00:00:00.000Z',
      profile
    });
    expect(parsePlayerSave(serialized).profile).toEqual(profile);
  });

  it('migrates the previous profile key and removes it only after the new save is written', () => {
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'Legacy Mira');
    const storage = memoryStorage({
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(profile)
    });
    const save = readPlayerSave(storage);
    expect(save.profile.displayName).toBe('Legacy Mira');
    expect(storage.getItem(PLAYER_SAVE_STORAGE_KEY)).not.toBeNull();
    expect(storage.getItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY)).toBeNull();
  });

  it('recovers from a malformed new save using a valid legacy profile', () => {
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'Recovered');
    const storage = memoryStorage({
      [PLAYER_SAVE_STORAGE_KEY]: '{broken',
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(profile)
    });
    expect(readPlayerSave(storage).profile.displayName).toBe('Recovered');
    expect(parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '').profile.displayName).toBe('Recovered');
  });

  it('does not discard a legacy profile when storage quota prevents migration', () => {
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'Keep Me');
    const storage = memoryStorage({
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(profile)
    });
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    expect(readPlayerSave(storage).profile.displayName).toBe('Keep Me');
    expect(storage.getItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY)).not.toBeNull();
  });

  it('rejects unsupported versions, invalid profiles and oversized documents', () => {
    expect(() => parsePlayerSave(JSON.stringify({
      schemaVersion: 2,
      updatedAt: '2026-12-22T00:00:00.000Z',
      profile: createDefaultPlayerProfile()
    }))).toThrow(/invalid or unsupported/);
    expect(() => parsePlayerSave('x'.repeat(128 * 1024 + 1))).toThrow(/128 KB/);
  });

  it('writes the new save before removing the legacy key', () => {
    const storage = memoryStorage({
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(createDefaultPlayerProfile())
    });
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'New Save');
    writePlayerSave(storage, profile, new Date('2026-12-22T12:00:00.000Z'));
    expect(parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '').profile.displayName).toBe('New Save');
    expect(storage.getItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY)).toBeNull();
  });
});
