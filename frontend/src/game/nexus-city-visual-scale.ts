/**
 * One visual contract for Nexus City. Logical cell sizes and saved world
 * coordinates remain unchanged; only the presentation layer uses these values.
 */
export const NEXUS_CITY_VISUAL_SCALE = Object.freeze({
  // Shared world-space authoring and presentation grid. Saved navigation remains 32px.
  navigationTilePx: 32,
  sourcePixelTilePx: 16,
  rasterRenderScale: 2,
  isoTileWidthPx: 64,
  isoTileHeightPx: 32,
  pixelSnapPx: 2,
  actorNativeHeightPx: 28,
  actorSourceVisibleHeightPx: 102,
  actorImportedVisibleHeightPx: 108,
  actorHeightPx: 110,
  actorNameLabelGapPx: 8,
  actorLifeBubbleGapPx: 40,
  actorShadowWidthPx: 36,
  actorShadowHeightPx: 12,
  desktopCameraZoom: 1.24,
  mobileCameraZoom: 0.82,
  buildingFit: 0.96,
  tree: 1.5,
  woodlandTree: 1.68,
  fixtureSmall: 1.38,
  fixtureMedium: 1.34,
  fixtureLarge: 1.42,
  heartroot: 0.30,
  elevationStepPx: 20,
  maximumElevationLevels: 2,
  foundationDepthPx: 16,
  structureSideFacePx: 12,
  tileBevelPx: 2,
  lightDirection: 'upper-left',
  shadowOffsetX: 6,
  shadowOffsetY: 8,
  shadowAlpha: 0.18
} as const);
