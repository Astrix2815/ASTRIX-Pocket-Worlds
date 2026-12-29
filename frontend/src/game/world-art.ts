import type Phaser from 'phaser';
import { quantizePixelColor } from './pixel-art-palette';
import type { DecorationType, TileType } from '../core/world';
import { drawPixelCharacter, isWorldCharacterId } from './world-characters';
import { drawFineVoxelHouse } from './fine-voxel-house';
import { drawNexusBuilding, getNexusBuildingBlueprint } from './nexus-building-art';
import type { WorldAtmosphere } from './world-atmosphere';

export const WORLD_TERRAIN_CHUNK_SIZE = 16;

export interface WorldTerrainChunkBounds {
  startX: number;
  startY: number;
  width: number;
  height: number;
}

/** Partition a terrain grid into small, camera-cullable rendering regions. */
export function getWorldTerrainChunkBounds(
  width: number,
  height: number,
  chunkSize = WORLD_TERRAIN_CHUNK_SIZE
): WorldTerrainChunkBounds[] {
  if (!Number.isInteger(width) || width <= 0 ||
      !Number.isInteger(height) || height <= 0 ||
      !Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new RangeError('Terrain dimensions and chunk size must be positive integers.');
  }
  const chunks: WorldTerrainChunkBounds[] = [];
  for (let startY = 0; startY < height; startY += chunkSize) {
    for (let startX = 0; startX < width; startX += chunkSize) {
      chunks.push({
        startX,
        startY,
        width: Math.min(chunkSize, width - startX),
        height: Math.min(chunkSize, height - startY)
      });
    }
  }
  return chunks;
}

export const WORLD_ART_STYLE = Object.freeze({
  id: 'astrix-cozy-16bit-pixel',
  tileSize: 32,
  sourceTileSize: 16,
  renderScale: 2,
  characterWidth: 16,
  characterHeight: 32,
  characterPivotX: 8,
  characterPivotY: 31,
  pixelStep: 2,
  camera: 'soft-isometric-2-to-1',
  buildingProjection: 'isometric-pixel-art-with-front-side-faces',
  worldProjection: 'isometric-2.5d-64x32',
  renderTileWidth: 64,
  renderTileHeight: 32,
  depthSortAnchor: 'projected-ground-contact',
  elevationStepPx: 18,
  maximumVisualElevationPx: 36,
  structureSideFacePx: 12,
  tileBevelPx: 2,
  lighting: Object.freeze({
    direction: 'upper-left',
    shadowOffsetX: 6,
    shadowOffsetY: 8,
    shadowAlpha: 0.18
  })
} as const);

export const TERRAIN_COLORS: Readonly<Record<TileType, number>> = Object.freeze({
  grass: 0x78a856,
  water: 0x4d91a7,
  stone: 0x929f96,
  sand: 0xd6b16d
});

export type CityFixtureType = 'lamp' | 'bench' | 'fountain' | 'market-stall' | 'planter' | 'bridge' | 'sign' | 'shrub' | 'flower-bed' | 'rock' | 'reeds' | 'banner' | 'fence' | 'waterfall' | 'tree' | 'astral-crystal' | 'star-lantern' | 'astral-orrery' | 'cafe-table' | 'notice-board' | 'flower-cart' | 'fern' | 'mushroom-cluster' | 'flower-arch' | 'festival-bunting' | 'pumpkin-crate' | 'snowman' | 'star-map-table' | 'harvest-crate' | 'herb-patch' | 'wildflower-island' | 'cattails' | 'fallen-log' | 'mossy-stone' | 'clover-patch' | 'lily-pad' | 'berry-bush' | 'world-tree' | 'songbird' | 'butterfly' | 'rabbit' | 'squirrel' | 'pond-fish' | 'bird-nest' | 'firefly-cluster' | 'fox' | 'owl' | 'hedgehog' | 'cat' | 'duck' | 'dragonfly';

export interface CityFixtureAmbientMotion {
  offsetX:number;
  offsetY:number;
  alpha:number;
  durationMs:number;
}

/** Gentle deterministic idle motion for living nature fixtures already in the source art. */
const CITY_FIXTURE_AMBIENT_MOTION:Readonly<Partial<Record<CityFixtureType,CityFixtureAmbientMotion>>>=Object.freeze({
  songbird:{offsetX:2,offsetY:-4,alpha:0.90,durationMs:860},
  butterfly:{offsetX:5,offsetY:-6,alpha:0.88,durationMs:1240},
  rabbit:{offsetX:0,offsetY:-2,alpha:0.94,durationMs:1080},
  squirrel:{offsetX:3,offsetY:-3,alpha:0.94,durationMs:960},
  'pond-fish':{offsetX:5,offsetY:1,alpha:0.88,durationMs:1580},
  'firefly-cluster':{offsetX:0,offsetY:-2,alpha:0.54,durationMs:1740},
  fox:{offsetX:2,offsetY:-2,alpha:0.96,durationMs:1320},
  owl:{offsetX:0,offsetY:-2,alpha:0.94,durationMs:1880},
  hedgehog:{offsetX:0,offsetY:-1,alpha:0.96,durationMs:1520},
  cat:{offsetX:2,offsetY:-1,alpha:0.95,durationMs:1440},
  duck:{offsetX:2,offsetY:0,alpha:0.92,durationMs:1700},
  dragonfly:{offsetX:4,offsetY:-4,alpha:0.86,durationMs:1180}
});
export function getCityFixtureAmbientMotion(type:CityFixtureType):CityFixtureAmbientMotion|undefined{
  return CITY_FIXTURE_AMBIENT_MOTION[type];
}
export const WORLD_TREE_HERO_ART_BOUNDS = Object.freeze({width:704,height:720,canopyWidth:680,rootWidth:520} as const);

export interface WorldTreeHeroRenderBounds {left:number;top:number;right:number;bottom:number;}
/** Full canopy-to-buttress footprint, anchored at the tree's root point. */
export function getWorldTreeHeroRenderBounds(centerX:number,centerY:number):WorldTreeHeroRenderBounds{
  const lowerExtent=96;
  const topExtent=WORLD_TREE_HERO_ART_BOUNDS.height-lowerExtent;
  return {
    left:centerX-WORLD_TREE_HERO_ART_BOUNDS.width/2,
    top:centerY-topExtent,
    right:centerX+WORLD_TREE_HERO_ART_BOUNDS.width/2,
    bottom:centerY+lowerExtent
  };
}

const GRASS = Object.freeze({ dark: 0x4d7048, base: 0x83ad6b, mid: 0x9abd7d, light: 0xb9d58e, pale: 0xe0e5ad });
const WATER = Object.freeze({ deep: 0x28677b, base: 0x438c9b, mid: 0x68b0b3, light: 0xa0d5c8, glint: 0xe2f2d8 });
const STONE = Object.freeze({ grout: 0x6e796f, shade: 0x899486, base: 0xa9ad9a, light: 0xd6cfb2 });
const SAND = Object.freeze({ shade: 0xb58d5c, base: 0xd9bd87, light: 0xefd9ac, pale: 0xf8edcf });
const PIXEL_STEP = WORLD_ART_STYLE.pixelStep;

function snapPixel(value: number): number {
  return Math.round(value / PIXEL_STEP) * PIXEL_STEP;
}

function hashCell(x: number, y: number, salt = 0): number {
  let value = Math.imul((x | 0) + 37 + salt, 73856093);
  value ^= Math.imul((y | 0) + 71 + salt * 3, 19349663);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return (value ^ (value >>> 16)) >>> 0;
}

function hashText(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getTileVariationIndex(x: number, y: number): number {
  return hashCell(x, y) % 4;
}

export interface TileNeighbourMask {
  north?: TileType;
  east?: TileType;
  south?: TileType;
  west?: TileType;
}

export function getAutoTileEdgeMask(tile: TileType, neighbours: TileNeighbourMask): number {
  return (neighbours.north !== undefined && neighbours.north !== tile ? 1 : 0) |
    (neighbours.east !== undefined && neighbours.east !== tile ? 2 : 0) |
    (neighbours.south !== undefined && neighbours.south !== tile ? 4 : 0) |
    (neighbours.west !== undefined && neighbours.west !== tile ? 8 : 0);
}

function drawAutoTileEdges(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tile: TileType,
  neighbours?: TileNeighbourMask
): void {
  if (!neighbours) return;
  const edgeColor = tile === 'grass' ? 0x567d4b
    : tile === 'water' ? 0x2c6d84
      : tile === 'stone' ? 0x68746d : 0xb78f59;
  const highlight = tile === 'water' ? 0x77b7c3 : tile === 'grass' ? 0xa2c773 : 0xe5c88e;
  const mask = getAutoTileEdgeMask(tile, neighbours);

  // A quiet top/left rim and a darker south/east lip imply a shallow raised
  // surface. The 2px strips stay on the native pixel grid; they are not a
  // diamond transform and never change walkability or world coordinates.
  const rimAlpha = 0.28;
  const sideAlpha = 0.48;
  if (mask & 1) {
    pixel(graphics, edgeColor, x, y, 32, 2, sideAlpha);
    pixel(graphics, highlight, x + 2, y + 2, 28, 2, rimAlpha);
  }
  if (mask & 2) {
    pixel(graphics, edgeColor, x + 30, y, 2, 32, sideAlpha);
    pixel(graphics, highlight, x + 28, y + 2, 2, 28, rimAlpha);
  }
  if (mask & 4) {
    pixel(graphics, edgeColor, x, y + 30, 32, 2, sideAlpha);
    pixel(graphics, highlight, x + 2, y + 28, 28, 2, rimAlpha);
  }
  if (mask & 8) {
    pixel(graphics, edgeColor, x, y, 2, 32, sideAlpha);
    pixel(graphics, highlight, x + 2, y + 2, 2, 28, rimAlpha);
  }
}

function tint(color: number, amount: number): number {
  const r = Math.max(0, Math.min(255, ((color >>> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((color >>> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (color & 0xff) + amount));
  return (r << 16) | (g << 8) | b;
}

function mixRgb(source:number,target:number,amount:number):number{
  const t=Math.max(0,Math.min(1,amount));
  const channel=(shift:number)=>Math.round(
    ((source>>>shift)&0xff)*(1-t)+((target>>>shift)&0xff)*t
  );
  return (channel(16)<<16)|(channel(8)<<8)|channel(0);
}

function pixel(graphics: Phaser.GameObjects.Graphics, color: number, x: number, y: number, width: number, height: number, alpha = 1): void {
  graphics.fillStyle(quantizePixelColor(color), alpha);
  graphics.fillRect(snapPixel(x), snapPixel(y), Math.max(PIXEL_STEP, snapPixel(width)), Math.max(PIXEL_STEP, snapPixel(height)));
}

function oval(
  graphics: Phaser.GameObjects.Graphics, color: number, x: number, y: number, width: number, height: number, alpha = 1
): void {
  const rx = Math.max(PIXEL_STEP, width) / 2, ry = Math.max(PIXEL_STEP, height) / 2;
  graphics.fillStyle(quantizePixelColor(color), alpha);
  for (let row = -ry; row < ry; row += PIXEL_STEP) {
    const n = Math.max(-1, Math.min(1, (row + PIXEL_STEP / 2) / ry));
    const span = rx * Math.sqrt(Math.max(0, 1 - n * n));
    const left = snapPixel(x - span), right = snapPixel(x + span);
    graphics.fillRect(left, snapPixel(y + row), Math.max(PIXEL_STEP, right - left), PIXEL_STEP);
  }
}

function rounded(
  graphics: Phaser.GameObjects.Graphics, color: number, x: number, y: number, width: number, height: number, radius = 4, alpha = 1
): void {
  const w = Math.max(PIXEL_STEP, snapPixel(width)), h = Math.max(PIXEL_STEP, snapPixel(height));
  const r = Math.max(0, Math.min(Math.floor(Math.min(w, h) / 2), snapPixel(radius)));
  graphics.fillStyle(quantizePixelColor(color), alpha);
  for (let row = 0; row < h; row += PIXEL_STEP) {
    const edge = Math.min(row, h - row - PIXEL_STEP);
    const inset = r > 0 && edge < r ? snapPixel(r - Math.sqrt(Math.max(0, r*r - (r-edge)*(r-edge)))) : 0;
    graphics.fillRect(snapPixel(x + inset), snapPixel(y + row), Math.max(PIXEL_STEP, w - inset*2), PIXEL_STEP);
  }
}

function stroke(
  graphics: Phaser.GameObjects.Graphics, color: number, width: number, x1: number, y1: number, x2: number, y2: number, alpha = 1
): void {
  const size = Math.max(PIXEL_STEP, snapPixel(width)), dx = x2-x1, dy = y2-y1;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / PIXEL_STEP));
  graphics.fillStyle(quantizePixelColor(color), alpha);
  const seen = new Set<string>();
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps, px = snapPixel(x1+dx*t-size/2), py = snapPixel(y1+dy*t-size/2), key = px+':'+py;
    if (seen.has(key)) continue;
    seen.add(key);
    graphics.fillRect(px, py, size, size);
  }
}

/** Paint terrain as stepped pixel clusters on the shared 16px source grid. */
export function drawWorldTile(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tile: TileType,
  cellX = Math.floor(x / WORLD_ART_STYLE.tileSize),
  cellY = Math.floor(y / WORLD_ART_STYLE.tileSize),
  neighbours?: TileNeighbourMask
): void {
  const seed = hashCell(cellX, cellY);
  const n = (shift: number, mod: number): number => (seed >>> shift) % mod;

  if (tile === 'grass') {
    // Broad, low-contrast meadow washes replace the old scattered pixel specks.
    pixel(graphics, tint(GRASS.base, [-3, -1, 1, 3][seed % 4] ?? 0), x, y, 32, 32);
    oval(graphics, GRASS.mid, x + 7 + n(3, 9), y + 7 + n(7, 8), 18, 9, 0.17);
    oval(graphics, GRASS.light, x + 18 + n(11, 6), y + 21 + n(15, 6), 12, 6, 0.2);
    oval(graphics, GRASS.dark, x + 27, y + 27, 8, 4, 0.12);

    // Fine grass blades and clover groups are sparse and deterministic.
    const tuftX = x + 5 + n(5, 22);
    const tuftY = y + 7 + n(10, 19);
    stroke(graphics, GRASS.dark, 1.2, tuftX, tuftY + 5, tuftX - 2, tuftY, 0.5);
    stroke(graphics, GRASS.mid, 1.4, tuftX + 1, tuftY + 5, tuftX + 1, tuftY - 2, 0.72);
    stroke(graphics, GRASS.light, 1.1, tuftX + 2, tuftY + 5, tuftX + 5, tuftY + 1, 0.72);
    if ((seed & 7) === 2) {
      const cloverX = x + 7 + n(19, 18);
      const cloverY = y + 8 + n(23, 16);
      oval(graphics, 0x5f9255, cloverX - 3, cloverY, 5, 3, 0.78);
      oval(graphics, 0x6fa15a, cloverX + 2, cloverY - 1, 5, 3, 0.84);
      oval(graphics, 0x477c4c, cloverX, cloverY + 2, 4, 3, 0.84);
    }
    if ((seed & 15) === 9) {
      const flowerX = x + 7 + n(27, 18);
      const flowerY = y + 7 + n(9, 18);
      oval(graphics, 0xd88fa2, flowerX - 3, flowerY - 1, 4, 4, 0.95);
      oval(graphics, 0xf0d39a, flowerX, flowerY - 3, 4, 4, 0.95);
      oval(graphics, 0xe8b3bc, flowerX + 2, flowerY, 4, 4, 0.95);
      oval(graphics, 0xf6e5b8, flowerX - 1, flowerY + 2, 4, 4, 0.95);
      oval(graphics, 0xf8df8c, flowerX, flowerY, 3, 3);
    }
    drawAutoTileEdges(graphics, x, y, tile, neighbours);
    return;
  }

  if (tile === 'water') {
    pixel(graphics, tint(WATER.base, [-3, -1, 1, 3][seed % 4] ?? 0), x, y, 32, 32);
    oval(graphics, WATER.deep, x + 12 + n(3, 11), y + 22 + n(7, 6), 18, 6, 0.2);
    oval(graphics, WATER.mid, x + 8 + n(11, 8), y + 8 + n(15, 13), 17, 7, 0.34);
    stroke(graphics, WATER.light, 1.6, x + 4 + n(17, 8), y + 7 + n(21, 12), x + 14 + n(23, 10), y + 6 + n(27, 13), 0.78);
    stroke(graphics, WATER.glint, 1.2, x + 8 + n(9, 8), y + 17 + n(13, 7), x + 16 + n(15, 9), y + 16 + n(19, 8), 0.88);
    if ((seed & 3) === 1) {
      oval(graphics, WATER.light, x + 22, y + 10, 9, 3, 0.45);
      oval(graphics, WATER.glint, x + 23, y + 10, 4, 1.5, 0.9);
    }
    drawAutoTileEdges(graphics, x, y, tile, neighbours);
    return;
  }

  if (tile === 'stone') {
    // Broad, softly varied flagstones read as a continuous paved street at game zoom.
    // Use only two low-contrast stone faces per tile; sparse edge glints avoid the
    // dense repeated "three bright blobs per square" look from the earlier preview.
    pixel(graphics, tint(STONE.shade, [-3, -1, 1, 3][seed % 4] ?? 0), x, y, 32, 32);
    const pavers = [
      [2 + n(2, 4), 2 + n(5, 4), 10 + n(9, 6), 6],
      [18 + n(16, 4), 16 + n(21, 4), 10 + n(26, 6), 6],
      [7 + n(6, 5), 25 + n(12, 3), 8 + n(15, 5), 4]
    ] as const;
    pavers.forEach(([px, py, width, height], index) => {
      const face = (seed >>> (index * 4)) & 1 ? STONE.base : STONE.light;
      pixel(graphics, face, x + px, y + py, width, height, 0.88);
      pixel(graphics, STONE.light, x + px + 2, y + py, Math.max(2, width - 4), 2, 0.22);
      pixel(graphics, STONE.grout, x + px, y + py + height - 2, width, 2, 0.28);
    });
    if ((seed & 7) === 3) {
      const glintX = x + 8 + n(17, 14);
      const glintY = y + 8 + n(21, 16);
      oval(graphics, STONE.light, glintX, glintY, 2.5, 1.3, 0.24);
    }
    if ((seed & 15) === 6) {
      rounded(graphics, STONE.base, x + 21, y + 4, 7, 5, 2, 0.18);
    }
    drawAutoTileEdges(graphics, x, y, tile, neighbours);
    return;
  }

  // Warm packed-earth lanes with soft gravel and occasional pressed-in tracks.
  pixel(graphics, tint(SAND.base, [-2, 0, 2, 4][seed % 4] ?? 0), x, y, 32, 32);
  oval(graphics, SAND.light, x + 7 + n(4, 18), y + 8 + n(8, 15), 12, 5, 0.34);
  oval(graphics, SAND.shade, x + 22 + n(12, 8), y + 25 + n(16, 5), 7, 3, 0.2);
  for (let pebble = 0; pebble < 3; pebble += 1) {
    const pebbleX = x + 4 + n(5 + pebble * 3, 23);
    const pebbleY = y + 4 + n(14 + pebble * 3, 23);
    oval(graphics, pebble % 2 ? SAND.pale : SAND.shade, pebbleX, pebbleY, 2.4, 1.5, 0.52);
  }
  if ((seed & 7) === 3) {
    stroke(graphics, SAND.shade, 1, x + 6, y + 24, x + 12, y + 25, 0.24);
    stroke(graphics, SAND.shade, 1, x + 20, y + 6, x + 25, y + 7, 0.22);
  }
  drawAutoTileEdges(graphics, x, y, tile, neighbours);
}

/**
 * The nine Nexus gateways use different architectural silhouettes while
 * sharing one 2px pixel grammar, upper-left light and grounded foot anchor.
 */
function drawNexusGateway(
  graphics: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  identity: string
): boolean {
  const shadow=0x293b3c;
  const dark=0x292d39;
  const isNamedDestination=[
    'genshin','hsr','zzz','wuwa','endfield','storybook','community','voice','creator'
  ].some(name=>identity.includes(name));
  if(!isNamedDestination)return false;

  // Monumental shared forecourt and portal frame sit behind each identity
  // silhouette: broad stepped stonework, paired buttress towers, capitals,
  // lantern recesses and lintel. These display pixels do not alter collision.
  oval(graphics,shadow,cx+2,cy+17,116,18,0.28);
  pixel(graphics,0x454849,cx-60,cy+6,120,12);
  pixel(graphics,0x938d7b,cx-56,cy+2,112,8);
  pixel(graphics,0xd0c4a8,cx-52,cy+2,104,2);
  pixel(graphics,0x665c52,cx-58,cy+12,116,4);
  pixel(graphics,0x3a3d43,cx-56,cy-88,112,10);
  pixel(graphics,0xb3a58d,cx-52,cy-86,104,4);
  pixel(graphics,0xd8c9a7,cx-46,cy-94,92,6);
  for(const side of [-1,1] as const){
    const towerX=side<0?cx-54:cx+36;
    pixel(graphics,0x343c40,towerX,cy-78,18,82);
    pixel(graphics,0x8a8678,towerX+4,cy-74,10,78);
    pixel(graphics,0xd0c4a8,towerX+6,cy-70,2,68);
    pixel(graphics,0x3a3d43,towerX-4,cy-82,26,8);
    pixel(graphics,0x6c6257,towerX-6,cy-4,30,10);
    pixel(graphics,0xc3b18b,towerX-2,cy-2,22,4);
    pixel(graphics,0x6b6960,towerX-2,cy-34,22,12);
    pixel(graphics,0xe6d6ac,towerX+4,cy-60,10,14);
    pixel(graphics,0xffe5a1,towerX+6,cy-58,6,8,0.96);
  }

  if(identity.includes('genshin')){
    // Living-tree arch, branch crown and mossy roots.
    oval(graphics,shadow,cx+2,cy+15,64,12,0.25);
    pixel(graphics,0x76543b,cx-31,cy+6,62,7);
    pixel(graphics,0xb58a5a,cx-27,cy+5,54,3);
    stroke(graphics,0x493d32,8,cx-28,cy+7,cx-31,cy-34,0.98);
    stroke(graphics,0x6a8548,6,cx-31,cy-34,cx-24,cy-72,0.98);
    stroke(graphics,0x493d32,6,cx-24,cy-72,cx-5,cy-94,0.98);
    stroke(graphics,0x493d32,8,cx+28,cy+7,cx+31,cy-34,0.98);
    stroke(graphics,0x6a8548,6,cx+31,cy-34,cx+24,cy-72,0.98);
    stroke(graphics,0x493d32,6,cx+24,cy-72,cx+5,cy-94,0.98);
    stroke(graphics,0x6a8548,4,cx-5,cy-94,cx,cy-100,0.98);
    stroke(graphics,0x6a8548,4,cx+5,cy-94,cx,cy-100,0.98);
    oval(graphics,0x315c40,cx-24,cy-83,28,24,0.98);
    oval(graphics,0x47794c,cx-9,cy-100,28,25,0.98);
    oval(graphics,0x5d9251,cx+12,cy-84,26,24,0.98);
    oval(graphics,0x8fba68,cx-13,cy-104,16,12,0.95);
    oval(graphics,0xa5c875,cx+5,cy-99,16,12,0.95);
    pixel(graphics,0xe9e3a4,cx-3,cy-111,6,5);
    pixel(graphics,0x243f39,cx-13,cy-56,26,58);
    pixel(graphics,0x367b5b,cx-9,cy-52,3,48,0.92);
    pixel(graphics,0x8fbd73,cx+6,cy-49,3,44,0.9);
    for(const [x,y] of [[-39,-7],[-35,-13],[34,-6],[39,-13],[-18,4],[20,5]] as const)
      pixel(graphics,0x8fbd73,cx+x,cy+y,4,4,0.94);
    pixel(graphics,0xe8d7b6,cx-2,cy-23,4,3,0.9);
    return true;
  }

  if(identity.includes('hsr')){
    // Suspended orbital ring, narrow transit pylons and signal core.
    oval(graphics,shadow,cx,cy+15,62,12,0.24);
    pixel(graphics,0x3a5061,cx-28,cy+7,56,7);
    pixel(graphics,0x9bb9c1,cx-25,cy+5,50,3);
    const ring:ReadonlyArray<readonly [number,number,number,number]>=[
      [-34,-82,-24,-101],[-24,-101,-8,-111],[-8,-111,12,-111],
      [12,-111,29,-98],[29,-98,36,-78],[36,-78,25,-61]
    ];
    for(const [x1,y1,x2,y2] of ring)stroke(graphics,0x304c6a,8,cx+x1,cy+y1,cx+x2,cy+y2,0.98);
    for(const [x1,y1,x2,y2] of ring)stroke(graphics,0x87c9e2,3,cx+x1,cy+y1,cx+x2,cy+y2,0.98);
    pixel(graphics,0xb9e8ff,cx-4,cy-116,8,4);
    pixel(graphics,0xf0e0a5,cx-2,cy-121,4,4);
    pixel(graphics,0x385774,cx-27,cy-62,5,66);
    pixel(graphics,0x385774,cx+22,cy-62,5,66);
    pixel(graphics,0x69c5ec,cx-25,cy-58,2,56);
    pixel(graphics,0x69c5ec,cx+23,cy-58,2,56);
    pixel(graphics,dark,cx-12,cy-53,24,57);
    pixel(graphics,0x3d5e9f,cx-8,cy-48,3,47);
    pixel(graphics,0xb9e8ff,cx+5,cy-48,3,47);
    stroke(graphics,0x87c9e2,3,cx-43,cy-30,cx-33,cy-20,0.9);
    stroke(graphics,0x87c9e2,3,cx+43,cy-30,cx+33,cy-20,0.9);
    pixel(graphics,0xf0e0a5,cx-2,cy+9,4,3);
    return true;
  }

  if(identity.includes('zzz')){
    // Urban checkpoint, illuminated signage and angular braces.
    oval(graphics,shadow,cx+2,cy+14,66,12,0.26);
    pixel(graphics,0x463e42,cx-34,cy+7,68,8);
    pixel(graphics,0x9d765b,cx-30,cy+5,60,3);
    pixel(graphics,0x252c36,cx-34,cy-108,68,23);
    pixel(graphics,0x4b4c57,cx-30,cy-104,60,15);
    pixel(graphics,0xf1a44d,cx-27,cy-101,54,3);
    pixel(graphics,0xffd08a,cx-19,cy-94,38,2);
    pixel(graphics,0x87503c,cx-35,cy-83,9,73);
    pixel(graphics,0x87503c,cx+26,cy-83,9,73);
    stroke(graphics,0xf1a44d,4,cx-34,cy-80,cx-46,cy-50,0.98);
    stroke(graphics,0xf1a44d,4,cx+34,cy-80,cx+46,cy-50,0.98);
    stroke(graphics,0x342f3c,6,cx-46,cy-50,cx-39,cy-8,0.98);
    stroke(graphics,0x342f3c,6,cx+46,cy-50,cx+39,cy-8,0.98);
    pixel(graphics,dark,cx-16,cy-67,32,61);
    pixel(graphics,0x87503c,cx-11,cy-61,5,50);
    pixel(graphics,0xf1a44d,cx+7,cy-61,3,50);
    pixel(graphics,0xffd08a,cx-3,cy-48,6,3);
    for(let bar=0;bar<4;bar++)
      pixel(graphics,bar%2?0xffd08a:0xf1a44d,cx-25+bar*16,cy-87,7,3);
    pixel(graphics,0xffd08a,cx-2,cy-116,4,4);
    return true;
  }

  if(identity.includes('wuwa')){
    // Wind-carved arch with open, flowing wave fins.
    oval(graphics,shadow,cx,cy+14,64,12,0.23);
    pixel(graphics,0x465d5d,cx-30,cy+7,60,7);
    pixel(graphics,0x9eb7a6,cx-25,cy+4,50,3);
    stroke(graphics,0x315665,8,cx-28,cy+5,cx-37,cy-31,0.96);
    stroke(graphics,0x54a9a5,4,cx-37,cy-31,cx-48,cy-63,0.96);
    stroke(graphics,0x54a9a5,4,cx-48,cy-63,cx-36,cy-94,0.96);
    stroke(graphics,0xe0edc3,3,cx-36,cy-94,cx-13,cy-105,0.94);
    stroke(graphics,0x315665,8,cx+28,cy+5,cx+37,cy-31,0.96);
    stroke(graphics,0x54a9a5,4,cx+37,cy-31,cx+48,cy-63,0.96);
    stroke(graphics,0x54a9a5,4,cx+48,cy-63,cx+36,cy-94,0.96);
    stroke(graphics,0xe0edc3,3,cx+36,cy-94,cx+13,cy-105,0.94);
    stroke(graphics,0x3b6574,4,cx-18,cy-83,cx-28,cy-62,0.92);
    stroke(graphics,0x3b6574,4,cx+18,cy-83,cx+28,cy-62,0.92);
    pixel(graphics,0x203e4d,cx-11,cy-52,22,57);
    pixel(graphics,0x54bdb6,cx-6,cy-47,3,47);
    pixel(graphics,0xb2e5dc,cx+4,cy-44,3,43);
    oval(graphics,0xb2e5dc,cx-54,cy-72,8,8,0.96);
    oval(graphics,0xe0edc3,cx+46,cy-72,8,8,0.96);
    pixel(graphics,0xe0edc3,cx-2,cy-112,4,4);
    return true;
  }

  if(identity.includes('endfield')){
    // Industrial gantry, cross-braced truss and bolted signal core.
    oval(graphics,shadow,cx+2,cy+15,64,12,0.25);
    pixel(graphics,0x4b4e5c,cx-33,cy+7,66,8);
    pixel(graphics,0x9b9a91,cx-29,cy+5,58,3);
    pixel(graphics,0x454a78,cx-32,cy-103,8,108);
    pixel(graphics,0x454a78,cx+24,cy-103,8,108);
    pixel(graphics,0x9aa8d8,cx-28,cy-98,3,96);
    pixel(graphics,0x9aa8d8,cx+25,cy-98,3,96);
    pixel(graphics,0x343849,cx-35,cy-112,70,12);
    pixel(graphics,0x8f9edc,cx-29,cy-108,58,4);
    stroke(graphics,0x6d79a2,5,cx-24,cy-91,cx+24,cy-61,0.98);
    stroke(graphics,0x6d79a2,5,cx+24,cy-91,cx-24,cy-61,0.98);
    stroke(graphics,0x6d79a2,4,cx-24,cy-53,cx+24,cy-23,0.98);
    stroke(graphics,0x6d79a2,4,cx+24,cy-53,cx-24,cy-23,0.98);
    pixel(graphics,dark,cx-13,cy-55,26,57);
    pixel(graphics,0x454a78,cx-8,cy-49,4,45);
    pixel(graphics,0xcad5fa,cx+5,cy-48,3,44);
    for(const x of [-30,28])for(const y of [-91,-34,0])
      pixel(graphics,0xd4d9e9,cx+x,cy+y,4,4);
    pixel(graphics,0x8f9edc,cx-5,cy-120,10,7);
    pixel(graphics,0xd4d9e9,cx-2,cy-126,4,6);
    return true;
  }

  if(identity.includes('storybook')){
    // Timber story-gate with a steep gable, door panels and hanging lanterns.
    oval(graphics,shadow,cx+2,cy+15,66,12,0.25);
    pixel(graphics,0x76513a,cx-34,cy+7,68,8);
    pixel(graphics,0xb27b4c,cx-30,cy+5,60,3);
    stroke(graphics,0x4c362d,8,cx-32,cy-2,cx-32,cy-70,0.98);
    stroke(graphics,0x9a6846,4,cx-28,cy-4,cx-28,cy-67,0.98);
    stroke(graphics,0x4c362d,8,cx+32,cy-2,cx+32,cy-70,0.98);
    stroke(graphics,0x9a6846,4,cx+28,cy-4,cx+28,cy-67,0.98);
    stroke(graphics,0x4c362d,8,cx-40,cy-69,cx,cy-113,0.98);
    stroke(graphics,0x4c362d,8,cx,cy-113,cx+40,cy-69,0.98);
    stroke(graphics,0xc18a5a,3,cx-34,cy-70,cx,cy-105,0.96);
    stroke(graphics,0xc18a5a,3,cx,cy-105,cx+34,cy-70,0.96);
    pixel(graphics,0x342c2b,cx-23,cy-62,46,59);
    pixel(graphics,0x885744,cx-18,cy-57,36,51);
    pixel(graphics,0xf7ddb0,cx-13,cy-51,26,43);
    pixel(graphics,0x704a34,cx-2,cy-47,4,38);
    pixel(graphics,0xe2aa6b,cx-45,cy-79,8,13);
    pixel(graphics,0xe2aa6b,cx+37,cy-79,8,13);
    oval(graphics,0xffdca0,cx-41,cy-81,5,6,0.98);
    oval(graphics,0xffdca0,cx+41,cy-81,5,6,0.98);
    pixel(graphics,0x885744,cx-5,cy-119,10,8);
    return true;
  }

  if(identity.includes('community')){
    // Flower-braided hedge arch, intentionally organic and open.
    oval(graphics,shadow,cx,cy+14,66,12,0.22);
    pixel(graphics,0x6a553c,cx-31,cy+7,62,7);
    pixel(graphics,0x96a06c,cx-27,cy+5,54,3);
    for(const [x,y,w,h] of [
      [-31,-37,24,34],[-31,-67,22,32],[-22,-91,24,22],
      [8,-91,24,22],[20,-67,22,32],[8,-37,24,34]
    ] as const){
      oval(graphics,0x315d3e,cx+x,cy+y,w,h,0.98);
      oval(graphics,0x6d9859,cx+x+5,cy+y+4,w-10,h-10,0.98);
    }
    oval(graphics,0x477a49,cx,cy-101,30,22,0.98);
    oval(graphics,0x8fbd73,cx-12,cy-100,18,14,0.96);
    oval(graphics,0xa9ce7d,cx+7,cy-96,17,13,0.96);
    pixel(graphics,dark,cx-13,cy-51,26,56);
    pixel(graphics,0x477a49,cx-9,cy-46,3,45);
    pixel(graphics,0x6d9859,cx+6,cy-43,3,42);
    for(const [x,y,color] of [
      [-31,-79,0xd4ed9e],[-17,-105,0xf4e4ae],[11,-111,0xf0d7e1],
      [29,-84,0xd4ed9e],[-39,-28,0xf4e4ae],[37,-31,0xf0d7e1]
    ] as const){
      pixel(graphics,color,cx+x,cy+y,6,6,0.98);
      pixel(graphics,0xffe9b3,cx+x+2,cy+y+2,2,2,1);
    }
    return true;
  }

  if(identity.includes('voice')){
    // Waveform sound-gate built from tuned vertical bars and sound arcs.
    oval(graphics,shadow,cx,cy+14,64,12,0.23);
    pixel(graphics,0x4d425e,cx-31,cy+7,62,7);
    pixel(graphics,0xc5abd8,cx-27,cy+5,54,3);
    const heights=[22,38,55,74,94,74,55,38,22];
    for(let index=0;index<heights.length;index++){
      const x=cx-28+index*7,h=heights[index]!;
      pixel(graphics,index%2?0x6c518e:0xba95e8,x,cy-h,4,h+4,0.97);
      pixel(graphics,0xe6d2ff,x+1,cy-h+3,2,Math.max(4,h-8),0.94);
    }
    pixel(graphics,dark,cx-12,cy-48,24,53);
    pixel(graphics,0x6c518e,cx-8,cy-43,3,42);
    pixel(graphics,0xe6d2ff,cx+5,cy-39,3,38);
    for(const [y,width] of [[-107,36],[-96,48],[-84,58]] as const){
      stroke(graphics,0xba95e8,2,cx-width/2,cy+y,cx-width/2+6,cy+y-4,0.84);
      stroke(graphics,0xba95e8,2,cx+width/2-6,cy+y-4,cx+width/2,cy+y,0.84);
    }
    pixel(graphics,0xe8e9ff,cx-2,cy-119,4,4);
    return true;
  }

  if(identity.includes('creator')){
    // Artist's canvas gate with easel legs, palette and raised brush.
    oval(graphics,shadow,cx,cy+14,64,12,0.23);
    pixel(graphics,0x554d62,cx-31,cy+7,62,7);
    pixel(graphics,0xc09a9a,cx-27,cy+5,54,3);
    pixel(graphics,0x493a4c,cx-27,cy-103,54,93);
    pixel(graphics,0x8e5269,cx-22,cy-98,44,83);
    pixel(graphics,0xf3edbd,cx-17,cy-93,34,72);
    pixel(graphics,0x282c3c,cx-12,cy-86,24,58);
    pixel(graphics,0xe28ca9,cx-8,cy-80,4,45);
    pixel(graphics,0xffd1db,cx+5,cy-77,3,39);
    stroke(graphics,0x8e5269,5,cx-23,cy-9,cx-39,cy+8,0.98);
    stroke(graphics,0x8e5269,5,cx+23,cy-9,cx+39,cy+8,0.98);
    stroke(graphics,0x8e5269,4,cx,cy-10,cx,cy+14,0.98);
    oval(graphics,0xe28ca9,cx-39,cy-65,24,28,0.98);
    oval(graphics,0xf3edbd,cx-38,cy-68,16,20,0.98);
    for(const [x,y,color] of [
      [-45,-71,0xe28ca9],[-32,-78,0x8e5269],[-25,-62,0xffd1db],[-46,-54,0xba95e8]
    ] as const)pixel(graphics,color,cx+x,cy+y,4,4,0.98);
    stroke(graphics,0x8e5269,4,cx+30,cy-83,cx+45,cy-111,0.98);
    pixel(graphics,0xffd1db,cx+42,cy-114,6,6);
    pixel(graphics,0xf3edbd,cx-3,cy-113,6,5);
    return true;
  }
  return false;
}

/** Draw a resident structure or nature prop using stepped, identity-stable pixels. */
export function drawWorldDecoration(
  graphics: Phaser.GameObjects.Graphics,
  type: DecorationType,
  centerX = 0,
  centerY = 0,
  identity = '',
  atmosphere?: Pick<WorldAtmosphere, 'dayPart' | 'weather' | 'season'>
): void {
  const cx = Math.round(centerX);
  const cy = Math.round(centerY);
  const seed = hashCell(Math.floor(cx / 32), Math.floor(cy / 32), hashText(identity));
  const explicitTreeVariant = /^[a-z0-9-]*tree-(\d+)$/.exec(identity);
  const variant = type === 'house'
    ? identity.includes('observatory') ? 6
      : identity.includes('riverside-inn') || identity.includes('city-building-inn') ? 5
        : identity.includes('artisan-guild') ? 7
          : identity.includes('workshop') || identity.includes('market') ? 1
          : identity.includes('townhouse') ? 3
            : identity.includes('greenhouse') || identity.includes('garden-house') ? 4
              : identity.includes('forest-cabin') ? 2
                : identity.includes('cottage') ? 0 : seed % 8
    : type === 'tree'
      ? explicitTreeVariant ? (Number(explicitTreeVariant[1]) - 1) % 12 : seed % 12
      : seed % 4;  if (type === 'tree') {
    // Twelve distinct code-drawn tree silhouettes replace mismatched smooth
    // atlas crops. Every crown uses the shared 2px pixel grammar, upper-left
    // highlights and grounded foot shadow as the buildings and residents.
    const palettes = [
      { shade:0x315b3e, base:0x5c8b50, light:0xa8c879, bark:0x684a36, barkLight:0x9b7049, accent:0x477b49 },
      { shade:0x244f3d, base:0x397451, light:0x78ad72, bark:0x654b35, barkLight:0x9a7650, accent:0x315f46 },
      { shade:0x915f71, base:0xd18d91, light:0xf0b6a7, bark:0x74513e, barkLight:0xb17d58, accent:0xf2c0b6 },
      { shade:0x75492f, base:0xa56d43, light:0xe0a55e, bark:0x64432f, barkLight:0xa8784b, accent:0xe5c278 },
      { shade:0x315d59, base:0x548f7b, light:0x9ac7a4, bark:0x66503b, barkLight:0xa27a52, accent:0xc7dfaa },
      { shade:0x754a6e, base:0xb878a0, light:0xe6b6c9, bark:0x70503e, barkLight:0xb18a62, accent:0xf1d2c9 },
      { shade:0x6b6334, base:0xb49a43, light:0xe5c86d, bark:0x66472f, barkLight:0xa87b43, accent:0xffe19a },
      { shade:0x263f4d, base:0x3d6570, light:0x84aeb0, bark:0x594638, barkLight:0x96724e, accent:0xb7d8c8 },
      { shade:0x355b39, base:0x6e9c4d, light:0xb9d47b, bark:0x654a34, barkLight:0xa77b4d, accent:0xd6df92 },
      { shade:0x625b2d, base:0xb39a42, light:0xe7cf75, bark:0x694a31, barkLight:0xa77a43, accent:0xffe3a0 },
      { shade:0x75485b, base:0xb86b70, light:0xe9a18f, bark:0x684630, barkLight:0xa4774d, accent:0xf2c5a5 },
      { shade:0x31545a, base:0x56878a, light:0xa5c6b6, bark:0x604c3a, barkLight:0xa17b55, accent:0xd4dfb0 }
    ] as const;
    const silhouettes = [
      [20,36,52,68,78,82,76,64,46,26],
      [12,24,38,50,60,66,64,56,44,28,14],
      [18,36,56,74,84,86,78,64,46,24],
      [16,32,48,66,78,80,74,60,42,22],
      [26,42,58,72,80,78,68,54,38],
      [18,34,52,70,80,78,68,52,34],
      [22,40,58,76,86,84,74,58,38,18],
      [14,28,44,60,72,76,70,58,42,24],
      [30,48,66,82,92,94,88,76,60,40,22],
      [18,32,46,60,70,72,68,58,44,28,14],
      [24,40,58,74,86,88,80,66,48,30,16],
      [20,36,52,68,78,82,78,68,54,38,20]
    ] as const;
    const basePalette=palettes[variant]??palettes[0];
    const season=atmosphere?.season??'summer';
    const leafTone=season==='autumn'?0xc18746
      :season==='winter'?0x839e91
        :season==='spring'?0x86b86b:basePalette.base;
    const lightTone=season==='autumn'?0xe8bf76
      :season==='winter'?0xd6e4d9
        :season==='spring'?0xc5dc91:basePalette.light;
    const shadeTone=season==='autumn'?0x705139
      :season==='winter'?0x526f63
        :season==='spring'?0x4a784e:basePalette.shade;
    const accentTone=season==='autumn'?0xd9a351
      :season==='winter'?0xdde9dc
        :season==='spring'?0xf0c0b4:basePalette.accent;
    const palette={
      ...basePalette,
      shade:mixRgb(basePalette.shade,shadeTone,season==='summer'?0.04:0.30),
      base:mixRgb(basePalette.base,leafTone,season==='summer'?0.04:0.24),
      light:mixRgb(basePalette.light,lightTone,season==='summer'?0.04:0.28),
      accent:mixRgb(basePalette.accent,accentTone,season==='summer'?0.04:0.32)
    };
    const rows=silhouettes[variant]??silhouettes[0];
    const pine=variant===1||variant===7||variant===9;
    const rowHeight=6;
    const canopyTop=cy-rows.length*rowHeight-11;
    const crownHeight=rows.length*rowHeight;
    const maxWidth=Math.max(...rows);

    // Ground contact, trunk and branch structure keep the canopy anchored.
    oval(graphics,0x304b3a,cx+2,cy+31,Math.max(48,maxWidth-4),16,0.28);
    pixel(graphics,palette.bark,cx-8,cy-20,16,48);
    pixel(graphics,palette.barkLight,cx-4,cy-18,4,38,0.94);
    pixel(graphics,0x49392f,cx-13,cy+24,26,7,0.96);
    stroke(graphics,0x49392f,4,cx-3,cy-13,cx-22,cy-37,0.82);
    stroke(graphics,0x49392f,4,cx+3,cy-10,cx+22,cy-34,0.82);

    // Four offset canopy lobes replace the single round backing mass.
    // The gaps expose branches and give each species a broken, layered outline.
    const crownLobes=[
      {x:-0.28,y:0.52,w:0.50,h:0.54},
      {x:-0.08,y:0.29,w:0.54,h:0.66},
      {x:0.20,y:0.39,w:0.48,h:0.58},
      {x:0.35,y:0.61,w:0.34,h:0.42}
    ] as const;
    crownLobes.forEach((lobe,index)=>{
      const lobeX=cx+Math.round(maxWidth*lobe.x);
      const lobeY=canopyTop+Math.round(crownHeight*lobe.y);
      const lobeWidth=Math.round(maxWidth*lobe.w);
      const lobeHeight=Math.round(crownHeight*lobe.h);
      oval(graphics,palette.shade,lobeX+2,lobeY+2,lobeWidth+6,lobeHeight+4,0.94);
      oval(graphics,index%2===0?palette.base:palette.shade,
        lobeX,lobeY,lobeWidth,lobeHeight,0.97);
      if(index!==3){
        oval(graphics,palette.light,lobeX-Math.round(lobeWidth*0.16),
          lobeY-Math.round(lobeHeight*0.16),
          Math.max(12,Math.round(lobeWidth*0.44)),
          Math.max(8,Math.round(lobeHeight*0.24)),0.42);
      }
    });

    rows.forEach((width,row)=>{
      const y=canopyTop+row*rowHeight;
      const edgeInset=(seed>>(row*2))&3;
      const taper=row===0||row===rows.length-1?edgeInset*3:edgeInset;
      const rowWidth=Math.max(10,width-taper*2);
      const left=cx-Math.floor(rowWidth/2);
      const segmentCount=rowWidth>=68?3:rowWidth>=38?2:1;
      const gap=segmentCount===3?6:segmentCount===2?4:0;
      const usableWidth=Math.max(segmentCount*8,rowWidth-gap*(segmentCount-1));
      const baseSegmentWidth=Math.floor(usableWidth/segmentCount);
      let cursor=left;
      for(let segment=0;segment<segmentCount;segment++){
        const extra=segment<usableWidth%segmentCount?1:0;
        const segmentWidth=Math.max(8,baseSegmentWidth+extra);
        const verticalJitter=((seed>>>(row*2+segment*3))&1)*2;
        const segmentY=y+verticalJitter;
        const segmentHeight=segment===0||segment===segmentCount-1?rowHeight-2:rowHeight;
        pixel(graphics,palette.shade,cursor-2,segmentY+2,segmentWidth+4,
          Math.max(2,segmentHeight-2),0.98);
        pixel(graphics,palette.base,cursor,segmentY,segmentWidth,
          Math.max(2,segmentHeight-2),0.99);
        if(row<=Math.floor(rows.length*0.58)&&((row+segment+variant)%3!==1)){
          const highlightWidth=Math.max(4,Math.floor(segmentWidth*0.36));
          pixel(graphics,palette.light,cursor+2+((seed>>(row%8))&1)*2,
            segmentY,highlightWidth,2,0.88);
        }
        if(!pine&&row>1&&row<rows.length-2&&
          (seed>>(row+segment+5))%4===0){
          pixel(graphics,palette.shade,cursor+segmentWidth-8,segmentY+2,6,2,0.78);
        }
        cursor+=segmentWidth+gap;
      }
    });

    // Side boughs and foliage pockets create a broken, organic crown outline.
    const clusters=[
      [-36,-28,22,20],[-29,-46,20,18],[-9,-58,20,18],
      [13,-54,22,18],[31,-38,22,20],[35,-14,18,18],
      [-37,-10,18,18],[-18,-4,20,16],[8,-7,22,16]
    ] as const;
    for(let index=0;index<clusters.length;index++){
      const [ox,oy,w,h]=clusters[index]!;
      if(pine&&index%2===1)continue;
      const drift=((seed>>>(index*2))&3)-1;
      oval(graphics,palette.base,cx+ox+drift*2,cy+oy,w,h,0.96);
      if(index%2===0){
        pixel(graphics,palette.light,cx+ox+4,cy+oy+2,Math.max(4,w/2),2,0.88);
      }
    }

    if(season==='spring'){
      // Fresh paired buds sit inside the existing crown silhouette, creating
      // a spring-only colour signature without changing tree size or geometry.
      const budPairs=[
        {x:cx-14,y:canopyTop+4},{x:cx+12,y:canopyTop+10},
        {x:cx-24,y:canopyTop+22}
      ] as const;
      for(const bud of budPairs){
        pixel(graphics,0xf2c0b4,bud.x,bud.y,4,4,0.94);
        pixel(graphics,0xffebc7,bud.x+2,bud.y+2,2,2,0.98);
        pixel(graphics,0x8fb46d,bud.x+2,bud.y+4,2,2,0.86);
      }
    }
    if(season==='winter'){
      // Small frost highlights catch the upper-left canopy plane only.
      for(let frost=0;frost<Math.min(4,rows.length);frost++){
        if(((seed>>>(frost*3))&3)!==0)continue;
        const rowY=canopyTop+frost*rowHeight;
        const width=rows[frost]??maxWidth;
        pixel(graphics,0xe5eee3,cx-Math.floor(width*0.30)+frost*2,rowY,10,2,0.78);
      }
    }else if(season==='autumn'){
      for(let leaf=0;leaf<3;leaf++){
        if(((seed>>>(leaf*4))&3)!==1)continue;
        const leafX=cx-34+leaf*28+((seed>>>(leaf*3+1))&3)*2;
        const leafY=canopyTop+crownHeight-8+leaf*3;
        pixel(graphics,leaf%2===0?0xd99a4c:0xb9783e,leafX,leafY,4,2,0.90);
        pixel(graphics,0xf0c77b,leafX+2,leafY-2,2,2,0.88);
      }
    }
    // Willow boughs hang downward; blossom and autumn species get restrained accents.
    if(variant===4){
      for(let branch=0;branch<5;branch++){
        const side=branch%2===0?-1:1;
        const startX=cx+side*(24+Math.floor(branch/2)*7);
        stroke(graphics,palette.shade,3,startX,cy-25,startX+side*5,cy+17-(branch%2)*5,0.92);
        pixel(graphics,palette.light,startX+side*3,cy+5-(branch%2)*4,4,4,0.86);
      }
    }else if(variant===2||variant===5){
      for(let bloom=0;bloom<11;bloom++){
        const bx=cx-30+((seed>>>(bloom*2))%30)+(bloom%2)*18;
        const by=canopyTop+8+((seed>>>(bloom*3+1))%Math.max(10,rows.length*5));
        pixel(graphics,palette.accent,bx,by,4,4,0.96);
        pixel(graphics,0xffe8c1,bx+2,by,2,2,0.98);
      }
    }else if(variant===8){
      // Ginkgo: fan-shaped golden leaf clusters around a broad crown.
      for(let fan=0;fan<7;fan++){
        const fx=cx-36+fan*12,fy=canopyTop+10+(fan%3)*10;
        pixel(graphics,palette.accent,fx,fy,8,4,0.96);
        pixel(graphics,palette.light,fx+2,fy-2,4,2,0.94);
      }
    }else if(variant===10){
      // Orchard: restrained fruit dots make the species readable at town zoom.
      for(let fruit=0;fruit<7;fruit++){
        const fx=cx-32+((seed>>>(fruit*3))%54),fy=canopyTop+16+((seed>>>(fruit*2+1))%Math.max(12,rows.length*5));
        pixel(graphics,fruit%2===0?0xd66f5f:0xe6a45a,fx,fy,4,4,0.96);
        pixel(graphics,0xffdfad,fx,fy,2,2,0.92);
      }
    }else if(variant===11){
      // River alder: small pale catkins hang below the outer canopy.
      for(let catkin=0;catkin<5;catkin++){
        const side=catkin%2===0?-1:1,fx=cx+side*(24+Math.floor(catkin/2)*7);
        pixel(graphics,palette.accent,fx,canopyTop+rows.length*rowHeight-4,3,8,0.92);
        pixel(graphics,0xe5d6a7,fx-1,canopyTop+rows.length*rowHeight+2,4,3,0.94);
      }
    }else if(variant===3||variant===6){
      for(let leaf=0;leaf<9;leaf++){
        const lx=cx-28+((seed>>>(leaf*2))%30)+(leaf%2)*14;
        const ly=canopyTop+10+((seed>>>(leaf*3+2))%Math.max(10,rows.length*5));
        pixel(graphics,palette.accent,lx,ly,4,2,0.94);
      }
    }else{
      pixel(graphics,palette.accent,cx-18,canopyTop+13,6,4,0.88);
      pixel(graphics,palette.light,cx+16,canopyTop+25,8,4,0.84);
    }
    return;
  }

  if (type === 'land-plot') {
    // Six-by-six tile homestead boundary; the interior remains clear for construction.
    pixel(graphics, 0x9eb86d, cx - 91, cy - 91, 182, 182, 0.12);
    pixel(graphics, 0x795b3f, cx - 96, cy - 96, 4, 4);
    pixel(graphics, 0x795b3f, cx + 92, cy - 96, 4, 4);
    pixel(graphics, 0x795b3f, cx - 96, cy + 92, 4, 4);
    pixel(graphics, 0x795b3f, cx + 92, cy + 92, 4, 4);
    pixel(graphics, 0xb98c56, cx - 94, cy - 94, 188, 2, 0.72);
    pixel(graphics, 0xb98c56, cx - 94, cy + 92, 188, 2, 0.72);
    pixel(graphics, 0xb98c56, cx - 94, cy - 94, 2, 188, 0.72);
    pixel(graphics, 0xb98c56, cx + 92, cy - 94, 2, 188, 0.72);
    pixel(graphics, 0x6d4937, cx - 4, cy - 8, 8, 19);
    pixel(graphics, 0x9b7bff, cx - 11, cy - 20, 22, 13);
    pixel(graphics, 0x55c8e8, cx - 8, cy - 17, 16, 7);
    pixel(graphics, 0xf3f1ff, cx - 2, cy - 16, 4, 4);
    pixel(graphics, 0xffe7a4, cx + 5, cy - 24, 3, 3);
    return;
  }

  if (type === 'house') {
    // Every authored Nexus landmark resolves to its own building blueprint.
    // Player-built estate houses keep the flexible homestead renderer.
    if (getNexusBuildingBlueprint(identity)) drawNexusBuilding(graphics, cx, cy, identity, atmosphere);
    else drawFineVoxelHouse(graphics, cx, cy, variant, identity, atmosphere);
    return;
  }
  if (type === 'flower') {
    // The 36 stable legacy flower anchors now read as compact planted islands:
    // a connected leaf bed supports three distinct flower heads, not pale specks.
    oval(graphics,0x294b37,cx+1,cy+10,38,11,0.22);
    oval(graphics,0x3d7044,cx-11,cy+6,20,8,0.94);
    oval(graphics,0x56864b,cx+1,cy+5,23,9,0.96);
    oval(graphics,0x79a95d,cx+12,cy+7,15,7,0.92);
    pixel(graphics,0x9aba72,cx-8,cy+5,8,2,0.92);
    pixel(graphics,0x9aba72,cx+8,cy+6,8,2,0.90);
    const blooms = [
      { x: cx - 11, y: cy + 1, color: variant & 1 ? 0xd88eaa : 0xc76e82 },
      { x: cx + 1, y: cy - 6, color: variant & 1 ? 0xe9b45f : 0xe4a45e },
      { x: cx + 13, y: cy + 1, color: variant & 2 ? 0x9f85c0 : 0x8c6aa0 }
    ];
    for (const [index,bloom] of blooms.entries()) {
      stroke(graphics,0x477a45,2,bloom.x,bloom.y+6,bloom.x-1,cy+10,0.92);
      oval(graphics,0x6b9e50,bloom.x-8,cy+5,11,5,0.94);
      oval(graphics,0x7eaa58,bloom.x+1,cy+6,10,5,0.94);
      oval(graphics,bloom.color,bloom.x-5,bloom.y-1,9,8,0.98);
      oval(graphics,bloom.color,bloom.x+1,bloom.y-5,9,8,0.98);
      oval(graphics,bloom.color,bloom.x+5,bloom.y+1,8,7,0.98);
      oval(graphics,index===1?0xffe3a0:0xf2d18d,bloom.x,bloom.y,5,5,1);
      pixel(graphics,0x3d7044,bloom.x+5,cy+5,5,2,0.90);
    }
    return;
  }

  if (type === 'portal') {
    // Named destinations use nine separate authored silhouettes. Unknown
    // legacy entrances retain the generic compatibility painter below.
    if(drawNexusGateway(graphics,cx,cy,identity))return;
    // Fallback light signature for unnamed legacy portals.
    const portalColors: readonly [number,number,number,number] =
      identity.includes('genshin') ? [0x87c86d,0x3f774d,0xccefa9,0xe9e3a4]
      : identity.includes('hsr') ? [0x69c5ec,0x3d5e9f,0xb9e8ff,0xf0e0a5]
      : identity.includes('zzz') ? [0xf1a44d,0x87503c,0xffd08a,0xf6eea1]
      : identity.includes('wuwa') ? [0x54bdb6,0x3b6574,0xb2e5dc,0xe0edc3]
      : identity.includes('endfield') ? [0x8f9edc,0x454a78,0xcad5fa,0xd4d9e9]
      : identity.includes('storybook') ? [0xe2aa6b,0x885744,0xf7ddb0,0xf7edc0]
      : identity.includes('community') ? [0x8fbd73,0x4e7947,0xd4ed9e,0xf4e4ae]
      : identity.includes('voice') ? [0xba95e8,0x6c518e,0xe6d2ff,0xe8e9ff]
      : identity.includes('creator') ? [0xe28ca9,0x8e5269,0xffd1db,0xf3edbd]
      : [0x9b7bff,0x5a4aa0,0xd8ceff,0x55c8e8];
    const [portalAccent,portalShade,portalHighlight,portalSpark]=portalColors;
    // A freestanding gateway pavilion: stone footing, stepped threshold,
    // paired pillars, a projecting lintel and a small gabled canopy.
    oval(graphics, 0x293b3c, cx + 3, cy + 13, 64, 14, 0.28);
    pixel(graphics, 0x55483f, cx - 31, cy + 7, 62, 8);
    pixel(graphics, 0x8b7d6b, cx - 29, cy + 5, 58, 6);
    pixel(graphics, 0xc1ad8d, cx - 27, cy + 5, 54, 2);
    pixel(graphics, 0x6a5a4d, cx - 24, cy + 13, 48, 4);
    pixel(graphics, 0xb89c75, cx - 22, cy + 11, 44, 3);
    pixel(graphics, 0xd6c096, cx - 18, cy + 10, 36, 2);

    // Outer stone pillars with darker side planes and carved capitals.
    pixel(graphics, 0x514b54, cx - 27, cy - 61, 12, 70);
    pixel(graphics, 0x8b8c86, cx - 25, cy - 59, 8, 66);
    pixel(graphics, 0xc0b79f, cx - 23, cy - 57, 3, 62);
    pixel(graphics, 0x625c66, cx + 15, cy - 61, 12, 70);
    pixel(graphics, 0x99978b, cx + 17, cy - 59, 8, 66);
    pixel(graphics, 0x5f5960, cx + 23, cy - 57, 2, 62);
    pixel(graphics, 0x4e4650, cx - 29, cy - 64, 16, 7);
    pixel(graphics, 0xb7a98e, cx - 27, cy - 64, 12, 3);
    pixel(graphics, 0x4e4650, cx + 13, cy - 64, 16, 7);
    pixel(graphics, 0xc4b596, cx + 15, cy - 64, 12, 3);

    // Wide stone lintel and a small tiled canopy make the entrance read as a building.
    pixel(graphics, 0x403e4b, cx - 31, cy - 75, 62, 14);
    pixel(graphics, 0x77736f, cx - 28, cy - 74, 56, 10);
    pixel(graphics, 0xb8ac96, cx - 25, cy - 73, 50, 3);
    pixel(graphics, 0x403346, cx - 32, cy - 79, 64, 5);
    pixel(graphics, 0x5e4b70, cx - 26, cy - 84, 52, 6);
    pixel(graphics, 0x79618c, cx - 18, cy - 88, 36, 5);
    pixel(graphics, portalAccent, cx - 7, cy - 91, 14, 4);
    pixel(graphics, 0x554461, cx - 30, cy - 76, 60, 2);
    pixel(graphics, 0xe0c08e, cx - 22, cy - 86, 4, 3);
    pixel(graphics, 0xe0c08e, cx + 18, cy - 86, 4, 3);

    // Deep portal opening with a stepped violet-cyan inner frame.
    pixel(graphics, 0x332c43, cx - 15, cy - 56, 30, 62);
    pixel(graphics, 0x32284f, cx - 11, cy - 52, 22, 54);
    pixel(graphics, 0x4b3d7b, cx - 8, cy - 49, 16, 48);
    pixel(graphics, portalAccent, cx - 6, cy - 47, 3, 42, 0.96);
    pixel(graphics, portalShade, cx + 3, cy - 45, 3, 40, 0.95);
    pixel(graphics, portalSpark, cx + 7, cy - 42, 2, 34, 0.94);
    pixel(graphics, portalHighlight, cx - 4, cy - 44, 2, 3);
    pixel(graphics, 0xffe6a6, cx + 8, cy - 69, 4, 4);
    pixel(graphics, portalSpark, cx - 31, cy - 59, 3, 8);
    pixel(graphics, portalSpark, cx + 28, cy - 50, 3, 8);
    pixel(graphics, portalAccent, cx - 2, cy - 96, 4, 3);
    pixel(graphics, 0xf1e6c5, cx - 1, cy - 95, 2, 2);
    if(identity.includes('genshin')){
      pixel(graphics,portalAccent,cx-20,cy-104,8,3);pixel(graphics,portalHighlight,cx-16,cy-108,4,5);
      pixel(graphics,portalAccent,cx+12,cy-104,8,3);pixel(graphics,portalHighlight,cx+12,cy-108,4,5);
    }else if(identity.includes('hsr')){
      pixel(graphics,portalHighlight,cx-2,cy-108,4,3);pixel(graphics,portalAccent,cx-8,cy-105,16,2);
      pixel(graphics,portalSpark,cx-2,cy-102,4,3);
    }else if(identity.includes('zzz')){
      pixel(graphics,portalHighlight,cx-27,cy-102,10,3);pixel(graphics,portalAccent,cx-17,cy-99,34,3);
      pixel(graphics,portalSpark,cx+17,cy-102,10,3);
    }else if(identity.includes('wuwa')){
      pixel(graphics,portalSpark,cx-26,cy-102,12,2);pixel(graphics,portalHighlight,cx-20,cy-106,12,2);
      pixel(graphics,portalAccent,cx+14,cy-102,12,2);
    }else if(identity.includes('endfield')){
      pixel(graphics,portalShade,cx-24,cy-104,12,4);pixel(graphics,portalHighlight,cx-20,cy-103,4,2);
      pixel(graphics,portalAccent,cx+12,cy-104,12,4);
    }else if(identity.includes('storybook')){
      pixel(graphics,portalHighlight,cx-18,cy-104,36,3);pixel(graphics,portalAccent,cx-6,cy-108,12,4);
    }else if(identity.includes('community')){
      pixel(graphics,portalAccent,cx-24,cy-108,6,9);pixel(graphics,portalHighlight,cx-22,cy-106,2,4);
      pixel(graphics,portalSpark,cx+18,cy-108,6,9);
    }else if(identity.includes('voice')){
      for(let bar=0;bar<5;bar++)pixel(graphics,portalAccent,cx-12+bar*6,cy-101-(bar%2)*4,3,5+(bar%2)*4);
    }else if(identity.includes('creator')){
      pixel(graphics,portalHighlight,cx-2,cy-110,4,8);pixel(graphics,portalAccent,cx-7,cy-106,14,3);
      pixel(graphics,portalSpark,cx+8,cy-103,4,4);
    }

    // Hand-authored architectural silhouettes make every destination readable
    // even when generated gateway atlases are unavailable. These accents are
    // deliberately drawn in the shared 2px pixel grammar and stay inside the
    // existing portal footprint/anchor.
    if(identity.includes('genshin')){
      // Leaf-and-stone arch: paired branches and a small canopy crest.
      stroke(graphics,0x426b4a,4,cx-34,cy-48,cx-43,cy-72,0.98);
      stroke(graphics,0x6f9b5d,3,cx-43,cy-72,cx-31,cy-91,0.98);
      stroke(graphics,0x426b4a,4,cx+34,cy-48,cx+43,cy-72,0.98);
      stroke(graphics,0x6f9b5d,3,cx+43,cy-72,cx+31,cy-91,0.98);
      pixel(graphics,0x9fc77b,cx-37,cy-80,8,4);pixel(graphics,0x9fc77b,cx+29,cy-80,8,4);
      pixel(graphics,0xe9e3a4,cx-3,cy-113,6,5);
    }else if(identity.includes('hsr')){
      // Astral rail: suspended orbit ring, twin signal pylons and star cap.
      stroke(graphics,0x9bdcf0,3,cx-38,cy-86,cx-22,cy-106,0.96);
      stroke(graphics,0x9bdcf0,3,cx-22,cy-106,cx+22,cy-106,0.96);
      stroke(graphics,0x9bdcf0,3,cx+22,cy-106,cx+38,cy-86,0.96);
      pixel(graphics,0xf0e0a5,cx-4,cy-116,8,4);
      pixel(graphics,0x69c5ec,cx-42,cy-69,4,18);pixel(graphics,0x69c5ec,cx+38,cy-69,4,18);
    }else if(identity.includes('zzz')){
      // Compact city portal with a signboard and angled illuminated braces.
      pixel(graphics,0x342f3c,cx-38,cy-100,76,16);
      pixel(graphics,0xf1a44d,cx-32,cy-96,64,3);
      pixel(graphics,0xffd08a,cx-23,cy-91,46,3);
      stroke(graphics,0xf1a44d,3,cx-36,cy-58,cx-48,cy-83,0.95);
      stroke(graphics,0xf1a44d,3,cx+36,cy-58,cx+48,cy-83,0.95);
      pixel(graphics,0x87503c,cx-44,cy-82,6,12);pixel(graphics,0x87503c,cx+38,cy-82,6,12);
    }else if(identity.includes('wuwa')){
      // Wind-carved stone with two flowing ribbon fins.
      stroke(graphics,0xb2e5dc,3,cx-36,cy-42,cx-53,cy-65,0.88);
      stroke(graphics,0xe0edc3,3,cx-53,cy-65,cx-42,cy-92,0.94);
      stroke(graphics,0xb2e5dc,3,cx+36,cy-42,cx+53,cy-65,0.88);
      stroke(graphics,0xe0edc3,3,cx+53,cy-65,cx+42,cy-92,0.94);
      pixel(graphics,0x54bdb6,cx-50,cy-68,5,5);pixel(graphics,0x54bdb6,cx+45,cy-68,5,5);
    }else if(identity.includes('endfield')){
      // Industrial frame: bolted corner braces and a faceted signal crystal.
      stroke(graphics,0x9aa8d8,4,cx-34,cy-58,cx-45,cy-83,0.96);
      stroke(graphics,0x9aa8d8,4,cx+34,cy-58,cx+45,cy-83,0.96);
      pixel(graphics,0x454a78,cx-48,cy-87,10,8);pixel(graphics,0x454a78,cx+38,cy-87,10,8);
      pixel(graphics,0xcad5fa,cx-4,cy-119,8,6);pixel(graphics,0x8f9edc,cx-2,cy-125,4,6);
      pixel(graphics,0xd4d9e9,cx-1,cy-123,2,3);
    }else if(identity.includes('storybook')){
      // Warm timber gable, hanging pennants and a carved wooden threshold.
      stroke(graphics,0x704a34,5,cx-38,cy-78,cx,cy-111,0.98);
      stroke(graphics,0x704a34,5,cx,cy-111,cx+38,cy-78,0.98);
      pixel(graphics,0xf7ddb0,cx-31,cy-77,8,10);pixel(graphics,0xf7ddb0,cx+23,cy-77,8,10);
      pixel(graphics,0xe2aa6b,cx-26,cy-66,4,10);pixel(graphics,0xe2aa6b,cx+22,cy-66,4,10);
      pixel(graphics,0x885744,cx-30,cy+18,60,4);
    }else if(identity.includes('community')){
      // A welcoming garden arch with a flower wreath.
      oval(graphics,0x6d9859,cx,cy-99,26,18,0.82);
      pixel(graphics,0xd4ed9e,cx-14,cy-103,6,6);pixel(graphics,0xf4e4ae,cx+8,cy-105,6,6);
      pixel(graphics,0x8fbd73,cx-42,cy-40,10,6);pixel(graphics,0x8fbd73,cx+32,cy-40,10,6);
    }else if(identity.includes('voice')){
      // Sound pavilion with an unmistakable rising/falling waveform crest.
      for(let bar=0;bar<9;bar++){
        const height=[8,14,20,28,18,26,16,12,7][bar]!;
        pixel(graphics,0xe6d2ff,cx-28+bar*7,cy-102-height,3,height,0.96);
      }
      pixel(graphics,0xba95e8,cx-34,cy-104,68,3);
    }else if(identity.includes('creator')){
      // Maker's arch: crossed stylus and a small palette-shaped crown.
      stroke(graphics,0xffd1db,4,cx-18,cy-94,cx+18,cy-116,0.96);
      stroke(graphics,0x8e5269,3,cx-15,cy-91,cx+21,cy-113,0.96);
      pixel(graphics,0xf3edbd,cx-31,cy-105,10,8);pixel(graphics,0xf3edbd,cx+21,cy-105,10,8);
      pixel(graphics,0xe28ca9,cx-2,cy-118,4,6);
    }
    return;
  }

  if (type === 'npc' || isWorldCharacterId(type)) {
    drawPixelCharacter(graphics, cx, cy, type === 'npc' ? 'npc_mira' : type);
  }
}

/**
 * Foreground leaf fringe for depth-sorted tree overlap. The trunk and crown
 * remain on the tree's ground depth; this small front bough is a separate
 * Game Object so a resident standing under the crown can be partially hidden.
 */
export function drawTreeCanopyForeground(
  graphics: Phaser.GameObjects.Graphics,
  centerX = 0,
  centerY = 0,
  identity = '',
  atmosphere?: Pick<WorldAtmosphere, 'season'>
): void {
  const cx=Math.round(centerX),cy=Math.round(centerY);
  const seed=hashCell(Math.floor(cx/32),Math.floor(cy/32),hashText(identity));
  const explicitTreeVariant=/^[a-z0-9-]*tree-(\d+)$/.exec(identity);
  const variant=explicitTreeVariant
    ? (Number(explicitTreeVariant[1])-1)%12
    : seed%12;
  const palettes:readonly (readonly [number,number,number])[]=[
    [0x315b3e,0x5c8b50,0xa8c879],[0x244f3d,0x397451,0x78ad72],
    [0x915f71,0xd18d91,0xf0b6a7],[0x75492f,0xa56d43,0xe0a55e],
    [0x315d59,0x548f7b,0x9ac7a4],[0x754a6e,0xb878a0,0xe6b6c9],
    [0x6b6334,0xb49a43,0xe5c86d],[0x263f4d,0x3d6570,0x84aeb0],
    [0x355b39,0x6e9c4d,0xb9d47b],[0x625b2d,0xb39a42,0xe7cf75],
    [0x75485b,0xb86b70,0xe9a18f],[0x31545a,0x56878a,0xa5c6b6]
  ];
  const [sourceShade,sourceBase,sourceLight]=palettes[variant]??palettes[0]!;
  const season=atmosphere?.season??'summer';
  const seasonalBase=season==='autumn'?0xc18746:season==='winter'?0x839e91:season==='spring'?0x86b86b:sourceBase;
  const seasonalLight=season==='autumn'?0xe8bf76:season==='winter'?0xd6e4d9:season==='spring'?0xc5dc91:sourceLight;
  const seasonalShade=season==='autumn'?0x705139:season==='winter'?0x526f63:season==='spring'?0x4a784e:sourceShade;
  const shadeColor=mixRgb(sourceShade,seasonalShade,season==='summer'?0.04:0.30);
  const baseColor=mixRgb(sourceBase,seasonalBase,season==='summer'?0.04:0.24);
  const lightColor=mixRgb(sourceLight,seasonalLight,season==='summer'?0.04:0.28);
  const pine=variant===1||variant===7||variant===9;
  const width=variant===8?84:variant===4?76:68;
  const y=cy-10;

  // A dark, stepped underside and overlapping leaf pads make the front crown
  // visibly sit in front of the trunk without adding collision geometry.
  oval(graphics,shadeColor,cx+2,y+7,width,20,0.96);
  const lobes=[
    {x:-28,y:2,w:22,h:14},{x:-12,y:6,w:24,h:16},
    {x:10,y:5,w:24,h:16},{x:27,y:1,w:18,h:14}
  ] as const;
  for(let index=0;index<lobes.length;index++){
    const lobe=lobes[index]!;
    if(pine&&index%2===1)continue;
    const drift=((seed>>>(index*3))&3)-1;
    oval(graphics,baseColor,cx+lobe.x+drift*2,y+lobe.y,lobe.w,lobe.h,0.98);
    pixel(graphics,shadeColor,cx+lobe.x+drift*2-2,y+lobe.y+lobe.h-3,Math.max(8,lobe.w-4),3,0.94);
    if(index!==3){
      pixel(graphics,lightColor,cx+lobe.x+4+drift*2,y+lobe.y+1,Math.max(6,Math.floor(lobe.w*0.42)),2,0.90);
    }
  }
  pixel(graphics,shadeColor,cx-width/2+8,y+15,width-16,3,0.82);
  pixel(graphics,baseColor,cx-17,y+13,34,4,0.96);
  pixel(graphics,lightColor,cx-9,y+12,14,2,0.92);
  if(season==='spring'){
    pixel(graphics,0xf0c0b4,cx-21,y+5,4,4,0.96);
    pixel(graphics,0xffebc7,cx+17,y+8,4,4,0.96);
  }else if(season==='autumn'){
    pixel(graphics,0xd99a4c,cx-20,y+7,4,4,0.96);
    pixel(graphics,0xf0c77b,cx+16,y+5,4,4,0.96);
  }else if(season==='winter'){
    pixel(graphics,0xe5eee3,cx-19,y+2,10,2,0.88);
    pixel(graphics,0xf7faf5,cx+12,y+4,8,2,0.88);
  }
}

/** Street furniture is part of the shared starter-city renderer, not saved world data. */
export function drawCityFixture(
  graphics: Phaser.GameObjects.Graphics,
  type: CityFixtureType,
  centerX: number,
  centerY: number,
  identity = '',
  atmosphere?: Pick<WorldAtmosphere, 'dayPart' | 'weather' | 'season'>
): void {
  const x = Math.round(centerX);
  const y = Math.round(centerY);
  const seed = hashCell(Math.floor(x / 32), Math.floor(y / 32), hashText(identity));

  if(type==='world-tree'){
    const season=identity.split(':').pop();
    const palette:readonly (readonly [number,number])[]=season==='autumn'
      ? [[0x754a35,0xc98545],[0x895239,0xe0a456],[0x87503c,0xd88761],[0x9a623f,0xf0bd6d],[0x76513d,0xc77d52],[0x9f6943,0xe9a85a]]
      : season==='winter'
        ? [[0x35515a,0x91b2a9],[0x3e6264,0xb3cbbb],[0x31545e,0x8aaba8],[0x496d69,0xc8d7c5],[0x3d625f,0xa8c2b8],[0x55766f,0xd8e3d6]]
        : season==='spring'
          ? [[0x376b49,0xaacb78],[0x477a50,0xd58eaa],[0x356846,0xe3a5b2],[0x4a8052,0xc1d98a],[0x3d744c,0xe9bac4],[0x55885b,0xe6d09a]]
          : [[0x244d3d,0x63965b],[0x2e6046,0x80a965],[0x315e48,0x91b66b],[0x376d4d,0xa6c477],[0x285541,0x77a65f],[0x477c56,0xb2cd82]];

    // A broad ground shadow and five tiers of buttress roots make the landmark
    // read as a world-scale organism before the viewer reaches the trunk.
    oval(graphics,0x1d342d,x+4,y+42,540,86,0.44);
    oval(graphics,0x3c5942,x,y+34,432,58,0.36);
    for(let root=0;root<12;root++){
      const side=root%2===0?-1:1;
      const lane=Math.floor(root/2);
      const reach=104+lane*19;
      const endY=y+48+(lane%3)*13;
      const bendX=x+side*(34+lane*5);
      const midX=x+side*(34+reach*0.42);
      const farX=x+side*reach;
      stroke(graphics,0x392f2a,18,x+side*13,y+10,bendX,y+28,0.98);
      stroke(graphics,0x594333,16,bendX,y+28,midX,endY-9,0.98);
      stroke(graphics,0x76543a,12,midX,endY-9,farX,endY,0.99);
      stroke(graphics,0xa47a4d,4,x+side*17,y+10,bendX+side*5,y+26,0.96);
      stroke(graphics,0xb98b56,2,bendX+side*4,y+27,farX-side*15,endY-4,0.88);
    }
    // Main trunk: layered, twisting bark columns, not a narrow brown rectangle.
    stroke(graphics,0x332b27,112,x-4,y+18,x-19,y-130,0.99);
    stroke(graphics,0x45352c,104,x-19,y-130,x+4,y-280,0.99);
    stroke(graphics,0x513b2e,88,x+4,y-280,x+24,y-438,0.99);
    stroke(graphics,0x6d4932,72,x-15,y+8,x-26,y-128,0.99);
    stroke(graphics,0x815739,66,x-26,y-128,x-1,y-275,0.99);
    stroke(graphics,0x946642,48,x-1,y-275,x+20,y-433,0.98);
    stroke(graphics,0xb07d4a,18,x-34,y-12,x-48,y-150,0.94);
    stroke(graphics,0xb88750,14,x-45,y-150,x-22,y-292,0.9);
    stroke(graphics,0xc3965e,10,x-18,y-291,x+6,y-420,0.88);
    stroke(graphics,0x3a2e28,24,x+34,y-8,x+48,y-148,0.96);
    stroke(graphics,0x5c402f,20,x+48,y-148,x+35,y-290,0.96);
    stroke(graphics,0x765139,16,x+35,y-290,x+48,y-430,0.94);
    // Bark ridges and old scars follow the trunk's twisting grain.
    for(let ridge=0;ridge<13;ridge++){
      const offset=(ridge-6)*8;
      const drift=(ridge%3-1)*15;
      stroke(graphics,ridge%3===0?0x3b2e27:0x9a6b43,2,
        snapPixel(x+offset),snapPixel(y+8),
        snapPixel(x+offset+drift),snapPixel(y-112),0.88);
      stroke(graphics,ridge%2===0?0x6f4a34:0xb18352,2,
        snapPixel(x+offset+drift),snapPixel(y-112),
        snapPixel(x+offset-drift*0.35),snapPixel(y-225),0.84);
    }
    // Huge primary limbs split into a network of branch arms that carry the crown.
    const branchPaths=[
      [-18,-250,-138,-330,-250,-374],[-4,-285,-106,-382,-176,-438],
      [12,-300,132,-374,232,-408],[25,-258,126,-328,278,-348],
      [-2,-365,-82,-446,-142,-478],[18,-380,90,-460,156,-503]
    ] as const;
    for(let index=0;index<branchPaths.length;index++){
      const [sx,sy,mx,my,ex,ey]=branchPaths[index]!;
      const width=index<4?34:24;
      stroke(graphics,0x3d3028,width,x+sx,y+sy,x+mx,y+my,0.99);
      stroke(graphics,0x62422f,width-8,x+mx,y+my,x+ex,y+ey,0.99);
      stroke(graphics,0x9a6b40,4,x+sx-4,y+sy,x+mx-4,y+my,0.9);
    }

    // Separate canopy masses build a broad, layered crown with visible gaps
    // between the branch tiers. Each mass has its own shadow, mid-tone and rim.
    const crowns=[
      {dx:0,dy:-520,w:214,h:122},
      {dx:-138,dy:-480,w:228,h:148},
      {dx:142,dy:-476,w:232,h:150},
      {dx:-246,dy:-416,w:188,h:142},
      {dx:246,dy:-408,w:188,h:142},
      {dx:-82,dy:-424,w:226,h:144},
      {dx:88,dy:-418,w:224,h:142},
      {dx:-174,dy:-350,w:194,h:120},
      {dx:174,dy:-346,w:198,h:122},
      {dx:0,dy:-374,w:250,h:142},
      {dx:-12,dy:-570,w:142,h:84}
    ];
    for(const [index,crown] of crowns.entries()){
      const [base,light]=palette[index%palette.length]!;
      const rowCount=Math.ceil(crown.h/4);
      // Irregular stepped rows create a natural leaf edge instead of repeated ellipses.
      for(let row=0;row<rowCount;row++){
        const localY=-crown.h/2+row*4;
        const normalized=localY/(crown.h/2);
        const silhouette=Math.sqrt(Math.max(0,1-normalized*normalized));
        const notch=((hashCell(index*37+row,seed,11)>>>3)&3)*2;
        const halfWidth=Math.max(4,crown.w*0.5*silhouette-notch);
        const left=snapPixel(x+crown.dx-halfWidth+(row%4===0?2:0));
        const right=snapPixel(x+crown.dx+halfWidth-(row%5===0?2:0));
        const width=Math.max(4,right-left);
        const top=snapPixel(y+crown.dy+localY);
        pixel(graphics,0x1d372e,left+4,top+8,width,6,0.62);
        pixel(graphics,0x244936,left+2,top,width,4,0.98);
        const inset=2+(row%4===0?2:0);
        pixel(graphics,base,left+inset,top,Math.max(4,width-inset*2),4,0.99);
        if(localY<crown.h*0.23){
          const highlightWidth=Math.max(4,snapPixel(halfWidth*1.24));
          pixel(graphics,light,snapPixel(x+crown.dx-halfWidth*0.62),top,highlightWidth,4,0.72);
        }
      }
      for(let tuft=0;tuft<9;tuft++){
        const hash=hashCell(index*19+tuft,seed,7);
        const side=tuft%2===0?-1:1;
        const tx=snapPixel(x+crown.dx+side*(crown.w*0.25+(hash&15)));
        const ty=snapPixel(y+crown.dy-crown.h*0.24+((hash>>>8)&31));
        pixel(graphics,base,tx,ty,8,6,0.98);
        pixel(graphics,light,tx+2,ty-2,4,4,0.88);
      }
    }
    // Place leaf clusters inside canopy masses, never as scattered floating dots.
    for(let leaf=0;leaf<76;leaf++){
      const index=leaf%crowns.length,crown=crowns[index]!;
      const hash=hashCell(leaf,index,seed);
      const localX=-crown.w*0.42+(hash%Math.max(1,Math.floor(crown.w*0.84)));
      const localY=-crown.h*0.34+((hash>>>9)%Math.max(1,Math.floor(crown.h*0.68)));
      if((localX/(crown.w*0.5))**2+(localY/(crown.h*0.5))**2>0.78)continue;
      const lx=snapPixel(x+crown.dx+localX),ly=snapPixel(y+crown.dy+localY);
      const seasonColor=season==='autumn'?(leaf%3===0?0xe7a65a:leaf%3===1?0xc97855:0xa75c43)
        :season==='winter'?(leaf%3===0?0xdce8d9:leaf%3===1?0xa8c8bf:0x789b91)
          :season==='spring'?(leaf%3===0?0xe8b2c1:leaf%3===1?0xc7de95:0x9fc979)
            :(leaf%4===0?0xe5c47a:leaf%4===1?0x9ac76f:leaf%4===2?0x6d9e63:0xb4d38a);
      pixel(graphics,seasonColor,lx,ly,4,4,0.94);
      if(leaf%8===0)pixel(graphics,0xf1d79c,lx+4,ly-2,2,2,0.95);
    }
    // Draping vines and branch moss emphasise the vertical scale.
    for(let vine=0;vine<8;vine++){
      const vx=x-220+vine*62;
      const startY=y-400+(vine%3)*24;
      const endY=startY+38+(vine%4)*21;
      stroke(graphics,0x315c3d,4,vx,startY,vx+(vine%2?12:-10),endY,0.96);
      stroke(graphics,0x79a568,2,vx-2,startY+8,vx+(vine%2?9:-9),endY-4,0.82);
    }
    // An elevated living walkway with tiny cabins and warm hanging lanterns.
    stroke(graphics,0x49372b,12,x-184,y-410,x+178,y-405,0.96);
    stroke(graphics,0xb68a55,4,x-184,y-408,x+178,y-403,0.96);
    for(let plank=0;plank<17;plank++){
      const px=x-166+plank*20;
      stroke(graphics,0x61452f,3,px,y-406,px+5,y-394,0.95);
    }
    for(const [index,cabin] of [{dx:-164,dy:-448},{dx:154,dy:-440}].entries()){
      const cabinX=x+cabin.dx,cabinY=y+cabin.dy;
      const wall=index===0?0xa36c46:0x96704f;
      const roof=index===0?0x5d4534:0x47515d;
      pixel(graphics,0x1a2e29,cabinX-31,cabinY+28,62,7,0.68);
      pixel(graphics,0x4a382e,cabinX-28,cabinY-4,56,34,0.99);
      pixel(graphics,wall,cabinX-25,cabinY-1,50,29,0.99);
      pixel(graphics,0xc18c56,cabinX-25,cabinY-1,4,28,0.98);
      pixel(graphics,0x6b4b36,cabinX-30,cabinY-12,60,10,0.99);
      pixel(graphics,roof,cabinX-34,cabinY-18,68,9,0.99);
      pixel(graphics,0x3a332d,cabinX-28,cabinY-23,56,7,0.98);
      pixel(graphics,0x9b7650,cabinX-22,cabinY-25,44,3,0.98);
      pixel(graphics,0x553d2e,cabinX-8,cabinY+10,16,19,0.99);
      pixel(graphics,0xe7c78a,cabinX-5,cabinY+13,10,16,0.99);
      pixel(graphics,0x3e3430,cabinX-19,cabinY+5,12,11,0.99);
      pixel(graphics,0x8bc2c0,cabinX-17,cabinY+7,8,7,0.99);
      pixel(graphics,0x3e3430,cabinX+7,cabinY+5,12,11,0.99);
      pixel(graphics,0xf0d99b,cabinX+9,cabinY+7,8,7,0.99);
      pixel(graphics,0x4a362a,cabinX-32,cabinY+26,64,5,0.99);
      pixel(graphics,0xc19158,cabinX-29,cabinY+27,58,2,0.98);
      for(let post=0;post<5;post++)pixel(graphics,0x5a4432,cabinX-24+post*12,cabinY+30,3,10,0.96);
      pixel(graphics,0xf3d68e,cabinX-2,cabinY+17,4,4,0.98);
    }
    for(let lantern=0;lantern<7;lantern++){
      const lx=x-150+lantern*50,ly=y-388+(lantern%2)*5;
      stroke(graphics,0x694b31,2,lx,ly-8,lx,ly,0.9);
      oval(graphics,0xe4b65f,lx,ly+4,14,18,0.22);
      pixel(graphics,0xffe2a0,lx-2,ly+2,4,6,0.99);
    }

    // Heartlight hollow in the upper trunk: warm core nested in living bark.
    oval(graphics,0x201f2a,x+8,y-285,94,108,0.34);
    oval(graphics,0x2b2929,x+8,y-286,66,82,0.98);
    oval(graphics,0x9b6b3f,x+8,y-287,42,58,0.98);
    oval(graphics,0xf0c16d,x+8,y-294,24,34,0.98);
    pixel(graphics,0xffebba,x+2,y-302,12,12,0.98);
    stroke(graphics,0x322923,6,x-34,y-240,x-23,y-326,0.96);
    stroke(graphics,0x322923,6,x+48,y-246,x+40,y-327,0.96);

    // The base opens into a natural root arch, sanctuary stair and two falls.
    oval(graphics,0x182d2a,x+2,y-12,88,104,0.98);
    oval(graphics,0x4b392d,x+2,y-18,60,78,0.98);
    oval(graphics,0x9b7bff,x+2,y-20,28,42,0.16);
    pixel(graphics,0xf0cf85,x-9,y-30,18,31,0.99);
    pixel(graphics,0x483b31,x-29,y+18,58,8,0.98);
    for(let step=0;step<6;step++){
      const width=58-step*7;
      pixel(graphics,0x7c8977,x-width/2,y+28+step*7,width,4,0.96);
      pixel(graphics,0xc1b894,x-width/2,y+28+step*7,width,2,0.86);
    }
    for(const side of [-1,1] as const){
      const fallX=x+side*220;
      stroke(graphics,0x2d7284,8,fallX,y-2,fallX+side*6,y+65,0.9);
      stroke(graphics,0x79c6c3,3,fallX+side*5,y+4,fallX+side*8,y+58,0.92);
      oval(graphics,0x4e9ca3,fallX+side*8,y+69,54,18,0.56);
      pixel(graphics,0xd0eee0,fallX+side*9,y+64,14,3,0.86);
    }
    // Moss, flowers and crystal pin-lights cling to the oldest roots.
    for(let tuft=0;tuft<26;tuft++){
      const side=tuft%2===0?-1:1;
      const tx=snapPixel(x+side*(32+(tuft*17)%210));
      const ty=snapPixel(y+22+(tuft%5)*9);
      pixel(graphics,tuft%3===0?0x9bc879:tuft%3===1?0x557f4e:0x739e5c,tx,ty,8,4,0.95);
      if(tuft%4===0)pixel(graphics,0xe3b7a7,tx+2,ty-4,4,4,0.96);
    }
    pixel(graphics,0x9b7bff,x-7,y-90,14,18,0.88);
    pixel(graphics,0xdcc9ff,x-3,y-88,6,10,0.98);
    return;
  }
  if(type==='songbird'||type==='butterfly'||type==='rabbit'||type==='squirrel'||type==='pond-fish'||type==='bird-nest'||type==='firefly-cluster'||type==='fox'||type==='owl'||type==='hedgehog'||type==='cat'||type==='duck'||type==='dragonfly'){
    // Wildlife uses the same stepped 2px silhouette grammar as the trees,
    // paths and buildings. No smoothed ellipses or vector strokes are used.
    if(type==='songbird'){
      pixel(graphics,0x294c4b,x-10,y-1,20,12,0.98);
      pixel(graphics,0x4d8e9a,x-8,y-7,16,12,0.99);
      pixel(graphics,0x80bac0,x-4,y-11,10,8,0.99);
      pixel(graphics,0x2f6570,x-4,y+1,10,6,0.98);
      pixel(graphics,0x8dc9c9,x-1,y-5,8,4,0.98);
      pixel(graphics,0x29343a,x+3,y-7,3,3,1);
      pixel(graphics,0xe6b56c,x+8,y-4,8,4,1);
      pixel(graphics,0x3c6870,x-15,y-3,6,8,0.98);
      pixel(graphics,0x6b5540,x-6,y+10,3,7,0.96);
      pixel(graphics,0x6b5540,x+3,y+10,3,7,0.96);
      pixel(graphics,0xe0c58d,x-8,y+16,6,2,0.92);
      pixel(graphics,0xe0c58d,x+1,y+16,6,2,0.92);
    }else if(type==='butterfly'){
      pixel(graphics,0x9b5577,x-18,y-11,10,10,0.98);
      pixel(graphics,0xd88eaa,x-16,y-15,12,12,0.98);
      pixel(graphics,0xf0c0cf,x-12,y-11,6,6,0.98);
      pixel(graphics,0x8d68a9,x+8,y-11,10,10,0.98);
      pixel(graphics,0x9b7bff,x+8,y-15,12,12,0.98);
      pixel(graphics,0xc8b7f1,x+12,y-11,6,6,0.98);
      pixel(graphics,0xe9b45f,x-14,y-1,8,8,0.98);
      pixel(graphics,0x55c8e8,x+8,y-1,8,8,0.98);
      pixel(graphics,0x493c3a,x-2,y-7,4,16,0.98);
      pixel(graphics,0xffe6b4,x-8,y-5,4,4,0.98);
      pixel(graphics,0xffe6b4,x+4,y-5,4,4,0.98);
      pixel(graphics,0x493c3a,x-4,y-13,2,6,0.9);
      pixel(graphics,0x493c3a,x+2,y-13,2,6,0.9);
    }else if(type==='rabbit'){
      pixel(graphics,0x344638,x-17,y+12,34,6,0.2);
      pixel(graphics,0xd2c8b7,x-9,y-7,20,20,0.99);
      pixel(graphics,0xe5dfd0,x-7,y-9,18,18,1);
      pixel(graphics,0xe5dfd0,x+5,y-15,6,16,1);
      pixel(graphics,0xe5dfd0,x-7,y-17,6,18,1);
      pixel(graphics,0x9f7180,x-5,y-15,2,12,0.96);
      pixel(graphics,0x9f7180,x+7,y-13,2,10,0.96);
      pixel(graphics,0xf2e9d8,x-13,y-1,8,8,0.98);
      pixel(graphics,0x473a3b,x+7,y-3,3,3,1);
      pixel(graphics,0xd88eaa,x+11,y+1,3,3,1);
      pixel(graphics,0xe5dfd0,x-13,y+10,8,5,1);
      pixel(graphics,0xe5dfd0,x+5,y+10,8,5,1);
    }else if(type==='squirrel'){
      pixel(graphics,0x344638,x-17,y+13,34,6,0.2);
      // Curled tail is built as stepped blocks so it reads at low zoom.
      pixel(graphics,0x76503a,x-17,y-14,10,18,0.98);
      pixel(graphics,0xa86d45,x-15,y-22,12,12,0.99);
      pixel(graphics,0xc58b59,x-11,y-18,8,8,0.98);
      pixel(graphics,0xa86d45,x-9,y-11,12,10,0.98);
      pixel(graphics,0xa86d45,x-3,y-3,16,18,0.99);
      pixel(graphics,0xc58b59,x+1,y-7,10,12,0.98);
      pixel(graphics,0xa86d45,x+7,y-17,12,12,0.99);
      pixel(graphics,0x76503a,x+7,y-19,4,4,0.98);
      pixel(graphics,0x76503a,x+15,y-17,4,4,0.98);
      pixel(graphics,0x49352d,x+11,y-11,3,3,1);
      pixel(graphics,0xd8b66b,x+16,y-4,6,4,0.98);
      pixel(graphics,0xead19a,x-1,y+13,8,4,0.98);
    }else if(type==='pond-fish'){
      pixel(graphics,0x2c7180,x-23,y+9,46,5,0.2);
      pixel(graphics,0xd18a46,x-10,y-3,22,12,0.99);
      pixel(graphics,0xe5a45e,x-7,y-7,18,16,0.99);
      pixel(graphics,0xf4d49a,x-3,y-5,8,6,1);
      pixel(graphics,0xc97961,x+8,y-3,6,6,0.98);
      pixel(graphics,0xe5a45e,x-18,y-5,10,14,0.99);
      pixel(graphics,0xb87343,x-22,y-1,6,8,0.98);
      pixel(graphics,0x283b43,x+8,y-3,3,3,1);
      pixel(graphics,0xf5e0b5,x+1,y+3,6,2,0.96);
      pixel(graphics,0xf5d28a,x-2,y-9,7,3,0.9);
    }else if(type==='fox'){
      pixel(graphics,0x344638,x-19,y+13,38,5,0.20);
      pixel(graphics,0x8f4f35,x-20,y-10,12,16,0.98);
      pixel(graphics,0xc4774b,x-16,y-14,14,14,0.99);
      pixel(graphics,0xb86b42,x-7,y-7,22,17,0.99);
      pixel(graphics,0xe5b48b,x-2,y-2,10,10,0.99);
      pixel(graphics,0xc4774b,x+7,y-14,16,14,0.99);
      pixel(graphics,0x9d593b,x+9,y-20,6,10,0.99);
      pixel(graphics,0x9d593b,x+19,y-18,6,8,0.99);
      pixel(graphics,0x493b35,x+13,y-8,3,3,1);
      pixel(graphics,0xf0d7b4,x+18,y-3,8,6,1);
      pixel(graphics,0x49352d,x+24,y-1,4,3,1);
      pixel(graphics,0x6c4534,x-12,y+8,6,7,0.99);
      pixel(graphics,0x6c4534,x+3,y+8,6,7,0.99);
      pixel(graphics,0x6c4534,x+17,y+7,6,8,0.99);
    }else if(type==='owl'){
      pixel(graphics,0x344638,x-16,y+13,32,4,0.18);
      pixel(graphics,0x674633,x-13,y-11,26,28,0.99);
      pixel(graphics,0x926645,x-15,y-18,30,22,0.99);
      pixel(graphics,0x80553b,x-16,y-22,8,10,0.99);
      pixel(graphics,0x80553b,x+8,y-22,8,10,0.99);
      pixel(graphics,0xdac9a6,x-10,y-12,20,18,0.99);
      pixel(graphics,0xf0dfba,x-9,y-10,8,9,0.99);
      pixel(graphics,0xf0dfba,x+1,y-10,8,9,0.99);
      pixel(graphics,0x403631,x-6,y-7,4,4,1);
      pixel(graphics,0x403631,x+3,y-7,4,4,1);
      pixel(graphics,0xe8b86d,x-2,y-1,6,6,1);
      pixel(graphics,0x5c4031,x-10,y+9,7,6,0.99);
      pixel(graphics,0x5c4031,x+3,y+9,7,6,0.99);
    }else if(type==='hedgehog'){
      pixel(graphics,0x344638,x-18,y+10,36,6,0.18);
      pixel(graphics,0x6c4937,x-15,y-7,30,18,0.99);
      pixel(graphics,0x8e6347,x-12,y-13,23,15,0.99);
      for(let spine=0;spine<7;spine++)pixel(graphics,spine%2===0?0x4b382e:0xb17b50,x-13+spine*4,y-17+(spine%3)*2,4,10,0.99);
      pixel(graphics,0xdcc8a7,x+5,y-2,13,11,0.99);
      pixel(graphics,0xefddc0,x+12,y+1,8,6,0.99);
      pixel(graphics,0x3d3430,x+17,y+1,3,3,1);
      pixel(graphics,0x3d3430,x+9,y-4,3,3,1);
      pixel(graphics,0x5b4030,x-9,y+8,6,7,0.99);
      pixel(graphics,0x5b4030,x+4,y+8,6,7,0.99);
    }else if(type==='cat'){
      pixel(graphics,0x344638,x-18,y+13,36,5,0.18);
      pixel(graphics,0x716f78,x-15,y-5,26,18,0.99);
      pixel(graphics,0x96949b,x-13,y-9,24,16,0.99);
      pixel(graphics,0x96949b,x+5,y-17,16,17,0.99);
      pixel(graphics,0x716f78,x+6,y-21,6,9,0.99);
      pixel(graphics,0x716f78,x+16,y-21,6,9,0.99);
      pixel(graphics,0xd99caf,x+8,y-17,3,5,0.98);
      pixel(graphics,0xd99caf,x+18,y-17,3,5,0.98);
      pixel(graphics,0x493e3e,x+10,y-10,3,3,1);
      pixel(graphics,0x493e3e,x+19,y-10,3,3,1);
      pixel(graphics,0xe4cdb6,x+13,y-5,7,5,0.99);
      pixel(graphics,0x8d8a92,x-20,y-8,8,6,0.99);
      pixel(graphics,0x8d8a92,x-24,y-13,6,8,0.99);
      pixel(graphics,0x77727b,x-9,y+8,7,7,0.99);
      pixel(graphics,0x77727b,x+6,y+8,7,7,0.99);
    }else if(type==='duck'){
      pixel(graphics,0x344638,x-16,y+12,32,5,0.16);
      pixel(graphics,0xe3b85d,x-13,y-4,26,18,0.99);
      pixel(graphics,0xf0d485,x-10,y-10,19,15,0.99);
      pixel(graphics,0xf2e7c9,x-2,y+2,13,9,0.99);
      pixel(graphics,0xd8a84e,x+2,y-16,15,14,0.99);
      pixel(graphics,0xe3b85d,x+6,y-19,10,10,0.99);
      pixel(graphics,0x413b35,x+12,y-12,3,3,1);
      pixel(graphics,0xe58a48,x+17,y-8,9,4,1);
      pixel(graphics,0xb57b46,x-8,y+11,4,6,0.99);
      pixel(graphics,0xb57b46,x+6,y+11,4,6,0.99);
      pixel(graphics,0xe8cb84,x-15,y+2,7,6,0.99);
    }else if(type==='dragonfly'){
      pixel(graphics,0x344638,x-11,y+12,22,3,0.14);
      pixel(graphics,0x8acfd0,x-20,y-13,16,8,0.84);
      pixel(graphics,0xc1e8dc,x-18,y-17,14,7,0.88);
      pixel(graphics,0x8acfd0,x+4,y-13,16,8,0.84);
      pixel(graphics,0xc1e8dc,x+4,y-17,14,7,0.88);
      pixel(graphics,0x356f78,x-2,y-10,4,24,0.99);
      pixel(graphics,0x4ba0a2,x-4,y-7,8,8,0.99);
      pixel(graphics,0x8bd7ca,x-2,y+1,4,7,0.99);
      pixel(graphics,0x6bb7b2,x-2,y+8,4,6,0.99);
      pixel(graphics,0x243d47,x-3,y-14,6,6,1);
      pixel(graphics,0x9b7bff,x-7,y-18,2,6,0.9);
      pixel(graphics,0x9b7bff,x+5,y-18,2,6,0.9);
    }else if(type==='bird-nest'){
      pixel(graphics,0x4e3829,x-19,y-1,38,12,0.98);
      pixel(graphics,0x694a35,x-17,y-5,34,14,0.99);
      for(let twig=0;twig<9;twig++){
        const tx=x-18+twig*4;
        pixel(graphics,twig%2?0xb58a59:0x79563a,tx,y-7+(twig%3)*2,6,2,0.98);
        pixel(graphics,0x9a7047,tx-2,y+5+(twig%2)*2,6,2,0.96);
      }
      pixel(graphics,0xd8b66b,x-8,y-11,8,8,0.99);
      pixel(graphics,0xe5d8bb,x+4,y-11,8,8,0.99);
      pixel(graphics,0x92744e,x-6,y-9,4,2,0.95);
      pixel(graphics,0xc8b897,x+6,y-9,4,2,0.95);
    }else{
      for(let glow=0;glow<7;glow++){
        const gx=x-20+glow*6,gy=y-10+(glow%3)*5;
        pixel(graphics,0x9b7bff,gx-2,gy-2,6,6,0.12);
        pixel(graphics,glow%2?0xf3e7a5:0x9fe5cf,gx,gy,2,2,0.98);
        if(glow%2===0)pixel(graphics,0xb7e7d2,gx+2,gy-2,2,2,0.9);
      }
    }
    return;
  }
  if(type==='tree'){
    drawWorldDecoration(graphics,'tree',x,y,identity,atmosphere);
    return;
  }

  // Ecosystem and four-season festival props. Visual-only: no collision or save data.
  if (type === 'fern') {
    oval(graphics,0x344d3b,x,y+9,34,9,0.2);
    for(let frond=0;frond<7;frond++){
      const side=frond%2===0?-1:1, height=18+((seed>>>(frond*2))&3)*4, baseX=x+(frond-3)*4;
      stroke(graphics,0x426d49,3,baseX,y+9,baseX+side*5,y-height,0.96);
      for(let pair=0;pair<3;pair++){
        const py=y+5-pair*5;
        pixel(graphics,pair%2?0x77a95f:0x5c9254,baseX+side*(pair*3+3),py,8,4,0.96);
        pixel(graphics,0xa9c779,baseX+side*(pair*3+4),py,4,2,0.9);
      }
    }
    pixel(graphics,0xc2d9a0,x-2,y-18,4,2,0.9);
    return;
  }
  if (type === 'mushroom-cluster') {
    oval(graphics,0x33483b,x,y+8,38,10,0.22);
    for(let cap=0;cap<5;cap++){
      const mx=x-13+cap*7,my=y-4-(cap%2)*5;
      pixel(graphics,0xeee5c8,mx+2,my+4,4,9,0.98);
      pixel(graphics,cap%2?0xe1d8b8:0xc9c4a7,mx+2,my+6,4,5,0.98);
      pixel(graphics,cap%2?0xc77b72:0x9b7bff,mx,my,8,5,0.98);
      pixel(graphics,0xf1d6b4,mx+2,my,2,2,0.98);
    }
    pixel(graphics,0x7fa56a,x-18,y+3,6,3,0.92);
    pixel(graphics,0x7fa56a,x+13,y+4,6,3,0.92);
    return;
  }
  if (type === 'flower-arch') {
    oval(graphics,0x344638,x,y+13,62,12,0.2);
    pixel(graphics,0x5b4030,x-29,y-26,6,42);
    pixel(graphics,0xb98754,x-27,y-24,2,38);
    pixel(graphics,0x5b4030,x+23,y-26,6,42);
    pixel(graphics,0xb98754,x+25,y-24,2,38);
    for(let step=0;step<9;step++){
      const sx=x-24+step*6,sy=y-31+Math.abs(4-step)*3;
      pixel(graphics,0x477b49,sx,sy,8,5,0.98);
      pixel(graphics,step%3===0?0xe9b45f:step%3===1?0xd88eaa:0x9f85c0,sx+2,sy-4,4,4,0.98);
      pixel(graphics,0xffe6ac,sx+2,sy-4,2,2,1);
    }
    pixel(graphics,0x8b6544,x-31,y+11,10,4);
    pixel(graphics,0x8b6544,x+21,y+11,10,4);
    return;
  }
  if (type === 'festival-bunting') {
    oval(graphics,0x344638,x,y+10,48,8,0.18);
    stroke(graphics,0x6b513e,3,x-24,y-21,x+24,y-21,0.96);
    for(let flag=0;flag<7;flag++){
      const fx=x-21+flag*7,fy=y-19+(flag%2)*2;
      pixel(graphics,[0xd88eaa,0xe9b45f,0x9b7bff,0x55a7b7][flag%4]!,fx,fy,6,7,0.98);
      pixel(graphics,0xf3e5bd,fx+2,fy+2,2,2,0.96);
    }
    return;
  }
  if (type === 'pumpkin-crate' || type === 'harvest-crate') {
    oval(graphics,0x344638,x,y+12,42,9,0.2);
    rounded(graphics,0x573d2d,x-19,y-4,38,19,2);
    rounded(graphics,0x9a6b43,x-17,y-3,34,15,2);
    for(let slat=0;slat<4;slat++)pixel(graphics,0x6e4933,x-13+slat*9,y-2,3,13,0.9);
    pixel(graphics,0xc08a54,x-18,y-4,36,3,0.96);
    if(type==='pumpkin-crate'){
      for(let fruit=0;fruit<3;fruit++){
        const fx=x-12+fruit*12;
        oval(graphics,0xb96e36,fx,y-11,12,10,0.98);
        pixel(graphics,0xe7a34c,fx-2,y-11,4,6,0.96);
        pixel(graphics,0x557346,fx+1,y-17,3,5,0.98);
      }
    }else{
      for(let sack=0;sack<3;sack++){
        const sx=x-13+sack*12;
        rounded(graphics,sack===1?0xd8b86d:0x8d9d63,sx,y-12,10,9,3);
        pixel(graphics,0xf1d8a0,sx+2,y-10,5,2,0.9);
      }
    }
    return;
  }
  if (type === 'snowman') {
    oval(graphics,0x344638,x,y+12,30,8,0.2);
    oval(graphics,0xb9c9c8,x,y+1,22,20,0.98);
    oval(graphics,0xe7eee5,x,y-11,16,15,0.99);
    pixel(graphics,0x4a4039,x-5,y-14,4,3);
    pixel(graphics,0x4a4039,x+3,y-14,4,3);
    pixel(graphics,0xe6a15e,x+2,y-10,6,3,0.98);
    pixel(graphics,0x8b5261,x-8,y-5,16,3,0.98);
    pixel(graphics,0x9b7bff,x-10,y-18,20,4,0.98);
    pixel(graphics,0x9b7bff,x-5,y-24,10,7,0.98);
    pixel(graphics,0x4d7048,x+7,y+2,4,2,0.98);
    return;
  }
  if (type === 'star-map-table') {
    oval(graphics,0x344638,x,y+13,48,10,0.2);
    rounded(graphics,0x4e3d36,x-22,y-5,44,10,3);
    rounded(graphics,0x9a714e,x-20,y-8,40,9,3);
    pixel(graphics,0x26334c,x-16,y-7,32,6,0.98);
    for(let star=0;star<9;star++){
      const sx=x-13+(star*11)%27,sy=y-6+((seed>>>(star%8))&1)*3;
      pixel(graphics,star%3===0?0xffdf92:0x9b7bff,sx,sy,2,2,0.98);
    }
    stroke(graphics,0xd8b454,2,x-12,y-9,x+12,y-9,0.92);
    pixel(graphics,0x55c8e8,x-2,y-11,4,3,0.98);
    return;
  }

  if (type === 'herb-patch' || type === 'wildflower-island' || type === 'clover-patch' || type === 'berry-bush') {
    oval(graphics,0x344638,x,y+10,42,10,0.2);
    for(let sprig=0;sprig<7;sprig++){
      const sx=x-17+sprig*5,sy=y+4-(sprig%3)*4;
      stroke(graphics,0x477b49,2,sx,sy+7,sx+(sprig%2?3:-3),sy-7,0.94);
      const leaf=type==='clover-patch'?0x79a95f:type==='berry-bush'?0x4d7547:0x72a45b;
      pixel(graphics,leaf,sx-4,sy-4,6,4,0.96);
      pixel(graphics,leaf,sx+1,sy-7,6,4,0.96);
      if(type==='wildflower-island'){
        pixel(graphics,sprig%2?0xd88eaa:0xe9b45f,sx-1,sy-11,4,4,0.98);
        pixel(graphics,0xffe6b4,sx,sy-10,2,2,1);
      }else if(type==='berry-bush'&&sprig%2===0){
        pixel(graphics,0xc76e82,sx,sy-2,4,4,0.98);
        pixel(graphics,0xe7a0a4,sx,sy-2,2,2,0.9);
      }else if(type==='clover-patch'){
        pixel(graphics,0x9acb72,sx-2,sy-8,4,4,0.98);
      }
    }
    return;
  }
  if (type === 'cattails') {
    oval(graphics,0x344638,x,y+10,36,9,0.2);
    for(let stem=0;stem<6;stem++){
      const sx=x-14+stem*6,top=y-24-(stem%3)*5;
      stroke(graphics,0x47794b,3,sx,y+5,sx+(stem%2?2:-2),top+8,0.96);
      pixel(graphics,0x72543a,sx-2,top,4,12,0.98);
      pixel(graphics,0xb58a59,sx-2,top,2,3,0.96);
      pixel(graphics,0x8ab16a,sx+(stem%2?2:-4),top+11,5,3,0.92);
    }
    return;
  }
  if (type === 'fallen-log') {
    oval(graphics,0x344638,x,y+10,52,10,0.2);
    rounded(graphics,0x64452f,x-25,y-7,50,16,6);
    pixel(graphics,0x9b7049,x-22,y-5,42,4,0.96);
    pixel(graphics,0x49382f,x+17,y-6,8,13,0.98);
    oval(graphics,0xc39a68,x+20,y-1,8,9,0.98);
    oval(graphics,0x795438,x+20,y-1,4,5,0.98);
    pixel(graphics,0x688a52,x-8,y-10,12,4,0.9);
    pixel(graphics,0x87a85f,x+2,y-9,8,3,0.9);
    return;
  }
  if (type === 'mossy-stone') {
    oval(graphics,0x344638,x,y+10,44,10,0.2);
    oval(graphics,0x4e5a50,x,y,34,23,0.98);
    pixel(graphics,0x89958a,x-12,y-7,14,5,0.96);
    pixel(graphics,0x667d63,x+2,y-9,12,4,0.98);
    pixel(graphics,0xa4bc7a,x-9,y-11,8,3,0.94);
    pixel(graphics,0x3e6a4a,x+10,y-3,9,5,0.96);
    return;
  }
  if (type === 'lily-pad') {
    oval(graphics,0x2c7180,x,y+5,48,18,0.25);
    for(let pad=0;pad<4;pad++){
      const px=x-15+(pad%2)*20,py=y-5+Math.floor(pad/2)*9;
      oval(graphics,pad%2?0x4f995f:0x70a969,px,py,18,9,0.98);
      pixel(graphics,0xa8ca78,px-4,py-2,6,2,0.92);
      pixel(graphics,0x2c7180,px+3,py-4,4,5,0.98);
    }
    pixel(graphics,0xe9b45f,x+5,y-10,4,4,0.98);
    pixel(graphics,0xffe6b4,x+6,y-10,2,2,1);
    return;
  }

  if (type === 'astral-orrery') {
    const core = (seed & 1) === 0 ? 0x9b7bff : 0x65adb4;
    oval(graphics, 0x262431, x + 2, y + 36, 96, 24, 0.36);
    rounded(graphics, 0x344765, x - 37, y + 17, 74, 22, 4);
    rounded(graphics, 0x56799c, x - 33, y + 12, 66, 10, 2);
    pixel(graphics, 0xd8b454, x - 28, y + 16, 10, 2);
    pixel(graphics, 0xd8b454, x + 18, y + 16, 10, 2);
    rounded(graphics, 0x65518d, x - 5, y - 7, 10, 28, 2);
    rounded(graphics, 0x344765, x - 12, y + 2, 24, 10, 2);
    // Larger stepped orbital ellipse: one readable ASTRIX landmark at normal zoom.
    stroke(graphics, 0xd8b454, 4, x - 34, y - 16, x - 27, y - 39, 0.98);
    stroke(graphics, 0xd8b454, 4, x - 27, y - 39, x - 10, y - 53, 0.98);
    stroke(graphics, 0xd8b454, 4, x - 10, y - 53, x + 10, y - 54, 0.98);
    stroke(graphics, 0xd8b454, 4, x + 10, y - 54, x + 29, y - 40, 0.98);
    stroke(graphics, 0xd8b454, 4, x + 29, y - 40, x + 35, y - 15, 0.98);
    stroke(graphics, 0x82b3bd, 3, x - 25, y - 34, x + 25, y - 43, 0.92);
    stroke(graphics, 0x82b3bd, 3, x - 19, y - 7, x + 22, y - 48, 0.9);
    stroke(graphics, 0x65518d, 3, x - 24, y - 25, x + 24, y - 22, 0.96);
    pixel(graphics, 0x46313b, x - 10, y - 39, 20, 22);
    pixel(graphics, 0x65518d, x - 13, y - 35, 26, 25);
    pixel(graphics, core, x - 9, y - 29, 18, 18);
    pixel(graphics, 0xf0ebd8, x - 3, y - 27, 6, 9, 0.98);
    pixel(graphics, 0xd8b454, x - 3, y - 61, 6, 6);
    pixel(graphics, 0x82b3bd, x - 39, y - 31, 6, 6);
    pixel(graphics, 0x9b7bff, x + 37, y - 22, 6, 6);
    pixel(graphics, 0xf0ebd8, x - 3, y - 70, 6, 6);
    return;
  }

  if (type === 'astral-crystal') {
    const core = (seed & 1) === 0 ? 0x9b7bff : 0x65adb4;
    const facet = (seed & 1) === 0 ? 0x82b3bd : 0xd8b454;
    oval(graphics, 0x262431, x + 2, y + 17, 48, 16, 0.34);
    oval(graphics, 0x65518d, x, y - 12, 44, 54, 0.12);
    rounded(graphics, 0x344765, x - 18, y + 5, 36, 14, 4);
    rounded(graphics, 0x56799c, x - 16, y + 3, 32, 8, 3);
    pixel(graphics, 0x46313b, x - 4, y - 42, 8, 8);
    pixel(graphics, 0x65518d, x - 8, y - 34, 16, 8);
    pixel(graphics, 0x65518d, x - 12, y - 26, 24, 10);
    pixel(graphics, 0x9b7bff, x - 10, y - 16, 20, 10);
    pixel(graphics, core, x - 7, y - 6, 14, 9);
    pixel(graphics, 0x46313b, x - 16, y - 23, 6, 17);
    pixel(graphics, 0x65518d, x - 18, y - 18, 7, 12);
    pixel(graphics, 0x46313b, x + 11, y - 29, 7, 20);
    pixel(graphics, core, x + 12, y - 25, 5, 12);
    pixel(graphics, facet, x - 2, y - 33, 4, 25);
    pixel(graphics, 0xf0ebd8, x - 1, y - 29, 2, 7, 0.94);
    pixel(graphics, 0xd8b454, x - 2, y - 47, 4, 4);
    stroke(graphics, 0x82b3bd, 2, x + 17, y - 27, x + 21, y - 33, 0.92);
    stroke(graphics, 0x9b7bff, 2, x - 24, y - 8, x - 20, y - 14, 0.9);
    return;
  }

  if (type === 'star-lantern') {
    const glow = (seed & 1) === 0 ? 0x9b7bff : 0x65adb4;
    oval(graphics, 0x262431, x + 1, y + 13, 32, 10, 0.3);
    oval(graphics, glow, x, y - 23, 42, 42, 0.12);
    rounded(graphics, 0x344765, x - 8, y + 3, 16, 12, 3);
    rounded(graphics, 0xd8b454, x - 5, y, 10, 3, 1);
    rounded(graphics, 0x65518d, x - 3, y - 12, 6, 15, 2);
    stroke(graphics, 0xd8b454, 2, x - 12, y - 22, x + 12, y - 22, 0.92);
    stroke(graphics, 0xd8b454, 2, x - 11, y - 22, x - 4, y - 31, 0.92);
    stroke(graphics, 0xd8b454, 2, x + 11, y - 22, x + 4, y - 31, 0.92);
    oval(graphics, 0x65518d, x, y - 20, 18, 18, 0.98);
    oval(graphics, glow, x - 1, y - 22, 12, 14, 0.98);
    oval(graphics, 0xf0ebd8, x - 4, y - 22, 4, 4, 0.96);
    pixel(graphics, 0xd8b454, x + 8, y - 34, 4, 4);
    pixel(graphics, 0x82b3bd, x - 17, y - 12, 4, 4);
    stroke(graphics, 0x9b7bff, 2, x + 15, y - 7, x + 19, y - 11, 0.92);
    return;
  }

  if (type === 'lamp') {
    oval(graphics, 0x344638, x + 1, y + 11, 25, 8, 0.2);
    oval(graphics, 0xffd98f, x, y - 16, 28, 26, 0.1);
    rounded(graphics, 0x3e4d4d, x - 2, y - 8, 4, 24, 2);
    rounded(graphics, 0x8b9a87, x - 1, y - 7, 2, 19, 1);
    rounded(graphics, 0x4b4a4b, x - 8, y - 19, 16, 12, 4);
    rounded(graphics, 0xb49b69, x - 6, y - 17, 12, 8, 3);
    oval(graphics, 0xffe6a8, x - 3, y - 15, 7, 6, 0.96);
    oval(graphics, 0xfff4d3, x - 1, y - 15, 3, 3, 0.96);
    rounded(graphics, 0x6b624f, x - 6, y - 21, 12, 3, 2);
    stroke(graphics, 0xd6c18e, 1, x - 7, y - 8, x + 7, y - 8, 0.8);
    return;
  }

  if (type === 'bench') {
    oval(graphics, 0x344638, x + 1, y + 9, 36, 9, 0.2);
    rounded(graphics, 0x654536, x - 15, y - 8, 30, 7, 3);
    rounded(graphics, 0xb07a4c, x - 14, y - 10, 28, 6, 3);
    rounded(graphics, 0x875b3e, x - 12, y - 2, 24, 7, 2);
    for (const legX of [-11, 8]) rounded(graphics, 0x684b39, x + legX, y + 2, 4, 10, 2);
    stroke(graphics, 0xd7aa72, 1.3, x - 11, y - 9, x + 10, y - 9, 0.8);
    stroke(graphics, 0x6f4b35, 1, x - 8, y - 5, x + 8, y - 5, 0.7);
    return;
  }

  if (type === 'fountain') {
    oval(graphics, 0x344638, x + 2, y + 16, 56, 16, 0.24);
    oval(graphics, 0x65726e, x, y + 3, 50, 31);
    oval(graphics, 0xb9c0a8, x, y, 47, 27);
    oval(graphics, 0x4e8292, x, y + 1, 38, 19);
    oval(graphics, 0x76b7b9, x - 2, y - 1, 28, 12, 0.92);
    oval(graphics, 0xd3eee0, x - 9, y - 3, 11, 3, 0.88);
    rounded(graphics, 0x86928a, x - 4, y - 17, 8, 17, 3);
    oval(graphics, 0xb5c2ac, x, y - 17, 12, 6);
    oval(graphics, 0x78c5cb, x + 1, y - 22, 5, 12, 0.8);
    oval(graphics, 0xe4f4df, x + 1, y - 25, 3, 4, 0.92);
    oval(graphics, 0xf3dfa0, x + 14, y - 5, 4, 4, 0.95);
    return;
  }

  if (type === 'market-stall') {
    const awning = (seed & 1) === 0 ? 0xc77b72 : 0x6b9299;
    // Wider stepped silhouette makes the market stall read at normal game zoom.
    oval(graphics, 0x344638, x + 1, y + 13, 58, 12, 0.22);
    rounded(graphics, 0x5d4335, x - 23, y - 5, 46, 22, 3);
    rounded(graphics, 0x9a714e, x - 21, y - 4, 42, 16, 3);
    rounded(graphics, 0x4d3d36, x - 27, y - 20, 54, 10, 3);
    rounded(graphics, awning, x - 24, y - 19, 48, 11, 3);
    for (let stripe = 0; stripe < 4; stripe += 1) {
      const sx = x - 21 + stripe * 12;
      rounded(graphics, stripe % 2 ? 0xe9d6b7 : 0xf3e2c1, sx, y - 17, 9, 9, 2, 0.96);
    }
    for (const postX of [-23, 20]) rounded(graphics, 0x6a4c38, x + postX, y - 11, 4, 25, 1);
    rounded(graphics, 0x5b5548, x - 18, y + 1, 36, 5, 1);
    oval(graphics, 0xd88f68, x - 13, y - 1, 9, 7, 0.98);
    oval(graphics, 0x84a95b, x - 1, y - 2, 9, 7, 0.98);
    oval(graphics, 0xe7c56f, x + 12, y - 1, 8, 6, 0.98);
    stroke(graphics, 0xf6e4bd, 2, x - 18, y - 5, x + 18, y - 5, 0.9);
    // A stitched scallop valance, hanging price plaque and shaded produce bins
    // give each stall a little hand-built identity without readable lettering.
    for(let fringe=0;fringe<6;fringe++){
      const fx=x-22+fringe*8;
      pixel(graphics,0x563c34,fx,y-7,4,4,0.88);
      pixel(graphics,fringe%2===0?0xe8d7b7:awning,fx+2,y-5,4,2,0.96);
    }
    rounded(graphics,0x503c34,x+20,y-7,10,10,1);
    rounded(graphics,0xe4c38e,x+22,y-5,6,6,1);
    pixel(graphics,0x9b7bff,x+24,y-3,2,2,0.92);
    pixel(graphics,0x49372f,x-18,y+7,12,3,0.86);
    pixel(graphics,0xb47c4e,x-16,y+5,8,3,0.96);
    pixel(graphics,0x4c6f47,x-2,y+6,8,4,0.92);
    pixel(graphics,0xd8ad58,x+2,y+5,4,2,0.94);
    return;
  }

  if (type === 'cafe-table') {
    oval(graphics,0x344638,x+1,y+15,56,14,0.22);
    rounded(graphics,0x6a4934,x-4,y-1,8,17,2);
    rounded(graphics,0x9b714a,x-24,y-8,48,8,3);
    rounded(graphics,0xc49665,x-22,y-11,44,6,2);
    stroke(graphics,0xe2bd86,1,x-18,y-9,x+18,y-9,0.75);
    for(const stoolX of [-28,24]){
      oval(graphics,0x344638,x+stoolX,y+9,18,7,0.18);
      rounded(graphics,0x725039,x+stoolX-7,y+1,14,5,2);
      rounded(graphics,0x503e32,x+stoolX-5,y+5,3,9,1);
      rounded(graphics,0x503e32,x+stoolX+3,y+5,3,9,1);
    }
    oval(graphics,0x8f6c4b,x+3,y-14,8,5,0.95);
    oval(graphics,0xe5d9bf,x+3,y-15,6,4,0.95);
    // A tiny tea service and pastry plate make the café tables feel occupied.
    pixel(graphics,0x4b6671,x-14,y-12,6,4,0.94);
    pixel(graphics,0xe8dfc7,x-12,y-14,4,2,0.98);
    pixel(graphics,0xb77b52,x+12,y-13,4,4,0.94);
    pixel(graphics,0xffd98f,x+14,y-15,2,2,0.96);
    return;
  }

  if (type === 'notice-board') {
    oval(graphics,0x344638,x+1,y+11,36,10,0.2);
    rounded(graphics,0x533d32,x-19,y-31,38,38,2);
    rounded(graphics,0x986c48,x-16,y-28,32,31,2);
    rounded(graphics,0xe7d7b1,x-13,y-25,26,25,1);
    pixel(graphics,0x76523b,x-10,y-19,20,2);
    pixel(graphics,0xb78754,x-9,y-13,18,2);
    pixel(graphics,0xb78754,x-9,y-7,14,2);
    rounded(graphics,0x5a4335,x-14,y+5,4,16,1);
    rounded(graphics,0x5a4335,x+10,y+5,4,16,1);
    pixel(graphics,0xd4b078,x-20,y-34,40,4);
    return;
  }

  if (type === 'flower-cart') {
    oval(graphics,0x344638,x+2,y+13,58,12,0.22);
    rounded(graphics,0x614633,x-24,y-7,46,20,3);
    rounded(graphics,0xa8784c,x-21,y-9,40,17,2);
    rounded(graphics,0x6c5039,x-20,y-17,38,9,2);
    for(const wheelX of [-17,17]){
      oval(graphics,0x4a3b32,x+wheelX,y+12,12,12);
      oval(graphics,0xb78a55,x+wheelX,y+12,5,5);
    }
    for(let bloom=0;bloom<6;bloom++){
      const bx=x-16+(bloom%3)*12,by=y-20-Math.floor(bloom/3)*7;
      oval(graphics,[0xd98cae,0xe8bd68,0x9b7bff][bloom%3]!,bx,by,7,7,0.98);
      oval(graphics,0xffe7b3,bx+2,by+2,3,3,1);
      stroke(graphics,0x4d8051,2,bx,by+5,bx+1,by+10,0.95);
    }
    return;
  }

  if (type === 'planter') {
    oval(graphics, 0x344638, x + 1, y + 9, 27, 7, 0.18);
    rounded(graphics, 0x875340, x - 11, y - 2, 22, 13, 4);
    rounded(graphics, 0xc07b57, x - 12, y - 5, 24, 5, 2);
    oval(graphics, 0x4e8249, x - 8, y - 12, 12, 11, 0.96);
    oval(graphics, 0x70a653, x + 1, y - 14, 13, 13, 0.98);
    oval(graphics, 0x568b4b, x + 8, y - 9, 9, 10, 0.98);
    oval(graphics, 0xd88eaa, x - 6, y - 13, 4, 4, 0.98);
    oval(graphics, 0xf0d17b, x + 4, y - 16, 4, 4, 0.98);
    oval(graphics, 0x9b7bff, x + 9, y - 10, 3, 3, 0.94);
    // Glazed rim, visible soil and a small hanging vine make the planter read
    // as a crafted ceramic vessel rather than a brown rectangle.
    pixel(graphics,0x633b31,x-10,y-3,20,2,0.88);
    pixel(graphics,0xe2a078,x-8,y-5,16,2,0.92);
    pixel(graphics,0x51382f,x-8,y+6,16,2,0.84);
    if((seed&3)===0){
      pixel(graphics,0x3c7048,x-12,y-12,4,8,0.92);
      pixel(graphics,0x75ac68,x-14,y-14,4,4,0.94);
    }else if((seed&3)===1){
      pixel(graphics,0x6f9f59,x+8,y-18,4,8,0.92);
      pixel(graphics,0x9fc878,x+10,y-18,4,4,0.96);
    }else{
      pixel(graphics,0x8b6a9d,x-2,y-18,2,4,0.90);
      pixel(graphics,0xf0d17b,x-4,y-20,4,4,0.96);
    }
    return;
  }

  if (type === 'shrub') {
    oval(graphics, 0x334f3c, x, y + 8, 35, 12, 0.22);
    oval(graphics, 0x477848, x - 8, y - 1, 20, 20);
    oval(graphics, 0x5c9254, x + 5, y - 5, 22, 23);
    oval(graphics, 0x75a65f, x - 1, y - 9, 18, 16, 0.98);
    oval(graphics, 0xa9c779, x - 5, y - 8, 9, 6, 0.82);
    // Faceted leaf clusters vary per fixture ID; sparse berries and dew give
    // the repeated hedge props different silhouettes at ordinary zoom.
    for(let leaf=0;leaf<4;leaf++){
      const lx=x-10+((seed>>>(leaf*3))&7)*2;
      const ly=y-3-((seed>>>(leaf*5+2))&3)*2;
      pixel(graphics,leaf%2===0?0x3c7045:0x578b50,lx,ly,4,2,0.86);
      pixel(graphics,0x91bd6c,lx+2,ly-2,2,2,0.84);
    }
    if((seed&3)===0){
      pixel(graphics,0xe7c78d,x+9,y-4,4,4,0.9);
      pixel(graphics,0xc77e8c,x-10,y+1,2,2,0.9);
    }else if((seed&3)===1){
      pixel(graphics,0x82b8a1,x+6,y-11,4,2,0.92);
      pixel(graphics,0xdce6ad,x+8,y-13,2,2,0.92);
    }
    return;
  }

  if (type === 'flower-bed') {
    oval(graphics, 0x314b3b, x, y + 8, 45, 12, 0.22);
    rounded(graphics, 0x79543c, x - 20, y - 1, 40, 14, 5);
    rounded(graphics, 0xa7774d, x - 18, y - 3, 36, 9, 4);
    oval(graphics, 0x477b49, x - 11, y - 10, 19, 14, 0.96);
    const colors = [0xd88eaa, 0xe9b45f, 0x9f85c0, 0xe9d6a3];
    for (let bloom = 0; bloom < 5; bloom += 1) {
      const bx = x - 14 + bloom * 7;
      const by = y - 8 - ((seed >>> (bloom * 3)) & 3);
      oval(graphics, colors[(seed + bloom + ((seed>>>8)&3)) % colors.length]!, bx, by, 6, 6, 0.98);
      oval(graphics, 0xffe6ac, bx + 2, by + 2, 2, 2, 1);
      if(bloom%2===0){
        pixel(graphics,0x3c7046,bx+2,by+5,2,5,0.92);
        pixel(graphics,0x79ad64,bx-2,by+6,4,2,0.88);
      }
    }
    // A low stone edging and two mulch cuts turn the bed into a designed
    // garden border; the top flowers remain inside the current silhouette.
    pixel(graphics,0x5a4939,x-18,y+8,36,2,0.88);
    pixel(graphics,0xd4b488,x-16,y+6,32,2,0.92);
    pixel(graphics,0x574334,x-15,y+2,2,4,0.76);
    pixel(graphics,0x574334,x+11,y+1,2,4,0.76);
    if((seed&3)===0){
      pixel(graphics,0xd88eaa,x-17,y-7,4,4,0.96);
      pixel(graphics,0xf2d68d,x+13,y-10,4,4,0.96);
    }
    return;
  }

  if (type === 'rock') {
    oval(graphics, 0x334b47, x + 2, y + 9, 32, 10, 0.22);
    oval(graphics, 0x6e817c, x, y, 27, 20, 1);
    oval(graphics, 0xa7b2a5, x - 3, y - 4, 17, 11, 0.98);
    oval(graphics, 0xd6d8c1, x - 7, y - 5, 8, 4, 0.8);
    stroke(graphics, 0x53645f, 1, x - 2, y + 1, x + 6, y + 5, 0.55);
    // Moss, lichen and mineral seams are deliberately clustered on the upper
    // planes so a rock reads as a material, not a plain grey blob.
    if((seed&3)!==2){
      pixel(graphics,0x476b4a,x-9,y+1,6,4,0.92);
      pixel(graphics,0x79a06a,x-7,y-1,4,2,0.92);
    }
    pixel(graphics,0xd8ddc5,x+5,y-4,4,2,0.88);
    pixel(graphics,0x50645e,x+7,y+3,4,2,0.74);
    pixel(graphics,0xb1bba6,x-1,y-7,4,2,0.88);
    if((seed&7)===3)pixel(graphics,0x8ac9c4,x+10,y-1,4,2,0.82);
    return;
  }

  if (type === 'reeds') {
    oval(graphics, 0x344c45, x, y + 9, 30, 8, 0.18);
    for (let reed = 0; reed < 5; reed += 1) {
      const rx = x - 10 + reed * 5;
      const bend = ((seed >>> (reed * 3)) & 3) - 1;
      stroke(graphics, reed % 2 ? 0x527d4d : 0x6b9955, 1.8, rx, y + 9, rx + bend, y - 13 - (reed % 2) * 5, 0.96);
      stroke(graphics, 0x81ad65, 1.2, rx + bend, y - 1, rx - 5 + bend, y - 8, 0.9);
      stroke(graphics, 0x81ad65, 1.2, rx + bend, y + 1, rx + 5 + bend, y - 7, 0.9);
      oval(graphics, 0x8d7551, rx + bend, y - 15 - (reed % 2) * 5, 3, 6, 0.95);
      if((seed&(1<<(reed+2)))!==0){
        pixel(graphics,0xa6c779,rx-2,y-4,2,4,0.84);
        pixel(graphics,0x477b51,rx+2,y+3,4,2,0.82);
      }
    }
    // A few low waterline blades and seed heads make reed clumps less uniform.
    pixel(graphics,0x4b805f,x-13,y+5,6,2,0.88);
    pixel(graphics,0x83ac69,x+8,y+3,6,2,0.90);
    if((seed&7)===5){
      pixel(graphics,0xc2d9a0,x-5,y-18,2,4,0.90);
      pixel(graphics,0x7b8a55,x-7,y-20,4,2,0.86);
    }
    return;
  }

  if(type==='fence'){
    // A small fallback railing; runtime uses the individual PixAI-compatible
    // fence crops from the path atlas whenever their texture is available.
    oval(graphics,0x344638,x,y+10,48,8,0.18);
    for(const postX of [-20,-2,16]){
      pixel(graphics,0x4d3a2e,x+postX,y-8,4,20);
      pixel(graphics,0xb27e4c,x+postX+2,y-6,2,16);
    }
    pixel(graphics,0x5b4030,x-22,y-7,42,4);
    pixel(graphics,0xc18c58,x-20,y-5,38,2);
    pixel(graphics,0x5b4030,x-22,y+3,42,4);
    return;
  }

  if(type==='waterfall'){
    // Fallback is a narrow stepped stream spilling over a stone lip.
    rounded(graphics,0x627a72,x-24,y-6,48,12,3);
    pixel(graphics,0xa5b4a3,x-20,y-6,40,2);
    for(let column=0;column<5;column++){
      const wx=x-16+column*7;
      pixel(graphics,column%2?0x55a9b7:0x72c8cc,wx,y+4,3,20+(column%3)*4,0.92);
      pixel(graphics,0xc2ece0,wx+1,y+7,1,12+(column%2)*4,0.82);
    }
    oval(graphics,0x4f9fae,x,y+26,42,12,0.48);
    stroke(graphics,0xd3f1e5,2,x-12,y+24,x+12,y+24,0.9);
    // Step-shaped spray and edge foam add depth without widening the falls.
    pixel(graphics,0xdaf3e7,x-18,y+24,6,2,0.9);
    pixel(graphics,0xdaf3e7,x+12,y+27,8,2,0.84);
    pixel(graphics,0x69c4c9,x-6,y+31,12,2,0.86);
    pixel(graphics,0xeaf6e8,x-2,y+22,4,2,0.92);
    return;
  }

  if(type==='sign'){
    // Carved district marker: broad wood frame, a readable emblem, and a
    // split directional plank. The icon changes by district, not at random.
    oval(graphics,0x344638,x+1,y+13,42,10,0.22);
    pixel(graphics,0x4a362b,x-3,y-13,6,35,0.98);
    pixel(graphics,0x815638,x-1,y-12,2,30,0.98);
    pixel(graphics,0xb98754,x-7,y+16,14,4,0.98);
    pixel(graphics,0x5a4436,x-11,y+20,22,3,0.92);
    // The plaque sits above the player's head at city zoom and has a double
    // timber rim so its silhouette remains distinct from a notice board.
    pixel(graphics,0x49352b,x-26,y-31,52,26,0.98);
    pixel(graphics,0xb27a4a,x-24,y-29,48,22,0.99);
    pixel(graphics,0x5b4030,x-21,y-26,42,16,0.99);
    pixel(graphics,0xe0c18b,x-19,y-24,38,12,0.98);
    pixel(graphics,0x8a5d3b,x-17,y-22,34,8,0.96);
    pixel(graphics,0x4e3c31,x-29,y-33,58,4,0.98);
    pixel(graphics,0xd1a06b,x-25,y-31,50,2,0.98);
    pixel(graphics,0x4c382d,x-23,y-7,46,4,0.98);
    pixel(graphics,0xc08a54,x-21,y-7,42,2,0.96);
    // Brass pins and a small hanging finial give it a handcrafted finish.
    pixel(graphics,0xf1d18d,x-21,y-25,3,3,0.98);
    pixel(graphics,0xf1d18d,x+18,y-25,3,3,0.98);
    pixel(graphics,0x6a4932,x-2,y-3,4,6,0.96);
    const district=identity.toLowerCase();
    if(district.includes('meadow')){
      pixel(graphics,0x3f7549,x-2,y-21,4,10,0.98);
      pixel(graphics,0x73a85c,x-10,y-22,8,4,0.98);
      pixel(graphics,0x8dbb69,x+2,y-25,8,4,0.98);
      pixel(graphics,0xe7b86d,x-4,y-27,8,4,0.98);
    }else if(district.includes('market')){
      pixel(graphics,0x9b5d55,x-14,y-23,28,4,0.98);
      pixel(graphics,0xf1dfb7,x-12,y-19,8,5,0.98);
      pixel(graphics,0xc17c61,x-3,y-19,8,5,0.98);
      pixel(graphics,0xf1dfb7,x+6,y-19,7,5,0.98);
      pixel(graphics,0xe5bd73,x-2,y-13,4,4,0.98);
    }else if(district.includes('river')){
      pixel(graphics,0x377d91,x-14,y-22,28,3,0.98);
      pixel(graphics,0x79c4c4,x-10,y-17,20,3,0.98);
      pixel(graphics,0x377d91,x-14,y-12,28,3,0.98);
      pixel(graphics,0xf0d28b,x+6,y-22,4,4,0.98);
    }else{
      pixel(graphics,0x493d72,x-2,y-25,4,16,0.98);
      pixel(graphics,0x493d72,x-10,y-19,20,4,0.98);
      pixel(graphics,0x9b7bff,x-4,y-23,8,8,0.98);
      pixel(graphics,0xf3e6b7,x-2,y-21,4,4,0.98);
      pixel(graphics,0x65aeb8,x+12,y-24,4,4,0.94);
    }
    // Small direction chevrons on each end distinguish a wayfinding sign
    // from the larger public notice board elsewhere in the atrium.
    pixel(graphics,0xe6c78e,x-23,y-3,4,2,0.9);
    pixel(graphics,0xe6c78e,x+19,y-3,4,2,0.9);
    return;
  }

  if (type === 'banner') {
    oval(graphics, 0x344638, x + 1, y + 10, 25, 7, 0.2);
    rounded(graphics, 0x76533d, x - 2, y - 20, 4, 32, 2);
    rounded(graphics, 0xb88a55, x - 12, y - 21, 25, 4, 2);
    rounded(graphics, (seed & 1) ? 0x9b7bff : 0x5c9eaf, x - 10, y - 17, 20, 19, 3);
    oval(graphics, 0xf3e5bd, x, y - 11, 6, 6, 0.9);
    stroke(graphics, 0xe6c889, 1, x - 8, y + 1, x + 8, y + 1, 0.88);
    return;
  }

  if (type === 'bridge') {
    // A true 2.5D bridge deck follows the 64×32 ground diamond. The short
    // pixel runs create its rhombus top; the lower rows are the visible fascia.
    pixel(graphics,0x233e52,x-32,y+12,64,8,0.24);
    const deckRows=[
      {offset:-30,width:8},{offset:-26,width:24},{offset:-22,width:40},
      {offset:-18,width:52},{offset:-14,width:60},{offset:-10,width:64},
      {offset:-6,width:56},{offset:-2,width:48},{offset:2,width:40},
      {offset:6,width:28},{offset:10,width:16}
    ];
    for(let index=0;index<deckRows.length;index++){
      const row=deckRows[index]!;
      const rowY=y-14+index*2;
      const inset=(64-row.width)/2;
      pixel(graphics,0x4a352b,x-inset-1,rowY,row.width+2,2);
      pixel(graphics,index%3===0?0xc18b56:0xa5794b,x-inset,rowY,row.width,2);
      if(index%2===0)pixel(graphics,0x6d4c38,x-inset+4,rowY,Math.max(4,row.width-8),2,0.7);
    }
    // The south/east fascia gives the deck real thickness instead of a flat decal.
    pixel(graphics,0x49352a,x-23,y+8,46,4);
    pixel(graphics,0x79543a,x-19,y+12,38,4);
    pixel(graphics,0x3e322e,x-15,y+16,30,2,0.86);
    // Two cut-stone abutments meet the water on either bank.
    pixel(graphics,0x6a6658,x-29,y+5,10,6);
    pixel(graphics,0x968b72,x-27,y+5,6,2);
    pixel(graphics,0x6a6658,x+19,y+5,10,6);
    pixel(graphics,0x968b72,x+21,y+5,6,2);
    // Simple railings sit on the far corners, leaving the deck open at centre.
    for(const railX of [-22,18]){
      pixel(graphics,0x49352a,x+railX,y-21,4,14);
      pixel(graphics,0xb98754,x+railX+2,y-19,2,10);
    }
    pixel(graphics,0x654536,x-24,y-22,7,3);
    pixel(graphics,0x654536,x+17,y-22,7,3);
    pixel(graphics,0xb98754,x-21,y-22,4,2);
    pixel(graphics,0xb98754,x+19,y-22,4,2);
    // Small iron peg heads and staggered plank grain distinguish the deck
    // boards while keeping the original 64px bridge envelope untouched.
    for(const pegX of [-18,-6,6,18]){
      pixel(graphics,0xd0a06b,x+pegX,y-11,2,2,0.9);
    }
    pixel(graphics,0xd0a06b,x-8,y-3,6,2,0.76);
    pixel(graphics,0x684832,x+7,y+3,8,2,0.72);
    return;
  }

  // Hand-carved wooden district sign with an enamel wayfinding medallion.
  oval(graphics, 0x344638, x + 1, y + 10, 18, 6, 0.2);
  rounded(graphics, 0x684936, x - 2, y - 7, 4, 20, 2);
  rounded(graphics, 0x9b7049, x - 14, y - 22, 28, 17, 4);
  rounded(graphics, 0xe1c18c, x - 12, y - 20, 24, 13, 3);
  rounded(graphics, 0x5b5548, x - 9, y - 17, 18, 7, 2);
  oval(graphics, (seed & 1) ? 0x9b7bff : 0x55a7b7, x - 3, y - 16, 6, 6, 0.96);
  oval(graphics, 0xffe6ac, x + 5, y - 15, 3, 3, 0.95);
  rounded(graphics, 0x79553c, x - 5, y + 10, 10, 3, 1);
}
