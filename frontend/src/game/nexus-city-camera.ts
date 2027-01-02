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

export interface NexusCityLandmarkBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface NexusCityLandmarkCameraFrame {
  zoom: number;
  centerX: number;
  centerY: number;
}

/**
 * Frame one oversized landmark without changing logical navigation or the
 * responsive town camera. The same math fits wide desktop and narrow portrait
 * viewports, keeping the complete canopy and root footprint inside the view.
 */
export function getNexusCityLandmarkCameraFrame(
  viewport: { width: number; height: number },
  bounds: NexusCityLandmarkBounds,
  preferredZoom: number
): NexusCityLandmarkCameraFrame | undefined {
  const width = bounds.right - bounds.left;
  const height = bounds.bottom - bounds.top;
  if (![viewport.width, viewport.height, width, height, preferredZoom].every(Number.isFinite) ||
      viewport.width <= 0 || viewport.height <= 0 || width <= 0 || height <= 0 || preferredZoom <= 0) {
    return undefined;
  }
  const marginX = Math.max(16, Math.min(96, viewport.width * 0.06));
  const marginY = Math.max(20, Math.min(96, viewport.height * 0.08));
  const availableWidth = Math.max(1, viewport.width - marginX * 2);
  const availableHeight = Math.max(1, viewport.height - marginY * 2);
  const fitZoom = Math.min(availableWidth / width, availableHeight / height);
  const zoom = Math.min(preferredZoom, fitZoom);
  if (!Number.isFinite(zoom) || zoom <= 0) return undefined;
  return {
    zoom: Math.max(0.2, zoom),
    centerX: (bounds.left + bounds.right) / 2,
    centerY: (bounds.top + bounds.bottom) / 2
  };
}

/** Fit the isometric city inside the viewport with a small margin. */
export function getNexusCityOverviewZoom(
  viewport: { width: number; height: number },
  world: { width: number; height: number }
): number {
  if (![viewport.width, viewport.height, world.width, world.height].every(n => Number.isFinite(n) && n > 0)) return 1;
  return Math.min(viewport.width / world.width, viewport.height / world.height) * 0.92;
}
