/**
 * Nexus City camera scale follows the native 16px source-tile grid.
 * Desktop keeps 32px navigation tiles; portrait phones display them at 16px
 * so districts and nearby residents remain readable without cropped edges.
 */
export const NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT = 560;
export const NEXUS_CITY_MOBILE_CAMERA_ZOOM = 0.5;
export const NEXUS_CITY_DESKTOP_CAMERA_ZOOM = 1;

export function getNexusCityCameraZoom(viewportWidth:number):number {
  if(!Number.isFinite(viewportWidth)||viewportWidth<=0)return NEXUS_CITY_DESKTOP_CAMERA_ZOOM;
  return viewportWidth<NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT
    ? NEXUS_CITY_MOBILE_CAMERA_ZOOM
    : NEXUS_CITY_DESKTOP_CAMERA_ZOOM;
}
