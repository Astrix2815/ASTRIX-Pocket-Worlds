import type Phaser from 'phaser';
import type { DecorationType, TileType } from '../core/world';
import { WORLD_CHARACTER_PIXEL_SIZE, drawPixelCharacter, isWorldCharacterId } from './world-characters';

export const WORLD_ART_STYLE = Object.freeze({
  id: 'silver-neon-chibi-pixel',
  tileSize: 32,
  characterWidth: WORLD_CHARACTER_PIXEL_SIZE.width,
  characterHeight: WORLD_CHARACTER_PIXEL_SIZE.height,
  camera: 'top-down-with-soft-depth'
} as const);

export const TERRAIN_COLORS: Readonly<Record<TileType, number>> = Object.freeze({
  grass: 0x86bd72,
  water: 0x69b8c5,
  stone: 0xaeb8bd,
  sand: 0xe8cb8b
});

const DARK_TERRAIN: Readonly<Record<TileType, number>> = Object.freeze({
  grass: 0x527b58,
  water: 0x397f91,
  stone: 0x697d89,
  sand: 0xb18a58
});

const LIGHT_TERRAIN: Readonly<Record<TileType, number>> = Object.freeze({
  grass: 0xb7dc91,
  water: 0xb1e5df,
  stone: 0xe0e7df,
  sand: 0xffe8b1
});

const VARIATION_TINTS = [-5, -2, 2, 5] as const;

export function getTileVariationIndex(x: number, y: number): number {
  const mixed = Math.imul((x | 0) + 37, 73856093) ^ Math.imul((y | 0) + 71, 19349663);
  return (mixed >>> 0) % VARIATION_TINTS.length;
}

function tint(color: number, amount: number): number {
  const r = Math.max(0, Math.min(255, ((color >>> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((color >>> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (color & 0xff) + amount));
  return (r << 16) | (g << 8) | b;
}

/** Paint a terrain square as crisp pixel clusters with a shared upper-left light source. */
export function drawWorldTile(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  tile: TileType,
  cellX = Math.floor(x / WORLD_ART_STYLE.tileSize),
  cellY = Math.floor(y / WORLD_ART_STYLE.tileSize)
): void {
  const variation = getTileVariationIndex(cellX, cellY);
  const tintAmount = VARIATION_TINTS[variation];
  const base = tint(TERRAIN_COLORS[tile], tintAmount);
  const light = tint(LIGHT_TERRAIN[tile], tintAmount);
  const dark = tint(DARK_TERRAIN[tile], tintAmount);

  graphics.fillStyle(dark, 1);
  graphics.fillRect(x, y, 32, 32);
  graphics.fillStyle(base, 1);
  graphics.fillRect(x + 1, y + 1, 30, 29);
  graphics.fillStyle(light, 0.78);
  graphics.fillRect(x + 2, y + 2, 27, 2);
  graphics.fillRect(x + 2, y + 4, 2, 21);
  graphics.fillStyle(dark, 0.42);
  graphics.fillRect(x + 1, y + 29, 30, 2);
  graphics.fillRect(x + 29, y + 4, 2, 25);

  if (tile === 'grass') {
    graphics.fillStyle(0xc8e89b, 0.9);
    graphics.fillRect(x + 5 + variation * 3, y + 8, 2, 2);
    graphics.fillRect(x + 7 + variation * 3, y + 6, 1, 2);
    graphics.fillRect(x + 19 - variation * 2, y + 19, 2, 2);
    graphics.fillRect(x + 21 - variation * 2, y + 17, 1, 2);
    graphics.fillStyle(0x5f9b62, 0.8);
    graphics.fillRect(x + 11, y + 24 - variation, 3, 2);
    graphics.fillRect(x + 24, y + 7 + variation, 2, 2);
  } else if (tile === 'water') {
    graphics.fillStyle(0xd4f4e8, 0.9);
    graphics.fillRect(x + 4 + variation, y + 8, 8, 2);
    graphics.fillRect(x + 8 + variation, y + 6, 3, 1);
    graphics.fillRect(x + 18 - variation, y + 20, 8, 2);
    graphics.fillRect(x + 22 - variation, y + 18, 3, 1);
    graphics.fillStyle(0x3e91a7, 0.48);
    graphics.fillRect(x + 8, y + 15, 10, 1);
    graphics.fillRect(x + 22, y + 11, 5, 1);
    graphics.fillStyle(0xffffff, 0.7);
    graphics.fillRect(x + 6, y + 7, 2, 1);
  } else if (tile === 'stone') {
    graphics.fillStyle(0xe7eee6, 0.8);
    graphics.fillRect(x + 4, y + 6, 10, 2);
    graphics.fillRect(x + 4, y + 8, 7, 4);
    graphics.fillRect(x + 17, y + 17, 10, 2);
    graphics.fillRect(x + 23, y + 19, 4, 5);
    graphics.fillStyle(0x718591, 0.48);
    graphics.fillRect(x + 7, y + 22, 5, 2);
    graphics.fillRect(x + 16, y + 10, 3, 2);
  } else {
    graphics.fillStyle(0xffedbd, 0.85);
    graphics.fillRect(x + 5 + variation, y + 8, 3, 2);
    graphics.fillRect(x + 20, y + 21 - variation, 4, 2);
    graphics.fillRect(x + 24, y + 11, 2, 1);
    graphics.fillStyle(0xc69d67, 0.5);
    graphics.fillRect(x + 12, y + 15, 2, 2);
    graphics.fillRect(x + 25, y + 10, 1, 2);
  }
}

/** Draw voxel-toy props using square pixel clusters rather than vector-rounded shapes. */
export function drawWorldDecoration(
  graphics: Phaser.GameObjects.Graphics,
  type: DecorationType,
  centerX = 0,
  centerY = 0
): void {
  if (type === 'tree') {
    graphics.fillStyle(0x34485a, 0.22);
    graphics.fillRect(centerX - 12, centerY + 10, 24, 3);
    graphics.fillRect(centerX - 7, centerY + 8, 14, 2);
    graphics.fillStyle(0x684d3a, 1);
    graphics.fillRect(centerX - 4, centerY - 2, 9, 16);
    graphics.fillStyle(0x98704a, 1);
    graphics.fillRect(centerX - 4, centerY - 2, 3, 13);
    graphics.fillStyle(0x315c4d, 1);
    graphics.fillRect(centerX - 13, centerY - 13, 26, 18);
    graphics.fillRect(centerX - 9, centerY - 18, 18, 6);
    graphics.fillRect(centerX - 16, centerY - 8, 6, 10);
    graphics.fillRect(centerX + 10, centerY - 9, 6, 11);
    graphics.fillStyle(0x4f8d61, 1);
    graphics.fillRect(centerX - 11, centerY - 14, 22, 14);
    graphics.fillRect(centerX - 7, centerY - 19, 14, 5);
    graphics.fillRect(centerX - 14, centerY - 8, 4, 8);
    graphics.fillRect(centerX + 10, centerY - 8, 4, 8);
    graphics.fillStyle(0x75ae72, 1);
    graphics.fillRect(centerX - 7, centerY - 15, 8, 4);
    graphics.fillRect(centerX + 4, centerY - 9, 5, 4);
    graphics.fillStyle(0xc4df91, 0.9);
    graphics.fillRect(centerX - 5, centerY - 14, 3, 2);
    graphics.fillRect(centerX + 5, centerY - 8, 2, 2);
  } else if (type === 'house') {
    graphics.fillStyle(0x34485a, 0.22);
    graphics.fillRect(centerX - 14, centerY + 11, 29, 3);
    graphics.fillRect(centerX - 8, centerY + 9, 17, 2);
    graphics.fillStyle(0x7d594f, 1);
    graphics.fillRect(centerX - 15, centerY - 10, 30, 5);
    graphics.fillRect(centerX - 11, centerY - 15, 22, 5);
    graphics.fillRect(centerX - 6, centerY - 20, 12, 5);
    graphics.fillRect(centerX - 2, centerY - 23, 4, 3);
    graphics.fillStyle(0xb96f66, 1);
    graphics.fillRect(centerX - 13, centerY - 10, 26, 4);
    graphics.fillRect(centerX - 9, centerY - 14, 18, 4);
    graphics.fillRect(centerX - 5, centerY - 18, 10, 4);
    graphics.fillRect(centerX - 1, centerY - 21, 2, 3);
    graphics.fillStyle(0xe59b89, 1);
    graphics.fillRect(centerX - 10, centerY - 14, 7, 3);
    graphics.fillRect(centerX - 5, centerY - 18, 5, 3);
    graphics.fillStyle(0xb07d58, 1);
    graphics.fillRect(centerX - 12, centerY - 5, 25, 18);
    graphics.fillStyle(0xf0d9aa, 1);
    graphics.fillRect(centerX - 11, centerY - 5, 22, 15);
    graphics.fillStyle(0xd1b17d, 1);
    graphics.fillRect(centerX + 6, centerY - 5, 5, 15);
    graphics.fillStyle(0x7d594f, 1);
    graphics.fillRect(centerX - 3, centerY + 1, 7, 9);
    graphics.fillStyle(0x90c7d2, 1);
    graphics.fillRect(centerX - 9, centerY - 2, 5, 5);
    graphics.fillStyle(0xffefc7, 0.95);
    graphics.fillRect(centerX - 8, centerY - 1, 2, 2);
  } else if (type === 'flower') {
    graphics.fillStyle(0x486f53, 1);
    graphics.fillRect(centerX - 1, centerY - 1, 3, 12);
    graphics.fillRect(centerX - 7, centerY + 2, 6, 2);
    graphics.fillRect(centerX + 2, centerY + 5, 6, 2);
    graphics.fillStyle(0x4f8d61, 1);
    graphics.fillRect(centerX - 8, centerY - 10, 7, 6);
    graphics.fillRect(centerX + 2, centerY - 10, 7, 6);
    graphics.fillRect(centerX - 8, centerY - 3, 7, 6);
    graphics.fillRect(centerX + 2, centerY - 3, 7, 6);
    graphics.fillStyle(0xe88fa9, 1);
    graphics.fillRect(centerX - 6, centerY - 9, 5, 5);
    graphics.fillRect(centerX + 3, centerY - 9, 5, 5);
    graphics.fillRect(centerX - 6, centerY - 2, 5, 5);
    graphics.fillRect(centerX + 3, centerY - 2, 5, 5);
    graphics.fillStyle(0xffd979, 1);
    graphics.fillRect(centerX - 2, centerY - 6, 5, 5);
    graphics.fillStyle(0xffffff, 0.85);
    graphics.fillRect(centerX - 5, centerY - 8, 2, 2);
  } else if (type === 'portal') {
    graphics.fillStyle(0x26304d, 0.28);
    graphics.fillRect(centerX - 15, centerY + 11, 30, 3);
    graphics.fillRect(centerX - 9, centerY + 9, 18, 2);
    graphics.fillStyle(0x26304d, 1);
    graphics.fillRect(centerX - 14, centerY - 18, 28, 32);
    graphics.fillRect(centerX - 10, centerY - 22, 20, 4);
    graphics.fillStyle(0x9b7bff, 1);
    graphics.fillRect(centerX - 11, centerY - 17, 22, 28);
    graphics.fillRect(centerX - 7, centerY - 21, 14, 4);
    graphics.fillStyle(0x242b4c, 1);
    graphics.fillRect(centerX - 7, centerY - 14, 14, 22);
    graphics.fillStyle(0x55c8e8, 0.8);
    graphics.fillRect(centerX - 5, centerY - 11, 10, 16);
    graphics.fillRect(centerX - 3, centerY - 14, 6, 3);
    graphics.fillStyle(0xe2faff, 0.9);
    graphics.fillRect(centerX - 3, centerY - 8, 3, 2);
    graphics.fillRect(centerX + 2, centerY - 1, 2, 2);
    graphics.fillStyle(0xf3f1ff, 0.95);
    graphics.fillRect(centerX - 14, centerY - 20, 4, 3);
    graphics.fillRect(centerX + 10, centerY - 7, 3, 3);
  } else if (type === 'npc' || isWorldCharacterId(type)) {
    drawPixelCharacter(graphics, centerX, centerY, type === 'npc' ? 'npc_mira' : type);
  }
}
