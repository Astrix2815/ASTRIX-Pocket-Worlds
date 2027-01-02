import { describe, expect, it } from 'vitest';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

describe('Nexus City shared visual scale', () => {
  it('defines one shared authoring grid and 2.5D world geometry contract', () => {
    expect(NEXUS_CITY_VISUAL_SCALE).toMatchObject({navigationTilePx:32,sourcePixelTilePx:16,rasterRenderScale:2,isoTileWidthPx:64,isoTileHeightPx:32,pixelSnapPx:2,actorNativeHeightPx:28,actorSourceVisibleHeightPx:102,actorImportedVisibleHeightPx:108,elevationStepPx:20,maximumElevationLevels:2,foundationDepthPx:16,structureSideFacePx:12,tileBevelPx:2,lightDirection:'upper-left',shadowOffsetX:6,shadowOffsetY:8,shadowAlpha:0.18});
  });

  it('uses one actor height across native characters, source rigs and imported avatars', () => {
    expect(NEXUS_CITY_VISUAL_SCALE.actorHeightPx).toBe(88);
    expect(-NEXUS_CITY_VISUAL_SCALE.actorHeightPx - NEXUS_CITY_VISUAL_SCALE.actorNameLabelGapPx).toBe(-96);
    expect(-NEXUS_CITY_VISUAL_SCALE.actorHeightPx - NEXUS_CITY_VISUAL_SCALE.actorLifeBubbleGapPx).toBe(-128);
    expect(NEXUS_CITY_VISUAL_SCALE.actorShadowWidthPx).toBe(32);
    expect(NEXUS_CITY_VISUAL_SCALE.actorShadowHeightPx).toBe(10);
    expect(NEXUS_CITY_VISUAL_SCALE.actorNativeHeightPx * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / NEXUS_CITY_VISUAL_SCALE.actorNativeHeightPx)).toBeCloseTo(88, 8);
    expect(NEXUS_CITY_VISUAL_SCALE.actorSourceVisibleHeightPx * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / NEXUS_CITY_VISUAL_SCALE.actorSourceVisibleHeightPx)).toBeCloseTo(88, 8);
    expect(NEXUS_CITY_VISUAL_SCALE.actorImportedVisibleHeightPx * (NEXUS_CITY_VISUAL_SCALE.actorHeightPx / NEXUS_CITY_VISUAL_SCALE.actorImportedVisibleHeightPx)).toBeCloseTo(88, 8);
  });

  it('keeps camera, buildings, fixtures, trees and elevation under one style contract', () => {
    expect(NEXUS_CITY_VISUAL_SCALE.desktopCameraZoom).toBe(1.24);
    expect(NEXUS_CITY_VISUAL_SCALE.mobileCameraZoom).toBe(0.82);
    expect(NEXUS_CITY_VISUAL_SCALE.buildingFit).toBeGreaterThanOrEqual(0.9);
    expect(NEXUS_CITY_VISUAL_SCALE.buildingFit).toBeLessThan(1);
    expect(NEXUS_CITY_VISUAL_SCALE.fixtureSmall).toBeGreaterThan(1);
    expect(NEXUS_CITY_VISUAL_SCALE.elevationStepPx).toBe(20);
    expect(NEXUS_CITY_VISUAL_SCALE.heartroot).toBeGreaterThanOrEqual(0.75);
    expect(NEXUS_CITY_VISUAL_SCALE.heartroot).toBeLessThanOrEqual(1);
  });
});
