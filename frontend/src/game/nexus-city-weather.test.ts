import { describe, expect, it } from 'vitest';
import { getNexusMistFrame, getNexusRainFrame } from './nexus-city-weather';

describe('Nexus City viewport weather', () => {
  it('produces deterministic, moving rain at desktop and mobile sizes', () => {
    for (const [width, height] of [[1440, 900], [390, 844]] as const) {
      const frame = getNexusRainFrame(width, height, 1000);
      expect(frame).toEqual(getNexusRainFrame(width, height, 1000));
      expect(frame).not.toEqual(getNexusRainFrame(width, height, 1200));
      expect(frame.length).toBeGreaterThan(0);
      expect(frame.every(drop => drop.x >= -10 && drop.x < width + 10 &&
        drop.y >= -10 && drop.y < height + 10 && drop.opacity > 0 && drop.opacity < 1)).toBe(true);
    }
  });
  it('moves mist in bounded bands and ignores invalid viewports', () => {
    const bands = getNexusMistFrame(390, 844, 1000);
    expect(bands).toHaveLength(7);
    expect(bands).not.toEqual(getNexusMistFrame(390, 844, 2000));
    expect(bands.every(band => band.width > 0 && band.height > 0 && band.y < 844)).toBe(true);
    expect(getNexusRainFrame(0, 10, 1)).toEqual([]);
    expect(getNexusMistFrame(10, NaN, 1)).toEqual([]);
  });
});
