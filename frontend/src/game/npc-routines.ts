import {
  createAvatarWalkabilityGrid,
  isAvatarCellWalkableInGrid,
  moveAvatar,
  isNexusBridgeCrossing,
  type AvatarWalkabilityGrid,
  type AvatarPosition,
  type AvatarDirection
} from '../core/world-avatar';
import type { PlacedDecoration, WorldDocument } from '../core/world';
import { isWorldCharacterId, WORLD_CHARACTERS, type WorldCharacterId } from './world-characters';
import { canTraverseNexusIsoSlope, getWorldTerrainElevationLevel } from './nexus-city-projection';

const DIRECTIONS: readonly AvatarDirection[] = ['up', 'right', 'down', 'left'];
const DIRECTION_DELTAS: Readonly<Record<AvatarDirection, AvatarPosition>> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 }
};
/** Decoration IDs identify world instances, while schedules and relationships use character IDs. */
export function getNpcCharacterId(npc: Pick<PlacedDecoration, 'type' | 'id'>): WorldCharacterId | null {
  if (npc.type !== 'npc') return isWorldCharacterId(npc.type) ? npc.type : null;
  if (isWorldCharacterId(npc.id)) return npc.id;

  // Legacy generic decorations sometimes wrap the canonical character ID in
  // an instance key (for example "resident_npc_fern_01"). Resolve only a
  // uniquely delimited canonical ID; ambiguous or unknown IDs keep the legacy
  // Mira fallback rather than assigning the wrong resident's schedule/memory.
  const matches = WORLD_CHARACTERS.filter(({ id }) =>
    new RegExp(`(^|[^a-z0-9])${id}($|[^a-z0-9])`, 'i').test(npc.id)
  );
  return matches.length === 1 ? matches[0]!.id : 'npc_mira';
}

export const NPC_WANDER_RADIUS = 3;
export const NPC_PLAYER_COMFORT_DISTANCE = 1;

function manhattan(a: AvatarPosition, b: AvatarPosition): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function canNpcTraverseTerrain(world:WorldDocument,from:AvatarPosition,to:AvatarPosition):boolean{
  if(isNexusBridgeCrossing(world,from)||isNexusBridgeCrossing(world,to))return true;
  const cityStyle=world.id==='astrix-multiverse-lobby';
  const fromElevation=getWorldTerrainElevationLevel(
    from.x+0.5,from.y+0.5,world.tiles[from.y]?.[from.x],cityStyle
  );
  const toElevation=getWorldTerrainElevationLevel(
    to.x+0.5,to.y+0.5,world.tiles[to.y]?.[to.x],cityStyle
  );
  return canTraverseNexusIsoSlope(fromElevation,toElevation);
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
    if (!canNpcTraverseTerrain(world,current,candidate)) continue;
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
  const cellCount = world.width * world.height;
  const estimate = (point: AvatarPosition): number => Math.max(0, manhattan(point, target) - 1);

  const findFirstStep = (avoidReverse: boolean): AvatarPosition | undefined => {
    // A* prefers progress toward the station and can traverse the entire city.
    // The previous 4,096-cell limit could reject valid routes on the 120×120 map.
    type Node = { index: number; first: number; distance: number; priority: number; order: number };
    const heap: Node[] = [];
    const precedes = (a: Node, b: Node): boolean => a.priority !== b.priority
      ? a.priority < b.priority : a.distance !== b.distance ? a.distance > b.distance : a.order < b.order;
    const push = (node: Node): void => {
      heap.push(node);
      let index = heap.length - 1;
      while (index > 0) {
        const parent = (index - 1) >> 1;
        if (!precedes(node, heap[parent]!)) break;
        heap[index] = heap[parent]!;
        index = parent;
      }
      heap[index] = node;
    };
    const pop = (): Node => {
      const first = heap[0]!;
      const last = heap.pop()!;
      if (heap.length) {
        let index = 0;
        while (true) {
          const left = index * 2 + 1;
          if (left >= heap.length) break;
          const right = left + 1;
          const child = right < heap.length && precedes(heap[right]!, heap[left]!) ? right : left;
          if (!precedes(heap[child]!, last)) break;
          heap[index] = heap[child]!;
          index = child;
        }
        heap[index] = last;
      }
      return first;
    };
    const distances = new Int32Array(cellCount).fill(-1);
    const startIndex = current.y * world.width + current.x;
    distances[startIndex] = 0;
    let order = 0;
    push({ index: startIndex, first: startIndex, distance: 0, priority: estimate(current), order: order++ });
    while (heap.length) {
      const node = pop();
      if (distances[node.index] !== node.distance) continue;
      const position = { x: node.index % world.width, y: Math.floor(node.index / world.width) };
      if (estimate(position) === 0) return { x: node.first % world.width, y: Math.floor(node.first / world.width) };
      for (let attempt = 0; attempt < DIRECTIONS.length; attempt += 1) {
        const direction = DIRECTIONS[(offset + attempt) % DIRECTIONS.length]!;
        const delta = DIRECTION_DELTAS[direction];
        const candidate = { x: position.x + delta.x, y: position.y + delta.y };
        if (!isAvatarCellWalkableInGrid(walkability, candidate)) continue;
        if (!canNpcTraverseTerrain(world,position,candidate)) continue;
        if (candidate.x === player.x && candidate.y === player.y) continue;
        if (avoidReverse && node.index === startIndex && previousPosition &&
            candidate.x === previousPosition.x && candidate.y === previousPosition.y) continue;
        const index = candidate.y * world.width + candidate.x;
        const distance = node.distance + 1;
        if (distances[index] !== -1 && distances[index]! <= distance) continue;
        distances[index] = distance;
        push({ index, first: node.index === startIndex ? index : node.first,
          distance, priority: distance + estimate(candidate), order: order++ });
      }
    }
    return undefined;
  };

  // Prefer a route that does not immediately reverse; retry without that
  // preference only when every usable route would otherwise be blocked.
  return findFirstStep(true) ?? findFirstStep(false) ?? current;
}
