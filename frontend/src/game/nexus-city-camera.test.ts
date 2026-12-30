import {describe,expect,it} from 'vitest';
import {
  getNexusCityCameraZoom,
  NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT,
  NEXUS_CITY_MOBILE_CAMERA_ZOOM,
  NEXUS_CITY_DESKTOP_CAMERA_ZOOM
} from './nexus-city-camera';

describe('Nexus City responsive pixel-grid camera',()=>{
  it('increases desktop world-tile display size while keeping the existing grid unchanged',()=>{
    expect(getNexusCityCameraZoom(1440)).toBe(NEXUS_CITY_DESKTOP_CAMERA_ZOOM);
    expect(getNexusCityCameraZoom(1024)).toBe(1.32);
    expect(getNexusCityCameraZoom(NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT)).toBe(1.32);
    expect(32*getNexusCityCameraZoom(1440)).toBeCloseTo(42.24,8);
  });
  it('makes portrait-phone world tiles more readable without changing navigation dimensions',()=>{
    expect(getNexusCityCameraZoom(390)).toBe(NEXUS_CITY_MOBILE_CAMERA_ZOOM);
    expect(getNexusCityCameraZoom(559)).toBe(0.82);
    expect(32*getNexusCityCameraZoom(390)).toBeCloseTo(26.24,8);
  });
  it('falls back safely for invalid viewport widths',()=>{
    expect(getNexusCityCameraZoom(0)).toBe(1.32);
    expect(getNexusCityCameraZoom(-1)).toBe(1.32);
    expect(getNexusCityCameraZoom(Number.NaN)).toBe(1.32);
    expect(getNexusCityCameraZoom(Number.POSITIVE_INFINITY)).toBe(1.32);
  });
});
