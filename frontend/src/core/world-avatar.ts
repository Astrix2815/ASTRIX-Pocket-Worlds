import { isInsideGrid, type GridCell } from './grid';
import type { PlacedDecoration, WorldDocument } from './world';

export type AvatarDirection = 'up' | 'down' | 'left' | 'right';

export interface AvatarPosition extends GridCell {}

export function findAvatarSpawn(world: WorldDocument): AvatarPosition {
  const occupied = new Set(world.decorations.map((item) => cellKey(item)));
  const center = { x: Math.floor(world.width / 2), y: Math.floor(world.height / 2) };
  if (!occupied.has(cellKey(center)) && world.tiles[center.y]?.[center.x] !== 'water') return center;

  const candidates: AvatarPosition[] = [];
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const cell = { x, y };
      if (!occupied.has(cellKey(cell)) && world.tiles[y]?.[x] !== 'water') candidates.push(cell);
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
  if (world.decorations.some((item) => item.x === next.x && item.y === next.y)) return { ...current };
  if (world.tiles[next.y]?.[next.x] === 'water') return { ...current };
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

function cellKey(cell: GridCell): string {
  return cell.x + ',' + cell.y;
}
