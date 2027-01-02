import { getNexusCitySurfaceElevation } from './nexus-city-projection';
import { ASTRIX_ART_DIRECTION, ASTRIX_MATERIAL_RAMPS, NEXUS_DISTRICT_ART_PROFILES, getNexusDistrictArtProfile, shouldPlaceNexusDistrictAccent } from './nexus-city-art-direction';
import { describe, expect, it } from 'vitest';
import { ASTRIX_PIXEL_PALETTE, quantizePixelColor } from './pixel-art-palette';
import {
  NEXUS_2_5D_STYLE,
  canTraverseNexusIsoSlope,
  NEXUS_ISO_BASE_GRASS_COLOR,
  drawNexusIsoBuildingFoundation,
  drawNexusIsoAmbientEffect,
  drawNexusIsoGroundShadow,
  drawNexusIsoTileCliffs,
  drawNexusIsoTileTop,
  getNexusCityElevationLevel,
  getWorldTerrainElevationLevel,
  getWorldProjectionMode,
  isNexusCityOpenSandSurface,
  getNexusIsoTransitionFringeWidth,
  getNexusIsoWaterCornerJoinMask,
  getNexusIsoTerrainCornerJoinMask,
  getNexusIsoDistrictArtZone,
  getNexusIsoDistrictGroundAccent,
  getNexusIsoWaterDetail,
  isNexusCityRiversideCourtTrimCell,
  isNexusCityCivicPlazaTrimCell,
  getNexusIsoTerrainColor,
  getNexusIsoGrassLeafPalette,
  getNexusIsoGrassFlowerPalette,
  getNexusIsoGrassGroundDetail,
  getNexusIsoPathColor,
  getNexusIsoTerrainPatchSeed,
  getNexusIsoChunkBounds,
  getNexusIsoWorldBounds,
  nexusGridToIso,
  nexusIsoToGrid,
  nexusIsoDepth,
  nexusWorldToIso
} from './nexus-city-projection';

describe('ASTRIX shared art direction contract', () => {
  it('locks the shared 64×32 projection, 2px pixel grid and light direction', () => {
    expect(ASTRIX_ART_DIRECTION.projection).toEqual({tileWidth:64,tileHeight:32,navigationCell:32,pixelStep:2});
    expect(ASTRIX_ART_DIRECTION.lighting.direction).toBe('upper-left');
    expect(ASTRIX_ART_DIRECTION.linework.outlinePx).toBe(2);
    expect(ASTRIX_ART_DIRECTION.composition.detailPrinciple).toBe('clustered-not-noisy');
  });

  it('uses only canonical palette colors in semantic material ramps', () => {
    const palette=new Set(ASTRIX_PIXEL_PALETTE);
    for(const ramp of Object.values(ASTRIX_MATERIAL_RAMPS)){
      expect(ramp.length).toBeGreaterThanOrEqual(4);
      expect(ramp.every(value=>palette.has(value))).toBe(true);
    }
  });

  it('defines six distinct district identities with stable architectural silhouettes', () => {
    const profiles=Object.values(NEXUS_DISTRICT_ART_PROFILES);
    expect(profiles).toHaveLength(6);
    expect(new Set(profiles.map(profile=>profile.accent)).size).toBe(6);
    expect(new Set(profiles.map(profile=>profile.silhouette)).size).toBe(6);
    expect(getNexusDistrictArtProfile('heartroot').silhouette).toBe('rooted-landmark');
    expect(getNexusDistrictArtProfile('commercial').architecture).toBe('market');
  });

  it('uses deterministic, district-specific accent budgets and protects water-edge reeds', () => {
    expect(shouldPlaceNexusDistrictAccent('community',1,false)).toBe(false);
    expect(shouldPlaceNexusDistrictAccent('community',1,true)).toBe(true);
    expect(shouldPlaceNexusDistrictAccent('nature',5)).toBe(true);
    expect(shouldPlaceNexusDistrictAccent('nature',6)).toBe(false);
  });
});

describe('Nexus City soft-isometric projection', () => {
  it('uses the same 2.5D projection in gameplay and the world editor',()=>{
    expect(getWorldProjectionMode('play')).toBe('isometric');
    expect(getWorldProjectionMode('editor')).toBe('isometric');
  });

  it('blocks abrupt cliff steps while allowing gentle ramps and shallow banks',()=>{
    expect(canTraverseNexusIsoSlope(0,0.5)).toBe(true);
    expect(canTraverseNexusIsoSlope(0.25,0.75)).toBe(true);
    expect(canTraverseNexusIsoSlope(0,1)).toBe(false);
    expect(canTraverseNexusIsoSlope(1,0)).toBe(false);
    expect(canTraverseNexusIsoSlope(Number.NaN,0)).toBe(false);
  });

  it('round-trips logical cells through the 64×32 projection at larger map dimensions',()=>{
    for(const height of [20,64,120,160,240]){
      for(const point of [{x:0.5,y:0.5},{x:12.25,y:38.75},{x:height-0.5,y:height-0.5}]){
        const projected=nexusGridToIso(point.x,point.y,0,height);
        const restored=nexusIsoToGrid(projected.x,projected.y,height,0);
        expect(restored.x).toBeCloseTo(point.x,6);
        expect(restored.y).toBeCloseTo(point.y,6);
      }
    }
  });

  it('projects coordinates beyond the original 120×120 boundary without clamping',()=>{
    const tiles=Array.from({length:160},()=>Array.from({length:180},()=>'grass' as const));
    const projected=nexusWorldToIso(179.5*32,159.5*32,tiles,160);
    expect(projected).toEqual(nexusGridToIso(179.5,159.5,0,160));
  });

  it('keeps deterministic ground dressing available beyond the original 120-cell boundary',()=>{
    expect(getNexusIsoGrassGroundDetail(139,120)).toBe('meadow-tuft');
    expect(getNexusIsoWaterDetail(121,120)).toBe('lily-pad');
    expect(getNexusIsoGrassGroundDetail(-1,141)).toBeUndefined();
    expect(getNexusIsoWaterDetail(140,-1)).toBeUndefined();
  });

  it('locks the render plane to 64×32 diamonds while preserving the 32px logic cell', () => {
    expect(NEXUS_2_5D_STYLE.tileWidth).toBe(64);
    expect(NEXUS_2_5D_STYLE.tileHeight).toBe(32);
    expect(NEXUS_2_5D_STYLE.navigationTilePx).toBe(32);
    expect(NEXUS_2_5D_STYLE.pixelStep).toBe(2);
    expect(NEXUS_2_5D_STYLE.lighting).toEqual({direction:'upper-left',shadowOffsetX:6,shadowOffsetY:8});
    expect(NEXUS_2_5D_STYLE.foundationDepthPx).toBe(16);
    expect(NEXUS_2_5D_STYLE.elevationStepPx).toBe(20);
    expect(NEXUS_2_5D_STYLE.maximumElevationLevels).toBe(2);
    expect(NEXUS_2_5D_STYLE.desktopZoom).toBe(1.24);
    expect(NEXUS_2_5D_STYLE.mobileZoom).toBe(0.82);
  });

  it('projects adjacent logical cells onto 2:1 diamond axes', () => {
    const origin = nexusGridToIso(0, 0, 0, 120);
    const east = nexusGridToIso(1, 0, 0, 120);
    const south = nexusGridToIso(0, 1, 0, 120);
    expect(origin).toEqual({ x: 3840, y: 0 });
    expect(east.x - origin.x).toBe(32);
    expect(east.y - origin.y).toBe(16);
    expect(south.x - origin.x).toBe(-32);
    expect(south.y - origin.y).toBe(16);
  });

  it('raises all six authored districts into visible 2.5D terraces without changing logical cells', () => {
    expect(getNexusCityElevationLevel(100, 20, 'grass')).toBe(2);
    expect(getNexusCityElevationLevel(106, 20, 'stone')).toBe(1);
    expect(getNexusCityElevationLevel(20, 20, 'grass')).toBe(2);
    expect(getNexusCityElevationLevel(65, 20, 'stone')).toBe(1);
    expect(getNexusCityElevationLevel(68, 68, 'grass')).toBe(2);
    expect(getNexusCityElevationLevel(20, 100, 'sand')).toBe(0);
    expect(getNexusCityElevationLevel(14, 102, 'sand')).toBe(1);
    expect(getNexusCityElevationLevel(100, 100, 'grass')).toBe(2);
    expect(getNexusCityElevationLevel(61, 50, 'grass')).toBe(0);
    expect(getNexusCityElevationLevel(0, 0, 'grass')).toBe(0);
    expect(getNexusCityElevationLevel(100, 20, 'water')).toBe(0);
    const low = nexusGridToIso(100, 20, 0);
    const raised = nexusGridToIso(100, 20, 2);
    expect(low.x).toBe(raised.x);
    expect(low.y - raised.y).toBe(40);
    const halfHeight = nexusGridToIso(100, 20, 0.5);
    expect(low.y - halfHeight.y).toBe(10);
  });

  it('gives non-city worlds display-only raised stone terrain and exposed cliff faces',()=>{
    expect(getWorldTerrainElevationLevel(4,5,'grass',false)).toBe(0);
    expect(getWorldTerrainElevationLevel(4,5,'sand',false)).toBe(0.5);
    expect(getWorldTerrainElevationLevel(4,5,'water',false)).toBe(0);
    expect(getWorldTerrainElevationLevel(4,5,'stone',false)).toBe(1);
    // Nexus City keeps its authored six-district height map instead of the generic stone rule.
    expect(getWorldTerrainElevationLevel(100,20,'grass',true)).toBe(2);
    expect(getWorldTerrainElevationLevel(100,20,'stone',true)).toBe(2);
    expect(getWorldTerrainElevationLevel(100,20,'water',true)).toBe(0);
    const low=nexusGridToIso(4.5,5.5,0,20);
    const raised=nexusGridToIso(4.5,5.5,getWorldTerrainElevationLevel(4,5,'stone'),20);
    expect(low.y-raised.y).toBe(NEXUS_2_5D_STYLE.elevationStepPx);
    const rects:Array<[number,number,number,number,number]>=[];
    let color=0;
    const graphics={
      fillStyle:(next:number)=>{color=next;},
      fillRect:(x:number,y:number,width:number,height:number)=>{rects.push([color,x,y,width,height]);}
    } as unknown as import('phaser').GameObjects.Graphics;
    drawNexusIsoTileCliffs(graphics,4,5,'stone','grass','grass',20,'summer',false);
    expect(rects.length).toBeGreaterThan(0);
    expect(rects.every(([,x,y,w,h])=>[x,y,w,h].every(value=>Number.isInteger(value)&&value%2===0))).toBe(true);
  });

  it('routes every universe family through one gameplay projection while preserving editor grid mode',()=>{
    const universes=[
      'nexus-city','nexus-realm','genshin-impact','honkai-star-rail',
      'zenless-zone-zero','wuthering-waves','arknights-endfield','local-world',
      'player-created-world','custom-universe-alpha'
    ];
    for(const worldId of universes){
      expect(getWorldProjectionMode('play'),worldId).toBe('isometric');
    }
    expect(getWorldProjectionMode('editor')).toBe('isometric');
    expect(NEXUS_2_5D_STYLE.tileWidth/NEXUS_2_5D_STYLE.tileHeight).toBe(2);
    expect(NEXUS_2_5D_STYLE.navigationTilePx).toBe(32);
  });

  it('keeps generic-world terrain tiers consistent across every playable map size',()=>{
    for(const height of [20,32,64,120,128]){
      for(const width of [20,32,64,120,128]){
        const origin=nexusGridToIso(0,0,0,height);
        const east=nexusGridToIso(1,0,0,height);
        const south=nexusGridToIso(0,1,0,height);
        expect(east.x-origin.x).toBe(32);
        expect(east.y-origin.y).toBe(16);
        expect(south.x-origin.x).toBe(-32);
        expect(south.y-origin.y).toBe(16);
        expect(getNexusIsoWorldBounds(width,height).width).toBeGreaterThan(0);
        expect(getNexusIsoWorldBounds(width,height).height).toBeGreaterThan(0);
      }
    }
    expect(getWorldTerrainElevationLevel(0,0,'grass',false)).toBe(0);
    expect(getWorldTerrainElevationLevel(0,0,'sand',false)).toBe(0.5);
    expect(getWorldTerrainElevationLevel(0,0,'stone',false)).toBe(1);
    expect(getWorldTerrainElevationLevel(0,0,'water',false)).toBe(0);
    expect(getWorldTerrainElevationLevel(0,0,undefined,false)).toBe(0);
  });

  it('uses stepped crowns and broad lower terraces across all six districts', () => {
    const outer = getNexusCityElevationLevel(106, 20, 'grass');
    const inner = getNexusCityElevationLevel(102, 20, 'grass');
    expect(outer).toBe(1);
    expect(inner).toBe(2);
    expect(getNexusCityElevationLevel(110,20,'grass')).toBe(0);
    // Riverside bluff is raised behind the floodplain, not through the water.
    expect(getNexusCityElevationLevel(28,88,'grass')).toBe(2);
    expect(getNexusCityElevationLevel(34,88,'grass')).toBe(1);
    expect(getNexusCityElevationLevel(20,100,'water')).toBe(0);
    expect(Number.isInteger(outer)).toBe(true);
    expect(Number.isInteger(inner)).toBe(true);
    expect(getNexusCityElevationLevel(100,20,'water')).toBe(0);
  });

  it('keeps the Riverside court compact and feathers civic stone margins into grass without changing tiles',()=>{
    expect(isNexusCityOpenSandSurface(20,100)).toBe(true);
    expect(isNexusCityOpenSandSurface(23,100)).toBe(false);
    expect(isNexusCityRiversideCourtTrimCell(23,100)).toBe(true);
    expect(isNexusCityRiversideCourtTrimCell(20,100)).toBe(false);
    expect(isNexusCityOpenSandSurface(8,94)).toBe(true);
    expect(isNexusCityOpenSandSurface(8,102)).toBe(false);
    expect(isNexusCityRiversideCourtTrimCell(32,100)).toBe(false);
    expect(isNexusCityOpenSandSurface(60,20)).toBe(false);
    expect(isNexusCityCivicPlazaTrimCell(105,20)).toBe(true);
    expect(isNexusCityCivicPlazaTrimCell(100,20)).toBe(false);
    expect(isNexusCityCivicPlazaTrimCell(64,63)).toBe(true);
    expect(isNexusCityCivicPlazaTrimCell(60,60)).toBe(false);
    expect(isNexusCityCivicPlazaTrimCell(8,102)).toBe(false);
  });

  it('keeps a broad bank on land and a narrow inner lip on the water side',()=>{
    expect(getNexusIsoTransitionFringeWidth('water','grass')).toBe(4);
    expect(getNexusIsoTransitionFringeWidth('water','sand')).toBe(4);
    expect(getNexusIsoTransitionFringeWidth('sand','water')).toBe(12);
    expect(getNexusIsoTransitionFringeWidth('stone','water')).toBe(12);
    expect(getNexusIsoTransitionFringeWidth('grass','water')).toBe(12);
    expect(getNexusIsoTransitionFringeWidth('grass','sand')).toBe(4);
    expect(getNexusIsoTransitionFringeWidth('stone','grass')).toBe(4);
  });

  it('joins the four waterbank corners only when both adjacent edges meet water',()=>{
    expect(getNexusIsoWaterCornerJoinMask('grass',{north:'water',west:'water'})).toBe(1);
    expect(getNexusIsoWaterCornerJoinMask('sand',{north:'water',east:'water'})).toBe(2);
    expect(getNexusIsoWaterCornerJoinMask('stone',{east:'water',south:'water'})).toBe(4);
    expect(getNexusIsoWaterCornerJoinMask('grass',{south:'water',west:'water'})).toBe(8);
    expect(getNexusIsoWaterCornerJoinMask('water',{north:'grass',east:'sand'})).toBe(2);
    expect(getNexusIsoWaterCornerJoinMask('grass',{north:'sand',west:'stone'})).toBe(0);
    expect(getNexusIsoWaterCornerJoinMask('grass',{north:'water',west:'sand'})).toBe(0);
  });

  it('keeps seasonal ambience as small local pixel clusters rather than long streak overlays',()=>{
    const effects=[
      'spring-petal','summer-mote','autumn-leaf','winter-snow',
      'drizzle-drop','mist-puff','night-star'
    ] as const;
    for(const [index,effect] of effects.entries()){
      let activeAlpha=0;
      const rects:Array<[number,number,number,number]>= [];
      const graphics={
        fillStyle:(_color:number,alpha=1)=>{activeAlpha=alpha;},
        fillRect:(x:number,y:number,width:number,height:number)=>{
          rects.push([x,y,width,height]);
          expect(activeAlpha).toBeGreaterThan(0);
          expect(activeAlpha).toBeLessThanOrEqual(1);
        }
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusIsoAmbientEffect(graphics,100,100,effect,index,0.42);
      expect(rects.length).toBeGreaterThanOrEqual(4);
      expect(rects.length).toBeLessThanOrEqual(8);
      expect(rects.every(([, ,width,height])=>width<=12&&height<=12)).toBe(true);
      const xs=rects.map(([x])=>x),ys=rects.map(([,y])=>y);
      expect(Math.max(...xs)-Math.min(...xs)).toBeLessThanOrEqual(20);
      expect(Math.max(...ys)-Math.min(...ys)).toBeLessThanOrEqual(14);
    }
  });

  it('renders navigable street cells in the seasonal sand material', () => {
    for (const season of ['spring','summer','autumn','winter'] as const) {
      const colors: number[] = [];
      const graphics = {
        fillStyle: (color: number) => { colors.push(color); },
        fillRect: () => undefined
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusIsoTileTop(graphics, 640, 320, 'sand', 20, 20, undefined, season);
      const seed = getNexusIsoTerrainPatchSeed('sand', 20, 20);
      expect(colors[0]).toBe(quantizePixelColor(getNexusIsoTerrainColor('sand', seed, season)));
      expect(colors[0]).not.toBe(quantizePixelColor(getNexusIsoTerrainColor('grass', 0, season)));
      expect(getNexusIsoPathColor(0,season)).toBeDefined();
    }
  });

  it('projects old 32px world coordinates while retaining the original cell centre', () => {
    const elevation = getNexusCitySurfaceElevation(60.5, 60.5, 'grass');
    const point = nexusWorldToIso(60.5 * 32, 60.5 * 32);
    expect(point).toEqual(nexusGridToIso(60.5, 60.5, elevation, 120));
    expect(nexusIsoDepth(60.5 * 32, 60.5 * 32)).toBe(1936);
  });

  it('creates display-space camera and chunk bounds large enough for the isometric world', () => {
    const world = getNexusIsoWorldBounds(120, 120);
    expect(world.width).toBe(120 * 64);
    expect(world.height).toBeGreaterThan(120 * 32);
    expect(world.y).toBeLessThan(0);
    const chunk = getNexusIsoChunkBounds(16, 16, 16, 16, 120);
    expect(chunk.width).toBeGreaterThan(16 * 32);
    expect(chunk.height).toBeGreaterThan(16 * 16);
  });

  it('changes meadow, path and water material palettes across all four seasons',()=>{
    for(const season of ['spring','summer','autumn','winter'] as const){
      expect(getNexusIsoTerrainColor('grass',1,season)).toBeDefined();
      expect(getNexusIsoTerrainColor('stone',2,season)).toBeDefined();
      expect(getNexusIsoTerrainColor('water',3,season)).toBeDefined();
    }
    expect(getNexusIsoTerrainColor('grass',1,'spring')).not.toBe(getNexusIsoTerrainColor('grass',1,'summer'));
    expect(getNexusIsoTerrainColor('grass',1,'autumn')).not.toBe(getNexusIsoTerrainColor('grass',1,'summer'));
    expect(getNexusIsoTerrainColor('grass',1,'winter')).not.toBe(getNexusIsoTerrainColor('grass',1,'summer'));
    expect(getNexusIsoTerrainColor('stone',2,'winter')).not.toBe(getNexusIsoTerrainColor('stone',2,'summer'));
    expect(getNexusIsoTerrainColor('water',3,'autumn')).not.toBe(getNexusIsoTerrainColor('water',3,'summer'));
  });

  it('renders winter meadows as snow-covered terrain rather than muted summer grass',()=>{
    const winter=getNexusIsoTerrainColor('grass',2,'winter');
    const summer=getNexusIsoTerrainColor('grass',2,'summer');
    const luminance=(color:number)=>0.2126*((color>>>16)&255)+0.7152*((color>>>8)&255)+0.0722*(color&255);
    expect(winter).toBe(0x97b38c);
    expect(luminance(winter)).toBeGreaterThan(luminance(summer)+30);
    expect(getNexusIsoTerrainColor('grass',2,'winter')).not.toBe(getNexusIsoTerrainColor('sand',2,'winter'));
    expect(getNexusIsoTerrainColor('stone',2,'winter')).not.toBe(getNexusIsoTerrainColor('sand',2,'winter'));
    expect(getNexusIsoTerrainColor('sand',2,'winter')).not.toBe(getNexusIsoTerrainColor('sand',2,'summer'));
  });

  it('keeps ordinary winter foliage in a subdued living sage palette',()=>{
    const palette=getNexusIsoGrassLeafPalette('winter');
    const paleSnow=new Set([0xe4eee6,0xf2f6f0,0xd4e3d8,0xeaf1ec,0xf7faf5,0xdce7e2,0xe7efeb]);
    const luminance=(color:number)=>0.2126*((color>>>16)&255)+0.7152*((color>>>8)&255)+0.0722*(color&255);
    expect(palette).toEqual([0x71866e,0x92a587]);
    expect(palette.every(color=>!paleSnow.has(color)&&luminance(color)<170)).toBe(true);
    expect(getNexusIsoGrassFlowerPalette('winter')).toEqual([0xd7a6a1,0xe3c58a]);
    const renderedLeafPalette=new Set(palette.map(quantizePixelColor));
    let foliagePixels=0;
    for(let y=0;y<40;y++)for(let x=0;x<40;x++){
      let activeColor=0;
      const graphics={
        fillStyle:(color:number)=>{activeColor=color;},
        fillRect:()=>{if(renderedLeafPalette.has(activeColor))foliagePixels+=1;}
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusIsoTileTop(graphics,640+x*64,320+y*32,'grass',x,y,undefined,'winter');
    }
    expect(foliagePixels).toBeGreaterThan(20);
  });

  it('adds sparse, deterministic lily pads and fish only on water cells',()=>{
    const counts={pads:0,fish:0};
    let firstPad:readonly [number,number]|undefined;
    let firstFish:readonly [number,number]|undefined;
    for(let y=0;y<120;y++)for(let x=0;x<120;x++){
      const detail=getNexusIsoWaterDetail(x,y);
      if(detail==='lily-pad'){counts.pads++;firstPad??=[x,y];}
      if(detail==='small-fish'){counts.fish++;firstFish??=[x,y];}
    }
    expect(counts.pads).toBeGreaterThan(350);
    expect(counts.pads).toBeLessThan(550);
    expect(counts.fish).toBeGreaterThan(150);
    expect(counts.fish).toBeLessThan(300);
    expect(getNexusIsoWaterDetail(-1,4)).toBeUndefined();
    expect(getNexusIsoWaterDetail(120,120)).toBeUndefined();
    expect(getNexusIsoWaterDetail(32,48)).toBe(getNexusIsoWaterDetail(32,48));
    expect(firstPad).toBeDefined();
    expect(firstFish).toBeDefined();
    const render=(tile:'water'|'grass',cell:readonly [number,number],palette:Set<number>)=>{
      let color=0;
      const hits:number[]=[];
      const graphics={
        fillStyle:(next:number)=>{color=next;},
        fillRect:()=>{if(palette.has(color))hits.push(color);}
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusIsoTileTop(graphics,640,320,tile,cell[0],cell[1],undefined,'summer');
      return hits;
    };
    const padPalette=new Set([0x214f4a,0x34775c,0x5e9f72,0x9bc68b,0xe4c88e].map(quantizePixelColor));
    const fishPalette=new Set([0x285b68,0xe5c27c,0xa9d7d1,0xf2e2be,0xf8f4e1].map(quantizePixelColor));
    expect(render('water',firstPad!,padPalette).length).toBeGreaterThan(3);
    expect(render('water',firstFish!,fishPalette).length).toBeGreaterThan(3);
    // The shared 32-colour palette intentionally reuses some greens across
    // water props and meadow foliage. Verify the water-only branch at the
    // code-path level rather than mistaking a shared palette colour for a prop.
    expect(getNexusIsoWaterDetail(firstPad![0],firstPad![1])).toBe('lily-pad');
    expect(getNexusIsoWaterDetail(firstFish![0],firstFish![1])).toBe('small-fish');
  });

  it('keeps winter snow as sparse readable drifts instead of dense white flecks',()=>{
    const snowRects:Array<[number,number,number,number]>= [];
    for(let y=0;y<80;y++){
      for(let x=0;x<80;x++){
        const graphics={
          fillStyle:()=>undefined,
          fillRect:(left:number,top:number,width:number,height:number)=>{
            // The authored frost drift's broad underlay is a distinctive 14×4
            // snapped run; palette colours are intentionally shared by foliage.
            if(width===14&&height===4)snowRects.push([left,top,width,height]);
          }
        } as unknown as import('phaser').GameObjects.Graphics;
        drawNexusIsoTileTop(graphics,640+x*64,320+y*32,'grass',x,y,undefined,'winter');
      }
    }
    expect(snowRects.length).toBeGreaterThan(0);
    expect(snowRects.length).toBeLessThan(40);
    expect(snowRects.every(([, ,width,height])=>width%2===0&&height%2===0)).toBe(true);
  });

  it('uses a readable, moderately lush mix of coherent meadow, fern, moss and flower clusters',()=>{
    const counts=new Map<string,number>();
    for(let y=0;y<120;y++)for(let x=0;x<120;x++){
      const detail=getNexusIsoGrassGroundDetail(x,y);
      if(detail)counts.set(detail,(counts.get(detail)??0)+1);
    }
    expect(counts.get('meadow-tuft')??0).toBeGreaterThan(1_400);
    expect(counts.get('meadow-tuft')??0).toBeLessThan(1_650);
    expect(counts.get('fern-patch')??0).toBeGreaterThan(650);
    expect(counts.get('fern-patch')??0).toBeLessThan(750);
    expect(counts.get('moss-patch')??0).toBeGreaterThan(950);
    expect(counts.get('moss-patch')??0).toBeLessThan(1_100);
    expect(counts.get('wildflower-bed')??0).toBeGreaterThan(450);
    expect(counts.get('wildflower-bed')??0).toBeLessThan(550);
    const adjacentPatchCells={fern:0,moss:0,flowers:0};
    for(let y=0;y<120;y++)for(let x=0;x<119;x++){
      const current=getNexusIsoGrassGroundDetail(x,y);
      if(current&&current===getNexusIsoGrassGroundDetail(x+1,y)){
        if(current==='fern-patch')adjacentPatchCells.fern++;
        else if(current==='moss-patch')adjacentPatchCells.moss++;
        else if(current==='wildflower-bed')adjacentPatchCells.flowers++;
      }
    }
    expect(adjacentPatchCells.fern).toBeGreaterThan(200);
    expect(adjacentPatchCells.moss).toBeGreaterThan(250);
    expect(adjacentPatchCells.flowers).toBeGreaterThan(80);
    expect(getNexusIsoGrassGroundDetail(-1,0)).toBeUndefined();
    expect(getNexusIsoGrassGroundDetail(120,120)).toBeUndefined();
    expect(getNexusIsoGrassGroundDetail(31,48)).toBe(getNexusIsoGrassGroundDetail(31,48));

    const examples=new Map<string,readonly [number,number]>();
    for(let y=0;y<120;y++)for(let x=0;x<120;x++){
      const detail=getNexusIsoGrassGroundDetail(x,y);
      if(detail&&!examples.has(detail)&&getNexusIsoDistrictGroundAccent(x,y)===undefined){
        examples.set(detail,[x,y]);
      }
    }
    for(const [detail,cell] of examples){
      let color=0;
      const detailColors=new Set([
        0x436f43,0x6d9b52,0xa5c978,0x4d7848,0x83aa60,
        0x355c42,0x3f714d,0x355b40,0x436f49,0x547d4b,
        0x6e9554,0x86ab65,0x9ab975,0xdca0a6,0xffe3a0
      ].map(quantizePixelColor));
      const pixels:Array<[number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(next:number)=>{color=next;},
        fillRect:(x:number,y:number,width:number,height:number)=>{
          if(detailColors.has(color))pixels.push([color,x,y,width,height]);
        }
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusIsoTileTop(graphics,640,320,'grass',cell![0],cell![1],undefined,'summer');
      expect(pixels.length,detail).toBeGreaterThan(4);
      expect(pixels.every(([,x,y,width,height])=>
        [x,y,width,height].every(value=>Number.isInteger(value)&&value%2===0)
      ),detail).toBe(true);
      expect(pixels.length,detail).toBeGreaterThan(4);
    }
  });

  it('paints deterministic grouped grass clusters and flower beds across open meadow cells',()=>{
    const accentColors=new Set([0x436f43,0x6d9b52,0xa5c978,0xffe3a0].map(quantizePixelColor));
    const render=(cellX:number,cellY:number)=>{
      let activeColor=0;
      const accents:Array<[number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(color:number)=>{activeColor=color;},
        fillRect:(x:number,y:number,width:number,height:number)=>{
          if(accentColors.has(activeColor))accents.push([activeColor,x,y,width,height]);
        }
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusIsoTileTop(graphics,640,320,'grass',cellX,cellY,undefined,'summer');
      return accents;
    };
    expect(render(17,23)).toEqual(render(17,23));
    let grassClusterRoots=0;
    let flowerCentres=0;
    for(let y=0;y<48;y++){
      for(let x=0;x<48;x++){
        for(const [color] of render(x,y)){
          if(color===quantizePixelColor(0x436f43))grassClusterRoots+=1;
          if(color===quantizePixelColor(0xffe3a0))flowerCentres+=1;
        }
      }
    }
    expect(grassClusterRoots).toBeGreaterThan(50);
    expect(flowerCentres).toBeGreaterThan(25);
  });

  it('assigns deterministic ground motifs to all six existing district regions',()=>{
    expect(getNexusIsoDistrictArtZone(12,24)).toBe('meadow-homes');
    expect(getNexusIsoDistrictArtZone(60,16)).toBe('market-street');
    expect(getNexusIsoDistrictArtZone(60,60)).toBe('central-atrium');
    expect(getNexusIsoDistrictArtZone(100,20)).toBe('observatory-hill');
    expect(getNexusIsoDistrictArtZone(20,100)).toBe('riverside-district');
    expect(getNexusIsoDistrictArtZone(100,100)).toBe('whispering-woods');
    expect(getNexusIsoDistrictArtZone(-1,20)).toBeUndefined();
    expect(getNexusIsoDistrictArtZone(120,120)).toBeUndefined();

    const counts=new Map<string,number>();
    for(let y=0;y<120;y++)for(let x=0;x<120;x++){
      const accent=getNexusIsoDistrictGroundAccent(x,y,true);
      if(accent)counts.set(accent,(counts.get(accent)??0)+1);
    }
    for(const accent of [
      'meadow-clover','market-leaf','atrium-crystal',
      'observatory-star','riverside-reeds','woods-moss'
    ])expect(counts.get(accent)??0,accent+' must occur in its district').toBeGreaterThan(5);
    for(const count of counts.values())expect(count).toBeGreaterThan(40);
    expect(getNexusIsoDistrictGroundAccent(100,100)).toBe(
      getNexusIsoDistrictGroundAccent(100,100)
    );
  });

  it('keeps grass one continuous seasonal meadow colour while clustering harder materials',()=>{
    expect(getNexusIsoTerrainPatchSeed('grass',0,0)).toBe(0);
    expect(getNexusIsoTerrainPatchSeed('grass',3,3)).toBe(0);
    expect(getNexusIsoTerrainPatchSeed('grass',4,0)).toBe(0);
    expect(getNexusIsoTerrainPatchSeed('sand',4,0)).not.toBe(getNexusIsoTerrainPatchSeed('sand',0,0));
    expect(getNexusIsoTerrainPatchSeed('sand',0,0)).toBe(getNexusIsoTerrainPatchSeed('sand',2,2));
    expect(getNexusIsoTerrainPatchSeed('sand',3,0)).not.toBe(getNexusIsoTerrainPatchSeed('sand',0,0));
    expect(getNexusIsoTerrainPatchSeed('stone',0,0)).toBe(getNexusIsoTerrainPatchSeed('stone',2,2));
    expect(getNexusIsoTerrainPatchSeed('stone',3,0)).not.toBe(getNexusIsoTerrainPatchSeed('stone',0,0));
  });

  it('joins terrain corners with the 8-neighbour Wang-tile rule without bleeding into matching diagonals',()=>{
    expect(getNexusIsoTerrainCornerJoinMask('grass',{
      north:'sand',west:'sand',northWest:'sand'
    })).toBe(1);
    expect(getNexusIsoTerrainCornerJoinMask('grass',{
      north:'sand',west:'sand',northWest:'grass'
    })).toBe(0);
    expect(getNexusIsoTerrainCornerJoinMask('grass',{
      north:'sand',west:'stone',northWest:'sand'
    })).toBe(0);
    expect(getNexusIsoTerrainCornerJoinMask('grass',{
      north:'sand',east:'sand',northEast:'sand'
    })).toBe(2);
    expect(getNexusIsoTerrainCornerJoinMask('grass',{
      east:'sand',south:'sand',southEast:'sand'
    })).toBe(4);
  });

  it('keeps the canvas base matched to the meadow palette', () => {
    expect(NEXUS_ISO_BASE_GRASS_COLOR).toBe(0x6d9758);
  });

  it('adds a narrow material transition only where a neighbouring tile changes', () => {
    const record = () => {
      const rects: Array<[number,number,number,number]> = [];
      const graphics = {
        fillStyle: () => undefined,
        fillRect: (x:number,y:number,width:number,height:number) => rects.push([x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      return { graphics, rects };
    };
    const plain = record();
    const blended = record();
    drawNexusIsoTileTop(plain.graphics,640,320,'grass',20,20);
    drawNexusIsoTileTop(blended.graphics,640,320,'grass',20,20,{north:'sand'});
    expect(blended.rects.length).toBeGreaterThan(plain.rects.length);
  });

  it('keeps terrain, material joins, cliff faces, foundations and shadows inside the shared 32-colour palette',()=>{
    const colours:number[]=[];
    const graphics={
      fillStyle:(colour:number)=>colours.push(colour),
      fillRect:()=>undefined
    } as unknown as import('phaser').GameObjects.Graphics;
    const neighbours={
      north:'sand' as const,northEast:'grass' as const,east:'stone' as const,
      southEast:'water' as const,south:'water' as const,southWest:'grass' as const,
      west:'sand' as const,northWest:'sand' as const
    };
    for(const tile of ['grass','sand','stone','water'] as const){
      drawNexusIsoTileTop(graphics,640,320,tile,100,20,neighbours,'summer',true);
    }
    drawNexusIsoTileCliffs(graphics,100,20,'grass','water','water',120,'summer',true);
    drawNexusIsoBuildingFoundation(graphics,96,16,5,5,1,120);
    drawNexusIsoGroundShadow(graphics,640,320,40,10,0x263a35,0.3);
    const palette=new Set(ASTRIX_PIXEL_PALETTE);
    expect(colours.length).toBeGreaterThan(50);
    expect(colours.every(colour=>palette.has(colour))).toBe(true);
  });

  it('draws contact shadows as four crisp pixel-snapped rows', () => {
    const rects: Array<[number,number,number,number]> = [];
    const graphics = {
      fillStyle: () => undefined,
      fillRect: (x:number,y:number,width:number,height:number) => rects.push([x,y,width,height])
    } as unknown as import('phaser').GameObjects.Graphics;
    drawNexusIsoGroundShadow(graphics,0,0,24,8,0x263a35,0.32);
    expect(rects).toHaveLength(4);
    expect(rects[0]![2]).toBeLessThan(rects[1]![2]);
    expect(rects[3]![2]).toBeLessThan(rects[2]![2]);
    expect(rects.every(([x,y,width,height]) =>
      [x,y,width,height].every(value => Number.isInteger(value) && value % 2 === 0)
    )).toBe(true);
  });

  it('draws diamond tops, visible contour faces and a grounded building doorstep on the 2px grid', () => {
    const rects: Array<[number, number, number, number]> = [];
    const graphics = {
      fillStyle: () => undefined,
      fillRect: (x: number, y: number, width: number, height: number) => rects.push([x, y, width, height])
    } as unknown as import('phaser').GameObjects.Graphics;

    // Observatory Hill is the sole raised district in the current art direction.
    drawNexusIsoTileTop(graphics, 640, 320, 'grass', 100, 20);
    drawNexusIsoTileCliffs(graphics, 100, 20, 'grass', 'water', 'water', 120);
    drawNexusIsoBuildingFoundation(graphics, 100, 20, 5, 5, 1, 120);

    expect(rects.length).toBeGreaterThan(20);
    // The compact raster foundation uses a small stepped plinth plus doorstep/contact shadow.
    expect(rects.slice(-6).every(([, , width]) => width <= 52)).toBe(true);
    expect(rects.every(([x, y, width, height]) =>
      [x, y, width, height].every((value) => Number.isInteger(value) && value % 2 === 0)
    )).toBe(true);
  });
});

it('keeps district slopes continuous and water at the low plane', () => {
  expect(getNexusCitySurfaceElevation(100, 20, 'grass')).toBe(2);
  expect(getNexusCitySurfaceElevation(100, 20, 'water')).toBe(0);
  for (let x = 87; x < 114; x += 0.25) {
    expect(Math.abs(getNexusCitySurfaceElevation(x, 20) - getNexusCitySurfaceElevation(x + 0.25, 20))).toBeLessThan(0.15);
  }
});
