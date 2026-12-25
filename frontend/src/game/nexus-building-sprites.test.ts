import {describe,expect,it} from 'vitest';
import {NEXUS_CITY_ATLAS_SOURCES,NEXUS_CITY_BUILDING_SPRITES,NEXUS_CITY_PROCEDURAL_SPECIALTIES,getNexusCityBuildingSpriteAssignment,getNexusCityBuildingTextureKey,getNexusCityBuildingArtMode,getNexusCityBuildingArtCoverage,getNexusCityBuildingGroundOffset,getNexusCityBuildingPixelCanvasSize,getNexusCityNatureTextureKey} from './nexus-building-sprites';
import {NEXUS_BUILDING_BLUEPRINTS} from './nexus-building-art';
import {ASTRIX_PIXEL_PALETTE} from './pixel-art-palette';

describe('Nexus City source-art integration',()=>{
  it('uses the same fixed 32-colour palette across world, NPC and building art',()=>{
    expect(ASTRIX_PIXEL_PALETTE).toHaveLength(32);
    expect(new Set(ASTRIX_PIXEL_PALETTE).size).toBe(32);
  });
  it('keeps the eight original PixAI sheets and selected Magnific nature atlas in the public runtime',()=>{
    expect(NEXUS_CITY_ATLAS_SOURCES).toHaveLength(9);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='complete')).toHaveLength(4);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='modules')).toHaveLength(4);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='nature')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.some(x=>x.key==='nexus-city-nature-atlas'&&x.file.endsWith('/magnific/props-nature.jpg'))).toBe(true);
    expect(getNexusCityNatureTextureKey('forest-tree-b')).toMatch(/^nexus-city-tree-[0-5]$/);
    expect(new Set(NEXUS_CITY_ATLAS_SOURCES.map(x=>x.file)).size).toBe(9);
    expect(NEXUS_CITY_ATLAS_SOURCES.every(x=>x.file.startsWith('/images/nexus-city/source-atlases/'))).toBe(true);
  });
  it('creates source-grid building canvases that display at exactly 2×', () => {
    expect(getNexusCityBuildingPixelCanvasSize('city-building-cottage-01')).toEqual({width:72,height:80});
    expect(getNexusCityBuildingPixelCanvasSize('city-building-observatory-09')).toEqual({width:120,height:128});
    expect(getNexusCityBuildingPixelCanvasSize('unknown-building')).toBeUndefined();
  });
  it('aligns raster ground anchors to the vector building shadow scale', () => {
    expect(getNexusCityBuildingGroundOffset(4)).toBe(38);
    expect(getNexusCityBuildingGroundOffset(7)).toBe(66);
    expect(getNexusCityBuildingGroundOffset(0)).toBe(0);
    expect(getNexusCityBuildingGroundOffset(-1)).toBe(0);
  });
  it('maps sixteen unique completed-image quadrants to stable building IDs',()=>{
    expect(NEXUS_CITY_BUILDING_SPRITES).toHaveLength(16);
    expect(new Set(NEXUS_CITY_BUILDING_SPRITES.map(x=>x.id)).size).toBe(16);
    expect(new Set(NEXUS_CITY_BUILDING_SPRITES.map(x=>x.atlasKey+':'+x.quadrant)).size).toBe(16);
    for(const item of NEXUS_CITY_BUILDING_SPRITES){
      expect(NEXUS_BUILDING_BLUEPRINTS.some(x=>x.id===item.id)).toBe(true);
      expect(item.atlasKey).toMatch(/^nexus-city-full-buildings-[0-3]$/);
      expect([0,1,2,3]).toContain(item.quadrant);
      expect(getNexusCityBuildingSpriteAssignment(item.id)).toEqual(item);
      expect(getNexusCityBuildingTextureKey(item.id)).toBe('nexus-city-sprite-'+item.id);
    }
  });
  it('reports all twenty authored building identities across raster and procedural art',()=>{
    expect(getNexusCityBuildingArtCoverage()).toEqual({total:20,raster:16,procedural:4,covered:20});
    for(const blueprint of NEXUS_BUILDING_BLUEPRINTS)expect(getNexusCityBuildingArtMode(blueprint.id)).toBeDefined();
    expect(getNexusCityBuildingArtMode('unknown-building')).toBeUndefined();
  });
  it('retains four unmatched specialist silhouettes instead of using an incorrect substitute',()=>{
    expect(NEXUS_CITY_PROCEDURAL_SPECIALTIES).toHaveLength(4);
    expect(new Set(NEXUS_CITY_PROCEDURAL_SPECIALTIES).size).toBe(4);
    for(const id of NEXUS_CITY_PROCEDURAL_SPECIALTIES){
      expect(NEXUS_BUILDING_BLUEPRINTS.some(x=>x.id===id)).toBe(true);
      expect(getNexusCityBuildingSpriteAssignment(id)).toBeUndefined();
    }
    expect(NEXUS_CITY_BUILDING_SPRITES.length+NEXUS_CITY_PROCEDURAL_SPECIALTIES.length).toBe(20);
  });
});
