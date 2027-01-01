import { describe, expect, it } from 'vitest';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

describe('Nexus City shared visual scale', () => {
  it('uses one actor height across native characters, source rigs and imported avatars', () => {
    expect(NEXUS_CITY_VISUAL_SCALE.actorHeightPx).toBe(110);
    expect(-NEXUS_CITY_VISUAL_SCALE.actorHeightPx - NEXUS_CITY_VISUAL_SCALE.actorNameLabelGapPx).toBe(-118);
    expect(-NEXUS_CITY_VISUAL_SCALE.actorHeightPx - NEXUS_CITY_VISUAL_SCALE.actorLifeBubbleGapPx).toBe(-150);
    expect(NEXUS_CITY_VISUAL_SCALE.actorShadowWidthPx).toBe(36);
    expect(NEXUS_CITY_VISUAL_SCALE.actorShadowHeightPx).toBe(12);
    expect(28 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 28)).toBeCloseTo(110, 8);
    expect(102 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 102)).toBeCloseTo(110, 8);
    expect(108 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 108)).toBeCloseTo(110, 8);
  });

  it('keeps camera, buildings, fixtures, trees and elevation under one style contract', () => {
    expect(NEXUS_CITY_VISUAL_SCALE.desktopCameraZoom).toBe(1.24);
    expect(NEXUS_CITY_VISUAL_SCALE.mobileCameraZoom).toBe(0.82);
    expect(NEXUS_CITY_VISUAL_SCALE.buildingFit).toBeGreaterThanOrEqual(0.9);
    expect(NEXUS_CITY_VISUAL_SCALE.buildingFit).toBeLessThan(1);
    expect(NEXUS_CITY_VISUAL_SCALE.fixtureSmall).toBeGreaterThan(1);
    expect(NEXUS_CITY_VISUAL_SCALE.elevationStepPx).toBe(20);
    expect(NEXUS_CITY_VISUAL_SCALE.heartroot).toBeLessThan(0.35);
  });
});
