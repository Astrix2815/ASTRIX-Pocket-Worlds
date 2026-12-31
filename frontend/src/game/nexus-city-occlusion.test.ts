import { describe, expect, it } from 'vitest';
import { getNexusOcclusionAlpha } from './nexus-city-occlusion';

const bounds = { left: 0, top: 0, right: 100, bottom: 120 };
describe('Nexus City foreground occlusion', () => {
  it('fades overlapping foreground scenery and restores it when the player moves away', () => {
    expect(getNexusOcclusionAlpha(bounds, 20, { x: 50, y: 110 }, 10)).toBe(0.18);
    expect(getNexusOcclusionAlpha(bounds, 20, { x: 150, y: 110 }, 10)).toBe(1);
  });
  it('keeps scenery behind the player and nonoverlapping scenery opaque', () => {
    expect(getNexusOcclusionAlpha(bounds, 10, { x: 50, y: 110 }, 20)).toBe(1);
    expect(getNexusOcclusionAlpha(bounds, 20, { x: 50, y: 210 }, 10)).toBe(1);
  });
});
