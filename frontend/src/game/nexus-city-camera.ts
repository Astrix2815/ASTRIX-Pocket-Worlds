/**
 * Nexus City camera scales preserve the 2:1 world grid while making roads,
 * buildings and residents easier to read on desktop and portrait phones.
 */
export const NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT = 560;
export const NEXUS_CITY_MOBILE_CAMERA_ZOOM = 0.625;
export const NEXUS_CITY_DESKTOP_CAMERA_ZOOM = 1.125;

export function getNexusCityCameraZoom(viewportWidth:number):number {
  if(!Number.isFinite(viewportWidth)||viewportWidth<=0)return NEXUS_CITY_DESKTOP_CAMERA_ZOOM;
  return viewportWidth<NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT
    ? NEXUS_CITY_MOBILE_CAMERA_ZOOM
    : NEXUS_CITY_DESKTOP_CAMERA_ZOOM;
}
