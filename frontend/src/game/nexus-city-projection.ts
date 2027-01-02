import type Phaser from 'phaser';
import type { TileType } from '../core/world';
import { quantizePixelColor } from './pixel-art-palette';
import { getNexusCityDistrict } from './nexus-city-block-plan';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

/** Display projection only; saved data and navigation remain on the 32px grid. */
export const NEXUS_2_5D_STYLE = Object.freeze({
  id: 'astrix-soft-isometric-2.5d',
  navigationTilePx: NEXUS_CITY_VISUAL_SCALE.navigationTilePx,
  tileWidth: NEXUS_CITY_VISUAL_SCALE.isoTileWidthPx,
  tileHeight: NEXUS_CITY_VISUAL_SCALE.isoTileHeightPx,
  pixelStep: NEXUS_CITY_VISUAL_SCALE.pixelSnapPx,
  elevationStepPx: NEXUS_CITY_VISUAL_SCALE.elevationStepPx,
  maximumElevationLevels: NEXUS_CITY_VISUAL_SCALE.maximumElevationLevels,
  foundationDepthPx: NEXUS_CITY_VISUAL_SCALE.foundationDepthPx,
  lighting: Object.freeze({ direction: NEXUS_CITY_VISUAL_SCALE.lightDirection, shadowOffsetX: NEXUS_CITY_VISUAL_SCALE.shadowOffsetX, shadowOffsetY: NEXUS_CITY_VISUAL_SCALE.shadowOffsetY }),
  desktopZoom: NEXUS_CITY_VISUAL_SCALE.desktopCameraZoom,
  mobileZoom: NEXUS_CITY_VISUAL_SCALE.mobileCameraZoom
} as const);

export type WorldProjectionMode = 'isometric' | 'orthographic';

/** Gameplay and world editing share one 2.5D display projection; saved cells remain orthographic logical coordinates. */
export function getWorldProjectionMode(_surface: 'play' | 'editor'): WorldProjectionMode {
  return 'isometric';
}

export interface NexusIsoPoint { x: number; y: number; }
export interface NexusIsoRect { x: number; y: number; width: number; height: number; }
export interface NexusIsoTileNeighbours {
  north?: TileType;
  east?: TileType;
  south?: TileType;
  west?: TileType;
  northEast?: TileType;
  southEast?: TileType;
  southWest?: TileType;
  northWest?: TileType;
}

/** Match the canvas below the diamond grid to the meadow's base colour. */
export type NexusIsoDistrictArtZone =
  | 'meadow-homes' | 'market-street' | 'central-atrium'
  | 'observatory-hill' | 'riverside-district' | 'whispering-woods';

export type NexusIsoDistrictGroundAccent =
  | 'meadow-clover' | 'market-leaf' | 'atrium-crystal'
  | 'observatory-star' | 'riverside-reeds' | 'woods-moss';

/** Display regions follow the existing 120×120 district plan; they never edit tiles. */
export function getNexusIsoDistrictArtZone(cellX:number,cellY:number):NexusIsoDistrictArtZone|undefined{
  if(!Number.isInteger(cellX)||!Number.isInteger(cellY))return undefined;
  const district=getNexusCityDistrict(cellX,cellY);
  const zones:Record<NonNullable<typeof district>,NexusIsoDistrictArtZone>={
    residential:'meadow-homes',commercial:'market-street',creative:'observatory-hill',
    nature:'whispering-woods',community:'riverside-district',heartroot:'central-atrium'
  };
  return district?zones[district]:undefined;
}

/** Stable district motifs use deliberate cluster rates; reeds stay beside existing water. */
export function getNexusIsoDistrictGroundAccent(
  cellX:number,
  cellY:number,
  hasWaterEdge=false
):NexusIsoDistrictGroundAccent|undefined{
  const zone=getNexusIsoDistrictArtZone(cellX,cellY);
  if(!zone)return undefined;
  const seed=hashCell(cellX,cellY);
  switch(zone){
    case 'meadow-homes': return (seed&7)===5?'meadow-clover':undefined;
    case 'market-street': return (seed&7)===3?'market-leaf':undefined;
    case 'central-atrium': return (seed&7)===3?'atrium-crystal':undefined;
    case 'observatory-hill': return (seed&7)===5?'observatory-star':undefined;
    case 'riverside-district': return hasWaterEdge&&(seed&1)===1?'riverside-reeds':undefined;
    case 'whispering-woods': return (seed&3)===1?'woods-moss':undefined;
  }
}

export const NEXUS_ISO_BASE_GRASS_COLOR = 0x6d9758;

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

/**
 * Six distinct soft-isometric terraces give every district readable height.
 * They affect rendering only: navigation, walkability and saved cell positions
 * remain on the original 32px grid. Water always stays at level zero.
 */
export function getNexusCityElevationLevel(
  cellX: number,
  cellY: number,
  tile?: TileType
): number {
  if (!Number.isFinite(cellX) || !Number.isFinite(cellY) || tile === 'water') return 0;

  const terraces = [
    { centerX: 100, centerY: 20, radiusX: 12, radiusY: 12, crown: 0.24, edge: 0.78 }, // Observatory
    { centerX: 68, centerY: 68, radiusX: 12, radiusY: 10, crown: 0.22, edge: 0.88 }, // Central Atrium
    { centerX: 60, centerY: 20, radiusX: 13, radiusY: 9, crown: 0.20, edge: 0.82 }, // Market
    { centerX: 20, centerY: 22, radiusX: 13, radiusY: 11, crown: 0.22, edge: 0.82 }, // Meadow
    { centerX: 100, centerY: 100, radiusX: 13, radiusY: 13, crown: 0.24, edge: 0.90 }, // Woods
    // Riverside rises gently behind the floodplain; the river and pond stay low.
    { centerX: 28, centerY: 88, radiusX: 10, radiusY: 12, crown: 0.18, edge: 0.78 } // Riverside bluff
  ] as const;

  for (const terrace of terraces) {
    const distance = Math.hypot(
      (cellX - terrace.centerX) / terrace.radiusX,
      (cellY - terrace.centerY) / terrace.radiusY
    );
    if (distance <= terrace.crown) return 2;
    if (distance <= terrace.edge) return 1;
  }

  // The Riverside pond has a shallow raised natural bank; its water cells
  // remain level zero so the shoreline and creek read as lower terrain.
  const riverbank = Math.hypot((cellX - 8.5) / 6.2, (cellY - 102) / 9.0);
  if (riverbank <= 1.15) return 1;
  return 0;
}

/** Continuous city terrain for ramps between district terraces. */
export function getNexusCitySurfaceElevation(x: number, y: number, tile?: TileType): number {
  if (!Number.isFinite(x) || !Number.isFinite(y) || tile === 'water') return 0;
  const terraces = [
    [100, 20, 12, 12, 0.24, 1.04], [68, 68, 12, 10, 0.22, 1.14],
    [60, 20, 13, 9, 0.20, 1.08], [20, 22, 13, 11, 0.22, 1.08],
    [100, 100, 13, 13, 0.24, 1.16], [28, 88, 10, 12, 0.18, 1.04]
  ] as const;
  let height = 0;
  for (const [cx, cy, rx, ry, crown, edge] of terraces) {
    const distance = Math.hypot((x - cx) / rx, (y - cy) / ry);
    const t = Math.max(0, Math.min(1, (distance - crown) / (edge - crown)));
    height = Math.max(height, 2 * (1 - t * t * (3 - 2 * t)));
  }
  const bank = Math.hypot((x - 8.5) / 6.2, (y - 102) / 9);
  const bankT = Math.max(0, Math.min(1, (bank - 0.7) / 0.7));
  return Math.max(height, 1 - bankT * bankT * (3 - 2 * bankT));
}

/** Generic authored worlds gain subtle raised stone platforms without adding saved elevation fields. */
export function getWorldTerrainElevationLevel(
  cellX:number,
  cellY:number,
  tile:TileType|undefined,
  cityStyle=false
):number {
  if(cityStyle)return getNexusCitySurfaceElevation(cellX,cellY,tile);
  if(tile==='water')return 0;
  // Generic universes share the same elevation language without inheriting the
  // six Nexus City terrace masks: stone is a raised platform, sand a low bank.
  if(tile==='stone')return 1;
  if(tile==='sand')return 0.5;
  return 0;
}

export function nexusWorldToIso(
  worldX: number,
  worldY: number,
  tiles?: readonly (readonly TileType[])[],
  mapHeight = 120
): NexusIsoPoint {
  const mapHeightCells = Math.max(1, tiles?.length ?? mapHeight);
  const mapWidthCells = Math.max(1, tiles?.[0]?.length ?? mapHeight);
  const cellX = Math.max(0, Math.min(mapWidthCells - 1, Math.floor(worldX / 32)));
  const cellY = Math.max(0, Math.min(mapHeightCells - 1, Math.floor(worldY / 32)));
  return nexusGridToIso(
    worldX / 32,
    worldY / 32,
    getNexusCitySurfaceElevation(worldX / 32, worldY / 32, tiles?.[cellY]?.[cellX]),
    mapHeightCells
  );
}

/** Inverse of nexusGridToIso for editor hit-testing; elevation is supplied by the caller. */
export function nexusIsoToGrid(
  screenX: number,
  screenY: number,
  mapHeight = 120,
  elevationLevel = 0
): NexusIsoPoint {
  const projectedX = (screenX - mapHeight * HALF_W) / HALF_W;
  const projectedY = (screenY + elevationLevel * NEXUS_2_5D_STYLE.elevationStepPx) / HALF_H;
  return {
    x: (projectedX + projectedY) / 2,
    y: (projectedY - projectedX) / 2
  };
}

/** Painter order follows the ground-plane diagonal, not sprite top Y. */
/** Limit cell-to-cell height changes so actors cannot walk through a cliff face. */
export function canTraverseNexusIsoSlope(
  fromElevation:number,
  toElevation:number,
  maximumStep=0.55
):boolean{
  if(![fromElevation,toElevation,maximumStep].every(Number.isFinite)||maximumStep<0)return false;
  return Math.abs(toElevation-fromElevation)<=maximumStep;
}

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
  graphics.fillStyle(quantizePixelColor(color), alpha);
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
  graphics.fillStyle(quantizePixelColor(color), alpha);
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

/**
 * The template contains two open sand features: the Riverside courtyard and
 * the narrow sandy lip outside the reflecting pond. Other sand cells are roads.
 */
function isInsideEllipse(cellX:number,cellY:number,cx:number,cy:number,rx:number,ry:number):boolean{
  const dx=(cellX-cx)/rx,dy=(cellY-cy)/ry;
  return dx*dx+dy*dy<=1;
}

/** Display-only grass fringe outside the smaller Riverside court; logical sand stays walkable. */
export function isNexusCityRiversideCourtTrimCell(cellX:number,cellY:number):boolean{
  return isInsideEllipse(cellX,cellY,20,100,4.8,2.8)&&
    !isInsideEllipse(cellX,cellY,20,100,2.4,1.6);
}

/** Display-only planted margins soften the oversized Observatory and Atrium stone pads. */
export function isNexusCityCivicPlazaTrimCell(cellX:number,cellY:number):boolean{
  const observatoryOuter=isInsideEllipse(cellX,cellY,100,20,5.2,5.2);
  const observatoryCore=isInsideEllipse(cellX,cellY,100,20,2.8,2.8);
  const atriumOuter=isInsideEllipse(cellX,cellY,60,60,5.5,4.6);
  const atriumCore=isInsideEllipse(cellX,cellY,60,60,3.2,2.6);
  return (observatoryOuter&&!observatoryCore)||(atriumOuter&&!atriumCore);
}

export function isNexusCityOpenSandSurface(cellX:number,cellY:number):boolean{
  const riversideCourt=isInsideEllipse(cellX,cellY,20,100,2.4,1.6);
  const pondOuter=isInsideEllipse(cellX,cellY,8.5,102,5.2,8.4);
  const pondInner=isInsideEllipse(cellX,cellY,8.5,102,4.4,7.4);
  return riversideCourt||(pondOuter&&!pondInner);
}

export type NexusIsoSeason = 'spring' | 'summer' | 'autumn' | 'winter';

/** Ordinary meadow foliage stays in the living plant palette, including winter.
 * Pale near-white tones are reserved for the deliberately sparse frost drifts.
 */
export function getNexusIsoGrassLeafPalette(
  season:NexusIsoSeason='summer'
):readonly [number,number]{
  switch(season){
    case 'spring': return [0x54834f,0x8dbb68];
    case 'summer': return [0x4d7848,0x83aa60];
    case 'autumn': return [0x986d38,0xc08f4d];
    case 'winter': return [0x71866e,0x92a587];
  }
}

/** Flower clusters stay warm and readable in winter instead of looking like
 * additional snow specks scattered across the meadow.
 */
export function getNexusIsoGrassFlowerPalette(
  season:NexusIsoSeason='summer'
):readonly [number,number]{
  switch(season){
    case 'spring': return [0xe8aabb,0xffe3a0];
    case 'summer': return [0xdca0a6,0xffe3a0];
    case 'autumn': return [0xd88c46,0xffd17a];
    case 'winter': return [0xd7a6a1,0xe3c58a];
  }
}

export type NexusIsoGrassGroundDetail='meadow-tuft'|'fern-patch'|'moss-patch'|'wildflower-bed';

/**
 * Moderate, deterministic ground dressing: broad readable clusters instead of isolated
 * 2px leaf and petal flecks. The masks stay mutually exclusive to prevent checkerboard clutter. The bit masks are mutually exclusive.
 */
export function getNexusIsoGrassGroundDetail(
  cellX:number,
  cellY:number
):NexusIsoGrassGroundDetail|undefined{
  if(!Number.isInteger(cellX)||!Number.isInteger(cellY)||cellX<0||cellY<0)return undefined;
  // 8×8 macro-cells create connected beds instead of independent scattered pixels.
  const blockX=Math.floor(cellX/8),blockY=Math.floor(cellY/8);
  const patchSeed=hashCell(blockX,blockY);
  const centerX=1+((patchSeed>>>8)%6),centerY=1+((patchSeed>>>13)%6);
  const dx=Math.abs((cellX%8)-centerX),dy=Math.abs((cellY%8)-centerY);
  const roll=patchSeed%100;
  // Increase connected ground-cover coverage without turning the meadow into
  // per-tile noise. Patch centers and edges remain deterministic per 8×8 block.
  if(roll<15&&dx+dy<=2)return 'wildflower-bed';
  if(roll>=15&&roll<33&&((dx<=2&&dy<=1)||(dx<=1&&dy<=2)))return 'fern-patch';
  if(roll>=33&&roll<55&&dx<=2&&dy<=2&&dx+dy<=3)return 'moss-patch';
  const tuftSeed=hashCell(cellX+509,cellY+701);
  if((tuftSeed&7)===0)return 'meadow-tuft';
  return undefined;
}

const SEASONAL_TERRAIN_PALETTES:Readonly<Record<NexusIsoSeason,Readonly<Record<TileType,readonly [number,number,number,number]>>>>=Object.freeze({
  spring:{
    grass:[0x7da95e,0x82ae62,0x85b366,0x7ba45b],
    sand:[0xc8ad7c,0xd0b886,0xd5bf8d,0xc9b080],
    stone:[0x899788,0x909e8e,0x99a595,0x8d9b8d],
    water:[0x3e879d,0x4892a7,0x5199ad,0x438ca2]
  },
  summer:{
    grass:[0x6b9557,0x6d9758,0x6e9859,0x6c9657],
    sand:[0xc2a474,0xc9ae7e,0xd0b681,0xc5a978],
    stone:[0x838f83,0x8a9588,0x929b8d,0x879287],
    water:[0x367a91,0x3d8298,0x438ba0,0x397e94]
  },
  autumn:{
    grass:[0x9a9556,0xa49a5a,0xaaa05e,0x969050],
    sand:[0xb89a6e,0xc2a277,0xcaa87c,0xbda073],
    stone:[0x898b79,0x918f7b,0x999783,0x8b8d79],
    water:[0x356f80,0x3b7887,0x43808c,0x397582]
  },
  winter:{
    // Keep a living sage meadow under light frost. Snow is a sparse surface
    // accent, not a full-screen blue-grey wash that erases paths and districts.
    grass:[0x849f79,0x8da982,0x97b38c,0x7d9872],
    sand:[0xc6a477,0xcfb184,0xd7ba8d,0xc9a87a],
    stone:[0x7f8c87,0x89958f,0x94a09a,0x84918b],
    water:[0x397c93,0x43879c,0x4e91a4,0x3e8297]
  }
});

const SEASONAL_PATH_PALETTES:Readonly<Record<NexusIsoSeason,Readonly<{
  surface:readonly [number,number,number,number];
  edge:number;
}>>>=Object.freeze({
  spring:{surface:[0x9e916d,0xa79670,0xae9e75,0x9a8c67],edge:0x6c7853},
  summer:{surface:[0x9e8a63,0xa48f68,0xab956d,0x98845e],edge:0x6f6b4d},
  autumn:{surface:[0x9b7958,0xa27e5b,0xa9855f,0x946f4e],edge:0x70563f},
  winter:{surface:[0xa59b87,0xaea38e,0xb5aa94,0xa19783],edge:0x73766f}
});

export function getNexusIsoPathColor(seed:number,season:NexusIsoSeason='summer'):number{
  const palette=SEASONAL_PATH_PALETTES[season]??SEASONAL_PATH_PALETTES.summer;
  return palette.surface[seed&3]!;
}

export function getNexusIsoTerrainColor(tile:TileType,seed:number,season:NexusIsoSeason='summer'):number{
  const palette=SEASONAL_TERRAIN_PALETTES[season]??SEASONAL_TERRAIN_PALETTES.summer;
  return palette[tile][seed&3]!;
}

function terrainColor(tile:TileType,seed:number,season:NexusIsoSeason='summer'):number{
  return getNexusIsoTerrainColor(tile,seed,season);
}

/**
 * Broad material patches prevent neighbouring grass diamonds from alternating
 * like a chessboard. The coordinates remain logical cells; only the display
 * colour is clustered. Stone retains per-cell variation for readable pavers.
 */
export function getNexusIsoTerrainPatchSeed(tile:TileType,cellX:number,cellY:number):number{
  // Meadow grass stays one continuous seasonal material. Per-cell variation
  // made large diagonal diamonds visible at the gameplay camera zoom.
  if(tile==='grass')return 0;
  const patchSize=tile==='sand'?3:tile==='stone'?3:1;
  return hashCell(Math.floor(cellX/patchSize),Math.floor(cellY/patchSize));
}

const TERRAIN_TRANSITION_COLORS: Record<TileType, Partial<Record<TileType, number>>> = {
  grass: { sand: 0x7c9460, stone: 0x819177, water: 0x648b70 },
  sand: { grass: 0xbba273, stone: 0xb7aa88, water: 0xb39d71 },
  stone: { grass: 0x82907f, sand: 0xaaa489, water: 0x748b88 },
  water: { grass: 0x438291, sand: 0x4b8791, stone: 0x4b808c }
};

/** Land gets a broad muted bank; the water side keeps only a fine inner lip. */
export function getNexusIsoTransitionFringeWidth(tile:TileType,neighbour:TileType):number{
  if(tile==='water'&&neighbour!=='water')return 4;
  if(neighbour==='water')return 12;
  return 4;
}

export type NexusIsoWaterDetail = 'lily-pad' | 'small-fish';

/** Stable low-density life motifs for existing water cells only. */
export function getNexusIsoWaterDetail(cellX:number,cellY:number):NexusIsoWaterDetail|undefined{
  if(!Number.isInteger(cellX)||!Number.isInteger(cellY)||cellX<0||cellY<0)return undefined;
  const seed=hashCell(cellX,cellY);
  if((seed&63)===0x2b)return 'small-fish';
  if((seed&31)===0x13)return 'lily-pad';
  return undefined;
}

/** Four corner bits: NW=1, NE=2, SE=4, SW=8. */
export function getNexusIsoWaterCornerJoinMask(
  tile:TileType,
  neighbours:Pick<NexusIsoTileNeighbours,'north'|'east'|'south'|'west'>
):number{
  const waterEdge=(neighbour:TileType|undefined)=>Boolean(
    neighbour&&neighbour!==tile&&(tile==='water'||neighbour==='water')
  );
  const north=waterEdge(neighbours.north);
  const east=waterEdge(neighbours.east);
  const south=waterEdge(neighbours.south);
  const west=waterEdge(neighbours.west);
  return (north&&west?1:0)|(north&&east?2:0)|(east&&south?4:0)|(south&&west?8:0);
}

/** Corner joins for a rule-driven 8-neighbour terrain autotile.
 * NW=1, NE=2, SE=4, SW=8. A corner joins only when both edge materials agree
 * and the diagonal does not continue the current tile material.
 */
export function getNexusIsoTerrainCornerJoinMask(
  tile:TileType,
  neighbours:Pick<NexusIsoTileNeighbours,
    'north'|'east'|'south'|'west'|'northEast'|'southEast'|'southWest'|'northWest'>
):number{
  const joins=[
    {bit:1,first:neighbours.north,second:neighbours.west,diagonal:neighbours.northWest},
    {bit:2,first:neighbours.north,second:neighbours.east,diagonal:neighbours.northEast},
    {bit:4,first:neighbours.east,second:neighbours.south,diagonal:neighbours.southEast},
    {bit:8,first:neighbours.south,second:neighbours.west,diagonal:neighbours.southWest}
  ] as const;
  return joins.reduce((mask,join)=>(
    join.first!==undefined&&join.second!==undefined&&
    join.first!==tile&&join.second!==tile&&join.first===join.second&&
    join.diagonal!==tile
      ?mask|join.bit:mask
  ),0);
}

function drawIsoTerrainTransitions(
  graphics: Phaser.GameObjects.Graphics,
  points: readonly NexusIsoPoint[],
  tile: TileType,
  neighbours: NexusIsoTileNeighbours,
  season:NexusIsoSeason='summer'
): void {
  const edges = [
    { neighbour: neighbours.north, a: points[0]!, b: points[1]!, dx: -4, dy: 2 },
    { neighbour: neighbours.east, a: points[1]!, b: points[2]!, dx: -4, dy: -2 },
    { neighbour: neighbours.south, a: points[2]!, b: points[3]!, dx: 4, dy: -2 },
    { neighbour: neighbours.west, a: points[3]!, b: points[0]!, dx: 4, dy: 2 }
  ];
  for (const edge of edges) {
    if (!edge.neighbour || edge.neighbour === tile) continue;
    const fringeScale=getNexusIsoTransitionFringeWidth(tile,edge.neighbour)/4;
    const innerA = { x: edge.a.x + edge.dx*fringeScale, y: edge.a.y + edge.dy*fringeScale };
    const innerB = { x: edge.b.x + edge.dx*fringeScale, y: edge.b.y + edge.dy*fringeScale };
    const color = TERRAIN_TRANSITION_COLORS[tile][edge.neighbour] ?? terrainColor(tile, 0, season);
    // The land-side bank is wide; water draws only a thin inner accent to avoid double-thick shores.
    pixelPolygon(graphics, [edge.a, edge.b, innerB, innerA], color, fringeScale>1?0.56:0.46);
  }

  // Join adjoining shoreline ribbons at diamond corners, avoiding stair-step gaps.
  const cornerMask=tile==='water'
    ?getNexusIsoWaterCornerJoinMask(tile,neighbours)
    :getNexusIsoTerrainCornerJoinMask(tile,neighbours);
  const cornerScale=tile==='water'?1/3:1;
  const joins=[
    {bit:1,corner:points[0]!,first:{x:-12*cornerScale,y:6*cornerScale},middle:{x:0,y:12*cornerScale},last:{x:12*cornerScale,y:6*cornerScale},neighbour:neighbours.north},
    {bit:2,corner:points[1]!,first:{x:-12*cornerScale,y:6*cornerScale},middle:{x:-24*cornerScale,y:0},last:{x:-12*cornerScale,y:-6*cornerScale},neighbour:neighbours.east},
    {bit:4,corner:points[2]!,first:{x:-12*cornerScale,y:-6*cornerScale},middle:{x:0,y:-12*cornerScale},last:{x:12*cornerScale,y:-6*cornerScale},neighbour:neighbours.south},
    {bit:8,corner:points[3]!,first:{x:12*cornerScale,y:-6*cornerScale},middle:{x:24*cornerScale,y:0},last:{x:12*cornerScale,y:6*cornerScale},neighbour:neighbours.west}
  ] as const;
  for(const join of joins){
    if(!(cornerMask&join.bit)||!join.neighbour)continue;
    const c=join.corner;
    const color=TERRAIN_TRANSITION_COLORS[tile][join.neighbour]??terrainColor(tile,0,season);
    pixelPolygon(graphics,[
      c,
      {x:c.x+join.first.x,y:c.y+join.first.y},
      {x:c.x+join.middle.x,y:c.y+join.middle.y},
      {x:c.x+join.last.x,y:c.y+join.last.y}
    ],color,0.62);
  }
}

/** Crisp, pixel-snapped oval contact shadow for actors and props. */
export function drawNexusIsoGroundShadow(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  width = 24,
  height = 8,
  color = 0x263a35,
  opacity = 0.32
): void {
  if (![centerX, centerY, width, height, opacity].every(Number.isFinite) || width <= 0 || height <= 0) return;
  const safeWidth = Math.max(STEP, snap(width));
  const safeHeight = Math.max(STEP, snap(height));
  const rows = Math.max(1, Math.round(safeHeight / STEP));
  for (let row = 0; row < rows; row += 1) {
    const progress = (row + 0.5) / rows;
    const oval = Math.sin(Math.PI * progress);
    const rowWidth = Math.max(STEP, snap(safeWidth * (0.58 + 0.42 * oval)));
    const rowAlpha = Math.max(0, Math.min(1, opacity * (0.58 + 0.42 * oval)));
    graphics.fillStyle(quantizePixelColor(color), rowAlpha);
    graphics.fillRect(snap(centerX - rowWidth / 2), snap(centerY - safeHeight / 2 + row * STEP), rowWidth, STEP);
  }
}

/** Small, local seasonal accents; deliberately no long atlas streaks or full-screen overlays. */
export type NexusIsoAmbientEffect =
  | 'spring-petal'
  | 'summer-mote'
  | 'autumn-leaf'
  | 'winter-snow'
  | 'drizzle-drop'
  | 'mist-puff'
  | 'night-star';

export function drawNexusIsoAmbientEffect(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  effect: NexusIsoAmbientEffect,
  variant = 0,
  opacity = 0.42
): void {
  if (![centerX, centerY, variant, opacity].every(Number.isFinite)) return;
  const alpha = Math.max(0, Math.min(1, opacity));
  if (alpha <= 0) return;
  const drift = (Math.floor(Math.abs(variant)) % 3) * STEP;
  const rect = (color: number, x: number, y: number, width: number = STEP, height: number = STEP, strength: number = 1): void => {
    pixel(graphics, color, centerX + x + drift, centerY + y, width, height, alpha * strength);
  };

  switch (effect) {
    case 'spring-petal':
      rect(0xe6a5b4, -4, -4, 4, 2);
      rect(0xf1b8c0, 2, -4, 4, 2);
      rect(0xd98d9f, -2, 0, 4, 2);
      rect(0xf4c8c7, -4, 4, 4, 2);
      rect(0xffdc9a, 0, -1, 2, 2);
      rect(0x7eaa68, 4, 4, 4, 2, 0.8);
      break;
    case 'summer-mote':
      rect(0xffd77b, -6, -2, 2, 2, 0.72);
      rect(0xfff0b0, -4, -2, 2, 2);
      rect(0xf2c66e, 4, -4, 2, 2, 0.72);
      rect(0xffe59a, 4, 2, 2, 2);
      rect(0xe9b95d, -2, 4, 2, 2, 0.68);
      break;
    case 'autumn-leaf':
      rect(0xc76f36, -8, -2, 6, 4);
      rect(0xe29a45, -6, -4, 4, 2);
      rect(0xf0bf67, -2, 0, 4, 2);
      rect(0x9f5937, -2, 2, 4, 2, 0.82);
      rect(0xd9823c, 4, -4, 6, 4);
      rect(0xf0b65b, 6, -2, 4, 2);
      rect(0x8d5738, 8, 0, 2, 4, 0.8);
      break;
    case 'winter-snow':
      rect(0xd9eef0, -2, -6, 2, 12, 0.92);
      rect(0xd9eef0, -6, -2, 12, 2, 0.92);
      rect(0xf4fbf8, -2, -2, 4, 4);
      rect(0xb9dce3, 6, 4, 2, 2, 0.84);
      rect(0xf4fbf8, -8, 4, 2, 2, 0.82);
      break;
    case 'drizzle-drop':
      rect(0x7eb9cc, -6, -4, 2, 4, 0.68);
      rect(0xc4e5ea, -6, -6, 2, 2, 0.84);
      rect(0x6fa9bf, 0, 0, 2, 4, 0.72);
      rect(0xc4e5ea, 0, -2, 2, 2, 0.88);
      rect(0x7eb9cc, 6, -2, 2, 4, 0.68);
      rect(0xc4e5ea, 6, -4, 2, 2, 0.84);
      break;
    case 'mist-puff':
      rect(0xa7c5c7, -8, 0, 8, 2, 0.42);
      rect(0xc0d7d5, -4, -2, 8, 2, 0.5);
      rect(0x91b7bc, 2, 2, 6, 2, 0.36);
      rect(0xd3e1d9, -2, 4, 4, 2, 0.3);
      break;
    case 'night-star':
      rect(0xe2dcff, -2, -6, 2, 12, 0.84);
      rect(0xe2dcff, -6, -2, 12, 2, 0.84);
      rect(0xffffff, -2, -2, 4, 4);
      rect(0x9b9bd5, 8, 4, 2, 2, 0.74);
      rect(0xc9d8ee, -8, 6, 2, 2, 0.72);
      break;
  }
}

export function drawNexusIsoTileTop(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  tile: TileType,
  cellX: number,
  cellY: number,
  neighbours?: NexusIsoTileNeighbours,
  season:NexusIsoSeason='summer',
  cityStyle=true
): void {
  const seed = hashCell(cellX, cellY);
  const surfaceElevation = (x:number,y:number):number => cityStyle
    ? getNexusCitySurfaceElevation(x,y,tile)
    : getWorldTerrainElevationLevel(x,y,tile,false);
  const elevation = surfaceElevation(cellX + 0.5, cellY + 0.5);
  const corner = (dx: number, dy: number, px: number, py: number): NexusIsoPoint => ({
    x: centerX + px,
    y: centerY + py + snap((elevation - surfaceElevation(cellX + dx, cellY + dy)) * NEXUS_2_5D_STYLE.elevationStepPx)
  });
  const points = cityStyle ? [
    corner(0, 0, 0, -HALF_H), corner(1, 0, HALF_W, 0),
    corner(1, 1, 0, HALF_H), corner(0, 1, -HALF_W, 0)
  ] : [
    { x: centerX, y: centerY - HALF_H }, { x: centerX + HALF_W, y: centerY },
    { x: centerX, y: centerY + HALF_H }, { x: centerX - HALF_W, y: centerY }
  ];
  // The city street plan is the shared source of truth for rendering and
  // navigation. Draw its full surfaces, including branch streets and courts.
  const visualTile: TileType = tile;
  const groundTile: TileType = visualTile;
  const patchSeed = getNexusIsoTerrainPatchSeed(groundTile, cellX, cellY);
  const base = terrainColor(groundTile, patchSeed, season);
  pixelPolygon(graphics, points, base);
  // Sand and stone court margins fade into planted meadow while logical map
  // cells remain untouched and walkable. Narrow road cells are a meadow underlay;
  // the shared Catmull–Rom route overlay paints their sole visible road ribbon.
  if (neighbours) {
    drawIsoTerrainTransitions(graphics, points, visualTile, neighbours, season);
  }

  // Keep the meadow continuous at play zoom; tile-edge lighting is reserved for
  // harder materials so a visible 64×32 checker pattern does not form on grass.
  if (visualTile !== 'grass') {
    pixel(graphics, visualTile === 'water' ? 0x79bdc5 : 0xe2c58d,
      centerX - 20, centerY - 11, 24, 2, visualTile === 'water' ? 0.30 : 0.20);
    pixel(graphics, visualTile === 'water' ? 0x286a83 : 0x746d60,
      centerX + 8, centerY + 8, 14, 2, visualTile === 'water' ? 0.22 : 0.16);
  }

  if (visualTile === 'stone') {
    // Two broad, softly lit flagstones keep large civic courts readable
    // without the old dense checker-like grout on every diamond.
    const pavers = [
      { x:centerX-18+(seed%3)*2, y:centerY-4, w:14, h:4 },
      { x:centerX+6, y:centerY+3+(seed%2)*2, w:12, h:4 }
    ];
    for (const paver of pavers) {
      pixel(graphics, 0x829084, paver.x, paver.y+paver.h-2, paver.w, 2, 0.34);
      pixel(graphics, 0xc2cbb9, paver.x+2, paver.y, Math.max(4,paver.w-4), 2, 0.46);
      pixel(graphics, 0xa8b39f, paver.x, paver.y+2, paver.w, 2, 0.44);
    }
    if ((seed & 15) === 3) pixel(graphics, 0xd4d4bd, centerX-18, centerY+5, 4, 2, 0.28);
  } else if (visualTile === 'sand') {
    // Sand texture follows the navigable street surface.
    const grains = [
      [centerX-18+(seed&7)*2,centerY-2],
      [centerX-5+((seed>>>4)&7)*2,centerY+5],
      [centerX+10+((seed>>>8)&3)*2,centerY-5],
      [centerX+1+((seed>>>12)&7),centerY-1]
    ];
    for(let index=0;index<grains.length;index+=1){
      const [gx,gy]=grains[index]!;
      pixel(graphics,index&1?0xb58e5c:0xf1d8a5,gx,gy,2,2,0.58);
    }
    if((seed&7)===2)pixel(graphics,0xe7d3a5,centerX+14,centerY+1,4,2,0.58);
  } else if (visualTile === 'grass') {
    const detail=getNexusIsoGrassGroundDetail(cellX,cellY);
    const [leaf,leafLight]=getNexusIsoGrassLeafPalette(season);
    const seasonalPlantPalette:readonly [number,number,number]=season==='autumn'
      ? [0x75583b,0xa77e3e,0xd7aa5c]
      : season==='winter'
        ? [0x657d63,0x9aa889,0xb7c5a8]
        : season==='spring'
          ? [0x46734a,0x77a95f,0xc1d78a]
          : [0x436f43,0x6d9b52,0xa5c978];
    const [dark,mid,light]=seasonalPlantPalette;
    const offsetX=((seed>>>8)&3)*2-2;
    const offsetY=((seed>>>13)&3)*2-2;

    if(detail==='meadow-tuft'){
      // A wider, irregular five-blade clump reads as grass at gameplay zoom.
      const x=centerX-20+offsetX,y=centerY-7+offsetY;
      // A broad low clump with uneven leaf heights and connected ground cover.
      pixel(graphics,dark,x+2,y+11,26,4,0.50);
      pixel(graphics,mid,x,y+7,6,7,0.88);
      pixel(graphics,leaf,x+4,y+3,6,11,0.92);
      pixel(graphics,light,x+9,y+1,5,13,0.92);
      pixel(graphics,mid,x+14,y+4,6,10,0.90);
      pixel(graphics,leafLight,x+19,y+7,5,7,0.84);
      pixel(graphics,leaf,x+23,y+9,5,5,0.86);
      pixel(graphics,leafLight,x+8,y+5,2,4,0.86);
      pixel(graphics,leafLight,x+17,y+7,2,4,0.82);
    }else if(detail==='fern-patch'){
      // Two layered fern fans share a dark root and broad, stepped leaflets.
      const x=centerX-16+offsetX,y=centerY-7+offsetY;
      pixel(graphics,0x355c42,x+2,y+8,24,3,0.54);
      pixel(graphics,leaf,x+4,y+4,8,5,0.92);
      pixel(graphics,leafLight,x+2,y+2,6,3,0.90);
      pixel(graphics,leaf,x+10,y,6,8,0.96);
      pixel(graphics,leafLight,x+12,y-2,4,5,0.94);
      pixel(graphics,leaf,x+16,y+3,8,5,0.92);
      pixel(graphics,leafLight,x+20,y+1,5,3,0.90);
      pixel(graphics,mid,x,y+7,6,3,0.84);
      pixel(graphics,0x3f714d,x+8,y+7,12,3,0.84);
    }else if(detail==='moss-patch'){
      // A low, broad moss island adds texture to the grass without looking
      // like another flower or a row of horizontal bars.
      const x=centerX-14+offsetX,y=centerY-5+offsetY;
      pixel(graphics,0x355b40,x+2,y+6,22,4,0.50);
      pixel(graphics,0x436f49,x,y+3,8,5,0.86);
      pixel(graphics,0x547d4b,x+4,y,8,7,0.92);
      pixel(graphics,0x6e9554,x+10,y+2,8,5,0.92);
      pixel(graphics,0x4d7848,x+16,y+3,8,4,0.88);
      pixel(graphics,0x86ab65,x+5,y+1,4,2,0.90);
      pixel(graphics,0x9ab975,x+13,y+3,4,2,0.86);
    }else if(detail==='wildflower-bed'){
      // Three connected flower heads rise from a wide green leaf base; none
      // are rendered as solitary pale 2px specks.
      const x=centerX-10+offsetX,y=centerY-4+offsetY;
      const [petal,core]=getNexusIsoGrassFlowerPalette(season);
      pixel(graphics,0x355c42,x+1,y+7,18,2,0.48);
      pixel(graphics,leaf,x+2,y+3,8,5,0.92);
      pixel(graphics,leafLight,x+5,y+1,6,4,0.94);
      pixel(graphics,leaf,x+9,y+2,8,5,0.94);
      pixel(graphics,leafLight,x+13,y,6,4,0.94);
      pixel(graphics,leaf,x+15,y+4,5,4,0.92);
      const flowers=[{x:x+4,y:y+1},{x:x+10,y:y-2},{x:x+16,y:y+1}];
      for(const bloom of flowers){
        pixel(graphics,petal,bloom.x-2,bloom.y,4,4,0.96);
        pixel(graphics,petal,bloom.x,bloom.y-2,4,6,0.96);
        pixel(graphics,core,bloom.x,bloom.y+2,2,2,0.98);
      }
    }

    // District-specific signatures are larger material/plant clusters and
    // stay on existing grass, clear of road, plaza and shoreline boundaries.
    const hasWaterEdge=Boolean(neighbours&&[
      neighbours.north,neighbours.east,neighbours.south,neighbours.west
    ].some(value=>value==='water'));
    const hasHardEdge=Boolean(neighbours&&[
      neighbours.north,neighbours.east,neighbours.south,neighbours.west
    ].some(value=>value==='sand'||value==='stone'));
    const districtAccent=cityStyle&&!hasHardEdge
      ? getNexusIsoDistrictGroundAccent(cellX,cellY,hasWaterEdge)
      : undefined;
    if(districtAccent){
      switch(districtAccent){
        case 'meadow-clover':{
          const x=centerX-8+offsetX,y=centerY+offsetY;
          pixel(graphics,0x355c42,x+2,y+7,16,3,0.42);
          pixel(graphics,0x4e8249,x,y+3,8,5,0.90);
          pixel(graphics,0x78ac5e,x+4,y,8,6,0.94);
          pixel(graphics,0x5f9255,x+10,y+3,8,5,0.92);
          pixel(graphics,0xe4c98c,x+13,y+2,3,3,0.94);
          break;
        }
        case 'market-leaf':{
          const x=centerX-8+offsetX,y=centerY-3+offsetY;
          pixel(graphics,0x654936,x+2,y+7,18,2,0.46);
          pixel(graphics,0x805b39,x,y+4,8,4,0.90);
          pixel(graphics,0xb57b43,x+4,y,8,6,0.94);
          pixel(graphics,0xe1b05f,x+10,y+1,6,4,0.94);
          pixel(graphics,0x7c8b56,x+16,y+4,4,3,0.88);
          break;
        }
        case 'atrium-crystal':{
          const x=centerX-7+offsetX,y=centerY-5+offsetY;
          pixel(graphics,0x53638b,x,y+7,18,3,0.48);
          pixel(graphics,0x6f65a0,x+2,y+3,8,7,0.72);
          pixel(graphics,0x9b7bff,x+5,y,4,9,0.92);
          pixel(graphics,0x8acfd0,x+9,y+2,6,6,0.92);
          pixel(graphics,0xd2e8e2,x+12,y+1,4,7,0.90);
          pixel(graphics,0xf0e5bd,x+10,y+3,2,3,0.94);
          break;
        }
        case 'observatory-star':{
          const x=centerX-6+offsetX,y=centerY-5+offsetY;
          pixel(graphics,0x8a8050,x,y+8,18,2,0.42);
          pixel(graphics,0xc4a653,x+3,y+4,12,4,0.74);
          pixel(graphics,0xe3c879,x+7,y,4,12,0.94);
          pixel(graphics,0xe3c879,x+4,y+3,10,6,0.94);
          pixel(graphics,0xffefc1,x+8,y+4,2,3,0.98);
          pixel(graphics,0x83aabd,x+13,y+8,3,2,0.86);
          break;
        }
        case 'riverside-reeds':{
          const edge=neighbours?.north==='water'?'north'
            :neighbours?.east==='water'?'east'
              :neighbours?.south==='water'?'south':'west';
          const x=edge==='east'?centerX+12:edge==='west'?centerX-20:centerX-9+offsetX;
          const y=edge==='north'?centerY-9:edge==='south'?centerY+2:centerY-3+offsetY;
          pixel(graphics,0x355c42,x-2,y+5,14,3,0.46);
          pixel(graphics,0x476d58,x,y,2,9,0.88);
          pixel(graphics,0x5e936b,x+4,y-2,2,11,0.92);
          pixel(graphics,0x83ac69,x+8,y,2,8,0.88);
          pixel(graphics,0xb4a36a,x+4,y-5,2,5,0.88);
          break;
        }
        case 'woods-moss':{
          const x=centerX-10+offsetX,y=centerY-1+offsetY;
          pixel(graphics,0x294d39,x,y+7,22,4,0.56);
          pixel(graphics,0x355b40,x+1,y+3,10,6,0.92);
          pixel(graphics,0x547d4b,x+5,y,9,7,0.94);
          pixel(graphics,0x7d9e57,x+11,y+2,7,5,0.94);
          pixel(graphics,0x9b6850,x+17,y-2,5,7,0.96);
          pixel(graphics,0xf0d0a0,x+19,y,2,2,0.94);
          break;
        }
      }
    }
    if(season==='winter'){
      // Static frost remains sparse; warm petals do not compete with snow.
      if((seed&2047)===0x35){
        const driftX=centerX-19+(seed%5)*4;
        const driftY=centerY-7+((seed>>>9)&1)*4;
        pixel(graphics,0xeaf1ec,driftX,driftY,14,4,0.86);
        pixel(graphics,0xf7faf5,driftX+4,driftY-2,8,2,0.94);
        pixel(graphics,0xdce7e2,driftX+6,driftY+4,8,2,0.76);
        pixel(graphics,0xf7faf5,centerX+7,centerY+5,6,2,0.76);
      }else if((seed&4095)===0x1a5){
        pixel(graphics,0xe7efeb,centerX-11,centerY-5,10,4,0.72);
        pixel(graphics,0xf7faf5,centerX-7,centerY-7,6,2,0.82);
      }
    }
} else if (visualTile === 'water') {
    // Short directional glints keep the river surface moving without a tile grid.
    const rippleX=centerX-20+((seed>>>5)&7)*4;
    const rippleY=centerY-4+((seed>>>11)&5)*2;
    pixel(graphics,0x8ac8d1,rippleX,rippleY,12,2,0.72);
    pixel(graphics,0x1f6481,centerX+8,centerY+4,10,2,0.52);
    if ((seed & 3) === 1) pixel(graphics,0xd1eef0,centerX+12,centerY-6,6,2,0.78);
    const waterDetail=getNexusIsoWaterDetail(cellX,cellY);
    if(waterDetail==='lily-pad'){
      const padX=centerX-16+((seed>>>8)&3)*8;
      const padY=centerY-3+((seed>>>12)&1)*6;
      pixel(graphics,0x214f4a,padX-2,padY+4,14,6,0.9);
      pixel(graphics,0x34775c,padX,padY+2,10,6,0.96);
      pixel(graphics,0x5e9f72,padX+2,padY,6,4,0.96);
      pixel(graphics,0x9bc68b,padX+4,padY+2,4,2,0.9);
      pixel(graphics,0x244f4c,padX+8,padY+4,2,2,0.84);
      if((seed>>>16&3)===1){
        pixel(graphics,0xe4c88e,padX+10,padY-2,4,4,0.96);
        pixel(graphics,0xffe8b6,padX+12,padY,2,2,0.98);
      }
    }else if(waterDetail==='small-fish'){
      const fishX=centerX-14+((seed>>>9)&3)*8;
      const fishY=centerY+1+((seed>>>14)&1)*6;
      const fishColor=(seed&0x10000)!==0?0xe5c27c:0xa9d7d1;
      pixel(graphics,0x285b68,fishX-2,fishY+2,12,4,0.64);
      pixel(graphics,fishColor,fishX,fishY,8,4,0.96);
      pixel(graphics,0xf2e2be,fishX+6,fishY,2,2,0.98);
      pixel(graphics,0xf8f4e1,fishX+8,fishY+2,2,2,0.96);
      pixel(graphics,fishColor,fishX+8,fishY-2,4,2,0.92);
      pixel(graphics,0x284957,fishX+2,fishY,2,2,0.96);
    }
    const hasBank=Boolean(neighbours&&[
      neighbours.north,neighbours.east,neighbours.south,neighbours.west
    ].some(value=>value==='grass'||value==='sand'));
    if(hasBank&&(seed&15)===5){
      const bankX=centerX-16+((seed>>>6)&7)*4;
      const bankY=centerY-8+((seed>>>10)&3)*4;
      pixel(graphics,0xbce5dc,bankX,bankY,4,2,0.82);
      pixel(graphics,0xe4f3e5,bankX+4,bankY-2,2,2,0.9);
      pixel(graphics,0x79bfca,bankX+8,bankY+2,4,2,0.76);
    }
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
  mapHeight = 120,
  season:NexusIsoSeason='summer',
  cityStyle=false
): void {
  if (cityStyle) {
    // Land is a continuous slope. Only the exposed banks meet the water plane.
    if (tile === 'water') return;
    const a = nexusGridToIso(cellX + 1, cellY, getNexusCitySurfaceElevation(cellX + 1, cellY), mapHeight);
    const b = nexusGridToIso(cellX + 1, cellY + 1, getNexusCitySurfaceElevation(cellX + 1, cellY + 1), mapHeight);
    const c = nexusGridToIso(cellX, cellY + 1, getNexusCitySurfaceElevation(cellX, cellY + 1), mapHeight);
    const bankColor = shade(terrainColor(tile, 1, season), -22);
    if (eastTile === 'water') {
      const lowA = nexusGridToIso(cellX + 1, cellY, 0, mapHeight);
      const lowB = nexusGridToIso(cellX + 1, cellY + 1, 0, mapHeight);
      pixelPolygon(graphics, [a, b, lowB, lowA], bankColor);
    }
    if (southTile === 'water') {
      const lowB = nexusGridToIso(cellX + 1, cellY + 1, 0, mapHeight);
      const lowC = nexusGridToIso(cellX, cellY + 1, 0, mapHeight);
      pixelPolygon(graphics, [b, c, lowC, lowB], shade(bankColor, -5));
    }
    return;
  }
  const level = getWorldTerrainElevationLevel(cellX,cellY,tile,cityStyle);
  if (level <= 0.015) return;
  const eastLevel = eastTile === undefined ? 0 : getWorldTerrainElevationLevel(cellX+1,cellY,eastTile,cityStyle);
  const southLevel = southTile === undefined ? 0 : getWorldTerrainElevationLevel(cellX,cellY+1,southTile,cityStyle);
  const top = [
    nexusGridToIso(cellX + 0.5, cellY, level, mapHeight),
    nexusGridToIso(cellX + 1, cellY + 0.5, level, mapHeight),
    nexusGridToIso(cellX + 0.5, cellY + 1, level, mapHeight),
    nexusGridToIso(cellX, cellY + 0.5, level, mapHeight)
  ];
  // Soft material faces stay visibly dimensional without reading as black cracks.
  const depthColor = tile === 'grass' ? shade(terrainColor('grass',1,season),-22)
    : tile === 'stone' ? shade(terrainColor('stone',1,season),-18)
    : shade(terrainColor('sand',1,season),-20);
  const frontColor = shade(depthColor, -5);

  if (level - eastLevel > 0.055) {
    const drop = Math.max(STEP, snap((level - eastLevel) * NEXUS_2_5D_STYLE.elevationStepPx));
    const a = top[1]!;
    const b = top[2]!;
    pixelPolygon(graphics, [a, b, { x: b.x, y: b.y + drop }, { x: a.x, y: a.y + drop }], depthColor);
    pixel(graphics, shade(depthColor, 18), a.x - 3, a.y + 2, 4, 2, 0.74);
    pixel(graphics, frontColor, b.x - 9, b.y + drop - 3, 10, 2, 0.72);
  }
  if (level - southLevel > 0.055) {
    const drop = Math.max(STEP, snap((level - southLevel) * NEXUS_2_5D_STYLE.elevationStepPx));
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
  // Source buildings already contain stone footings. Do not place them on a
  // second raised display platform: anchor a soft contact shadow and a small
  // doorstep into the terrain so each facade actually meets the meadow.
  const ground = nexusGridToIso(
    gridX + footprintWidth / 2,
    gridY + footprintHeight,
    elevationLevel,
    mapHeight
  );
  drawNexusIsoGroundShadow(graphics,ground.x,ground.y+1,52,4,0x314638,0.24);
  pixel(graphics,0x796044,ground.x-15,ground.y+2,30,4,0.92);
  pixel(graphics,0xb5a17b,ground.x-13,ground.y,26,2,0.95);
  pixel(graphics,0x574a3d,ground.x-12,ground.y+4,24,2,0.82);
  pixel(graphics,0xa2a878,ground.x-34,ground.y-2,6,2,0.78);
  pixel(graphics,0x92a26a,ground.x+28,ground.y-1,6,2,0.74);
  return ground;
}
