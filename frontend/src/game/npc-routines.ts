import {
  createAvatarWalkabilityGrid,
  isAvatarCellWalkableInGrid,
  moveAvatar,
  type AvatarWalkabilityGrid,
  type AvatarPosition,
  type AvatarDirection
} from '../core/world-avatar';
import type { PlacedDecoration, WorldDocument } from '../core/world';

const DIRECTIONS: readonly AvatarDirection[] = ['up', 'right', 'down', 'left'];
const DIRECTION_DELTAS: Readonly<Record<AvatarDirection, AvatarPosition>> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 }
};
export const NPC_WANDER_RADIUS = 3;
export const NPC_PLAYER_COMFORT_DISTANCE = 1;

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

export function getNpcVisualAnimationFrame(
  npcId: string,
  clockMs: number,
  action: string,
  isTweening = false
): number {
  if (action === 'walk' || isTweening) return (Math.floor(clockMs / 125) % 4) + 1;
  if (action !== 'wave' && action !== 'work_craft' &&
      action !== 'chat_npc' && action !== 'emote') return 0;
  const intervalMs = action === 'work_craft' || action === 'chat_npc' ? 440 : 220;
  const phaseOffset = (stableHash(npcId) % 4) * intervalMs;
  return Math.floor((clockMs + phaseOffset) / intervalMs) % 4;
}

/**
 * Pick one safe, one-tile resident movement. NPCs stay close to their home,
 * avoid occupied cells and water, and pause only when the player is within one adjacent tile.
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

/**
 * Return one collision-safe tile toward a deterministic daily routine target.
 * NPC decorations, buildings, water and the local player are treated as
 * occupied; the function never mutates the shared WorldDocument.
 */

/**
 * Build a resident pathing snapshot that ignores people who are asleep indoors.
 * Their decorations remain in the world document for save/render consistency,
 * but an invisible resident must not reserve a street tile.
 */
export function createNpcNavigationGrid(
  world: WorldDocument,
  indoorResidentIds: ReadonlySet<string>
): AvatarWalkabilityGrid {
  if (indoorResidentIds.size === 0) return createAvatarWalkabilityGrid(world);
  return createAvatarWalkabilityGrid({
    ...world,
    decorations: world.decorations.filter((decoration) => !indoorResidentIds.has(decoration.id))
  });
}

export function getNpcStepTowardTarget(
  world: WorldDocument,
  npc: PlacedDecoration,
  target: AvatarPosition,
  player: AvatarPosition,
  step = 0,
  previousPosition?: AvatarPosition,
  sharedWalkability?: AvatarWalkabilityGrid
): AvatarPosition {
  const current = { x: npc.x, y: npc.y };
  if (manhattan(current, target) <= 1) return current;
  if (manhattan(current, player) <= NPC_PLAYER_COMFORT_DISTANCE) return current;

  const walkability = sharedWalkability ?? createAvatarWalkabilityGrid(world);
  const offset = (stableHash(npc.id) + Math.max(0, Math.floor(step))) % DIRECTIONS.length;
  const maxVisited = Math.min(world.width * world.height, 4_096);

  const findFirstStep = (avoidReverse: boolean): AvatarPosition | undefined => {
    const queue: Array<{ position: AvatarPosition; firstStep: AvatarPosition }> = [
      { position: current, firstStep: current }
    ];
    const visited = new Set<number>([current.y * world.width + current.x]);
    let cursor = 0;
    while (cursor < queue.length && visited.size <= maxVisited) {
      const node = queue[cursor++];
      if (!node) continue;
      for (let attempt = 0; attempt < DIRECTIONS.length; attempt += 1) {
        const direction = DIRECTIONS[(offset + attempt) % DIRECTIONS.length];
        if (!direction) continue;
        const delta = DIRECTION_DELTAS[direction];
        const candidate = {
          x: node.position.x + delta.x,
          y: node.position.y + delta.y
        };
        if (!isAvatarCellWalkableInGrid(walkability, candidate)) continue;
        if (candidate.x === player.x && candidate.y === player.y) continue;
        if (avoidReverse && node.position.x === current.x && node.position.y === current.y &&
            previousPosition && candidate.x === previousPosition.x && candidate.y === previousPosition.y) continue;
        const key = candidate.y * world.width + candidate.x;
        if (visited.has(key)) continue;
        visited.add(key);
        const firstStep = node.position.x === current.x && node.position.y === current.y
          ? candidate
          : node.firstStep;
        if (manhattan(candidate, target) <= 1) return firstStep;
        queue.push({ position: candidate, firstStep });
        if (visited.size >= maxVisited) break;
      }
    }
    return undefined;
  };

  // Prefer a route that does not immediately reverse; retry without that
  // preference only when every usable route would otherwise be blocked.
  return findFirstStep(true) ?? findFirstStep(false) ?? current;
}
