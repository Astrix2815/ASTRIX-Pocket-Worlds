import {describe,expect,it} from 'vitest';
import { NEXUS_2_5D_STYLE } from './nexus-city-projection';
import {
  getNexusCityCameraZoom,
  getNexusCityLandmarkCameraFrame,
  getNexusCityOverviewZoom,
  NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT,
  NEXUS_CITY_MOBILE_CAMERA_ZOOM,
  NEXUS_CITY_DESKTOP_CAMERA_ZOOM
} from './nexus-city-camera';

describe('Nexus City responsive pixel-grid camera',()=>{
  it('keeps the 2.5D projection metadata aligned with the responsive camera',()=>{
    expect(NEXUS_2_5D_STYLE.desktopZoom).toBe(NEXUS_CITY_DESKTOP_CAMERA_ZOOM);
    expect(NEXUS_2_5D_STYLE.mobileZoom).toBe(NEXUS_CITY_MOBILE_CAMERA_ZOOM);
  });
  it('widens the desktop town view while keeping the existing grid unchanged',()=>{
    expect(getNexusCityCameraZoom(1440)).toBe(NEXUS_CITY_DESKTOP_CAMERA_ZOOM);
    expect(getNexusCityCameraZoom(1024)).toBe(1.24);
    expect(getNexusCityCameraZoom(NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT)).toBe(1.24);
    expect(32*getNexusCityCameraZoom(1440)).toBeCloseTo(39.68,8);
  });
  it('widens the portrait-phone town view without changing navigation dimensions',()=>{
    expect(getNexusCityCameraZoom(390)).toBe(NEXUS_CITY_MOBILE_CAMERA_ZOOM);
    expect(getNexusCityCameraZoom(559)).toBe(0.82);
    expect(32*getNexusCityCameraZoom(390)).toBeCloseTo(26.24,8);
  });
  it('frames the full Heartroot bounds on desktop without retaining the close gameplay zoom', () => {
    const bounds = {left:524.8,top:-42.4,right:1475.2,bottom:929.6};
    const frame = getNexusCityLandmarkCameraFrame({width:1440,height:960},bounds,1.24);
    expect(frame).toBeDefined();
    expect(frame?.zoom).toBeCloseTo((960-153.6)/972,8);
    expect(frame?.centerX).toBeCloseTo(1000,8);
    expect(frame?.centerY).toBeCloseTo(443.6,8);
    expect((bounds.right-bounds.left)*(frame?.zoom??0)).toBeLessThanOrEqual(1440-172.8);
    expect((bounds.bottom-bounds.top)*(frame?.zoom??0)).toBeLessThanOrEqual(960-153.6);
  });
  it('fits the whole Heartroot width on a narrow portrait viewport', () => {
    const bounds = {left:524.8,top:-42.4,right:1475.2,bottom:929.6};
    const frame = getNexusCityLandmarkCameraFrame({width:390,height:844},bounds,0.82);
    expect(frame).toBeDefined();
    expect(frame?.zoom).toBeCloseTo((390-46.8)/950.4,8);
    expect((bounds.right-bounds.left)*(frame?.zoom??0)).toBeLessThanOrEqual(390-46.8);
    expect((bounds.bottom-bounds.top)*(frame?.zoom??0)).toBeLessThanOrEqual(844-135.04);
  });
  it('rejects invalid landmark frame dimensions instead of producing a bad camera transform', () => {
    expect(getNexusCityLandmarkCameraFrame({width:0,height:844},
      {left:0,top:0,right:100,bottom:100},1)).toBeUndefined();
    expect(getNexusCityLandmarkCameraFrame({width:390,height:844},
      {left:100,top:100,right:100,bottom:200},1)).toBeUndefined();
  });
  it('fits the complete city in desktop and portrait viewports', () => {
    const world = { width: 7680, height: 3900 };
    for (const viewport of [{width: 1440, height: 960}, {width: 390, height: 844}]) {
      const zoom = getNexusCityOverviewZoom(viewport, world);
      expect(world.width * zoom).toBeLessThan(viewport.width);
      expect(world.height * zoom).toBeLessThan(viewport.height);
    }
    expect(getNexusCityOverviewZoom({width: 0, height: 1}, world)).toBe(1);
  });
  it('falls back safely for invalid viewport widths',()=>{
    expect(getNexusCityCameraZoom(0)).toBe(1.24);
    expect(getNexusCityCameraZoom(-1)).toBe(1.24);
    expect(getNexusCityCameraZoom(Number.NaN)).toBe(1.24);
    expect(getNexusCityCameraZoom(Number.POSITIVE_INFINITY)).toBe(1.24);
  });
});
