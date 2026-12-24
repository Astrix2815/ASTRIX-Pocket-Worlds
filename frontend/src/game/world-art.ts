import type Phaser from 'phaser';
import type { DecorationType, TileType } from '../core/world';
import { WORLD_CHARACTER_PIXEL_SIZE, drawPixelCharacter, isWorldCharacterId } from './world-characters';

export const WORLD_ART_STYLE = Object.freeze({
  id: 'astrix-nexus-fine-voxel',
  tileSize: 32,
  characterWidth: WORLD_CHARACTER_PIXEL_SIZE.width,
  characterHeight: WORLD_CHARACTER_PIXEL_SIZE.height,
  camera: 'top-down-with-depth-sorted-city'
} as const);

export const TERRAIN_COLORS: Readonly<Record<TileType, number>> = Object.freeze({
  grass: 0x78a856,
  water: 0x4d91a7,
  stone: 0x929f96,
  sand: 0xd6b16d
});

export type CityFixtureType = 'lamp' | 'bench' | 'fountain' | 'market-stall' | 'planter' | 'bridge' | 'sign';

const GRASS = Object.freeze({ dark: 0x4d783f, base: 0x78a856, mid: 0x8dbb60, light: 0xaed078, pale: 0xc9df91 });
const WATER = Object.freeze({ deep: 0x34758b, base: 0x4d91a7, mid: 0x68aeb5, light: 0x93cfca, glint: 0xd6f0d9 });
const STONE = Object.freeze({ grout: 0x65756e, shade: 0x7d8c80, base: 0x9aa697, light: 0xc4c9ac });
const SAND = Object.freeze({ shade: 0xb9894d, base: 0xd6b16d, light: 0xf0d18d, pale: 0xf8e4ae });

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

function tint(color: number, amount: number): number {
  const r = Math.max(0, Math.min(255, ((color >>> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((color >>> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (color & 0xff) + amount));
  return (r << 16) | (g << 8) | b;
}

function pixel(graphics: Phaser.GameObjects.Graphics, color: number, x: number, y: number, width: number, height: number, alpha = 1): void {
  graphics.fillStyle(color, alpha);
  graphics.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
}

/** Paint seamless, softly textured ground instead of individually bevelled toy blocks. */
export function drawWorldTile(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tile: TileType,
  cellX = Math.floor(x / WORLD_ART_STYLE.tileSize),
  cellY = Math.floor(y / WORLD_ART_STYLE.tileSize)
): void {
  const seed = hashCell(cellX, cellY);
  const tintAmount = [-3, -1, 1, 3][seed % 4] ?? 0;

  if (tile === 'grass') {
    pixel(graphics, tint(GRASS.base, tintAmount), x, y, 32, 32);
    pixel(graphics, GRASS.mid, x + 3 + ((seed >>> 3) % 22), y + 5 + ((seed >>> 8) % 22), 3, 2, 0.38);
    pixel(graphics, GRASS.light, x + 8 + ((seed >>> 12) % 17), y + 4 + ((seed >>> 16) % 21), 2, 1, 0.72);
    const tuftX = x + 3 + ((seed >>> 5) % 25);
    const tuftY = y + 5 + ((seed >>> 11) % 23);
    pixel(graphics, GRASS.dark, tuftX, tuftY + 2, 1, 3, 0.72);
    pixel(graphics, GRASS.light, tuftX + 2, tuftY, 2, 4, 0.94);
    pixel(graphics, GRASS.pale, tuftX + 3, tuftY + 1, 1, 2, 0.8);
    if ((seed & 7) === 2) {
      const flowerX = x + 7 + ((seed >>> 19) % 19);
      const flowerY = y + 8 + ((seed >>> 23) % 17);
      pixel(graphics, 0xf1d58b, flowerX, flowerY, 2, 2, 0.92);
      pixel(graphics, 0xffefc0, flowerX, flowerY, 1, 1);
    }
    if ((seed & 7) === 5) {
      pixel(graphics, GRASS.dark, x + 19, y + 24, 5, 2, 0.3);
      pixel(graphics, GRASS.mid, x + 21, y + 22, 2, 2, 0.55);
    }
    return;
  }

  if (tile === 'water') {
    pixel(graphics, tint(WATER.base, tintAmount), x, y, 32, 32);
    pixel(graphics, WATER.deep, x + 2 + ((seed >>> 3) % 9), y + 23, 7, 1, 0.34);
    pixel(graphics, WATER.mid, x + 5 + ((seed >>> 7) % 18), y + 6 + ((seed >>> 12) % 18), 8, 2, 0.55);
    pixel(graphics, WATER.light, x + 7 + ((seed >>> 16) % 17), y + 5 + ((seed >>> 20) % 20), 5, 1, 0.75);
    pixel(graphics, WATER.glint, x + 8 + ((seed >>> 9) % 18), y + 6 + ((seed >>> 14) % 19), 2, 1, 0.9);
    if ((seed & 3) === 1) {
      pixel(graphics, WATER.deep, x + 18, y + 25, 8, 1, 0.32);
      pixel(graphics, WATER.light, x + 12, y + 14, 9, 1, 0.6);
    }
    return;
  }

  if (tile === 'stone') {
    pixel(graphics, tint(STONE.grout, tintAmount), x, y, 32, 32);
    const shift = seed & 1;
    const cobbles = [
      [2 + shift, 2, 13, 9], [17 - shift, 2, 13, 8],
      [1, 13, 14, 8], [17, 12 + shift, 14, 9],
      [3 + shift, 23, 12, 7], [17, 23, 12, 7]
    ] as const;
    for (let index = 0; index < cobbles.length; index += 1) {
      const [sx, sy, sw, sh] = cobbles[index]!;
      const lighter = ((seed >>> (index * 3)) & 1) === 0;
      pixel(graphics, lighter ? STONE.base : STONE.shade, x + sx, y + sy, sw, sh);
      pixel(graphics, STONE.light, x + sx + 1, y + sy + 1, Math.max(2, sw - 4), 1, 0.68);
      pixel(graphics, STONE.light, x + sx + 1, y + sy + 2, 1, Math.max(2, sh - 4), 0.32);
      pixel(graphics, STONE.grout, x + sx + sw - 2, y + sy + 2, 1, Math.max(2, sh - 3), 0.48);
    }
    return;
  }

  pixel(graphics, tint(SAND.base, tintAmount), x, y, 32, 32);
  pixel(graphics, SAND.light, x + 3 + ((seed >>> 4) % 22), y + 4 + ((seed >>> 9) % 21), 3, 1, 0.55);
  pixel(graphics, SAND.pale, x + 6 + ((seed >>> 13) % 20), y + 7 + ((seed >>> 18) % 17), 1, 1, 0.82);
  pixel(graphics, SAND.shade, x + 4 + ((seed >>> 7) % 22), y + 24 - ((seed >>> 16) % 7), 2, 1, 0.35);
  if ((seed & 3) === 2) {
    pixel(graphics, 0xc69658, x + 12, y + 15, 4, 2, 0.24);
    pixel(graphics, SAND.light, x + 13, y + 14, 2, 1, 0.58);
  }
}

/** Draw a resident structure or nature prop using stepped, identity-stable pixels. */
export function drawWorldDecoration(
  graphics: Phaser.GameObjects.Graphics,
  type: DecorationType,
  centerX = 0,
  centerY = 0,
  identity = ''
): void {
  const cx = Math.round(centerX);
  const cy = Math.round(centerY);
  const seed = hashCell(Math.floor(cx / 32), Math.floor(cy / 32), hashText(identity));
  const variant = type === 'house'
    ? identity.includes('observatory') ? 7
      : identity.includes('townhouse') ? 4
        : identity.includes('garden-house') ? 6
          : identity.includes('forest-cabin') ? 2
            : identity.includes('cottage') ? 0 : seed % 8
    : seed % 4;

  if (type === 'tree') {
    const foliage = [0x568649, 0x5c914d, 0x4e8249, 0x628f4c][variant] ?? 0x568649;
    pixel(graphics, 0x344638, cx - 17, cy + 13, 34, 4, 0.23);
    pixel(graphics, 0x795239, cx - 4, cy + 1, 8, 17);
    pixel(graphics, 0xa7794b, cx - 3, cy + 2, 2, 12);
    pixel(graphics, 0x553c32, cx + 2, cy + 5, 2, 11, 0.56);
    pixel(graphics, 0x315b3e, cx - 5, cy - 25, 10, 6);
    pixel(graphics, 0x315b3e, cx - 13, cy - 20, 26, 7);
    pixel(graphics, 0x315b3e, cx - 19, cy - 13, 38, 19);
    pixel(graphics, 0x315b3e, cx - 16, cy + 4, 32, 9);
    pixel(graphics, foliage, cx - 5, cy - 23, 10, 5);
    pixel(graphics, foliage, cx - 12, cy - 18, 24, 8);
    pixel(graphics, foliage, cx - 17, cy - 11, 34, 16);
    pixel(graphics, foliage, cx - 14, cy + 4, 28, 8);
    pixel(graphics, 0x79ad59, cx - 10, cy - 17, 11, 6);
    pixel(graphics, 0x79ad59, cx + 3, cy - 9, 10, 6);
    pixel(graphics, 0x79ad59, cx - 13, cy + 1, 9, 5);
    pixel(graphics, 0xa8c96b, cx - 8, cy - 16, 5, 3, 0.94);
    pixel(graphics, 0xa8c96b, cx + 5, cy - 8, 4, 3, 0.86);
    pixel(graphics, 0x3e7542, cx - 15, cy - 4, 7, 6, 0.9);
    pixel(graphics, 0x3e7542, cx + 8, cy + 1, 6, 5, 0.92);
    if ((seed & 3) === 0) {
      pixel(graphics, 0xd5a65a, cx + 7, cy - 13, 3, 3);
      pixel(graphics, 0xf0d18a, cx + 8, cy - 14, 1, 1);
    } else if ((seed & 3) === 2) {
      pixel(graphics, 0xb85e55, cx - 11, cy - 4, 3, 3);
      pixel(graphics, 0xe69b72, cx - 10, cy - 5, 1, 1);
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
    const houseScale = 2;
    const housePixel = (color: number, x: number, y: number, width: number, height: number, alpha = 1) => pixel(graphics, color, cx + (x - cx) * houseScale, cy + (y - cy) * houseScale, width * houseScale, height * houseScale, alpha);
    const fineHousePixel = (color: number, x: number, y: number, width = 1, height = 1, alpha = 1) => pixel(graphics, color, cx + (x - cx) * houseScale, cy + (y - cy) * houseScale, width, height, alpha);
    const roofColors = [0x965044, 0x835047, 0x9b5c48, 0x6e5362, 0x6e5362, 0x9c6847, 0x516d75, 0x765c93] as const;
    const roofLightColors = [0xc66c55, 0xb66d55, 0xd27b5e, 0x92708b, 0x9d88ab, 0xd59c69, 0x7cabb1, 0xb39adb] as const;
    const wallColors = [0xe8d2a0, 0xdcc69f, 0xe6d8b6, 0xcbd6c2, 0xd9c8b8, 0xf0d9aa, 0xc0d8d0, 0xd6c9e8] as const;
    const trimColors = [0x6a4a3a, 0x77513c, 0x5c514b, 0x465e64, 0x51445c, 0x694b39, 0x35565f, 0x51406c] as const;
    const roof = roofColors[variant] ?? roofColors[0];
    const roofLight = roofLightColors[variant] ?? roofLightColors[0];
    const wall = wallColors[variant] ?? wallColors[0];
    const trim = trimColors[variant] ?? trimColors[0];
    const shopStyle = variant === 1 || variant === 3 || variant === 5;

    housePixel( 0x344638, cx - 24, cy + 14, 48, 5, 0.22);
    housePixel( 0x765044, cx + 11, cy - 30, 7, 16);
    housePixel( 0xb47761, cx + 10, cy - 31, 9, 3);
    housePixel( trim, cx - 25, cy - 23, 50, 4);
    housePixel( 0x493d3c, cx - 24, cy - 21, 48, 19);
    housePixel( roof, cx - 22, cy - 22, 44, 17);
    housePixel( roofLight, cx - 19, cy - 21, 18, 4);
    housePixel( tint(roof, -18), cx + 1, cy - 8, 19, 2, 0.9);
    housePixel( tint(roofLight, 8), cx - 16, cy - 15, 8, 2, 0.86);
    housePixel( tint(roof, -10), cx - 17, cy - 8, 13, 2);
    housePixel( tint(roof, -10), cx + 4, cy - 15, 12, 2);
    housePixel( trim, cx - 22, cy - 5, 44, 3);
    housePixel( trim, cx - 20, cy - 5, 3, 21);
    housePixel( trim, cx + 17, cy - 5, 3, 21);
    housePixel( wall, cx - 17, cy - 4, 34, 19);
    housePixel( tint(wall, -16), cx - 17, cy + 6, 34, 9);
    housePixel( 0x9c714d, cx - 18, cy - 4, 3, 20);
    housePixel( 0x9c714d, cx + 15, cy - 4, 3, 20);

    if (shopStyle) {
      housePixel( 0x734b3e, cx - 15, cy - 2, 30, 4);
      housePixel( variant === 1 ? 0xd18a63 : 0x75a9b1, cx - 14, cy + 2, 28, 6);
      housePixel( 0xf0d7a0, cx - 13, cy + 3, 26, 1, 0.9);
      housePixel( trim, cx - 4, cy + 8, 8, 8);
      housePixel( 0x523b34, cx - 3, cy + 8, 6, 8);
      housePixel( 0xe3c27a, cx + 1, cy + 11, 1, 2);
      housePixel( 0xf4d17c, cx - 11, cy - 10, 22, 3);
      housePixel( 0xffe4a1, cx - 5, cy - 9, 2, 2);
      housePixel( 0x6a4939, cx - 13, cy - 12, 26, 2);
    } else {
      housePixel( 0x684a3e, cx - 13, cy - 1, 9, 9);
      housePixel( 0x83b8bd, cx - 12, cy, 7, 7);
      housePixel( 0xe4e8c1, cx - 12, cy + 3, 7, 1, 0.88);
      housePixel( 0x684a3e, cx - 9, cy, 1, 7);
      housePixel( 0x684a3e, cx - 12, cy + 3, 7, 1);
      housePixel( 0x6d4937, cx - 14, cy + 8, 11, 2);
      housePixel( 0x5c8c4d, cx - 12, cy + 6, 2, 2);
      housePixel( 0xd78f9c, cx - 9, cy + 6, 2, 2);
      housePixel( 0x5c8c4d, cx - 5, cy + 6, 2, 2);
      housePixel( 0x684a3e, cx + 5, cy - 1, 9, 9);
      housePixel( 0x83b8bd, cx + 6, cy, 7, 7);
      housePixel( 0xe4e8c1, cx + 6, cy + 3, 7, 1, 0.88);
    }
    housePixel( trim, cx - 3, cy + 2, 7, 3);
    housePixel( 0x523b34, cx - 2, cy + 4, 5, 11);
    housePixel( 0xe5c47b, cx + 1, cy + 9, 1, 2);
    if (variant === 0) {
      // Meadow cottage: a raised timber gable and a broad, stepped roof peak.
      housePixel(tint(roof, -20), cx - 3, cy - 38, 6, 4);
      housePixel(roof, cx - 8, cy - 34, 16, 4);
      housePixel(roofLight, cx - 5, cy - 33, 5, 2);
      housePixel(roof, cx - 14, cy - 30, 28, 4);
      housePixel(roof, cx - 20, cy - 26, 40, 4);
      housePixel(trim, cx - 11, cy - 22, 22, 2);
      housePixel(0x8a6747, cx - 2, cy - 20, 4, 15);
      housePixel(0xd0ad74, cx - 1, cy - 19, 2, 12);
    } else if (variant === 2) {
      // Forest cabin: tall A-frame roof with exposed ridge and log-end eaves.
      housePixel(tint(roof, -28), cx - 3, cy - 46, 6, 4);
      housePixel(roof, cx - 7, cy - 42, 14, 4);
      housePixel(roofLight, cx - 5, cy - 41, 4, 2);
      housePixel(roof, cx - 12, cy - 38, 24, 4);
      housePixel(roof, cx - 17, cy - 34, 34, 4);
      housePixel(roof, cx - 22, cy - 30, 44, 4);
      housePixel(0x6c4938, cx - 25, cy - 26, 50, 3);
      housePixel(0xc18a58, cx - 22, cy - 25, 3, 2);
      housePixel(0xc18a58, cx + 19, cy - 25, 3, 2);
      housePixel(0x4f3e36, cx - 3, cy - 43, 6, 3);
    } else if (variant === 4) {
      // Townhouse: a genuine upper storey above the original ground-floor facade.
      housePixel(0x493d3c, cx - 15, cy - 43, 30, 20);
      housePixel(wall, cx - 13, cy - 41, 26, 17);
      housePixel(trim, cx - 15, cy - 43, 30, 3);
      housePixel(trim, cx - 14, cy - 25, 28, 2);
      housePixel(0x684a3e, cx - 10, cy - 38, 8, 9);
      housePixel(0x83b8bd, cx - 9, cy - 37, 6, 7);
      housePixel(0xe5e8cf, cx - 8, cy - 36, 3, 5);
      housePixel(0x684a3e, cx + 2, cy - 38, 8, 9);
      housePixel(0x83b8bd, cx + 3, cy - 37, 6, 7);
      housePixel(0xe5e8cf, cx + 4, cy - 36, 3, 5);
      housePixel(roof, cx - 17, cy - 47, 34, 4);
      housePixel(roofLight, cx - 13, cy - 46, 10, 2);
      housePixel(trim, cx - 10, cy - 18, 20, 3);
    } else if (variant === 5) {
      // Market-front house with a deeper striped awning and hanging sign.
      housePixel(0xe8d6b4, cx - 21, cy - 10, 42, 5);
      housePixel(0xb76f59, cx - 19, cy - 9, 7, 10);
      housePixel(0xf1d6a6, cx - 12, cy - 9, 7, 10);
      housePixel(0xb76f59, cx - 5, cy - 9, 7, 10);
      housePixel(0xf1d6a6, cx + 2, cy - 9, 7, 10);
      housePixel(0x6b4939, cx + 22, cy - 15, 2, 11);
      housePixel(0xf5d994, cx + 19, cy - 20, 9, 7);
    } else if (variant === 6) {
      // Garden house: a projecting glass conservatory creates a second roofline.
      housePixel(0x4f8250, cx - 22, cy - 8, 3, 19);
      housePixel(0x6c9a58, cx - 24, cy - 3, 2, 10);
      housePixel(0x83b8bd, cx + 8, cy - 1, 9, 9);
      housePixel(0xe4e8c1, cx + 9, cy + 1, 7, 1);
      housePixel(0x6d4937, cx + 6, cy + 8, 13, 2);
      housePixel(0xd78f9c, cx + 8, cy + 6, 3, 3);
      housePixel(0xe5b55e, cx + 13, cy + 5, 3, 3);
      housePixel(0x6b9e50, cx + 17, cy + 6, 3, 3);
      housePixel(0x493d3c, cx + 18, cy - 17, 19, 22);
      housePixel(0x83b8bd, cx + 20, cy - 15, 15, 17);
      housePixel(0xd6eee0, cx + 22, cy - 13, 5, 6);
      housePixel(0x6b9e50, cx + 19, cy - 20, 17, 3);
      housePixel(0x8dc7b0, cx + 21, cy - 18, 12, 1);
      housePixel(0x6b9e50, cx + 18, cy + 7, 20, 2);
    } else if (variant === 7) {
      // Astral observatory: a stepped dome and a star-glass lens above the facade.
      housePixel(0x473c69, cx - 5, cy - 49, 10, 4);
      housePixel(0x59477d, cx - 11, cy - 45, 22, 4);
      housePixel(0x6a5594, cx - 16, cy - 41, 32, 4);
      housePixel(0x473c69, cx - 20, cy - 37, 40, 4);
      housePixel(0x9b7bff, cx - 7, cy - 44, 14, 8);
      housePixel(0x55c8e8, cx - 4, cy - 42, 8, 5);
      housePixel(0xf3f1ff, cx - 1, cy - 40, 3, 3);
      housePixel(0xffe7a4, cx + 18, cy - 29, 3, 3);
      housePixel(0x6b526b, cx + 15, cy - 43, 4, 12);
    }

    // Fine architectural pass: one-pixel material marks sit over the larger
    // structural planes, so a roof reads as individual shingles and the facade
    // reads as timber/plaster instead of a few scaled rectangles.
    for (let row = 0; row < 4; row += 1) {
      const roofY = cy - 18 + row * 4;
      for (let col = 0; col < 8; col += 1) {
        const roofX = cx - 19 + col * 5 + (row % 2 ? 2 : 0);
        fineHousePixel(tint(roof, -24), roofX, roofY, 3, 1, 0.92);
        fineHousePixel(roofLight, roofX + 1, roofY + 1, 1, 1, 0.86);
      }
    }

    // Roof edge, fascia, and small exposed rafter ends.
    fineHousePixel(tint(roof, -38), cx - 21, cy - 4, 42, 2, 0.96);
    for (let beam = -18; beam <= 18; beam += 6) {
      fineHousePixel(trim, cx + beam, cy - 2, 1, 3, 0.85);
    }

    // Plaster variation, timber posts and a readable stone foundation.
    for (let post = -15; post <= 15; post += 10) {
      fineHousePixel(trim, cx + post, cy + 2, 1, 12, 0.76);
      fineHousePixel(tint(wall, 18), cx + post + 2, cy + 5, 2, 1, 0.78);
    }
    for (let stone = -14; stone <= 14; stone += 7) {
      fineHousePixel(0x92745f, cx + stone, cy + 16, 4, 2, 0.95);
      fineHousePixel(0xc5a982, cx + stone + 1, cy + 16, 2, 1, 0.88);
    }

    // Window mullions and glass glints, kept on top of the existing frames.
    fineHousePixel(0xe8f2d5, cx - 10, cy + 1, 1, 6, 0.92);
    fineHousePixel(0x684a3e, cx - 7, cy, 1, 8, 0.9);
    fineHousePixel(0x684a3e, cx - 12, cy + 3, 7, 1, 0.9);
    fineHousePixel(0xe8f2d5, cx + 8, cy + 1, 1, 6, 0.92);
    fineHousePixel(0x684a3e, cx + 11, cy, 1, 8, 0.9);
    fineHousePixel(0x684a3e, cx + 6, cy + 3, 7, 1, 0.9);
    fineHousePixel(0xffffff, cx - 10, cy + 1, 2, 1, 0.82);
    fineHousePixel(0xffffff, cx + 8, cy + 1, 2, 1, 0.82);

    // Door panels, brass handle, threshold and porch support details.
    fineHousePixel(0x9b6a49, cx - 1, cy + 6, 1, 9, 0.9);
    fineHousePixel(0x9b6a49, cx + 3, cy + 6, 1, 9, 0.9);
    fineHousePixel(0xf3d38b, cx + 2, cy + 9, 1, 2, 1);
    fineHousePixel(0x5a453b, cx - 4, cy + 16, 10, 2, 0.95);
    fineHousePixel(0xf0d7a0, cx - 4, cy + 17, 10, 1, 0.92);
    fineHousePixel(trim, cx - 16, cy + 12, 1, 8, 0.88);
    fineHousePixel(trim, cx + 15, cy + 12, 1, 8, 0.88);

    // Small lived-in props: hanging lamp, planter leaves, mailbox and paving.
    fineHousePixel(0xf5d994, cx - 18, cy + 1, 2, 3, 0.96);
    fineHousePixel(0xffefbd, cx - 18, cy + 1, 1, 1, 1);
    fineHousePixel(0x477a45, cx - 13, cy + 11, 2, 3, 0.94);
    fineHousePixel(0x6b9e50, cx - 11, cy + 10, 2, 2, 0.94);
    fineHousePixel(0xd78f9c, cx - 12, cy + 9, 2, 2, 1);
    fineHousePixel(0x6d4937, cx + 19, cy + 11, 3, 5, 0.96);
    fineHousePixel(0xe5c47b, cx + 20, cy + 12, 1, 1, 1);
    fineHousePixel(0xb18c66, cx - 22, cy + 19, 8, 2, 0.68);
    fineHousePixel(0xb18c66, cx + 14, cy + 19, 8, 2, 0.68);

    // Distinct construction marks for the five architectural families.
    if (variant === 0) {
      // Cottage: timber gable braces and a flower-box rim.
      fineHousePixel(trim, cx - 10, cy - 19, 1, 8, 0.96);
      fineHousePixel(trim, cx + 8, cy - 19, 1, 8, 0.96);
      fineHousePixel(0x6d4937, cx - 14, cy + 7, 10, 1, 1);
    } else if (variant === 2) {
      // Forest cabin: visible log ends and a darker stone chimney cap.
      for (let log = 0; log < 5; log += 1) {
        fineHousePixel(0x8b6547, cx - 18, cy - 2 + log * 3, 3, 1, 0.96);
        fineHousePixel(0x8b6547, cx + 15, cy - 2 + log * 3, 3, 1, 0.96);
      }
      fineHousePixel(0x433f4a, cx + 21, cy - 23, 8, 2, 0.96);
    } else if (variant === 4) {
      // Townhouse: balcony rail, floor divider and bay-window highlights.
      fineHousePixel(trim, cx - 12, cy - 17, 24, 1, 0.96);
      fineHousePixel(trim, cx - 11, cy - 22, 1, 5, 0.96);
      fineHousePixel(trim, cx + 10, cy - 22, 1, 5, 0.96);
      for (let rail = -8; rail <= 8; rail += 4) {
        fineHousePixel(0xe8d2a0, cx + rail, cy - 21, 1, 4, 0.9);
      }
    } else if (variant === 6) {
      // Garden home: greenhouse glazing and vine tendrils.
      for (let pane = 0; pane < 4; pane += 1) {
        fineHousePixel(0xe8f2d5, cx + 8 + pane * 2, cy - 1, 1, 7, 0.92);
      }
      fineHousePixel(0x477a45, cx - 23, cy + 4, 1, 8, 0.9);
      fineHousePixel(0x6b9e50, cx - 22, cy + 8, 3, 1, 0.96);
    } else if (variant === 7) {
      // Observatory: segmented brass ring and starlight glints.
      fineHousePixel(0xe5c47b, cx - 8, cy - 29, 16, 1, 0.98);
      fineHousePixel(0x55c8e8, cx - 3, cy - 31, 1, 5, 0.98);
      fineHousePixel(0xffffff, cx + 2, cy - 29, 1, 1, 1);
      fineHousePixel(0xffe7a4, cx + 6, cy - 34, 2, 2, 1);
    }

    return;
  }

  if (type === 'flower') {
    pixel(graphics, 0x405f3c, cx - 13, cy + 9, 26, 4, 0.18);
    pixel(graphics, 0x477a45, cx - 8, cy - 1, 2, 11);
    pixel(graphics, 0x477a45, cx + 1, cy - 3, 2, 13);
    pixel(graphics, 0x477a45, cx + 8, cy + 1, 2, 9);
    pixel(graphics, 0x6b9e50, cx - 12, cy + 3, 6, 3);
    pixel(graphics, 0x6b9e50, cx - 4, cy + 5, 6, 3);
    pixel(graphics, 0x6b9e50, cx + 4, cy + 3, 7, 3);
    const petals = [
      { x: cx - 12, y: cy - 8, color: variant & 1 ? 0xd88eaa : 0xc76e82 },
      { x: cx - 3, y: cy - 12, color: variant & 1 ? 0xe9b45f : 0xe4a45e },
      { x: cx + 6, y: cy - 6, color: variant & 2 ? 0x9f85c0 : 0x8c6aa0 }
    ];
    for (const petal of petals) {
      pixel(graphics, petal.color, petal.x, petal.y, 7, 6);
      pixel(graphics, 0xffd98e, petal.x + 2, petal.y + 2, 3, 3, 0.88);
      pixel(graphics, 0xf0d17b, petal.x + 3, petal.y + 2, 2, 2);
    }
    return;
  }

  if (type === 'portal') {
    pixel(graphics, 0x344638, cx - 19, cy + 14, 38, 4, 0.25);
    pixel(graphics, 0x4c4a58, cx - 18, cy - 20, 36, 36);
    pixel(graphics, 0x81756d, cx - 15, cy - 23, 30, 5);
    pixel(graphics, 0xb4a184, cx - 12, cy - 25, 24, 4);
    pixel(graphics, 0xb4a184, cx - 19, cy - 16, 5, 29);
    pixel(graphics, 0xb4a184, cx + 14, cy - 16, 5, 29);
    pixel(graphics, 0x61566e, cx - 11, cy - 17, 22, 29);
    pixel(graphics, 0x302c50, cx - 8, cy - 14, 16, 24);
    pixel(graphics, 0x493c7e, cx - 6, cy - 12, 12, 19);
    pixel(graphics, 0x8268c6, cx - 3, cy - 10, 5, 16, 0.9);
    pixel(graphics, 0x6cbad2, cx + 3, cy - 8, 2, 12, 0.94);
    pixel(graphics, 0xe5d8ff, cx - 5, cy - 8, 2, 2);
    pixel(graphics, 0xf5e8b0, cx + 7, cy - 20, 3, 3);
    pixel(graphics, 0x78c4cf, cx - 17, cy - 16, 2, 5);
    pixel(graphics, 0x78c4cf, cx + 15, cy - 9, 2, 5);
    return;
  }

  if (type === 'npc' || isWorldCharacterId(type)) {
    drawPixelCharacter(graphics, cx, cy, type === 'npc' ? 'npc_mira' : type);
  }
}

/** Street furniture is part of the shared starter-city renderer, not saved world data. */
export function drawCityFixture(
  graphics: Phaser.GameObjects.Graphics,
  type: CityFixtureType,
  centerX: number,
  centerY: number,
  identity = ''
): void {
  const x = Math.round(centerX);
  const y = Math.round(centerY);
  const seed = hashCell(Math.floor(x / 32), Math.floor(y / 32), hashText(identity));

  if (type === 'lamp') {
    pixel(graphics, 0x344638, x - 8, y + 10, 17, 3, 0.22);
    pixel(graphics, 0x53665b, x - 2, y - 8, 4, 19);
    pixel(graphics, 0x9ba994, x - 1, y - 7, 2, 17);
    pixel(graphics, 0x53665b, x - 6, y - 10, 12, 3);
    pixel(graphics, 0x3c4552, x - 7, y - 17, 14, 9);
    pixel(graphics, 0xb6a06c, x - 5, y - 16, 10, 7);
    pixel(graphics, 0xffe3a0, x - 3, y - 14, 6, 4, 0.96);
    pixel(graphics, 0xffefbd, x - 2, y - 13, 3, 2);
    pixel(graphics, 0x9b7bff, x - 9, y - 19, 2, 2, 0.64);
    return;
  }

  if (type === 'bench') {
    pixel(graphics, 0x344638, x - 14, y + 7, 29, 3, 0.2);
    pixel(graphics, 0x654536, x - 11, y - 3, 22, 4);
    pixel(graphics, 0xa46f46, x - 12, y - 7, 24, 4);
    pixel(graphics, 0xc08a55, x - 11, y - 7, 22, 2);
    pixel(graphics, 0x765039, x - 9, y - 3, 3, 12);
    pixel(graphics, 0x765039, x + 6, y - 3, 3, 12);
    pixel(graphics, 0xd6ae72, x - 10, y - 6, 20, 1, 0.84);
    return;
  }

  if (type === 'fountain') {
    pixel(graphics, 0x344638, x - 22, y + 13, 45, 5, 0.22);
    pixel(graphics, 0x5d6970, x - 20, y - 12, 40, 30);
    pixel(graphics, 0xb4bba3, x - 18, y - 14, 36, 4);
    pixel(graphics, 0x88988a, x - 18, y - 10, 36, 23);
    pixel(graphics, 0x3e8196, x - 15, y - 7, 30, 17);
    pixel(graphics, 0x6ab0b8, x - 12, y - 5, 24, 12);
    pixel(graphics, 0xb5ded0, x - 9, y - 3, 8, 2, 0.9);
    pixel(graphics, 0xe3f2d7, x - 7, y - 4, 3, 1);
    pixel(graphics, 0x6d8fbd, x + 3, y + 2, 9, 2, 0.62);
    pixel(graphics, 0xb5ded0, x + 5, y - 6, 2, 2, 0.9);
    pixel(graphics, 0x9b7bff, x - 2, y - 17, 4, 5, 0.9);
    pixel(graphics, 0x55c8e8, x - 1, y - 21, 2, 4, 0.86);
    pixel(graphics, 0xf3f1ff, x - 1, y - 18, 1, 2);
    pixel(graphics, 0xffe7a4, x + 10, y - 10, 2, 2);
    return;
  }

  if (type === 'market-stall') {
    const awning = (seed & 1) === 0 ? 0xc76e66 : 0x6b8f9c;
    pixel(graphics, 0x344638, x - 19, y + 10, 38, 4, 0.2);
    pixel(graphics, 0x654738, x - 17, y - 2, 34, 13);
    pixel(graphics, 0x9b6d48, x - 16, y - 1, 32, 10);
    pixel(graphics, 0x604439, x - 18, y - 14, 36, 4);
    pixel(graphics, awning, x - 16, y - 13, 32, 8);
    for (let stripe = 0; stripe < 4; stripe += 1) {
      if (stripe % 2 === 0) pixel(graphics, 0xf0d6aa, x - 14 + stripe * 8, y - 12, 6, 6);
    }
    pixel(graphics, 0xf4dba6, x - 15, y - 5, 30, 2);
    pixel(graphics, 0xb66f48, x - 12, y + 1, 7, 5);
    pixel(graphics, 0x83a85b, x - 2, y, 7, 6);
    pixel(graphics, 0xd6a75e, x + 7, y - 1, 5, 6);
    return;
  }

  if (type === 'planter') {
    pixel(graphics, 0x344638, x - 11, y + 7, 23, 3, 0.2);
    pixel(graphics, 0x875340, x - 10, y - 1, 20, 10);
    pixel(graphics, 0xc07b57, x - 11, y - 3, 22, 4);
    pixel(graphics, 0x4e8249, x - 8, y - 11, 5, 11);
    pixel(graphics, 0x70a653, x - 3, y - 14, 6, 14);
    pixel(graphics, 0x568b4b, x + 3, y - 11, 7, 11);
    pixel(graphics, 0xd88eaa, x - 7, y - 14, 3, 3);
    pixel(graphics, 0xf0d17b, x + 4, y - 12, 3, 3);
    pixel(graphics, 0x9b7bff, x + 1, y - 17, 2, 2, 0.8);
    return;
  }

  if (type === 'bridge') {
    pixel(graphics, 0x233e52, x - 19, y + 8, 38, 4, 0.2);
    pixel(graphics, 0x654633, x - 18, y - 8, 36, 18);
    pixel(graphics, 0xa5794b, x - 16, y - 7, 32, 14);
    for (let plank = 0; plank < 5; plank += 1) pixel(graphics, 0x6d4c38, x - 14 + plank * 7, y - 6, 2, 12, 0.68);
    pixel(graphics, 0xc69a62, x - 19, y - 10, 38, 3);
    pixel(graphics, 0xc69a62, x - 19, y + 5, 38, 3);
    pixel(graphics, 0x684c38, x - 18, y - 12, 3, 19);
    pixel(graphics, 0x684c38, x + 15, y - 12, 3, 19);
    return;
  }

  pixel(graphics, 0x344638, x - 7, y + 9, 15, 3, 0.2);
  pixel(graphics, 0x76533d, x - 2, y - 6, 4, 17);
  pixel(graphics, 0x493e56, x - 13, y - 17, 26, 12);
  pixel(graphics, 0x9b7bff, x - 11, y - 15, 22, 8);
  pixel(graphics, 0x55c8e8, x - 8, y - 13, 5, 2);
  pixel(graphics, 0xf3f1ff, x + 1, y - 12, 6, 2);
  pixel(graphics, 0xffe7a4, x + 7, y - 18, 2, 2);
}
