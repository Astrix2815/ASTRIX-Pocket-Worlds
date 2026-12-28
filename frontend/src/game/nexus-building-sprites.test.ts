import {describe,expect,it} from 'vitest';
import {isPixAiPaperPixel,removePixAiPaperBorderPixels} from './nexus-building-sprites';
import {readFileSync} from 'node:fs';
import {NEXUS_CITY_ATLAS_SOURCES,NEXUS_CITY_BUILDING_SPRITES,NEXUS_CITY_PROCEDURAL_SPECIALTIES,getNexusCityBuildingSpriteAssignment,getNexusCityBuildingTextureKey,getNexusCityBuildingArtMode,getNexusCityBuildingArtCoverage,getNexusCityBuildingGroundOffset,getNexusCityBuildingPixelCanvasSize,getNexusCityBuildingDisplayScale,NEXUS_CITY_BUILDING_DISPLAY_SCALE,getNexusCityNatureTextureKey,getNexusCityGroundTextureKey,getNexusCityPathTextureKey,getNexusCityDecorationTextureKey,getNexusCityInteriorTextureKey,getNexusCityInteriorArtCoverage,getNexusCityWeatherEffectTextureKeys,getNexusCityModuleTextureKey,getNexusCityAtlasGridCellBounds} from './nexus-building-sprites';
import {NEXUS_BUILDING_BLUEPRINTS} from './nexus-building-art';
import {ASTRIX_PIXEL_PALETTE} from './pixel-art-palette';

describe('PixAI white-paper removal preserves pale architecture',()=>{
  it('removes border-connected pure white paper but preserves enclosed ivory masonry',()=>{
    const width=7,height=7;
    const pixels=new Uint8ClampedArray(width*height*4);
    for(let i=0;i<width*height;i++){
      pixels[i*4]=255;pixels[i*4+1]=255;pixels[i*4+2]=255;pixels[i*4+3]=255;
    }
    // Enclosed warm limestone/wall pixels are deliberately brighter than the
    // Magnific paper threshold, but are not PixAI white paper.
    for(let y=2;y<=4;y++)for(let x=2;x<=4;x++){
      const offset=(y*width+x)*4;
      pixels[offset]=238;pixels[offset+1]=228;pixels[offset+2]=210;pixels[offset+3]=255;
    }
    // Give the miniature facade a dark outline so its pale face is enclosed.
    for(let x=1;x<=5;x++){
      for(const y of [1,5]){
        const offset=(y*width+x)*4;
        pixels[offset]=72;pixels[offset+1]=60;pixels[offset+2]=52;pixels[offset+3]=255;
      }
    }
    for(let y=1;y<=5;y++){
      for(const x of [1,5]){
        const offset=(y*width+x)*4;
        pixels[offset]=72;pixels[offset+1]=60;pixels[offset+2]=52;pixels[offset+3]=255;
      }
    }
    removePixAiPaperBorderPixels(pixels,width,height,[255,255,255]);
    expect(pixels[3]).toBe(0);
    expect(pixels[(3*width+3)*4+3]).toBe(255);
    expect(isPixAiPaperPixel(new Uint8ClampedArray([238,228,210,255]),0,[255,255,255])).toBe(false);
    expect(isPixAiPaperPixel(new Uint8ClampedArray([255,255,255,255]),0,[255,255,255])).toBe(true);
  });

  it('rejects invalid pixel-buffer dimensions instead of silently cropping an empty source',()=>{
    expect(()=>removePixAiPaperBorderPixels(new Uint8ClampedArray(4),2,2)).toThrow(RangeError);
    expect(()=>removePixAiPaperBorderPixels(new Uint8ClampedArray(16),-1,1)).toThrow(RangeError);
  });
});

describe('Nexus City source-art integration',()=>{
  it('uses the same fixed 32-colour palette across world, NPC and building art',()=>{
    expect(ASTRIX_PIXEL_PALETTE).toHaveLength(32);
    expect(new Set(ASTRIX_PIXEL_PALETTE).size).toBe(32);
  });
  it('keeps the eight original PixAI sheets and runtime Magnific nature/building atlases',()=>{
    expect(NEXUS_CITY_ATLAS_SOURCES).toHaveLength(21);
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
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='ai-gates')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='ai-gates-secondary')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='ai-road-tiles')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>x.kind==='ai-city-props')).toHaveLength(1);
    expect(NEXUS_CITY_ATLAS_SOURCES.some(x=>x.key==='nexus-city-nature-atlas'&&x.file.endsWith('/magnific/props-nature.jpg'))).toBe(true);
    expect(NEXUS_CITY_ATLAS_SOURCES.some(x=>x.key==='nexus-city-magnific-buildings-grid'&&x.file.endsWith('/magnific/buildings.jpg'))).toBe(true);
    expect(getNexusCityNatureTextureKey('forest-tree-b')).toMatch(/^nexus-city-tree-[0-5]$/);
    const treeVariants=['woods-tree-01','woods-tree-02','woods-tree-03','woods-tree-04','woods-tree-05','woods-tree-06'].map(getNexusCityNatureTextureKey);
    expect(new Set(treeVariants).size).toBe(6);
    expect(new Set(NEXUS_CITY_ATLAS_SOURCES.map(x=>x.file)).size).toBe(21);
    expect(NEXUS_CITY_ATLAS_SOURCES.some(x=>x.key==='nexus-city-ai-props-atlas'&&x.file.endsWith('/ai-art/city-props-atlas.jpg'))).toBe(true);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>!['ai-gates','ai-gates-secondary','ai-road-tiles','ai-city-props'].includes(x.kind)).every(x=>x.file.startsWith('/images/nexus-city/source-atlases/'))).toBe(true);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(x=>['ai-gates','ai-gates-secondary','ai-road-tiles','ai-city-props'].includes(x.kind)).every(x=>x.file.startsWith('/images/nexus-city/ai-art/'))).toBe(true);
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
    expect(getNexusCityPathTextureKey('sand',30,22)).toBe('nexus-city-ai-road-0');
    expect(getNexusCityPathTextureKey('sand',42,14)).toBe('nexus-city-ai-road-0');
    expect(getNexusCityPathTextureKey('stone',30,22)).toBe('nexus-city-ai-road-1');
    expect(getNexusCityPathTextureKey('stone',42,14)).toBe('nexus-city-ai-road-1');
    expect(getNexusCityGroundTextureKey('stone',30,22)).toMatch(/^nexus-city-ground-\d+$/);
    expect(getNexusCityGroundTextureKey('water',30,22)).toMatch(/^nexus-city-ground-\d+$/);
    expect(getNexusCityDecorationTextureKey('bridge','river-bridge-west')).toMatch(/^nexus-city-elevation-(21|29)$/);
    expect(getNexusCityDecorationTextureKey('bridge','river-bridge-east')).toMatch(/^nexus-city-elevation-(21|29)$/);
    expect(getNexusCityDecorationTextureKey('portal','lobby-portal-hsr')).toBe('nexus-city-ai-gate-1');
    expect(getNexusCityDecorationTextureKey('portal','lobby-portal-genshin')).toBe('nexus-city-ai-gate-0');
    expect(getNexusCityDecorationTextureKey('portal','lobby-portal-endfield')).toBe('nexus-city-ai-gate-4');
    expect(getNexusCityDecorationTextureKey('portal','lobby-portal-wuwa')).toBe('nexus-city-ai-gate-3');
    expect(getNexusCityDecorationTextureKey('portal','lobby-portal-storybook')).toBe('nexus-city-ai-gate-5');
    expect(getNexusCityDecorationTextureKey('portal','lobby-portal-community')).toBe('nexus-city-ai-gate-secondary-0');
    expect(getNexusCityDecorationTextureKey('portal','lobby-portal-voice')).toBe('nexus-city-ai-gate-secondary-1');
    expect(getNexusCityDecorationTextureKey('portal','lobby-portal-creator')).toBe('nexus-city-ai-gate-secondary-2');
    expect(getNexusCityDecorationTextureKey('portal','legacy-portal')).toBe('nexus-city-vfx-2');
    expect(getNexusCityDecorationTextureKey('fountain','city-fountain')).toBe('nexus-city-ai-prop-0');
    expect(getNexusCityDecorationTextureKey('bench','atrium-bench-west')).toBe('nexus-city-ai-prop-1');
    expect(getNexusCityDecorationTextureKey('lamp','atrium-lamp-nw')).toBe('nexus-city-ai-prop-2');
    expect(getNexusCityDecorationTextureKey('market-stall','market-stall-a')).toBe('nexus-city-ai-prop-3');
    expect(getNexusCityDecorationTextureKey('planter','meadow-planter-a')).toBe('nexus-city-ai-prop-4');
    expect(getNexusCityDecorationTextureKey('flower-bed','west-garden')).toBe('nexus-city-ai-prop-5');
    expect(getNexusCityDecorationTextureKey('shrub','woods-edge')).toBe('nexus-city-ai-prop-6');
    expect(getNexusCityDecorationTextureKey('reeds','riverside-reeds-west')).toBe('nexus-city-ai-prop-7');
    expect(getNexusCityDecorationTextureKey('sign','observatory-sign')).toBe('nexus-city-ai-prop-8');
    expect(getNexusCityDecorationTextureKey('cafe-table','market-cafe-table-west')).toBe('nexus-city-ai-prop-10');
    expect(getNexusCityDecorationTextureKey('notice-board','atrium-notice-board')).toBe('nexus-city-ai-prop-11');
    expect(getNexusCityDecorationTextureKey('banner','market-entry-banner-west')).toBe('nexus-city-ai-prop-9');
    expect(getNexusCityDecorationTextureKey('astral-orrery','observatory-orrery')).toBe('nexus-city-ai-prop-12');
    expect(getNexusCityDecorationTextureKey('astral-crystal','observatory-crystal-northwest')).toBe('nexus-city-ai-prop-13');
    expect(getNexusCityDecorationTextureKey('star-lantern','market-star-lantern')).toBe('nexus-city-ai-prop-14');
    expect(getNexusCityDecorationTextureKey('flower-cart','market-flower-cart')).toBe('nexus-city-ai-prop-15');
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
  it('fits landmark art below the full isometric footprint envelope',()=>{
    expect(NEXUS_CITY_BUILDING_DISPLAY_SCALE).toBe(0.84);
    expect(getNexusCityBuildingDisplayScale(72,80,280,272)).toBeCloseTo(2.856);
    expect(getNexusCityBuildingDisplayScale(120,128,472,368)).toBeCloseTo(2.415);
    expect(getNexusCityBuildingDisplayScale(0,128,472,368)).toBe(0);
    expect(getNexusCityBuildingDisplayScale(120,128,Number.NaN,368)).toBe(0);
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
    )) as {assets:Array<{id:string;source:{file:string;quadrant?:number;cellIndex?:number;layout:string}}>};
    const atlasFiles=new Map(NEXUS_CITY_ATLAS_SOURCES.map(source=>[source.key,source.file]));
    const expected=NEXUS_CITY_BUILDING_SPRITES.map(item=>({
      id:item.id,
      file:atlasFiles.get(item.atlasKey),
      ...(item.cellIndex!==undefined?{cellIndex:item.cellIndex}:{quadrant:item.quadrant}),
      layout:item.cellIndex===undefined?'2x2':'10x5'
    }));
    const actual=manifest.assets.map(item=>({
      id:item.id,
      file:item.source.file,
      ...(item.source.cellIndex!==undefined
        ? {cellIndex:item.source.cellIndex}
        : {quadrant:item.source.quadrant}),
      layout:item.source.layout
    }));
    expect(manifest.assets).toHaveLength(20);
    expect(actual).toEqual(expected);
  });
  it('maps all twenty stable building IDs to unique cells in the shared Magnific building atlas',()=>{
    expect(NEXUS_CITY_BUILDING_SPRITES).toHaveLength(20);
    expect(new Set(NEXUS_CITY_BUILDING_SPRITES.map(x=>x.id)).size).toBe(20);
    const sourceSlots=NEXUS_CITY_BUILDING_SPRITES.map(item=>
      item.atlasKey+'#'+(item.cellIndex===undefined?'quadrant:'+item.quadrant:'cell:'+item.cellIndex)
    );
    expect(new Set(sourceSlots).size).toBe(20);
    expect(NEXUS_CITY_BUILDING_SPRITES.every(item=>item.atlasKey==='nexus-city-magnific-buildings-grid'&&item.cellIndex!==undefined)).toBe(true);
    for(const item of NEXUS_CITY_BUILDING_SPRITES){
      const source=NEXUS_CITY_ATLAS_SOURCES.find(entry=>entry.key===item.atlasKey);
      expect(source).toBeDefined();
      if(item.cellIndex===undefined){
        expect(source?.kind).toBe('complete');
        expect(item.quadrant).toBeGreaterThanOrEqual(0);
        expect(item.quadrant).toBeLessThan(4);
      }else{
        expect(source?.kind).toBe('buildings-grid');
        expect(item.cellIndex).toBeGreaterThanOrEqual(0);
        expect(item.cellIndex).toBeLessThan(50);
        expect(item.quadrant).toBe(0);
      }
      expect(NEXUS_BUILDING_BLUEPRINTS.some(x=>x.id===item.id)).toBe(true);
      expect(getNexusCityBuildingSpriteAssignment(item.id)).toEqual(item);
      expect(getNexusCityBuildingTextureKey(item.id)).toBe('nexus-city-sprite-'+item.id);
    }
  });
  it('keeps the reviewed source-file and cell assignments stable and distinct',()=>{
    const assignments=new Map(NEXUS_CITY_BUILDING_SPRITES.map(item=>[
      item.id,
      item.atlasKey+'#'+(item.cellIndex===undefined?'quadrant:'+item.quadrant:'cell:'+item.cellIndex)
    ]));
    const expected:Record<string,string>={
      'city-building-cottage-01':'nexus-city-magnific-buildings-grid#cell:0',
      'city-building-greenhouse-02':'nexus-city-magnific-buildings-grid#cell:28',
      'city-building-townhouse-03':'nexus-city-magnific-buildings-grid#cell:35',
      'city-building-cottage-04':'nexus-city-magnific-buildings-grid#cell:31',
      'city-building-market-workshop-05':'nexus-city-magnific-buildings-grid#cell:47',
      'city-building-market-workshop-06':'nexus-city-magnific-buildings-grid#cell:24',
      'city-building-market-workshop-07':'nexus-city-magnific-buildings-grid#cell:41',
      'city-building-artisan-guild-08':'nexus-city-magnific-buildings-grid#cell:33',
      'city-building-observatory-09':'nexus-city-magnific-buildings-grid#cell:6',
      'city-building-observatory-10':'nexus-city-magnific-buildings-grid#cell:49',
      'city-building-observatory-11':'nexus-city-full-buildings-0#quadrant:1',
      'city-building-artisan-guild-12':'nexus-city-magnific-buildings-grid#cell:43',
      'city-building-riverside-inn-13':'nexus-city-magnific-buildings-grid#cell:39',
      'city-building-cottage-14':'nexus-city-magnific-buildings-grid#cell:27',
      'city-building-riverside-inn-15':'nexus-city-magnific-buildings-grid#cell:18',
      'city-building-townhouse-16':'nexus-city-magnific-buildings-grid#cell:36',
      'city-building-forest-cabin-17':'nexus-city-magnific-buildings-grid#cell:25',
      'city-building-forest-cabin-18':'nexus-city-magnific-buildings-grid#cell:37',
      'city-building-garden-house-19':'nexus-city-magnific-buildings-grid#cell:48',
      'city-building-cottage-20':'nexus-city-magnific-buildings-grid#cell:44'
    };
    expect(Object.keys(expected)).toHaveLength(20);
    for(const [id,slot] of Object.entries(expected))expect(assignments.get(id)).toBe(slot);
  });
  it('reports all twenty authored building identities as raster art',()=>{
    expect(getNexusCityBuildingArtCoverage()).toEqual({total:20,raster:20,procedural:0,covered:20});
    for(const blueprint of NEXUS_BUILDING_BLUEPRINTS)expect(getNexusCityBuildingArtMode(blueprint.id)).toBeDefined();
    expect(getNexusCityBuildingArtMode('unknown-building')).toBeUndefined();
  });
  it('resolves all specialty silhouettes to their own raster source slots',()=>{
    for(const id of ['city-building-greenhouse-02','city-building-cottage-14','city-building-forest-cabin-17','city-building-forest-cabin-18']){
      const assignment=getNexusCityBuildingSpriteAssignment(id);
      expect(assignment?.cellIndex).toBeDefined();
      expect(assignment?.atlasKey).toBe('nexus-city-magnific-buildings-grid');
      expect(getNexusCityBuildingArtMode(id)).toBe('raster');
    }
    const guildhall=getNexusCityBuildingSpriteAssignment('city-building-artisan-guild-08');
    expect(guildhall?.atlasKey).toBe('nexus-city-magnific-buildings-grid');
    expect(guildhall?.cellIndex).toBe(33);
    expect(getNexusCityBuildingArtMode('city-building-artisan-guild-08')).toBe('raster');
    for(const [id,quadrant] of [
      ['city-building-observatory-11',1]
    ] as const){
      const assignment=getNexusCityBuildingSpriteAssignment(id);
      expect(assignment?.cellIndex).toBeUndefined();
      expect(assignment?.quadrant).toBe(quadrant);
      expect(assignment?.atlasKey).toBe('nexus-city-full-buildings-0');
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
