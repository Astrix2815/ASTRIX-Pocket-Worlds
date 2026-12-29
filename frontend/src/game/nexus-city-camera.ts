/**
 * Nexus City camera scales preserve the 2:1 world grid while making roads,
 * buildings and residents easier to read on desktop and portrait phones.
 */
export const NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT = 560;
export const NEXUS_CITY_MOBILE_CAMERA_ZOOM = 0.7;
export const NEXUS_CITY_DESKTOP_CAMERA_ZOOM = 1.2;

export function getNexusCityCameraZoom(viewportWidth:number):number {
  if(!Number.isFinite(viewportWidth)||viewportWidth<=0)return NEXUS_CITY_DESKTOP_CAMERA_ZOOM;
  return viewportWidth<NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT
    ? NEXUS_CITY_MOBILE_CAMERA_ZOOM
    : NEXUS_CITY_DESKTOP_CAMERA_ZOOM;
}

export const NEXUS_CITY_HEARTROOT_POSITION=Object.freeze({x:40,y:80});
export const NEXUS_CITY_HEARTROOT_CAMERA_RADIUS=8;
export const NEXUS_CITY_HEARTROOT_FOCUS_OFFSET_Y=264;
export const NEXUS_CITY_HEARTROOT_MOBILE_ZOOM=0.5;

export interface NexusCityCameraFrame {
  mode:'city-follow'|'heartroot-landmark';
  zoom:number;
  focusOffsetY:number;
}

export function getNexusCityCameraFrame(
  viewportWidth:number,
  position:{x:number;y:number}|null|undefined
):NexusCityCameraFrame{
  const cityZoom=getNexusCityCameraZoom(viewportWidth);
  if(!position||
    !Number.isFinite(position.x)||!Number.isFinite(position.y)||
    Math.max(
      Math.abs(position.x-NEXUS_CITY_HEARTROOT_POSITION.x),
      Math.abs(position.y-NEXUS_CITY_HEARTROOT_POSITION.y)
    )>NEXUS_CITY_HEARTROOT_CAMERA_RADIUS
  ){
    return {mode:'city-follow',zoom:cityZoom,focusOffsetY:0};
  }
  const mobile=Number.isFinite(viewportWidth)&&viewportWidth>0&&viewportWidth<NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT;
  return {
    mode:'heartroot-landmark',
    zoom:mobile?NEXUS_CITY_HEARTROOT_MOBILE_ZOOM:cityZoom,
    focusOffsetY:NEXUS_CITY_HEARTROOT_FOCUS_OFFSET_Y
  };
}
