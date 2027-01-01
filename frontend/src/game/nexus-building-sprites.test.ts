import {describe,expect,it} from 'vitest';
import {isPixAiPaperPixel,removePixAiPaperBorderPixels,removeMagentaBorderPixels} from './nexus-building-sprites';
import {readFileSync} from 'node:fs';
import {NEXUS_CITY_TREE_DISPLAY_SCALE,NEXUS_CITY_WOODLAND_TREE_DISPLAY_SCALE,getNexusCityTreeFixtureDisplayScale,NEXUS_CITY_ATLAS_SOURCES,NEXUS_CITY_BUILDING_SPRITES,NEXUS_CITY_PROCEDURAL_SPECIALTIES,getNexusCityBuildingSpriteAssignment,getNexusCityBuildingTextureKey,getNexusCityBuildingArtMode,getNexusCityBuildingArtCoverage,getNexusCityBuildingGroundOffset,getNexusCityBuildingPixelCanvasSize,getNexusCityBuildingDisplayScale,NEXUS_CITY_BUILDING_DISPLAY_SCALE,getNexusCityNatureTextureKey,getNexusCityPropTextureKey,getNexusCityFixtureTextureKey,NEXUS_CITY_PROP_ART_SOURCE_CELLS,NEXUS_CITY_PATH_FIXTURE_SOURCE_CELLS,getNexusCityPathFixtureTextureKey,getNexusCityGroundTextureKey,getNexusCityPathTextureKey,getNexusCityDecorationTextureKey,getNexusCityInteriorTextureKey,getNexusCityInteriorArtCoverage,getNexusCityModuleTextureKey,getNexusCityAtlasGridCellBounds} from './nexus-building-sprites';
import {NEXUS_BUILDING_BLUEPRINTS} from './nexus-building-art';
import {ASTRIX_PIXEL_PALETTE} from './pixel-art-palette';

describe('Magnific magenta-key removal preserves enclosed sprite details',()=>{
  it('removes border-connected magenta but preserves enclosed magenta pixels inside a sprite',()=>{
    const width=7,height=7,pixels=new Uint8ClampedArray(width*height*4);
    for(let i=0;i<width*height;i++){pixels[i*4]=255;pixels[i*4+1]=0;pixels[i*4+2]=255;pixels[i*4+3]=255;}
    for(let y=1;y<=5;y++)for(let x=1;x<=5;x++){const o=(y*width+x)*4;pixels[o]=80;pixels[o+1]=58;pixels[o+2]=45;pixels[o+3]=255;}
    const enclosed=(3*width+3)*4;pixels[enclosed]=255;pixels[enclosed+1]=0;pixels[enclosed+2]=255;pixels[enclosed+3]=255;
    removeMagentaBorderPixels(pixels,width,height);
    expect(pixels[3]).toBe(0);expect(pixels[enclosed+3]).toBe(255);expect(pixels[(3*width+2)*4+3]).toBe(255);
  });
  it('rejects invalid pixel-buffer dimensions',()=>{
    expect(()=>removeMagentaBorderPixels(new Uint8ClampedArray(4),2,2)).toThrow(RangeError);
    expect(()=>removeMagentaBorderPixels(new Uint8ClampedArray(16),-1,1)).toThrow(RangeError);
  });
});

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
  it('loads the reviewed Magnific building atlas while keeping unique interior room art',()=>{
    expect(NEXUS_CITY_ATLAS_SOURCES[0]).toEqual({key:'nexus-city-magnific-buildings-grid',file:'/images/nexus-city/source-atlases/magnific/buildings.jpg',kind:'buildings'});
    expect(NEXUS_CITY_ATLAS_SOURCES).toHaveLength(19);
    expect(NEXUS_CITY_ATLAS_SOURCES.filter(source=>source.kind==='buildings')).toHaveLength(17);
    expect(NEXUS_CITY_ATLAS_SOURCES).toContainEqual({key:'nexus-city-generated-building-city-building-cottage-01',file:'/images/nexus-city/buildings/generated/city-building-cottage-01.jpg',kind:'buildings'});
    expect(NEXUS_CITY_ATLAS_SOURCES.slice(-2)).toEqual([
      {key:'nexus-city-generated-nature-atlas',file:'/images/nexus-city/source-atlases/generated-20261228/nature-props-atlas.jpg',kind:'nature'},
      {key:'nexus-city-generated-paths-atlas',file:'/images/nexus-city/source-atlases/generated-20261228/paths-bridges-atlas.jpg',kind:'paths'}
    ]);
    expect(getNexusCityNatureTextureKey('woods-tree-01')).toBe('nexus-city-tree-v2-cell-0');
    expect(getNexusCityNatureTextureKey('woods-tree-08')).toBe('nexus-city-tree-v2-cell-0');
    expect(getNexusCityNatureTextureKey('unknown-tree-id')).toBeUndefined();
    expect(getNexusCityPathTextureKey('sand',10,10)).toBeUndefined();
  });
  it('maps reviewed furniture, market and garden prop cells to stable fixture art',()=>{
    expect(NEXUS_CITY_PROP_ART_SOURCE_CELLS).toEqual([17,18,20,21,22,23,24,25,26,28,30,31,32,33,35]);
    expect(getNexusCityPropTextureKey('atrium-bench-west','bench')).toBe('nexus-city-prop-v2-cell-18');
    expect(getNexusCityPropTextureKey('market-stall-a','market-stall')).toBe('nexus-city-prop-v2-cell-28');
    expect(getNexusCityPropTextureKey('market-cafe-table-west','cafe-table')).toBe('nexus-city-prop-v2-cell-22');
    expect(getNexusCityPropTextureKey('market-flower-cart','flower-cart')).toBe('nexus-city-prop-v2-cell-33');
    expect(getNexusCityPropTextureKey('atrium-notice-board','notice-board')).toBe('nexus-city-prop-v2-cell-31');
    expect(getNexusCityPropTextureKey('meadow-planter-a','planter')).toBe('nexus-city-prop-v2-cell-20');
    expect(getNexusCityPropTextureKey('observatory-forecourt-rock','rock')).toBe('nexus-city-prop-v2-cell-24');
    expect(['nexus-city-prop-v2-cell-21','nexus-city-prop-v2-cell-25','nexus-city-prop-v2-cell-30'])
      .toContain(getNexusCityPropTextureKey('riverside-reeds-west','reeds'));
    expect(['nexus-city-prop-v2-cell-32','nexus-city-prop-v2-cell-35'])
      .toContain(getNexusCityPropTextureKey('observatory-crystal-northwest','astral-crystal'));
    expect(getNexusCityFixtureTextureKey('woods-tree-01','tree')).toBeUndefined();
    expect(NEXUS_CITY_PATH_FIXTURE_SOURCE_CELLS).toEqual([23,44]);
    expect(getNexusCityPathFixtureTextureKey('river-bridge-west','bridge')).toBe('nexus-city-path-fixture-v2-cell-23');
    expect(getNexusCityPathFixtureTextureKey('river-bridge-east','bridge')).toBe('nexus-city-path-fixture-v2-cell-23');
    expect(getNexusCityPathFixtureTextureKey('river-waterfall-west','waterfall')).toBe('nexus-city-path-fixture-v2-cell-44');
    expect(getNexusCityPathFixtureTextureKey('river-waterfall-east','waterfall')).toBe('nexus-city-path-fixture-v2-cell-44');
    expect(getNexusCityFixtureTextureKey('river-bridge-west','bridge')).toBeUndefined();
    expect(getNexusCityFixtureTextureKey('market-stall-a','market-stall')).toBeUndefined();
    expect(getNexusCityFixtureTextureKey('unknown-fixture','waterfall')).toBeUndefined();
    expect(getNexusCityPathFixtureTextureKey('unknown-fixture','waterfall')).toBeUndefined();
    expect(getNexusCityPathFixtureTextureKey('river-bridge-west','waterfall')).toBeUndefined();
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
    // Terrain and all outdoor fixtures stay on the shared hand-authored 2px grid.
    for (const tile of ['grass','sand','stone','water'] as const) {
      expect(getNexusCityGroundTextureKey(tile,30,22)).toBeUndefined();
    }
    expect(getNexusCityPathTextureKey('sand',30,22)).toBeUndefined();
    expect(getNexusCityPathTextureKey('stone',30,22)).toBeUndefined();
    expect(getNexusCityDecorationTextureKey('bridge','river-bridge-west')).toBeUndefined();
    expect(getNexusCityDecorationTextureKey('waterfall','river-waterfall-west')).toBeUndefined();
    // All nine gateways now use the hand-authored Phaser pixel-art renderer;
    // generated atlas silhouettes remain source references only.
    for (const id of ['hsr','genshin','endfield','wuwa','storybook','community','voice','creator','legacy']) {
      expect(getNexusCityDecorationTextureKey('portal',`lobby-portal-${id}`)).toBeUndefined();
    }
    for (const type of ['fountain','bench','lamp','market-stall','planter','flower-bed','shrub','reeds','sign','cafe-table','notice-board','banner','astral-orrery','astral-crystal','star-lantern','flower-cart','rock','waterfall','fence']) {
      expect(getNexusCityDecorationTextureKey(type,'fixture-test')).toBeUndefined();
    }
  });
  it('provides stable, namespaced keys for individually isolated PixAI architecture modules',()=>{
    expect(getNexusCityModuleTextureKey(0,0)).toBe('nexus-city-module-0-0');
    expect(getNexusCityModuleTextureKey(3,47)).toBe('nexus-city-module-3-47');
    expect(getNexusCityModuleTextureKey(-1,-1)).toBe('nexus-city-module-0-0');
  });
  it('assigns a unique runtime pixel-art room to each of the twenty authored Nexus City buildings',()=>{
    const expected:Record<string,string>={
      'city-building-cottage-01':'nexus-city-interior-city-building-cottage-01',
      'city-building-greenhouse-02':'nexus-city-interior-city-building-greenhouse-02',
      'city-building-townhouse-03':'nexus-city-interior-city-building-townhouse-03',
      'city-building-cottage-04':'nexus-city-interior-city-building-cottage-04',
      'city-building-market-workshop-05':'nexus-city-interior-city-building-market-workshop-05',
      'city-building-market-workshop-06':'nexus-city-interior-city-building-market-workshop-06',
      'city-building-market-workshop-07':'nexus-city-interior-city-building-market-workshop-07',
      'city-building-artisan-guild-08':'nexus-city-interior-city-building-artisan-guild-08',
      'city-building-observatory-09':'nexus-city-interior-city-building-observatory-09',
      'city-building-observatory-10':'nexus-city-interior-city-building-observatory-10',
      'city-building-observatory-11':'nexus-city-interior-city-building-observatory-11',
      'city-building-artisan-guild-12':'nexus-city-interior-city-building-artisan-guild-12',
      'city-building-riverside-inn-13':'nexus-city-interior-city-building-riverside-inn-13',
      'city-building-cottage-14':'nexus-city-interior-city-building-cottage-14',
      'city-building-riverside-inn-15':'nexus-city-interior-city-building-riverside-inn-15',
      'city-building-townhouse-16':'nexus-city-interior-city-building-townhouse-16',
      'city-building-forest-cabin-17':'nexus-city-interior-city-building-forest-cabin-17',
      'city-building-forest-cabin-18':'nexus-city-interior-city-building-forest-cabin-18',
      'city-building-garden-house-19':'nexus-city-interior-city-building-garden-house-19',
      'city-building-cottage-20':'nexus-city-interior-city-building-cottage-20'
    };
    expect(Object.keys(expected)).toHaveLength(20);
    expect(new Set(Object.values(expected)).size).toBe(20);
    for(const [id,key] of Object.entries(expected))expect(getNexusCityInteriorTextureKey(id)).toBe(key);
    expect(getNexusCityInteriorArtCoverage()).toEqual({buildings:20,uniqueRoomPlates:20,unassigned:0});
    expect(getNexusCityInteriorTextureKey('unknown-building')).toBeUndefined();
  });

  it('creates source-grid building canvases that display at exactly 2×', () => {
    expect(getNexusCityBuildingPixelCanvasSize('city-building-cottage-01')).toEqual({width:72,height:80});
    expect(getNexusCityBuildingPixelCanvasSize('city-building-observatory-09')).toEqual({width:120,height:128});
    expect(getNexusCityBuildingPixelCanvasSize('unknown-building')).toBeUndefined();
  });
  it('fits landmark art below the full isometric footprint envelope',()=>{
    expect(NEXUS_CITY_BUILDING_DISPLAY_SCALE).toBe(0.92);
    expect(NEXUS_CITY_TREE_DISPLAY_SCALE).toBe(1.46);
    expect(NEXUS_CITY_WOODLAND_TREE_DISPLAY_SCALE).toBe(1.62);
    expect(getNexusCityTreeFixtureDisplayScale('woods-tree-01')).toBe(1.62);
    expect(getNexusCityTreeFixtureDisplayScale('meadow-tree-west-edge')).toBe(1.46);
    expect(getNexusCityBuildingDisplayScale(72,80,280,272)).toBeCloseTo(3.128);
    expect(getNexusCityBuildingDisplayScale(120,128,472,368)).toBeCloseTo(2.645);
    expect(getNexusCityBuildingDisplayScale(0,128,472,368)).toBe(0);
    expect(getNexusCityBuildingDisplayScale(120,128,Number.NaN,368)).toBe(0);
  });
  it('aligns raster ground anchors to the vector building shadow scale', () => {
    expect(getNexusCityBuildingGroundOffset(4)).toBe(38);
    expect(getNexusCityBuildingGroundOffset(7)).toBe(66);
    expect(getNexusCityBuildingGroundOffset(0)).toBe(0);
    expect(getNexusCityBuildingGroundOffset(-1)).toBe(0);
  });
  it('keeps selected Magnific source-cell provenance synchronized with the building manifest',()=>{
    const manifest=JSON.parse(readFileSync(
      new URL('../../public/images/nexus-city/buildings/manifest.json',import.meta.url),
      'utf8'
    )) as {assets:Array<{id:string;status:string;outputKind:string;runtimeTextureKey:string|null;renderer:string;source:{file:string;background?:string;quadrant?:number;cellIndex?:number;layout:string}}>};
    const expected=NEXUS_CITY_BUILDING_SPRITES.map(item=>{
      const source=NEXUS_CITY_ATLAS_SOURCES.find(entry=>entry.key===item.atlasKey)!;
      return {
        id:item.id,
        file:source.file,
        ...(item.cellIndex!==undefined?{cellIndex:item.cellIndex}:{quadrant:item.quadrant}),
        ...(item.background?{background:item.background}:{}),
        layout:item.background==='magenta'?'1x1':item.cellIndex===undefined?'2x2':'10x5'
      };
    });
    const actual=manifest.assets.map(item=>({
      id:item.id,
      file:item.source.file,
      ...(item.source.cellIndex!==undefined
        ? {cellIndex:item.source.cellIndex}
        : {quadrant:item.source.quadrant}),
      ...(item.source.background?{background:item.source.background}:{}),
      layout:item.source.layout
    }));
    expect(manifest.assets).toHaveLength(20);
    expect(actual).toEqual(expected);
    expect(manifest.assets.every(item=>item.status==='runtime-source-cropped')).toBe(true);
    expect(manifest.assets.every(item=>item.outputKind==='phaser-runtime-source-crop')).toBe(true);
    expect(manifest.assets.every(item=>
      item.runtimeTextureKey==='nexus-city-building-'+item.id&&item.renderer==='registerNexusCityArtTextures'
    )).toBe(true);
  });
  it('maps twenty unique reviewed building-source cells to live raster runtime textures',()=>{
    expect(NEXUS_CITY_BUILDING_SPRITES).toHaveLength(20);
    expect(new Set(NEXUS_CITY_BUILDING_SPRITES.map(x=>x.id)).size).toBe(20);
    const sourceSlots=NEXUS_CITY_BUILDING_SPRITES.map(item=>
      item.atlasKey+'#'+(item.cellIndex===undefined?'quadrant:'+item.quadrant:'cell:'+item.cellIndex)
    );
    expect(new Set(sourceSlots).size).toBe(20);
    expect(NEXUS_CITY_BUILDING_SPRITES.filter(item=>item.background==='magenta')).toHaveLength(16);
    expect(NEXUS_CITY_BUILDING_SPRITES.filter(item=>item.background!=='magenta')).toHaveLength(4);
    expect(NEXUS_CITY_BUILDING_SPRITES.filter(item=>item.background==='magenta').every(item=>item.cellIndex===0)).toBe(true);
    expect(NEXUS_CITY_ATLAS_SOURCES).toContainEqual({
      key:'nexus-city-magnific-buildings-grid',
      file:'/images/nexus-city/source-atlases/magnific/buildings.jpg',
      kind:'buildings'
    });
    for(const item of NEXUS_CITY_BUILDING_SPRITES){
      expect(NEXUS_BUILDING_BLUEPRINTS.some(x=>x.id===item.id)).toBe(true);
      expect(getNexusCityBuildingSpriteAssignment(item.id)).toEqual(item);
      expect(getNexusCityBuildingTextureKey(item.id)).toBe('nexus-city-building-'+item.id);
      expect(getNexusCityBuildingArtMode(item.id)).toBe('raster');
    }
    expect(getNexusCityBuildingSpriteAssignment('unknown-building')).toBeUndefined();
    expect(getNexusCityBuildingTextureKey('unknown-building')).toBeUndefined();
  });
  it('keeps the reviewed source-file and cell assignments stable and distinct',()=>{
    const assignments=new Map(NEXUS_CITY_BUILDING_SPRITES.map(item=>[
      item.id,
      item.atlasKey+'#'+(item.cellIndex===undefined?'quadrant:'+item.quadrant:'cell:'+item.cellIndex)
    ]));
    const expected:Record<string,string>={
      'city-building-cottage-01':'nexus-city-generated-building-city-building-cottage-01#cell:0',
      'city-building-greenhouse-02':'nexus-city-generated-building-city-building-greenhouse-02#cell:0',
      'city-building-townhouse-03':'nexus-city-generated-building-city-building-townhouse-03#cell:0',
      'city-building-cottage-04':'nexus-city-generated-building-city-building-cottage-04#cell:0',
      'city-building-market-workshop-05':'nexus-city-generated-building-city-building-market-workshop-05#cell:0',
      'city-building-market-workshop-06':'nexus-city-generated-building-city-building-market-workshop-06#cell:0',
      'city-building-market-workshop-07':'nexus-city-generated-building-city-building-market-workshop-07#cell:0',
      'city-building-artisan-guild-08':'nexus-city-generated-building-city-building-artisan-guild-08#cell:0',
      'city-building-observatory-09':'nexus-city-generated-building-city-building-observatory-09#cell:0',
      'city-building-observatory-10':'nexus-city-generated-building-city-building-observatory-10#cell:0',
      'city-building-observatory-11':'nexus-city-magnific-buildings-grid#cell:21',
      'city-building-artisan-guild-12':'nexus-city-generated-building-city-building-artisan-guild-12#cell:0',
      'city-building-riverside-inn-13':'nexus-city-generated-building-city-building-riverside-inn-13#cell:0',
      'city-building-cottage-14':'nexus-city-magnific-buildings-grid#cell:27',
      'city-building-riverside-inn-15':'nexus-city-generated-building-city-building-riverside-inn-15#cell:0',
      'city-building-townhouse-16':'nexus-city-generated-building-city-building-townhouse-16#cell:0',
      'city-building-forest-cabin-17':'nexus-city-magnific-buildings-grid#cell:25',
      'city-building-forest-cabin-18':'nexus-city-generated-building-city-building-forest-cabin-18#cell:0',
      'city-building-garden-house-19':'nexus-city-generated-building-city-building-garden-house-19#cell:0',
      'city-building-cottage-20':'nexus-city-magnific-buildings-grid#cell:44'
    };
    expect(Object.keys(expected)).toHaveLength(20);
    for(const [id,slot] of Object.entries(expected))expect(assignments.get(id)).toBe(slot);
  });
  it('reports twenty reviewed Magnific building cells as runtime raster art with code fallback available',()=>{
    expect(getNexusCityBuildingArtCoverage()).toEqual({total:20,raster:20,codeFallback:0,archivedSource:0,covered:20});
    for(const item of NEXUS_CITY_BUILDING_SPRITES)expect(getNexusCityBuildingArtMode(item.id)).toBe('raster');
    expect(getNexusCityBuildingArtMode('unknown-building')).toBeUndefined();
  });
  it('retains specialty-source provenance while routing mapped landmarks through raster textures',()=>{
    for(const id of ['city-building-cottage-14','city-building-forest-cabin-17']){
      const assignment=getNexusCityBuildingSpriteAssignment(id);
      expect(assignment?.cellIndex).toBeDefined();
      expect(assignment?.atlasKey).toBe('nexus-city-magnific-buildings-grid');
      expect(getNexusCityBuildingArtMode(id)).toBe('raster');
    }
    for(const id of ['city-building-greenhouse-02','city-building-forest-cabin-18']){
      const assignment=getNexusCityBuildingSpriteAssignment(id);
      expect(assignment?.background).toBe('magenta');
      expect(assignment?.cellIndex).toBe(0);
      expect(getNexusCityBuildingArtMode(id)).toBe('raster');
    }
    const guildhall=getNexusCityBuildingSpriteAssignment('city-building-artisan-guild-08');
    expect(guildhall?.atlasKey).toBe('nexus-city-generated-building-city-building-artisan-guild-08');
    expect(guildhall?.background).toBe('magenta');
    expect(guildhall?.cellIndex).toBe(0);
    expect(getNexusCityBuildingArtMode('city-building-artisan-guild-08')).toBe('raster');
    const moonArchive=getNexusCityBuildingSpriteAssignment('city-building-observatory-11');
    expect(moonArchive?.atlasKey).toBe('nexus-city-magnific-buildings-grid');
    expect(moonArchive?.cellIndex).toBe(21);
    expect(getNexusCityBuildingArtMode('city-building-observatory-11')).toBe('raster');
    expect(NEXUS_CITY_PROCEDURAL_SPECIALTIES).toHaveLength(0);
    expect(new Set(NEXUS_CITY_PROCEDURAL_SPECIALTIES).size).toBe(0);
    for(const id of NEXUS_CITY_PROCEDURAL_SPECIALTIES){
      expect(NEXUS_BUILDING_BLUEPRINTS.some(x=>x.id===id)).toBe(true);
      expect(getNexusCityBuildingSpriteAssignment(id)).toBeUndefined();
    }
    expect(NEXUS_CITY_BUILDING_SPRITES.length+NEXUS_CITY_PROCEDURAL_SPECIALTIES.length).toBe(20);
  });
});
