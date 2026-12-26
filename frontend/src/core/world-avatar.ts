import { isInsideGrid, type GridCell } from './grid';
import type { PlacedDecoration, WorldDocument } from './world';

export type AvatarDirection = 'up' | 'down' | 'left' | 'right';

export interface AvatarPosition extends GridCell {}

function blocksCell(decoration: PlacedDecoration, cell: GridCell): boolean {
  // The rendered house is wider than its one-cell save anchor.
  if (decoration.type === 'house') {
    return Math.abs(decoration.x - cell.x) <= 1 && Math.abs(decoration.y - cell.y) <= 1;
  }
  return decoration.x === cell.x && decoration.y === cell.y;
}

function isOccupied(world: WorldDocument, cell: GridCell): boolean {
  return world.decorations.some((decoration) => blocksCell(decoration, cell));
}

export function isAvatarCellWalkable(world: WorldDocument, cell: GridCell): boolean {
  return isInsideGrid(cell, world.width, world.height) &&
    !isOccupied(world, cell) &&
    world.tiles[cell.y]?.[cell.x] !== 'water';
}

export function findAvatarSpawn(world: WorldDocument): AvatarPosition {
  const center = { x: Math.floor(world.width / 2), y: Math.floor(world.height / 2) };
  if (isAvatarCellWalkable(world, center)) return center;

  const candidates: AvatarPosition[] = [];
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const cell = { x, y };
      if (isAvatarCellWalkable(world, cell)) candidates.push(cell);
    }
  }
  candidates.sort((a, b) => {
    const distanceA = Math.abs(a.x - center.x) + Math.abs(a.y - center.y);
    const distanceB = Math.abs(b.x - center.x) + Math.abs(b.y - center.y);
    return distanceA - distanceB || a.y - b.y || a.x - b.x;
  });
  return candidates[0] ?? center;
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
