/**
 * One visual contract for Nexus City. Logical cell sizes and saved world
 * coordinates remain unchanged; only the presentation layer uses these values.
 *
 * Keep actors and landmarks readable at the same camera scale. In particular,
 * Heartroot is a district landmark, not a small decorative prop.
 */
export const NEXUS_CITY_VISUAL_SCALE = Object.freeze({
  actorHeightPx: 112,
  actorShadowWidthPx: 28,
  actorShadowHeightPx: 10,
  desktopCameraZoom: 1.2,
  mobileCameraZoom: 0.78,
  buildingFit: 0.92,
  tree: 1.46,
  woodlandTree: 1.62,
  fixtureSmall: 1.38,
  fixtureMedium: 1.28,
  fixtureLarge: 1.36,
  heartroot: 1.0,
  elevationStepPx: 20
} as const);

/** Native 28px procedural residents use the same visible height as source rigs. */
export const NEXUS_CITY_NATIVE_CHARACTER_SCALE =
  NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 28;
export const NEXUS_CITY_ACTOR_NAME_LABEL_OFFSET_Y =
  -NEXUS_CITY_VISUAL_SCALE.actorHeightPx - 8;
export const NEXUS_CITY_ACTOR_LIFE_BUBBLE_OFFSET_Y =
  -NEXUS_CITY_VISUAL_SCALE.actorHeightPx - 40;
