import { getNexusSecondaryBuilding } from './nexus-secondary-buildings';
import { getNexusBuildingBlueprint, getNexusBuildingGridOrigin } from './nexus-building-art';
import { getNexusEstateHouseTemplateId } from './nexus-building-identity';

export interface NexusBuildingPoint { x: number; y: number; }
export type NexusBuildingDoorSide = 'south' | 'east';

// A few frontages have an obstruction at the exact center. These authored
// offsets put the doorway on a clear cell of the same facade.
const DOOR_OFFSETS: Readonly<Record<string, number>> = Object.freeze({
  'city-building-greenhouse-02': -2,
  'city-building-cottage-20': 1,
  'meadow-townhouse-row-03': -1,
  'atrium-arcade-east-north': -1,
  'observatory-rowhouse-03': 3,
  'observatory-rowhouse-05': 1
});
// These two narrow blocks have their south edge against another footprint.
// Their entrances use the east facade while keeping saved centers unchanged.
const EAST_ENTRANCES = new Set(['market-shopfront-row-06', 'forest-cabin-row-05']);

/** Cells just outside the entrance facade, nearest the authored door first. */
export function getNexusBuildingDoorstepCandidates(
  center: NexusBuildingPoint & { id?: string }, footprint: readonly [number, number]
): NexusBuildingPoint[] {
  const origin = getNexusBuildingGridOrigin(center, footprint);
  if (center.id && EAST_ENTRANCES.has(center.id)) {
    return Array.from({ length: footprint[1] }, (_, i) => ({
      x: origin.x + footprint[0], y: origin.y + footprint[1] - 1 - i
    }));
  }
  const y = origin.y + footprint[1];
  const doorX = center.x + (center.id ? DOOR_OFFSETS[center.id] ?? 0 : 0);
  return Array.from({ length: footprint[0] }, (_, i) => ({ x: origin.x + i, y }))
    .sort((a, b) => Math.abs(a.x - doorX) - Math.abs(b.x - doorX) || a.x - b.x);
}

/** Grid-space segment on the footprint edge for the visible doorstep. */
export function getNexusBuildingDoorThreshold(
  center: NexusBuildingPoint & { id: string }, footprint: readonly [number, number]
): { side: NexusBuildingDoorSide; door: NexusBuildingPoint; edge: readonly [NexusBuildingPoint, NexusBuildingPoint] } {
  const door = getNexusBuildingDoorstepCandidates(center, footprint)[0]!;
  const origin = getNexusBuildingGridOrigin(center, footprint);
  if (EAST_ENTRANCES.has(center.id)) {
    const x = origin.x + footprint[0];
    return { side: 'east', door, edge: [{ x, y: door.y + 0.1 }, { x, y: door.y + 0.9 }] };
  }
  const y = origin.y + footprint[1];
  return { side: 'south', door, edge: [{ x: door.x + 0.1, y }, { x: door.x + 0.9, y }] };
}

/** Distance to the front doorway, or undefined for an ordinary decoration. */
export function getNexusBuildingDoorDistance(
  position: NexusBuildingPoint, center: NexusBuildingPoint & { id: string },
  isWalkable?: (point: NexusBuildingPoint) => boolean
): number | undefined {
  const templateId = getNexusSecondaryBuilding(center.id)?.templateId ??
    getNexusEstateHouseTemplateId(center.id) ?? center.id;
  const footprint = getNexusBuildingBlueprint(templateId)?.footprint;
  if (!footprint) return undefined;
  const candidates = getNexusBuildingDoorstepCandidates(center, footprint);
  const door = isWalkable ? candidates.find(isWalkable) : candidates[0];
  if (!door) return Number.POSITIVE_INFINITY;
  return Math.abs(position.x - door.x) + Math.abs(position.y - door.y);
}
