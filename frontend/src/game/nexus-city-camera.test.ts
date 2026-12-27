import {describe,expect,it} from 'vitest';
import {
  getNexusCityCameraZoom,
  NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT,
  NEXUS_CITY_MOBILE_CAMERA_ZOOM,
  NEXUS_CITY_DESKTOP_CAMERA_ZOOM
} from './nexus-city-camera';

describe('Nexus City responsive pixel-grid camera',()=>{
  it('keeps desktop at native 32px world-tile scale',()=>{
    expect(getNexusCityCameraZoom(1440)).toBe(NEXUS_CITY_DESKTOP_CAMERA_ZOOM);
    expect(getNexusCityCameraZoom(1024)).toBe(1);
    expect(getNexusCityCameraZoom(NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT)).toBe(1);
  });
  it('shows mobile at the exact 16px source-tile scale without fractional zoom',()=>{
    expect(getNexusCityCameraZoom(390)).toBe(NEXUS_CITY_MOBILE_CAMERA_ZOOM);
    expect(getNexusCityCameraZoom(559)).toBe(0.5);
    expect(32*getNexusCityCameraZoom(390)).toBe(16);
  });
  it('falls back safely for invalid viewport widths',()=>{
    expect(getNexusCityCameraZoom(0)).toBe(1);
    expect(getNexusCityCameraZoom(-1)).toBe(1);
    expect(getNexusCityCameraZoom(Number.NaN)).toBe(1);
    expect(getNexusCityCameraZoom(Number.POSITIVE_INFINITY)).toBe(1);
  });
});
