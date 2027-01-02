import { NEXUS_CITY_FRONTAGES } from './nexus-city-frontages';
import { isInsideGrid, type GridCell } from './grid';
import type { PlacedDecoration, WorldDocument } from './world';

export type AvatarDirection = 'up' | 'down' | 'left' | 'right';

const CARDINAL_NEIGHBORS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 }
] as const;

export interface AvatarPosition extends GridCell {}

export interface AvatarWalkabilityGrid {
  readonly width: number;
  readonly height: number;
  readonly blocked: Uint8Array;
}

const NEXUS_BRIDGE_CROSSINGS = new Set(['40,92','80,92']);

export function isNexusBridgeCrossing(world: WorldDocument, cell: GridCell): boolean {
  return world.id === 'astrix-multiverse-lobby' && NEXUS_BRIDGE_CROSSINGS.has(cell.x + ',' + cell.y);
}

const NEXUS_FIXED_FIXTURES = new Set([
  '60,60',
  '44,60','76,60','60,42','60,78',
  '46,46','74,46','46,74','74,74',
  '48,8','72,8','48,34','72,34',
  '8,34','32,34',
  '8,112','32,112',
  '100,8','88,32','112,32',
  '100,112','88,86','112,86'
]);

function houseFootprint(id: string): { width: number; height: number } {
  if (id.includes('observatory')) return { width: 7, height: 7 };
  if (id.includes('riverside-inn')) return { width: 6, height: 5 };
  if (id.includes('townhouse')) return { width: 5, height: 6 };
  if (id.includes('greenhouse') || id.includes('garden-house') || id.includes('artisan-guild')) return { width: 5, height: 5 };
  if (id.includes('market-workshop')) return { width: 5, height: 4 };
  if (id.includes('cottage') || id.includes('forest-cabin')) return { width: 4, height: 4 };
  return { width: 3, height: 3 };
}

/** Secondary building fronts share the solid footprint of their template. */
export function isNexusCityFrontageCell(cell: GridCell): boolean {
  return NEXUS_CITY_FRONTAGES.some(front => {
    const footprint = houseFootprint(front.buildingId);
    const left = front.x - Math.floor(footprint.width / 2);
    const top = front.y - Math.floor(footprint.height / 2);
    return cell.x >= left && cell.x < left + footprint.width &&
      cell.y >= top && cell.y < top + footprint.height;
  });
}

function blocksCell(decoration: PlacedDecoration, cell: GridCell): boolean {
  if (decoration.type === 'house') {
    const footprint = houseFootprint(decoration.id);
    const left = decoration.x - Math.floor(footprint.width / 2);
    const top = decoration.y - Math.floor(footprint.height / 2);
    return cell.x >= left && cell.x < left + footprint.width &&
      cell.y >= top && cell.y < top + footprint.height;
  }
  return decoration.x === cell.x && decoration.y === cell.y;
}

function isOccupied(world: WorldDocument, cell: GridCell): boolean {
  if (world.id === 'astrix-multiverse-lobby' && NEXUS_FIXED_FIXTURES.has(cell.x + ',' + cell.y)) return true;
  if (world.id === 'astrix-multiverse-lobby' && isNexusCityFrontageCell(cell)) return true;
  return world.decorations.some((decoration) => blocksCell(decoration, cell));
}

export function isAvatarCellWalkable(world: WorldDocument, cell: GridCell): boolean {
  return isInsideGrid(cell, world.width, world.height) &&
    !isOccupied(world, cell) &&
    (world.tiles[cell.y]?.[cell.x] !== 'water' || isNexusBridgeCrossing(world, cell));
}

/**
 * Capture terrain, fixed city fixtures and decoration footprints once.
 * Pathfinding can then test a neighbor in O(1) instead of scanning the full
 * decoration roster for every BFS edge.
 */
export function createAvatarWalkabilityGrid(world: WorldDocument): AvatarWalkabilityGrid {
  const width = world.width;
  const height = world.height;
  const blocked = new Uint8Array(width * height);
  const markBlocked = (x: number, y: number): void => {
    if (isInsideGrid({ x, y }, width, height)) blocked[y * width + x] = 1;
  };

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (world.tiles[y]?.[x] === 'water' && !isNexusBridgeCrossing(world, { x, y })) markBlocked(x, y);
    }
  }

  if (world.id === 'astrix-multiverse-lobby') {
    for (const fixture of NEXUS_FIXED_FIXTURES) {
      const separator = fixture.indexOf(',');
      markBlocked(Number(fixture.slice(0, separator)), Number(fixture.slice(separator + 1)));
    }
  }

  if (world.id === 'astrix-multiverse-lobby') {
    for (const front of NEXUS_CITY_FRONTAGES) {
      const footprint = houseFootprint(front.buildingId);
      const left = front.x - Math.floor(footprint.width / 2);
      const top = front.y - Math.floor(footprint.height / 2);
      for (let y = top; y < top + footprint.height; y++)
        for (let x = left; x < left + footprint.width; x++) markBlocked(x, y);
    }
  }

  for (const decoration of world.decorations) {
    if (decoration.type !== 'house') {
      markBlocked(decoration.x, decoration.y);
      continue;
    }
    const footprint = houseFootprint(decoration.id);
    const left = decoration.x - Math.floor(footprint.width / 2);
    const top = decoration.y - Math.floor(footprint.height / 2);
    for (let y = top; y < top + footprint.height; y += 1) {
      for (let x = left; x < left + footprint.width; x += 1) markBlocked(x, y);
    }
  }

  return { width, height, blocked };
}

export function isAvatarCellWalkableInGrid(grid: AvatarWalkabilityGrid, cell: GridCell): boolean {
  return isInsideGrid(cell, grid.width, grid.height) &&
    grid.blocked[cell.y * grid.width + cell.x] === 0;
}

/**
 * Find a shortest cardinal route to any walkable tile inside a target radius.
 * The returned path excludes the starting cell and includes its final tile.
 * A null result means the target is outside the map or no walkable approach exists.
 */
export function findAvatarPathInGrid(
  grid: AvatarWalkabilityGrid,
  start: GridCell,
  target: GridCell,
  targetRadius = 0
): AvatarPosition[] | null {
  if (!Number.isInteger(target.x) || !Number.isInteger(target.y) ||
      !isInsideGrid(target, grid.width, grid.height) ||
      !Number.isInteger(start.x) || !Number.isInteger(start.y) ||
      !isAvatarCellWalkableInGrid(grid, start)) return null;

  const radius = Number.isFinite(targetRadius)
    ? Math.max(0, Math.min(8, Math.floor(targetRadius)))
    : 0;
  const cellCount = grid.width * grid.height;
  const parents = new Int32Array(cellCount);
  parents.fill(-2);
  const queue = new Int32Array(cellCount);
  const startIndex = start.y * grid.width + start.x;
  let read = 0;
  let write = 0;
  queue[write++] = startIndex;
  parents[startIndex] = -1;
  let goalIndex = -1;

  while (read < write) {
    const currentIndex = queue[read++]!;
    const x = currentIndex % grid.width;
    const y = Math.floor(currentIndex / grid.width);
    if (Math.abs(x - target.x) + Math.abs(y - target.y) <= radius) {
      goalIndex = currentIndex;
      break;
    }
    for (const delta of CARDINAL_NEIGHBORS) {
      const nextX = x + delta.x;
      const nextY = y + delta.y;
      if (nextX < 0 || nextY < 0 || nextX >= grid.width || nextY >= grid.height) continue;
      const nextIndex = nextY * grid.width + nextX;
      if (parents[nextIndex] !== -2 || grid.blocked[nextIndex] !== 0) continue;
      parents[nextIndex] = currentIndex;
      queue[write++] = nextIndex;
    }
  }

  if (goalIndex < 0) return null;
  const path: AvatarPosition[] = [];
  for (let cursor = goalIndex; cursor !== startIndex;) {
    path.push({ x: cursor % grid.width, y: Math.floor(cursor / grid.width) });
    const parent = parents[cursor]!;
    if (parent < 0) return null;
    cursor = parent;
  }
  path.reverse();
  return path;
}

export function hasAvatarExit(world: WorldDocument, cell: GridCell): boolean {
  return isAvatarCellWalkable(world, cell) && CARDINAL_NEIGHBORS.some((delta) =>
    isAvatarCellWalkable(world, { x: cell.x + delta.x, y: cell.y + delta.y })
  );
}

export function findAvatarSpawn(world: WorldDocument): AvatarPosition {
  const center = { x: Math.floor(world.width / 2), y: Math.floor(world.height / 2) };
  if (hasAvatarExit(world, center)) return center;

  const reachableCandidates: AvatarPosition[] = [];
  const isolatedFallbacks: AvatarPosition[] = [];
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const cell = { x, y };
      if (!isAvatarCellWalkable(world, cell)) continue;
      (hasAvatarExit(world, cell) ? reachableCandidates : isolatedFallbacks).push(cell);
    }
  }
  const sortByDistance = (a: AvatarPosition, b: AvatarPosition): number => {
    const distanceA = Math.abs(a.x - center.x) + Math.abs(a.y - center.y);
    const distanceB = Math.abs(b.x - center.x) + Math.abs(b.y - center.y);
    return distanceA - distanceB || a.y - b.y || a.x - b.x;
  };
  reachableCandidates.sort(sortByDistance);
  isolatedFallbacks.sort(sortByDistance);
  return reachableCandidates[0] ?? isolatedFallbacks[0] ?? center;
}

export function moveAvatar(
  world: WorldDocument,
  current: AvatarPosition,
  direction: AvatarDirection
): AvatarPosition {
  const delta: Record<AvatarDirection, GridCell> = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  const step = delta[direction];
  const next = { x: current.x + step.x, y: current.y + step.y };
  if (!isInsideGrid(next, world.width, world.height)) return { ...current };
  if (!isAvatarCellWalkable(world, next)) return { ...current };
  return next;
}

export function findNearbyDecoration(
  world: WorldDocument,
  position: AvatarPosition,
  maxDistance = 1
): PlacedDecoration | undefined {
  if (!Number.isFinite(maxDistance) || maxDistance < 0) return undefined;
  return world.decorations
    .filter((item) => Math.abs(item.x - position.x) + Math.abs(item.y - position.y) <= maxDistance)
    .sort((a, b) => {
      const distanceA = Math.abs(a.x - position.x) + Math.abs(a.y - position.y);
      const distanceB = Math.abs(b.x - position.x) + Math.abs(b.y - position.y);
      return distanceA - distanceB || a.id.localeCompare(b.id);
    })[0];
}
