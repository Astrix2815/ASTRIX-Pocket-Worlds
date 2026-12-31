import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

/**
 * Nexus City camera scales use the same shared visual contract as the actor,
 * building and fixture renderers. Logical map coordinates are not changed.
 */
export const NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT = 560;
export const NEXUS_CITY_MOBILE_CAMERA_ZOOM = NEXUS_CITY_VISUAL_SCALE.mobileCameraZoom;
export const NEXUS_CITY_DESKTOP_CAMERA_ZOOM = NEXUS_CITY_VISUAL_SCALE.desktopCameraZoom;

export function getNexusCityCameraZoom(viewportWidth:number):number {
  if(!Number.isFinite(viewportWidth)||viewportWidth<=0)return NEXUS_CITY_DESKTOP_CAMERA_ZOOM;
  return viewportWidth<NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT
    ? NEXUS_CITY_MOBILE_CAMERA_ZOOM
    : NEXUS_CITY_DESKTOP_CAMERA_ZOOM;
}

/** Fit the isometric city inside the viewport with a small margin. */
export function getNexusCityOverviewZoom(
  viewport: { width: number; height: number },
  world: { width: number; height: number }
): number {
  if (![viewport.width, viewport.height, world.width, world.height].every(n => Number.isFinite(n) && n > 0)) return 1;
  return Math.min(viewport.width / world.width, viewport.height / world.height) * 0.92;
}
