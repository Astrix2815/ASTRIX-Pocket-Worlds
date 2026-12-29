import {describe,expect,it} from 'vitest';
import {
  getNexusCityCameraZoom,
  getNexusCityCameraFrame,
  NEXUS_CITY_HEARTROOT_CAMERA_RADIUS,
  NEXUS_CITY_HEARTROOT_FOCUS_OFFSET_Y,
  NEXUS_CITY_HEARTROOT_MOBILE_ZOOM,
  NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT,
  NEXUS_CITY_MOBILE_CAMERA_ZOOM,
  NEXUS_CITY_DESKTOP_CAMERA_ZOOM
} from './nexus-city-camera';

describe('Nexus City responsive pixel-grid camera',()=>{
  it('increases desktop world-tile display size while keeping the existing grid unchanged',()=>{
    expect(getNexusCityCameraZoom(1440)).toBe(NEXUS_CITY_DESKTOP_CAMERA_ZOOM);
    expect(getNexusCityCameraZoom(1024)).toBe(1);
    expect(getNexusCityCameraZoom(NEXUS_CITY_MOBILE_CAMERA_BREAKPOINT)).toBe(1);
    expect(32*getNexusCityCameraZoom(1440)).toBe(32);
  });
  it('makes portrait-phone world tiles more readable without changing navigation dimensions',()=>{
    expect(getNexusCityCameraZoom(390)).toBe(NEXUS_CITY_MOBILE_CAMERA_ZOOM);
    expect(getNexusCityCameraZoom(559)).toBe(0.65);
    expect(32*getNexusCityCameraZoom(390)).toBe(20.8);
  });
  it('falls back safely for invalid viewport widths',()=>{
    expect(getNexusCityCameraZoom(0)).toBe(1);
    expect(getNexusCityCameraZoom(-1)).toBe(1);
    expect(getNexusCityCameraZoom(Number.NaN)).toBe(1);
    expect(getNexusCityCameraZoom(Number.POSITIVE_INFINITY)).toBe(1);
  });
  it('frames the entire Heartroot on desktop using the full canopy-to-root vertical envelope',()=>{
    expect(getNexusCityCameraFrame(1440,{x:40,y:80})).toEqual({
      mode:'heartroot-landmark',zoom:NEXUS_CITY_DESKTOP_CAMERA_ZOOM,
      focusOffsetY:NEXUS_CITY_HEARTROOT_FOCUS_OFFSET_Y
    });
    expect(getNexusCityCameraFrame(1024,{x:40+NEXUS_CITY_HEARTROOT_CAMERA_RADIUS,y:80})).toMatchObject({
      mode:'heartroot-landmark',zoom:NEXUS_CITY_DESKTOP_CAMERA_ZOOM
    });
  });
  it('fits the full Heartroot width and height on a portrait phone',()=>{
    const frame=getNexusCityCameraFrame(390,{x:40,y:80});
    expect(frame).toEqual({
      mode:'heartroot-landmark',zoom:NEXUS_CITY_HEARTROOT_MOBILE_ZOOM,
      focusOffsetY:NEXUS_CITY_HEARTROOT_FOCUS_OFFSET_Y
    });
    expect(704*frame.zoom).toBeLessThan(390);
    expect(720*frame.zoom).toBeLessThan(844);
  });
  it('returns to normal player-follow framing outside the landmark radius',()=>{
    expect(getNexusCityCameraFrame(390,{x:49,y:80})).toEqual({
      mode:'city-follow',zoom:NEXUS_CITY_MOBILE_CAMERA_ZOOM,focusOffsetY:0
    });
    expect(getNexusCityCameraFrame(1440,{x:40,y:89})).toEqual({
      mode:'city-follow',zoom:NEXUS_CITY_DESKTOP_CAMERA_ZOOM,focusOffsetY:0
    });
    expect(getNexusCityCameraFrame(1440,undefined).mode).toBe('city-follow');
  });
});
