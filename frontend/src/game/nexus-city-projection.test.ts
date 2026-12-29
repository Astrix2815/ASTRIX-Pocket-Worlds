import { describe, expect, it } from 'vitest';
import {
  NEXUS_2_5D_STYLE,
  NEXUS_ISO_BASE_GRASS_COLOR,
  drawNexusIsoBuildingFoundation,
  drawNexusIsoAmbientEffect,
  drawNexusIsoGroundShadow,
  drawNexusIsoPixelRibbon,
  drawNexusIsoTileCliffs,
  drawNexusIsoTileTop,
  getNexusCityElevationLevel,
  isNexusCityOpenSandSurface,
  getNexusIsoTransitionFringeWidth,
  getNexusIsoWaterCornerJoinMask,
  getNexusIsoDistrictArtZone,
  getNexusIsoDistrictGroundAccent,
  isNexusIsoDistrictGroundPatchCell,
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
  nexusIsoDepth,
  nexusWorldToIso
} from './nexus-city-projection';

describe('Nexus City soft-isometric projection', () => {
  it('locks the render plane to 64×32 diamonds while preserving the 32px logic cell', () => {
    expect(NEXUS_2_5D_STYLE.tileWidth).toBe(64);
    expect(NEXUS_2_5D_STYLE.tileHeight).toBe(32);
    expect(NEXUS_2_5D_STYLE.navigationTilePx).toBe(32);
    expect(NEXUS_2_5D_STYLE.pixelStep).toBe(2);
    expect(NEXUS_2_5D_STYLE.elevationStepPx).toBe(16);
    expect(NEXUS_2_5D_STYLE.maximumElevationLevels).toBe(3);
    expect(NEXUS_2_5D_STYLE.desktopZoom).toBe(1);
    expect(NEXUS_2_5D_STYLE.mobileZoom).toBe(0.65);
  });

  it('rasterizes continuous road ribbons on the shared 2px grid',()=>{
    const rectangles:Array<{x:number;y:number;width:number;height:number}>=[];
    const graphics={
      fillStyle:()=>undefined,
      fillRect:(x:number,y:number,width:number,height:number)=>{
        rectangles.push({x,y,width,height});
      }
    } as unknown as import('phaser').GameObjects.Graphics;
    drawNexusIsoPixelRibbon(graphics,[
      {x:10.8,y:20.7},{x:16.1,y:24.2},{x:24.4,y:28.9},{x:32.6,y:31.1}
    ],18,0xa48f68,1);
    expect(rectangles.length).toBeGreaterThan(0);
    for(const rect of rectangles){
      expect(rect.x%2).toBe(0);
      expect(rect.y%2).toBe(0);
      expect(rect.width%2).toBe(0);
      expect(rect.height).toBe(2);
    }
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

  it('sculpts three-dimensional district relief while keeping the central atrium and water plane calm', () => {
    expect(getNexusCityElevationLevel(100, 20, 'grass')).toBe(3);
    expect(getNexusCityElevationLevel(106, 20, 'stone')).toBe(2);
    expect(getNexusCityElevationLevel(107, 20, 'stone')).toBe(1);
    expect(getNexusCityElevationLevel(20, 20, 'grass')).toBe(1.25);
    expect(getNexusCityElevationLevel(60, 20, 'grass')).toBe(1);
    expect(getNexusCityElevationLevel(20, 104, 'sand')).toBe(1.5);
    expect(getNexusCityElevationLevel(100, 102, 'grass')).toBe(1.5);
    expect(getNexusCityElevationLevel(61, 50, 'grass')).toBe(0);
    expect(getNexusCityElevationLevel(60, 60, 'stone')).toBe(0);
    expect(getNexusCityElevationLevel(65, 65, 'grass')).toBe(0);
    expect(getNexusCityElevationLevel(0, 0, 'grass')).toBe(0);
    expect(getNexusCityElevationLevel(20, 20, 'water')).toBe(0);
    expect(getNexusCityElevationLevel(60, 20, 'water')).toBe(0);
    expect(getNexusCityElevationLevel(20, 104, 'water')).toBe(0);
    expect(getNexusCityElevationLevel(100, 102, 'water')).toBe(0);
    expect(getNexusCityElevationLevel(100, 20, 'water')).toBe(0);
    const low = nexusGridToIso(100, 20, 0);
    const raised = nexusGridToIso(100, 20, NEXUS_2_5D_STYLE.maximumElevationLevels);
    expect(low.x).toBe(raised.x);
    expect(low.y - raised.y).toBe(48);
    const halfHeight = nexusGridToIso(100, 20, 0.5);
    expect(low.y - halfHeight.y).toBe(8);
  });

  it('uses three connected Observatory terraces with a readable outer apron', () => {
    const outer = getNexusCityElevationLevel(106, 20, 'grass');
    const inner = getNexusCityElevationLevel(102, 20, 'grass');
    expect(outer).toBe(2);
    expect(inner).toBe(3);
    expect(getNexusCityElevationLevel(107,20,'grass')).toBe(1);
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

  it('leaves narrow logical road cells to the single continuous Catmull–Rom overlay',()=>{
    const routeColors=new Set(['spring','summer','autumn','winter'].map(
      season=>getNexusIsoPathColor(2,season as 'spring'|'summer'|'autumn'|'winter')
    ));
    const render=(neighbours:{north?:'sand';east?:'sand';south?:'sand';west?:'sand';northEast?:'sand';southEast?:'sand';southWest?:'sand';northWest?:'sand'})=>{
      let activeColor=0;
      const roadRects:Array<[number,number,number,number]>=[];
      const graphics={
        fillStyle:(color:number)=>{activeColor=color;},
        fillRect:(x:number,y:number,width:number,height:number)=>{
          if(routeColors.has(activeColor))roadRects.push([x,y,width,height]);
        }
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusIsoTileTop(graphics,640,320,'sand',20,20,neighbours);
      return roadRects;
    };
    expect(render({})).toHaveLength(0);
    expect(render({north:'sand',east:'sand'})).toHaveLength(0);
    expect(render({northEast:'sand',southWest:'sand',northWest:'sand',southEast:'sand'})).toHaveLength(0);
    for(const season of ['spring','summer','autumn','winter'] as const){
      expect(getNexusIsoPathColor(0,season)).toBeDefined();
    }
    expect(getNexusIsoPathColor(0,'spring')).not.toBe(getNexusIsoPathColor(0,'summer'));
    expect(getNexusIsoPathColor(0,'autumn')).not.toBe(getNexusIsoPathColor(0,'summer'));
    expect(getNexusIsoPathColor(0,'winter')).not.toBe(getNexusIsoPathColor(0,'summer'));
  });

  it('projects old 32px world coordinates while retaining the original cell centre', () => {
    const elevation = getNexusCityElevationLevel(60, 60, 'grass');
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
    let foliagePixels=0;
    for(let y=0;y<40;y++)for(let x=0;x<40;x++){
      let activeColor=0;
      const graphics={
        fillStyle:(color:number)=>{activeColor=color;},
        fillRect:()=>{if(palette.some(color=>color===activeColor))foliagePixels+=1;}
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
    const padPalette=new Set([0x214f4a,0x34775c,0x5e9f72,0x9bc68b,0xe4c88e]);
    const fishPalette=new Set([0x285b68,0xe5c27c,0xa9d7d1,0xf2e2be,0xf8f4e1]);
    expect(render('water',firstPad!,padPalette).length).toBeGreaterThan(3);
    expect(render('water',firstFish!,fishPalette).length).toBeGreaterThan(3);
    expect(render('grass',firstPad!,padPalette)).toHaveLength(0);
    expect(render('grass',firstFish!,fishPalette)).toHaveLength(0);
  });

  it('keeps winter snow as sparse readable drifts instead of dense white flecks',()=>{
    const snowColors=new Set([0xe4eee6,0xf2f6f0,0xd4e3d8,0xeaf1ec,0xf7faf5,0xdce7e2,0xe7efeb]);
    let currentColor=0;
    const snowRects:Array<[number,number,number,number]>= [];
    for(let y=0;y<80;y++){
      for(let x=0;x<80;x++){
        const graphics={
          fillStyle:(color:number)=>{currentColor=color;},
          fillRect:(left:number,top:number,width:number,height:number)=>{
            if(snowColors.has(currentColor))snowRects.push([left,top,width,height]);
          }
        } as unknown as import('phaser').GameObjects.Graphics;
        drawNexusIsoTileTop(graphics,640+x*64,320+y*32,'grass',x,y,undefined,'winter');
      }
    }
    expect(snowRects.length).toBeGreaterThan(0);
    // Three low-frequency winter overlays total roughly 22 raster runs in
    // this 80×80 sample, rather than a dense field of white specks.
    expect(snowRects.length).toBeLessThan(40);
    expect(snowRects.every(([, ,width,height])=>width>=4&&height>=2&&width%2===0&&height%2===0)).toBe(true);
  });

  it('uses a readable, moderately lush mix of coherent meadow, fern, moss and flower clusters',()=>{
    const counts=new Map<string,number>();
    for(let y=0;y<120;y++)for(let x=0;x<120;x++){
      const detail=getNexusIsoGrassGroundDetail(x,y);
      if(detail)counts.set(detail,(counts.get(detail)??0)+1);
    }
    expect(counts.get('meadow-tuft')??0).toBeGreaterThan(1300);
    expect(counts.get('meadow-tuft')??0).toBeLessThan(1420);
    expect(counts.get('fern-patch')??0).toBeGreaterThan(410);
    expect(counts.get('fern-patch')??0).toBeLessThan(490);
    expect(counts.get('moss-patch')??0).toBeGreaterThan(420);
    expect(counts.get('moss-patch')??0).toBeLessThan(510);
    expect(counts.get('wildflower-bed')??0).toBeGreaterThan(210);
    expect(counts.get('wildflower-bed')??0).toBeLessThan(280);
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
      ]);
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
    const accentColors=new Set([0x436f43,0x6d9b52,0xa5c978,0xffe3a0]);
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
          if(color===0x436f43)grassClusterRoots+=1;
          if(color===0xffe3a0)flowerCentres+=1;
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
    ])expect(counts.get(accent)??0,accent+' must occur in its district').toBeGreaterThan(20);
    expect(counts.get('meadow-clover')??0).toBeGreaterThan(350);
    expect(counts.get('market-leaf')??0).toBeGreaterThan(140);
    expect(counts.get('atrium-crystal')??0).toBeGreaterThan(60);
    expect(counts.get('observatory-star')??0).toBeGreaterThan(350);
    expect(counts.get('riverside-reeds')??0).toBeGreaterThan(100);
    expect(counts.get('woods-moss')??0).toBeGreaterThan(180);
    for(const count of counts.values())expect(count).toBeGreaterThan(20);
    expect(getNexusIsoDistrictGroundAccent(100,100)).toBe(
      getNexusIsoDistrictGroundAccent(100,100)
    );

    // Each selected macro-cell creates one seven-tile connected bed, never
    // isolated checkerboard pixels. Four zone salts keep motifs distinct.
    for(const salt of [1,2,3,4]){
      let selectedPatches=0;
      for(let patchY=0;patchY<40;patchY++)for(let patchX=0;patchX<40;patchX++){
        const cells:Array<[number,number]>=[];
        for(let localY=0;localY<3;localY++)for(let localX=0;localX<3;localX++){
          const x=patchX*3+localX,y=patchY*3+localY;
          if(isNexusIsoDistrictGroundPatchCell(x,y,salt))cells.push([localX,localY]);
        }
        expect([0,7]).toContain(cells.length);
        if(cells.length===0)continue;
        selectedPatches++;
        const pending=[cells[0]!],seen=new Set([cells[0]!.join(',')]);
        while(pending.length){
          const [x,y]=pending.pop()!;
          for(const neighbour of cells){
            const key=neighbour.join(',');
            if(Math.abs(neighbour[0]-x)+Math.abs(neighbour[1]-y)===1&&!seen.has(key)){
              seen.add(key);pending.push(neighbour);
            }
          }
        }
        expect(seen.size).toBe(7);
      }
      expect(selectedPatches).toBeGreaterThan(180);
    }
    expect(isNexusIsoDistrictGroundPatchCell(-1,0)).toBe(false);
    expect(isNexusIsoDistrictGroundPatchCell(120,120)).toBe(false);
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

    expect(rects.length).toBeGreaterThan(40);
    // The final six rectangles are the doorstep/contact shadow, not a large raised plinth.
    expect(rects.slice(-6).every(([, , width]) => width <= 52)).toBe(true);
    expect(rects.every(([x, y, width, height]) =>
      [x, y, width, height].every((value) => Number.isInteger(value) && value % 2 === 0)
    )).toBe(true);
  });
  it('reports exposed elevation faces so each can be depth-sorted against actors',()=>{
    let rectCount=0;
    const graphics={
      fillStyle:()=>undefined,
      fillRect:()=>{rectCount+=1;},
      fillPoints:()=>undefined
    } as unknown as import('phaser').GameObjects.Graphics;
    expect(drawNexusIsoTileCliffs(graphics,102,20,'grass','grass','grass',120,'summer')).toBe(true);
    expect(rectCount).toBeGreaterThan(0);
    expect(drawNexusIsoTileCliffs(graphics,20,50,'grass','grass','grass',120,'summer')).toBe(false);
  });

});
