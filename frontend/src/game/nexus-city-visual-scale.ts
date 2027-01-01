/**
 * One visual contract for Nexus City. Logical cell sizes and saved world
 * coordinates remain unchanged; only the presentation layer uses these values.
 */
export const NEXUS_CITY_VISUAL_SCALE = Object.freeze({
  actorHeightPx: 104,
  desktopCameraZoom: 1.2,
  mobileCameraZoom: 0.78,
  buildingFit: 0.92,
  tree: 1.46,
  woodlandTree: 1.62,
  fixtureSmall: 1.38,
  fixtureMedium: 1.28,
  fixtureLarge: 1.36,
  heartroot: 0.30,
  elevationStepPx: 20
} as const);
