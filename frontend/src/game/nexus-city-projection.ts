import type Phaser from 'phaser';
import type { TileType } from '../core/world';

/** Display projection only; saved data and navigation remain on the 32px grid. */
export const NEXUS_2_5D_STYLE = Object.freeze({
  id: 'astrix-soft-isometric-2.5d',
  navigationTilePx: 32,
  tileWidth: 64,
  tileHeight: 32,
  pixelStep: 2,
  elevationStepPx: 18,
  maximumElevationLevels: 2,
  foundationDepthPx: 12,
  lighting: Object.freeze({ direction: 'upper-left', shadowOffsetX: 6, shadowOffsetY: 8 }),
  desktopZoom: 1,
  mobileZoom: 0.5
} as const);

export interface NexusIsoPoint { x: number; y: number; }
export interface NexusIsoRect { x: number; y: number; width: number; height: number; }

const HALF_W = NEXUS_2_5D_STYLE.tileWidth / 2;
const HALF_H = NEXUS_2_5D_STYLE.tileHeight / 2;
const STEP = NEXUS_2_5D_STYLE.pixelStep;

function snap(value: number): number {
  return Math.round(value / STEP) * STEP;
}

/** Map cell coordinates to a 2:1 diamond projection (64×32 visual tile). */
export function nexusGridToIso(
  gridX: number,
  gridY: number,
  elevationLevel = 0,
  mapHeight = 120
): NexusIsoPoint {
  const z = Math.max(0, Math.min(
    NEXUS_2_5D_STYLE.maximumElevationLevels,
    (Number.isFinite(elevationLevel) ? elevationLevel : 0)
  ));
  return {
    x: snap((gridX - gridY) * HALF_W + mapHeight * HALF_W),
    y: snap((gridX + gridY) * HALF_H - z * NEXUS_2_5D_STYLE.elevationStepPx)
  };
}

/** Six gentle raised districts; Observatory Hill has the only two-step summit. */
export function getNexusCityElevationLevel(
  cellX: number,
  cellY: number,
  tile?: TileType
): number {
  if (!Number.isFinite(cellX) || !Number.isFinite(cellY) || tile === 'water') return 0;
  // Continuous height fields replace hard circular plateaus. Each district rises
  // smoothly from its outer edge, so adjacent cells form rolling slopes instead
  // of a single abrupt cut line. Heights are visual-only; saves and collision stay flat.
  const hill = (cx: number, cy: number, radiusX: number, radiusY: number, peak: number): number => {
    const distance = Math.hypot((cellX - cx) / radiusX, (cellY - cy) / radiusY);
    if (distance >= 1) return 0;
    const t = Math.max(0, Math.min(1, distance));
    const smooth = t * t * (3 - 2 * t);
    return peak * (1 - smooth);
  };
  return Math.max(
    hill(100, 20, 15, 15, 2),
    hill(65, 20, 19, 17, 1),
    hill(20, 20, 16, 16, 1),
    hill(61, 50, 17, 18, 1),
    hill(20, 100, 17, 18, 1),
    hill(100, 100, 18, 18, 1)
  );
}

export function nexusWorldToIso(
  worldX: number,
  worldY: number,
  tiles?: readonly (readonly TileType[])[],
  mapHeight = 120
): NexusIsoPoint {
  const cellX = Math.max(0, Math.min(119, Math.floor(worldX / 32)));
  const cellY = Math.max(0, Math.min(119, Math.floor(worldY / 32)));
  return nexusGridToIso(
    worldX / 32,
    worldY / 32,
    getNexusCityElevationLevel(cellX, cellY, tiles?.[cellY]?.[cellX]),
    mapHeight
  );
}

/** Painter order follows the ground-plane diagonal, not sprite top Y. */
export function nexusIsoDepth(worldX: number, worldY: number): number {
  return snap(((worldX + worldY) / 32) * HALF_H);
}

export function getNexusIsoChunkBounds(
  startX: number,
  startY: number,
  width: number,
  height: number,
  mapHeight = 120
): NexusIsoRect {
  const corners = [
    nexusGridToIso(startX, startY, 0, mapHeight),
    nexusGridToIso(startX + width, startY, 0, mapHeight),
    nexusGridToIso(startX, startY + height, 0, mapHeight),
    nexusGridToIso(startX + width, startY + height, 0, mapHeight)
  ];
  const minX = Math.min(...corners.map((point) => point.x)) - HALF_W;
  const maxX = Math.max(...corners.map((point) => point.x)) + HALF_W;
  const minY = Math.min(...corners.map((point) => point.y)) -
    NEXUS_2_5D_STYLE.maximumElevationLevels * NEXUS_2_5D_STYLE.elevationStepPx;
  const maxY = Math.max(...corners.map((point) => point.y)) + HALF_H + STEP;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function getNexusIsoWorldBounds(width: number, height: number): NexusIsoRect {
  const corners = [
    nexusGridToIso(0, 0, 0, height),
    nexusGridToIso(width, 0, 0, height),
    nexusGridToIso(0, height, 0, height),
    nexusGridToIso(width, height, 0, height)
  ];
  const minX = Math.min(...corners.map((point) => point.x));
  const maxX = Math.max(...corners.map((point) => point.x));
  const minY = Math.min(...corners.map((point) => point.y)) -
    NEXUS_2_5D_STYLE.maximumElevationLevels * NEXUS_2_5D_STYLE.elevationStepPx;
  const maxY = Math.max(...corners.map((point) => point.y)) + NEXUS_2_5D_STYLE.foundationDepthPx;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function shade(color: number, amount: number): number {
  const r = Math.max(0, Math.min(255, ((color >>> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((color >>> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (color & 0xff) + amount));
  return (r << 16) | (g << 8) | b;
}

function hashCell(x: number, y: number): number {
  let value = Math.imul((x | 0) + 37, 73856093);
  value ^= Math.imul((y | 0) + 71, 19349663);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return (value ^ (value >>> 16)) >>> 0;
}

function pixel(
  graphics: Phaser.GameObjects.Graphics,
  color: number,
  x: number,
  y: number,
  width: number,
  height: number,
  alpha = 1
): void {
  graphics.fillStyle(color, alpha);
  graphics.fillRect(snap(x), snap(y), Math.max(STEP, snap(width)), Math.max(STEP, snap(height)));
}

/** Rasterise a polygon as 2px horizontal runs; no anti-aliased vector edges. */
function pixelPolygon(
  graphics: Phaser.GameObjects.Graphics,
  points: readonly NexusIsoPoint[],
  color: number,
  alpha = 1
): void {
  if (points.length < 3) return;
  const minY = Math.floor(Math.min(...points.map((point) => point.y)) / STEP) * STEP;
  const maxY = Math.ceil(Math.max(...points.map((point) => point.y)) / STEP) * STEP;
  graphics.fillStyle(color, alpha);
  for (let y = minY; y < maxY; y += STEP) {
    const scanY = y + STEP / 2;
    const intersections: number[] = [];
    for (let index = 0; index < points.length; index += 1) {
      const a = points[index]!;
      const b = points[(index + 1) % points.length]!;
      if ((a.y <= scanY && b.y > scanY) || (b.y <= scanY && a.y > scanY)) {
        intersections.push(a.x + ((scanY - a.y) / (b.y - a.y)) * (b.x - a.x));
      }
    }
    intersections.sort((a, b) => a - b);
    for (let index = 0; index + 1 < intersections.length; index += 2) {
      // Expand shared polygon edges by one native pixel step. Adjacent 64×32
      // diamonds otherwise leave a dark one-pixel seam after integer scanline
      // snapping, especially on long diagonal terrain borders.
      const left = snap(intersections[index]!) - STEP;
      const right = snap(intersections[index + 1]!) + STEP;
      if (right > left) graphics.fillRect(left, y, right - left, STEP);
    }
  }
}

function terrainColor(tile: TileType, seed: number): number {
  if (tile === 'grass') return [0x719d52, 0x78a856, 0x81ad5d, 0x75a45a][seed & 3]!;
  if (tile === 'sand') return [0xc99f66, 0xd2aa72, 0xd8b47b, 0xcda36b][seed & 3]!;
  if (tile === 'stone') return [0x89958d, 0x909b91, 0x969e94, 0x8c988f][seed & 3]!;
  return [0x367e9b, 0x3d88a4, 0x438fa9, 0x397f99][seed & 3]!;
}

export function drawNexusIsoTileTop(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  tile: TileType,
  cellX: number,
  cellY: number
): void {
  const seed = hashCell(cellX, cellY);
  const points = [
    { x: centerX, y: centerY - HALF_H },
    { x: centerX + HALF_W, y: centerY },
    { x: centerX, y: centerY + HALF_H },
    { x: centerX - HALF_W, y: centerY }
  ];
  const base = terrainColor(tile, seed);
  pixelPolygon(graphics, points, base);

  pixel(graphics, tile === 'water' ? 0x72b3c3 : tile === 'grass' ? 0xa1c776 : 0xe5c68d,
    centerX - 24, centerY - 14, 28, 2, 0.36);
  pixel(graphics, tile === 'water' ? 0x286a83 : tile === 'grass' ? 0x4e783f : 0x756f68,
    centerX - 30, centerY + 8, 16, 2, 0.28);

  if (tile === 'stone') {
    pixel(graphics, 0x6f7c75, centerX - 21 + (seed % 5) * 2, centerY - 7, 16, 2, 0.7);
    pixel(graphics, 0xb8b8a8, centerX + 2, centerY + 3 + (seed % 3) * 2, 18, 2, 0.45);
    pixel(graphics, 0x747e77, centerX + 11, centerY - 8, 12, 2, 0.45);
  } else if (tile === 'sand') {
    pixel(graphics, 0xf0d39c, centerX - 17 + (seed % 4) * 3, centerY - 2, 6, 2, 0.65);
    pixel(graphics, 0xb98c58, centerX + 5, centerY + 5 + (seed % 3) * 2, 4, 2, 0.55);
    pixel(graphics, 0xefd19a, centerX + 17, centerY - 5, 4, 2, 0.48);
  } else if (tile === 'grass') {
    pixel(graphics, 0x5d8a48, centerX - 13, centerY + 1, 2, 6, 0.76);
    pixel(graphics, 0xa6c879, centerX - 11, centerY - 1, 2, 6, 0.8);
    if ((seed & 7) === 2) {
      pixel(graphics, 0xe6c6a2, centerX + 10, centerY + 2, 4, 4, 0.9);
      pixel(graphics, 0xf1dfb3, centerX + 12, centerY, 2, 2, 0.9);
    }
  } else {
    pixel(graphics, 0x8ac8d1, centerX - 20, centerY - 3, 14, 2, 0.7);
    pixel(graphics, 0x1f6481, centerX + 8, centerY + 4, 12, 2, 0.55);
    if ((seed & 3) === 1) pixel(graphics, 0xd1eef0, centerX + 12, centerY - 6, 8, 2, 0.72);
  }
}

/** Exposed south/east faces are actual vertical quads, not a flat outline. */
export function drawNexusIsoTileCliffs(
  graphics: Phaser.GameObjects.Graphics,
  cellX: number,
  cellY: number,
  tile: TileType,
  eastTile: TileType | undefined,
  southTile: TileType | undefined,
  mapHeight = 120
): void {
  const level = getNexusCityElevationLevel(cellX, cellY, tile);
  if (level <= 0.015) return;
  const eastLevel = eastTile === undefined ? 0 : getNexusCityElevationLevel(cellX + 1, cellY, eastTile);
  const southLevel = southTile === undefined ? 0 : getNexusCityElevationLevel(cellX, cellY + 1, southTile);
  const top = [
    nexusGridToIso(cellX + 0.5, cellY, level, mapHeight),
    nexusGridToIso(cellX + 1, cellY + 0.5, level, mapHeight),
    nexusGridToIso(cellX + 0.5, cellY + 1, level, mapHeight),
    nexusGridToIso(cellX, cellY + 0.5, level, mapHeight)
  ];
  // Soft material faces stay visibly dimensional without reading as black cracks.
  const depthColor = tile === 'grass' ? 0x5f7f4c
    : tile === 'stone' ? 0x7b867c : 0xaa865f;
  const frontColor = shade(depthColor, -10);

  if (level - eastLevel > 0.12) {
    const drop = (level - eastLevel) * NEXUS_2_5D_STYLE.elevationStepPx;
    const a = top[1]!;
    const b = top[2]!;
    pixelPolygon(graphics, [a, b, { x: b.x, y: b.y + drop }, { x: a.x, y: a.y + drop }], depthColor);
    pixel(graphics, shade(depthColor, 18), a.x - 3, a.y + 2, 4, 2, 0.74);
    pixel(graphics, frontColor, b.x - 9, b.y + drop - 3, 10, 2, 0.72);
  }
  if (level - southLevel > 0.12) {
    const drop = (level - southLevel) * NEXUS_2_5D_STYLE.elevationStepPx;
    const a = top[2]!;
    const b = top[3]!;
    pixelPolygon(graphics, [a, b, { x: b.x, y: b.y + drop }, { x: a.x, y: a.y + drop }], frontColor);
    pixel(graphics, shade(frontColor, 20), b.x - 5, b.y + 2, 5, 2, 0.62);
  }
}

/** Isometric base plinth beneath real building sprites and large landmarks. */
export function drawNexusIsoBuildingFoundation(
  graphics: Phaser.GameObjects.Graphics,
  gridX: number,
  gridY: number,
  footprintWidth: number,
  footprintHeight: number,
  elevationLevel: number,
  mapHeight = 120
): NexusIsoPoint {
  const corners = [
    nexusGridToIso(gridX, gridY, elevationLevel, mapHeight),
    nexusGridToIso(gridX + footprintWidth, gridY, elevationLevel, mapHeight),
    nexusGridToIso(gridX + footprintWidth, gridY + footprintHeight, elevationLevel, mapHeight),
    nexusGridToIso(gridX, gridY + footprintHeight, elevationLevel, mapHeight)
  ];
  const [northwest, northeast, southeast, southwest] = corners as [
    NexusIsoPoint, NexusIsoPoint, NexusIsoPoint, NexusIsoPoint
  ];
  const depth = NEXUS_2_5D_STYLE.foundationDepthPx;
  pixelPolygon(graphics, [
    northeast, southeast,
    { x: southeast.x, y: southeast.y + depth },
    { x: northeast.x, y: northeast.y + depth }
  ], 0x4d514d);
  pixelPolygon(graphics, [
    southeast, southwest,
    { x: southwest.x, y: southwest.y + depth },
    { x: southeast.x, y: southeast.y + depth }
  ], 0x414944);
  pixelPolygon(graphics, corners, 0x687a75);
  pixelPolygon(graphics, [
    { x: northwest.x, y: northwest.y + 2 },
    { x: northeast.x - 2, y: northeast.y + 2 },
    { x: southeast.x - 2, y: southeast.y + 1 },
    { x: southwest.x + 2, y: southwest.y + 1 }
  ], 0x9aa895, 0.58);

  for (let step = 0; step < 3; step += 1) {
    const y = southeast.y + 3 + step * 3;
    pixel(graphics, step === 0 ? 0xa7a58b : 0x69776f,
      southeast.x - 12 - step * 4, y, 24 + step * 8, 2, 0.88);
  }

  return nexusGridToIso(
    gridX + footprintWidth / 2,
    gridY + footprintHeight,
    elevationLevel,
    mapHeight
  );
}
