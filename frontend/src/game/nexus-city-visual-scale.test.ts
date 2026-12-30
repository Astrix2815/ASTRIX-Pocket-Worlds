import { describe, expect, it } from 'vitest';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

describe('Nexus City shared visual scale', () => {
  it('uses one actor height across native characters, source rigs and imported avatars', () => {
    expect(NEXUS_CITY_VISUAL_SCALE.actorHeightPx).toBe(72);
    expect(28 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 28)).toBe(72);
    expect(116 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 116)).toBe(72);
    expect(108 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 108)).toBe(72);
  });

  it('keeps camera, buildings, fixtures, trees and elevation under one style contract', () => {
    expect(NEXUS_CITY_VISUAL_SCALE.desktopCameraZoom).toBe(1.32);
    expect(NEXUS_CITY_VISUAL_SCALE.mobileCameraZoom).toBe(0.82);
    expect(NEXUS_CITY_VISUAL_SCALE.buildingFit).toBeGreaterThan(0.9);
    expect(NEXUS_CITY_VISUAL_SCALE.fixtureSmall).toBeGreaterThan(1);
    expect(NEXUS_CITY_VISUAL_SCALE.elevationStepPx).toBe(16);
    expect(NEXUS_CITY_VISUAL_SCALE.heartroot).toBeLessThan(0.5);
  });
});
