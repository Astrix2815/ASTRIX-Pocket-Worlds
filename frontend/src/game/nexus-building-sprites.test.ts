import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {NEXUS_CITY_ATLAS_SOURCES,NEXUS_CITY_BUILDING_SPRITES,NEXUS_CITY_PROCEDURAL_SPECIALTIES,getNexusCityBuildingSpriteAssignment,getNexusCityBuildingTextureKey,getNexusCityBuildingArtMode,getNexusCityBuildingArtCoverage,getNexusCityBuildingGroundOffset,getNexusCityBuildingPixelCanvasSize,getNexusCityNatureTextureKey,getNexusCityGroundTextureKey,getNexusCityPathTextureKey,getNexusCityDecorationTextureKey,getNexusCityInteriorTextureKey,getNexusCityInteriorArtCoverage,getNexusCityWeatherEffectTextureKeys,getNexusCityModuleTextureKey,getNexusCityAtlasGridCellBounds} from './nexus-building-sprites';
import {NEXUS_BUILDING_BLUEPRINTS} from './nexus-building-art';
import {ASTRIX_PIXEL_PALETTE} from './pixel-art-palette';

describe('Nexus City source-art integration',()=>{
  it('uses the same fixed 32-colour palette across world, NPC and building art',()=>{
    expect(ASTRIX_PIXEL_PALETTE).toHaveLength(32);
    expect(new Set(ASTRIX_PIXEL_PALETTE).size).toBe(32);
  });
  it('keeps the eight original PixAI sheets and runtime Magnific nature/building atlases',()=>{
    expect(NEXUS_CITY_ATLAS_SOURCES).toHaveLength(17);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='complete')).toHaveLength(4);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='modules')).toHaveLength(4);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='nature')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='buildings-grid')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='ground')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='paths')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='elevation')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='biomes')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='vfx')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='interiors')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='weather-vfx')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.some(x=>x.key==='nexus-city-nature-atlas'&&x.file.endsWith('/magnific/props-nature.jpg'))).toBe(true);
    expect(NEXUS_CITY_ATLAS_SOURCES.some(x=>x.key==='nexus-city-magnific-buildings-grid'&&x.file.endsWith('/magnific/buildings.jpg'))).toBe(true);
    expect(getNexusCityNatureTextureKey('forest-tree-b')).toMatch(/^nexus-city-tree-[0-6]$/);
    expect(new Set(NEXUS_CITY_ATLAS_SOURCES.map(x=>x.file)).size).toBe(17);
    expect(NEXUS_CITY_ATLAS_SOURCES.every(x=>x.file.startsWith('/images/nexus-city/source-atlases/'))).toBe(true);
  });
  it('rounds fractional atlas cells inward without cumulative row/column drift or neighbour bleed',()=>{
    // The Magnific building sheet uses fractional 204.8px cells (2048×1024 / 10×5).
    const first=getNexusCityAtlasGridCellBounds(2048,1024,0,10,5,6,6)!;
    const second=getNexusCityAtlasGridCellBounds(2048,1024,1,10,5,6,6)!;
    const lastColumn=getNexusCityAtlasGridCellBounds(2048,1024,9,10,5,6,6)!;
    const lastRow=getNexusCityAtlasGridCellBounds(2048,1024,40,10,5,6,6)!;
    const specialty=getNexusCityAtlasGridCellBounds(2048,1024,28,10,5,6,6,12)!;
    expect(first.left).toBe(6);
    expect(first.top).toBe(6);
    expect(first.left+first.width).toBeLessThanOrEqual(199);
    expect(second.left).toBeGreaterThanOrEqual(211);
    expect(lastColumn.left+lastColumn.width).toBeLessThanOrEqual(2042);
    expect(lastRow.top+lastRow.height).toBeLessThanOrEqual(1018);
    expect(specialty.top).toBeGreaterThanOrEqual(416);
    expect(specialty.top+specialty.height).toBeLessThanOrEqual(602);
    expect(getNexusCityAtlasGridCellBounds(2048,1024,50,10,5)).toBeUndefined();
    expect(getNexusCityAtlasGridCellBounds(2048,1024,-1,10,5)).toBeUndefined();
  });
  it('maps reusable ground cells plus bridge, rock, fence and portal art without stamping raised props onto every tile',()=>{
    // Meadow overlays are intentionally sparse; this coordinate has no extra patch.
    expect(getNexusCityGroundTextureKey('grass',1,1)).toBeUndefined();
    expect(getNexusCityGroundTextureKey('sand',30,22)).toMatch(/^nexus-city-ground-\d+$/);
    expect(getNexusCityPathTextureKey('sand',30,22)).toMatch(/^nexus-city-path-(?:[0-9]|[1-3][0-9]|4[01])$/);
    expect(getNexusCityPathTextureKey('stone',30,22)).toMatch(/^nexus-city-path-(?:5[6-9]|6[0-9])$/);
    expect(getNexusCityGroundTextureKey('stone',30,22)).toMatch(/^nexus-city-ground-\d+$/);
    expect(getNexusCityGroundTextureKey('water',30,22)).toMatch(/^nexus-city-ground-\d+$/);
    expect(getNexusCityDecorationTextureKey('bridge','river-bridge-west')).toMatch(/^nexus-city-elevation-(21|29)$/);
    expect(getNexusCityDecorationTextureKey('bridge','river-bridge-east')).toMatch(/^nexus-city-elevation-(21|29)$/);
    expect(getNexusCityDecorationTextureKey('portal','gateway-hsr')).toBe('nexus-city-vfx-2');
    expect(getNexusCityDecorationTextureKey('flower-bed','west-garden')).toBeUndefined();
    expect(getNexusCityDecorationTextureKey('shrub','woods-edge')).toBeUndefined();
    expect(getNexusCityDecorationTextureKey('rock','stone-pile')).toMatch(/^nexus-city-ground-(38|39)$/);
    expect(getNexusCityDecorationTextureKey('waterfall','river-west-waterfall')).toMatch(/^nexus-city-elevation-(4|12)$/);
    expect(getNexusCityDecorationTextureKey('fence','garden-boundary')).toMatch(/^nexus-city-path-(9[8-9]|10[0-9]|11[0-1])$/);
  });
  it('provides stable, namespaced keys for individually isolated PixAI architecture modules',()=>{
    expect(getNexusCityModuleTextureKey(0,0)).toBe('nexus-city-module-0-0');
    expect(getNexusCityModuleTextureKey(3,47)).toBe('nexus-city-module-3-47');
    expect(getNexusCityModuleTextureKey(-1,-1)).toBe('nexus-city-module-0-0');
  });
  it('maps the audited Gemini seasonal VFX atlas to weather-specific ambient sprite groups',()=>{
    expect(getNexusCityWeatherEffectTextureKeys('spring','sunny','morning')).toEqual([
      'nexus-city-weather-0','nexus-city-weather-1','nexus-city-weather-2',
      'nexus-city-weather-3','nexus-city-weather-4','nexus-city-weather-5'
    ]);
    expect(getNexusCityWeatherEffectTextureKeys('autumn','breezy','evening')[0]).toBe('nexus-city-weather-30');
    expect(getNexusCityWeatherEffectTextureKeys('winter','drizzle','night')[0]).toBe('nexus-city-weather-24');
    expect(getNexusCityWeatherEffectTextureKeys('summer','sunny','night')[0]).toBe('nexus-city-weather-18');
  });
  it('assigns role-specific room plates to all twenty authored Nexus City buildings',()=>{
    const expected:Record<string,number>={
      'city-building-cottage-01':2,'city-building-greenhouse-02':7,
      'city-building-townhouse-03':6,'city-building-cottage-04':2,
      'city-building-market-workshop-05':0,'city-building-market-workshop-06':1,
      'city-building-market-workshop-07':4,'city-building-artisan-guild-08':3,
      'city-building-observatory-09':10,'city-building-observatory-10':9,
      'city-building-observatory-11':5,'city-building-artisan-guild-12':12,
      'city-building-riverside-inn-13':8,'city-building-cottage-14':2,
      'city-building-riverside-inn-15':1,'city-building-townhouse-16':6,
      'city-building-forest-cabin-17':2,'city-building-forest-cabin-18':11,
      'city-building-garden-house-19':7,'city-building-cottage-20':2
    };
    expect(Object.keys(expected)).toHaveLength(20);
    for(const [id,cell] of Object.entries(expected)){
      expect(getNexusCityInteriorTextureKey(id)).toBe('nexus-city-interior-'+cell);
    }
    expect(new Set(Object.values(expected)).size).toBe(13);
    expect(getNexusCityInteriorArtCoverage()).toEqual({buildings:20,uniqueRoomPlates:13,unassigned:0});
    expect(getNexusCityInteriorTextureKey('unknown-building')).toBeUndefined();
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
  it('keeps the checked-in building manifest synchronized with runtime atlas assignments',()=>{
    const manifest=JSON.parse(readFileSync(
      new URL('../../public/images/nexus-city/buildings/manifest.json',import.meta.url),
      'utf8'
    )) as {assets:Array<{id:string;source:{file:string;cellIndex:number;layout:string}}>};
    const atlasFiles=new Map(NEXUS_CITY_ATLAS_SOURCES.map(source=>[source.key,source.file]));
    const expected=NEXUS_CITY_BUILDING_SPRITES.map(item=>({
      id:item.id,
      file:atlasFiles.get(item.atlasKey),
      cellIndex:item.cellIndex,
      layout:'10x5'
    }));
    const actual=manifest.assets.map(item=>({
      id:item.id,
      file:item.source.file,
      cellIndex:item.source.cellIndex,
      layout:item.source.layout
    }));
    expect(manifest.assets).toHaveLength(20);
    expect(actual).toEqual(expected);
  });
  it('maps all twenty stable building IDs to unique cells in the shared isometric pixel-art atlas',()=>{
    expect(NEXUS_CITY_BUILDING_SPRITES).toHaveLength(20);
    expect(new Set(NEXUS_CITY_BUILDING_SPRITES.map(x=>x.id)).size).toBe(20);
    expect(new Set(NEXUS_CITY_BUILDING_SPRITES.map(x=>x.cellIndex)).size).toBe(20);
    for(const item of NEXUS_CITY_BUILDING_SPRITES){
      expect(item.atlasKey).toBe('nexus-city-magnific-buildings-grid');
      expect(item.cellIndex).toBeGreaterThanOrEqual(0);
      expect(item.cellIndex).toBeLessThan(50);
      expect(item.quadrant).toBe(0);
      expect(NEXUS_BUILDING_BLUEPRINTS.some(x=>x.id===item.id)).toBe(true);
      expect(getNexusCityBuildingSpriteAssignment(item.id)).toEqual(item);
      expect(getNexusCityBuildingTextureKey(item.id)).toBe('nexus-city-sprite-'+item.id);
    }
  });
  it('keeps the audited house-role source-cell assignments distinct across the shared atlas',()=>{
    const assignments=new Map(NEXUS_CITY_BUILDING_SPRITES.map(item=>[item.id,item.cellIndex]));
    const expected:Record<string,number>={
      'city-building-cottage-01':0,'city-building-greenhouse-02':28,
      'city-building-townhouse-03':35,'city-building-cottage-04':31,
      'city-building-market-workshop-05':16,'city-building-market-workshop-06':24,
      'city-building-market-workshop-07':17,'city-building-artisan-guild-08':7,
      'city-building-observatory-09':6,'city-building-observatory-10':49,
      'city-building-observatory-11':15,'city-building-artisan-guild-12':27,
      'city-building-riverside-inn-13':39,'city-building-cottage-14':33,
      'city-building-riverside-inn-15':18,'city-building-townhouse-16':41,
      'city-building-forest-cabin-17':25,'city-building-forest-cabin-18':46,
      'city-building-garden-house-19':43,'city-building-cottage-20':44
    };
    expect(Object.keys(expected)).toHaveLength(20);
    for(const [id,cell] of Object.entries(expected))expect(assignments.get(id)).toBe(cell);
  });
  it('reports all twenty authored building identities as raster art',()=>{
    expect(getNexusCityBuildingArtCoverage()).toEqual({total:20,raster:20,procedural:0,covered:20});
    for(const blueprint of NEXUS_BUILDING_BLUEPRINTS)expect(getNexusCityBuildingArtMode(blueprint.id)).toBeDefined();
    expect(getNexusCityBuildingArtMode('unknown-building')).toBeUndefined();
  });
  it('resolves all specialty silhouettes to their own atlas cells',()=>{
    for(const id of ['city-building-greenhouse-02','city-building-cottage-14','city-building-forest-cabin-17','city-building-forest-cabin-18']){
      expect(getNexusCityBuildingSpriteAssignment(id)?.cellIndex).toBeDefined();
      expect(getNexusCityBuildingArtMode(id)).toBe('raster');
    }
    expect(NEXUS_CITY_PROCEDURAL_SPECIALTIES).toHaveLength(0);
    expect(new Set(NEXUS_CITY_PROCEDURAL_SPECIALTIES).size).toBe(0);
    for(const id of NEXUS_CITY_PROCEDURAL_SPECIALTIES){
      expect(NEXUS_BUILDING_BLUEPRINTS.some(x=>x.id===id)).toBe(true);
      expect(getNexusCityBuildingSpriteAssignment(id)).toBeUndefined();
    }
    expect(NEXUS_CITY_BUILDING_SPRITES.length+NEXUS_CITY_PROCEDURAL_SPECIALTIES.length).toBe(20);
  });
});
