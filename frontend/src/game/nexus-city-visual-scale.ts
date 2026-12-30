/**
 * One visual contract for Nexus City. Logical cell sizes and saved world
 * coordinates remain unchanged; only the presentation layer uses these values.
 */
export const NEXUS_CITY_VISUAL_SCALE = Object.freeze({
  actorHeightPx: 72,
  desktopCameraZoom: 1.32,
  mobileCameraZoom: 0.82,
  buildingFit: 0.96,
  tree: 1.38,
  woodlandTree: 1.52,
  fixtureSmall: 1.28,
  fixtureMedium: 1.18,
  fixtureLarge: 1.30,
  heartroot: 0.42,
  elevationStepPx: 16
} as const);
