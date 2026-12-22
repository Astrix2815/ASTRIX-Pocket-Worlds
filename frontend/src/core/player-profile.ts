import { isInsideGrid, type GridCell } from './grid';
import type { WorldDocument } from './world';

export const PLAYER_PROFILE_STORAGE_KEY = 'astrix-pocket-worlds:player-profile:v1';
export const PLAYER_PROFILE_SCHEMA_VERSION = 1 as const;
export const MAX_PLAYER_NAME_LENGTH = 24;
export const MAX_SAVED_WORLD_POSITIONS = 20;

export interface PlayerProfile {
  schemaVersion: typeof PLAYER_PROFILE_SCHEMA_VERSION;
  displayName: string;
  avatarImageId: string | null;
  worldPositions: Record<string, GridCell>;
}

export function createDefaultPlayerProfile(): PlayerProfile {
  return {
    schemaVersion: PLAYER_PROFILE_SCHEMA_VERSION,
    displayName: 'Wanderer',
    avatarImageId: null,
    worldPositions: {}
  };
}

export function isValidPlayerProfile(value: unknown): value is PlayerProfile {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.schemaVersion !== PLAYER_PROFILE_SCHEMA_VERSION) return false;
  if (typeof candidate.displayName !== 'string' ||
      candidate.displayName.trim().length < 1 ||
      candidate.displayName.trim().length > MAX_PLAYER_NAME_LENGTH) return false;
  if (candidate.avatarImageId !== null &&
      (typeof candidate.avatarImageId !== 'string' ||
       candidate.avatarImageId.trim().length < 1 ||
       candidate.avatarImageId.length > 128)) return false;
  if (typeof candidate.worldPositions !== 'object' || candidate.worldPositions === null ||
      Array.isArray(candidate.worldPositions)) return false;

  const entries = Object.entries(candidate.worldPositions as Record<string, unknown>);
  if (entries.length > MAX_SAVED_WORLD_POSITIONS) return false;
  return entries.every(([worldId, position]) =>
    worldId.length > 0 &&
    typeof position === 'object' && position !== null &&
    Number.isInteger((position as GridCell).x) &&
    Number.isInteger((position as GridCell).y) &&
    (position as GridCell).x >= 0 && (position as GridCell).y >= 0 &&
    (position as GridCell).x < 128 && (position as GridCell).y < 128
  );
}

export function parsePlayerProfile(serialized: string): PlayerProfile {
  if (serialized.length > 64 * 1024) throw new RangeError('Player profile exceeds the 64 KB safety limit.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error('Player profile contains invalid JSON.');
  }
  if (!isValidPlayerProfile(parsed)) throw new Error('Player profile is invalid or unsupported.');
  return {
    ...parsed,
    displayName: parsed.displayName.trim(),
    worldPositions: Object.fromEntries(
      Object.entries(parsed.worldPositions).map(([worldId, position]) => [worldId, { ...position }])
    )
  };
}

export function serializePlayerProfile(profile: PlayerProfile): string {
  if (!isValidPlayerProfile(profile)) throw new Error('Cannot save an invalid player profile.');
  return JSON.stringify(profile);
}

export function withPlayerDisplayName(profile: PlayerProfile, displayName: string): PlayerProfile {
  const normalized = displayName.trim();
  if (!normalized || normalized.length > MAX_PLAYER_NAME_LENGTH) {
    throw new Error('Player name must be between 1 and 24 characters.');
  }
  return { ...profile, displayName: normalized };
}

export function withPlayerAvatar(profile: PlayerProfile, avatarImageId: string | null): PlayerProfile {
  if (avatarImageId !== null && (!avatarImageId.trim() || avatarImageId.length > 128)) {
    throw new Error('Avatar image reference is invalid.');
  }
  return { ...profile, avatarImageId };
}

export function withPlayerPosition(
  profile: PlayerProfile,
  worldId: string,
  position: GridCell
): PlayerProfile {
  if (!worldId.trim() || worldId.length > 128 ||
      !Number.isInteger(position.x) || !Number.isInteger(position.y) ||
      position.x < 0 || position.y < 0 || position.x >= 128 || position.y >= 128) {
    throw new Error('Player position is invalid.');
  }
  const positions = { ...profile.worldPositions };
  delete positions[worldId];
  positions[worldId] = { x: position.x, y: position.y };
  const entries = Object.entries(positions);
  const bounded = entries.length > MAX_SAVED_WORLD_POSITIONS
    ? Object.fromEntries(entries.slice(entries.length - MAX_SAVED_WORLD_POSITIONS))
    : positions;
  return { ...profile, worldPositions: bounded };
}

export function getSavedPlayerPosition(
  profile: PlayerProfile,
  world: WorldDocument
): GridCell | undefined {
  const saved = profile.worldPositions[world.id];
  if (!saved || !isInsideGrid(saved, world.width, world.height)) return undefined;
  if (world.decorations.some((item) => item.x === saved.x && item.y === saved.y)) return undefined;
  return { x: saved.x, y: saved.y };
}
