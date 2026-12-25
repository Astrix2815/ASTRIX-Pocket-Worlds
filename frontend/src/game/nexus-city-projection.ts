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
  if (tile === 'grass') return [0x648f52, 0x6d9858, 0x769e5e, 0x6a9255][seed & 3]!;
  if (tile === 'sand') return [0xc2a474, 0xc9ae7e, 0xd0b681, 0xc5a978][seed & 3]!;
  if (tile === 'stone') return [0x838f83, 0x8a9588, 0x929b8d, 0x879287][seed & 3]!;
  return [0x367a91, 0x3d8298, 0x438ba0, 0x397e94][seed & 3]!;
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

  // A restrained upper-left light and lower-right material shade give every
  // diamond a readable plane without adding fake outlines or changing its grid.
  pixel(graphics, tile === 'water' ? 0x79bdc5 : tile === 'grass' ? 0x9fbd74 : 0xe2c58d,
    centerX - 20, centerY - 11, 24, 2, 0.34);
  pixel(graphics, tile === 'water' ? 0x286a83 : tile === 'grass' ? 0x4c7542 : 0x746d60,
    centerX + 8, centerY + 8, 14, 2, 0.26);

  if (tile === 'stone') {
    // Three uneven flagstone faces, each with a light rim and darker grout.
    const pavers = [
      { x:centerX-21+(seed%4)*2, y:centerY-5, w:12, h:4 },
      { x:centerX-3, y:centerY-9+(seed%3)*2, w:16, h:4 },
      { x:centerX+9, y:centerY+3+(seed%2)*2, w:12, h:4 }
    ];
    for (const paver of pavers) {
      pixel(graphics, 0x6d796f, paver.x, paver.y+paver.h-2, paver.w, 2, 0.62);
      pixel(graphics, 0xb9bca7, paver.x+2, paver.y, Math.max(4,paver.w-4), 2, 0.78);
      pixel(graphics, 0x9ba595, paver.x, paver.y+2, paver.w, 2, 0.82);
    }
    if ((seed & 7) === 3) pixel(graphics, 0xc7c7ad, centerX-18, centerY+5, 4, 2, 0.5);
  } else if (tile === 'sand') {
    const grains = [
      [centerX-18+(seed&7)*2,centerY-2],
      [centerX-5+((seed>>>4)&7)*2,centerY+5],
      [centerX+10+((seed>>>8)&3)*2,centerY-5],
      [centerX+1+((seed>>>12)&7),centerY-1]
    ];
    for (let index=0;index<grains.length;index+=1) {
      const [gx,gy]=grains[index]!;
      pixel(graphics,index&1?0xb58e5c:0xf1d8a5,gx,gy,2,2,0.6);
    }
    if ((seed & 7) === 2) pixel(graphics,0xe7d3a5,centerX+14,centerY+1,4,2,0.66);
  } else if (tile === 'grass') {
    // Small grass tufts and clover clusters are distributed deterministically.
    const tuftX=centerX-17+((seed>>>3)&15)*2;
    const tuftY=centerY-1+((seed>>>8)&3)*2;
    pixel(graphics,0x4c7946,tuftX,tuftY+2,2,4,0.86);
    pixel(graphics,0x82ad61,tuftX+2,tuftY,2,6,0.92);
    pixel(graphics,0xb5d183,tuftX+4,tuftY+2,2,4,0.88);
    if ((seed & 15) === 4) {
      const bloomX=centerX+7+((seed>>>12)&3)*2;
      const bloomY=centerY-3+((seed>>>16)&3)*2;
      pixel(graphics,0xf0c4c1,bloomX,bloomY,4,2,0.96);
      pixel(graphics,0xffe3a0,bloomX+2,bloomY-2,2,2,0.98);
      pixel(graphics,0x5d8847,bloomX+2,bloomY+2,2,2,0.92);
    } else if ((seed & 7) === 1) {
      pixel(graphics,0x5d914e,centerX-7,centerY+4,4,2,0.88);
      pixel(graphics,0xa9c97a,centerX-5,centerY+2,2,4,0.92);
    }
  } else {
    // Short horizontal glints suggest shallow moving water; no repeated checker pattern.
    const rippleX=centerX-20+((seed>>>5)&7)*4;
    const rippleY=centerY-4+((seed>>>11)&5)*2;
    pixel(graphics,0x8ac8d1,rippleX,rippleY,12,2,0.72);
    pixel(graphics,0x1f6481,centerX+8,centerY+4,10,2,0.52);
    if ((seed & 3) === 1) pixel(graphics,0xd1eef0,centerX+12,centerY-6,6,2,0.78);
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
  // Exposed east/south faces read as earth-and-stone footing, not a floating
  // grey construction slab. The top keeps a narrow natural border around the house.
  pixelPolygon(graphics, [
    northeast, southeast,
    { x: southeast.x, y: southeast.y + depth },
    { x: northeast.x, y: northeast.y + depth }
  ], 0x4b5549);
  pixelPolygon(graphics, [
    southeast, southwest,
    { x: southwest.x, y: southwest.y + depth },
    { x: southeast.x, y: southeast.y + depth }
  ], 0x3e493f);
  pixelPolygon(graphics, corners, 0x64745c);
  const center = {
    x: (northwest.x+northeast.x+southeast.x+southwest.x)/4,
    y: (northwest.y+northeast.y+southeast.y+southwest.y)/4
  };
  const inset = (factor:number) => corners.map((corner)=>({
    x:center.x+(corner.x-center.x)*factor,
    y:center.y+(corner.y-center.y)*factor
  }));
  pixelPolygon(graphics, inset(0.92), 0x8d9877);
  pixelPolygon(graphics, inset(0.84), 0x9e9e83, 0.9);
  // Irregular pavers and moss tufts break up the top plane at normal zoom.
  const topMarks = [
    {x:center.x-18,y:center.y-4,w:12,h:2,c:0xc1b99a},
    {x:center.x+5,y:center.y-10,w:10,h:2,c:0x71846b},
    {x:center.x+16,y:center.y+5,w:8,h:2,c:0xb5ad8d},
    {x:center.x-10,y:center.y+13,w:6,h:2,c:0x68805b}
  ];
  for (const mark of topMarks) pixel(graphics,mark.c,mark.x,mark.y,mark.w,mark.h,0.76);
  // One short threshold step sits in front of the entrance instead of three broad bands.
  const front = nexusGridToIso(gridX+footprintWidth/2,gridY+footprintHeight+0.25,elevationLevel,mapHeight);
  pixelPolygon(graphics,[
    {x:front.x-12,y:front.y-2},{x:front.x+12,y:front.y-2},
    {x:front.x+15,y:front.y+3},{x:front.x-15,y:front.y+3}
  ],0x716c59);
  pixel(graphics,0xc2b492,front.x-8,front.y-2,16,2,0.88);

  return nexusGridToIso(
    gridX + footprintWidth / 2,
    gridY + footprintHeight,
    elevationLevel,
    mapHeight
  );
}
