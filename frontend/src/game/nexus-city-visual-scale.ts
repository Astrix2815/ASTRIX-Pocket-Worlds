/**
 * One visual contract for Nexus City. Logical cell sizes and saved world
 * coordinates remain unchanged; only the presentation layer uses these values.
 */
export const NEXUS_CITY_VISUAL_SCALE = Object.freeze({
  actorHeightPx: 84,
  desktopCameraZoom: 1.45,
  mobileCameraZoom: 0.90,
  buildingFit: 1.02,
  tree: 1.46,
  woodlandTree: 1.62,
  fixtureSmall: 1.38,
  fixtureMedium: 1.28,
  fixtureLarge: 1.36,
  heartroot: 0.30,
  elevationStepPx: 20
} as const);
