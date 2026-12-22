import {
  createDefaultPlayerProfile,
  parsePlayerProfile,
  serializePlayerProfile,
  type PlayerProfile
} from '../core/player-profile';

export const PLAYER_SAVE_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v1';
export const LEGACY_PLAYER_PROFILE_STORAGE_KEY = 'astrix-pocket-worlds:player-profile:v1';
export const PLAYER_SAVE_SCHEMA_VERSION = 1 as const;
export const MAX_PLAYER_SAVE_BYTES = 128 * 1024;

export interface PlayerSaveDocument {
  schemaVersion: typeof PLAYER_SAVE_SCHEMA_VERSION;
  updatedAt: string;
  profile: PlayerProfile;
}

export function createDefaultPlayerSave(now = new Date()): PlayerSaveDocument {
  return {
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: now.toISOString(),
    profile: createDefaultPlayerProfile()
  };
}

export function serializePlayerSave(save: PlayerSaveDocument): string {
  if (save.schemaVersion !== PLAYER_SAVE_SCHEMA_VERSION ||
      !Number.isFinite(Date.parse(save.updatedAt))) {
    throw new Error('Cannot save an invalid player save document.');
  }
  const serialized = JSON.stringify({
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: save.updatedAt,
    profile: JSON.parse(serializePlayerProfile(save.profile)) as PlayerProfile
  });
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_SAVE_BYTES) {
    throw new RangeError('Player save exceeds the 128 KB safety limit.');
  }
  return serialized;
}

export function parsePlayerSave(serialized: string): PlayerSaveDocument {
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_SAVE_BYTES) {
    throw new RangeError('Player save exceeds the 128 KB safety limit.');
  }
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error('Player save contains invalid JSON.');
  }
  if (typeof value !== 'object' || value === null) {
    throw new Error('Player save document is invalid.');
  }
  const candidate = value as Record<string, unknown>;
  if (candidate.schemaVersion !== PLAYER_SAVE_SCHEMA_VERSION ||
      typeof candidate.updatedAt !== 'string' ||
      !Number.isFinite(Date.parse(candidate.updatedAt)) ||
      typeof candidate.profile !== 'object' || candidate.profile === null) {
    throw new Error('Player save document is invalid or unsupported.');
  }
  const profile = parsePlayerProfile(JSON.stringify(candidate.profile));
  return {
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: candidate.updatedAt,
    profile
  };
}

/**
 * Load the unified player save. Migrate the previous standalone profile key
 * once, only removing it after the new document has been written successfully.
 * A corrupt new save never causes a valid legacy profile to be discarded.
 */
export function readPlayerSave(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): PlayerSaveDocument {
  try {
    const current = storage.getItem(PLAYER_SAVE_STORAGE_KEY);
    if (current) return parsePlayerSave(current);
  } catch {
    // Fall through to the legacy profile; malformed saves remain untouched
    // so recovery tooling can inspect them instead of silently deleting data.
  }

  try {
    const legacy = storage.getItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY);
    if (legacy) {
      const migrated: PlayerSaveDocument = {
        schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        profile: parsePlayerProfile(legacy)
      };
      try {
        storage.setItem(PLAYER_SAVE_STORAGE_KEY, serializePlayerSave(migrated));
        storage.removeItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY);
      } catch {
        // Storage quota/privacy mode: keep the legacy value for the next load.
      }
      return migrated;
    }
  } catch {
    // A missing or malformed legacy profile falls back to a clean save.
  }
  return createDefaultPlayerSave();
}

export function writePlayerSave(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
  profile: PlayerProfile,
  now = new Date()
): PlayerSaveDocument {
  const save: PlayerSaveDocument = {
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: now.toISOString(),
    profile
  };
  storage.setItem(PLAYER_SAVE_STORAGE_KEY, serializePlayerSave(save));
  // Remove the old key only after the new document is durably written.
  try {
    storage.removeItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY);
  } catch {
    // The unified save is already committed; a stale legacy key is harmless.
  }
  return save;
}
