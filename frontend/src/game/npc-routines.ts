import { moveAvatar, type AvatarPosition, type AvatarDirection } from '../core/world-avatar';
import type { PlacedDecoration, WorldDocument } from '../core/world';

const DIRECTIONS: readonly AvatarDirection[] = ['up', 'right', 'down', 'left'];
export const NPC_WANDER_RADIUS = 3;
export const NPC_PLAYER_COMFORT_DISTANCE = 4;

function manhattan(a: AvatarPosition, b: AvatarPosition): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Pick one safe, one-tile resident movement. NPCs stay close to their home,
 * avoid occupied cells and water, and pause when the player is nearby.
 * The helper is deterministic so tests and saved worlds remain predictable.
 */
export function getNpcWanderDestination(
  world: WorldDocument,
  npc: PlacedDecoration,
  home: AvatarPosition,
  player: AvatarPosition,
  step = 0,
  previousPosition?: AvatarPosition
): AvatarPosition {
  const current = { x: npc.x, y: npc.y };
  if (manhattan(current, player) <= NPC_PLAYER_COMFORT_DISTANCE) return current;
  if (manhattan(current, home) > NPC_WANDER_RADIUS) return current;

  const offset = (stableHash(npc.id) + Math.max(0, Math.floor(step))) % DIRECTIONS.length;
  let reverseFallback: AvatarPosition | undefined;
  for (let attempt = 0; attempt < DIRECTIONS.length; attempt += 1) {
    const direction = DIRECTIONS[(offset + attempt) % DIRECTIONS.length];
    if (!direction) continue;
    const candidate = moveAvatar(world, current, direction);
    if (candidate.x === current.x && candidate.y === current.y) continue;
    if (candidate.x === player.x && candidate.y === player.y) continue;
    if (manhattan(candidate, home) > NPC_WANDER_RADIUS) continue;
    if (world.tiles[candidate.y]?.[candidate.x] === 'water') continue;
    if (previousPosition && candidate.x === previousPosition.x && candidate.y === previousPosition.y) {
      reverseFallback = candidate;
      continue;
    }
    return candidate;
  }
  return reverseFallback ?? current;
}
