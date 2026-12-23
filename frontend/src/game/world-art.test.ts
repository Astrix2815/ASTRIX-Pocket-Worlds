import { describe, expect, it } from 'vitest';
import { TERRAIN_COLORS, WORLD_ART_STYLE, getTileVariationIndex } from './world-art';

describe('ASTRIX Nexus City pixel art direction', () => {
  it('keeps the shared terrain grid while preserving the existing taller chibi character scale', () => {
    expect(WORLD_ART_STYLE.tileSize).toBe(32);
    expect(WORLD_ART_STYLE.characterHeight).toBeGreaterThan(WORLD_ART_STYLE.tileSize);
    expect(WORLD_ART_STYLE.id).toBe('astrix-nexus-city-pixel');
    expect(WORLD_ART_STYLE.camera).toBe('top-down-with-depth-sorted-city');
  });

  it('defines a readable natural palette for every supported terrain tile', () => {
    expect(Object.keys(TERRAIN_COLORS).sort()).toEqual(['grass', 'sand', 'stone', 'water']);
    for (const color of Object.values(TERRAIN_COLORS)) {
      expect(Number.isInteger(color)).toBe(true);
      expect(color).toBeGreaterThanOrEqual(0);
      expect(color).toBeLessThanOrEqual(0xffffff);
    }
  });

  it('uses all four stable texture variants without depending on random state', () => {
    const values = new Set<number>();
    for (let y = 0; y < 24; y += 1) {
      for (let x = 0; x < 24; x += 1) {
        const value = getTileVariationIndex(x, y);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(4);
        expect(getTileVariationIndex(x, y)).toBe(value);
        values.add(value);
      }
    }
    expect(values.size).toBe(4);
  });
});
