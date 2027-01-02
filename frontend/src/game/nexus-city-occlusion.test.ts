import { describe, expect, it } from 'vitest';
import { getNexusOcclusionAlpha } from './nexus-city-occlusion';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

const bounds = { left: 0, top: 0, right: 100, bottom: 120 };
describe('Nexus City foreground occlusion', () => {
  it('fades overlapping foreground scenery while keeping its shape visible', () => {
    expect(getNexusOcclusionAlpha(bounds, 20, { x: 50, y: 110 }, 10)).toBe(0.36);
    expect(getNexusOcclusionAlpha(bounds, 20, { x: 150, y: 110 }, 10)).toBe(1);
  });
  it('uses the full foot-anchored actor silhouette, including head and feet', () => {
    expect(getNexusOcclusionAlpha(
      { left: 44, top: 20, right: 56, bottom: 32 }, 20, { x: 50, y: 110 }, 10
    )).toBe(0.36);
    expect(getNexusOcclusionAlpha(
      { left: 44, top: 108, right: 56, bottom: 120 }, 20, { x: 50, y: 110 }, 10
    )).toBe(0.36);
  });
  it('keeps scenery behind the player and nonoverlapping scenery opaque', () => {
    expect(getNexusOcclusionAlpha(bounds, 10, { x: 50, y: 110 }, 20)).toBe(1);
    expect(getNexusOcclusionAlpha(bounds, 20, { x: 50, y: 240 }, 10)).toBe(1);
  });
  it('uses the shared actor silhouette height when callers omit an override', () => {
    expect(getNexusOcclusionAlpha(
      { left: 44, top: 1, right: 56, bottom: 8 }, 20,
      { x: 50, y: 110 }, 10
    )).toBe(NEXUS_CITY_VISUAL_SCALE.actorHeightPx >= 109 ? 0.36 : 1);
  });
  it('rejects malformed bounds without making scenery disappear', () => {
    expect(getNexusOcclusionAlpha(
      { left: 10, top: 10, right: 0, bottom: 0 }, 20, { x: 5, y: 5 }, 10
    )).toBe(1);
    expect(getNexusOcclusionAlpha(bounds, 20, { x: Number.NaN, y: 110 }, 10)).toBe(1);
  });
});
