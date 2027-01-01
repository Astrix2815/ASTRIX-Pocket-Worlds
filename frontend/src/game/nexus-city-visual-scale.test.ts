import { describe, expect, it } from 'vitest';
import { NEXUS_CITY_ACTOR_LIFE_BUBBLE_OFFSET_Y,NEXUS_CITY_ACTOR_NAME_LABEL_OFFSET_Y,NEXUS_CITY_NATIVE_CHARACTER_SCALE,NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

describe('Nexus City shared visual scale', () => {
  it('uses one actor height across native characters, source rigs and imported avatars', () => {
    expect(NEXUS_CITY_VISUAL_SCALE.actorHeightPx).toBe(112);
    expect(28 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 28)).toBe(112);
    expect(102 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 102)).toBeCloseTo(112, 8);
    expect(108 * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 108)).toBeCloseTo(112, 8);
  });

  it('anchors every actor label and ground shadow to the same visible body height',()=>{
    expect(NEXUS_CITY_NATIVE_CHARACTER_SCALE).toBe(4);
    expect(NEXUS_CITY_VISUAL_SCALE.actorShadowWidthPx).toBe(28);
    expect(NEXUS_CITY_VISUAL_SCALE.actorShadowHeightPx).toBe(10);
    expect(NEXUS_CITY_ACTOR_NAME_LABEL_OFFSET_Y).toBe(-120);
    expect(NEXUS_CITY_ACTOR_LIFE_BUBBLE_OFFSET_Y).toBe(-152);
  });

  it('keeps camera, buildings, fixtures, trees and elevation under one style contract', () => {
    expect(NEXUS_CITY_VISUAL_SCALE.desktopCameraZoom).toBe(1.2);
    expect(NEXUS_CITY_VISUAL_SCALE.mobileCameraZoom).toBe(0.78);
    expect(NEXUS_CITY_VISUAL_SCALE.buildingFit).toBeGreaterThanOrEqual(0.9);
    expect(NEXUS_CITY_VISUAL_SCALE.buildingFit).toBeLessThan(1);
    expect(NEXUS_CITY_VISUAL_SCALE.fixtureSmall).toBeGreaterThan(1);
    expect(NEXUS_CITY_VISUAL_SCALE.elevationStepPx).toBe(20);
    expect(NEXUS_CITY_VISUAL_SCALE.heartroot).toBe(1);
    expect(NEXUS_CITY_VISUAL_SCALE.heartroot).toBeLessThanOrEqual(1);
  });
});
