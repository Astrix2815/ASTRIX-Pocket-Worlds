import {describe,expect,it} from 'vitest';
import { NEXUS_2_5D_STYLE } from './nexus-city-projection';
import {
  getNexusCityCameraZoom,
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
