import { describe, expect, it } from 'vitest';
import {
  NEXUS_2_5D_STYLE,
  NEXUS_ISO_BASE_GRASS_COLOR,
  drawNexusIsoBuildingFoundation,
  drawNexusIsoAmbientEffect,
  drawNexusIsoGroundShadow,
  drawNexusIsoTileCliffs,
  drawNexusIsoTileTop,
  getNexusCityElevationLevel,
  isNexusCityOpenSandSurface,
  getNexusIsoTransitionFringeWidth,
  isNexusCityRiversideCourtTrimCell,
  isNexusCityCivicPlazaTrimCell,
  getNexusIsoTerrainColor,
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
    expect(NEXUS_2_5D_STYLE.elevationStepPx).toBe(12);
    expect(NEXUS_2_5D_STYLE.maximumElevationLevels).toBe(2);
    expect(NEXUS_2_5D_STYLE.desktopZoom).toBe(1.125);
    expect(NEXUS_2_5D_STYLE.mobileZoom).toBe(0.625);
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

  it('raises only Observatory Hill and leaves the five town districts on level ground', () => {
    expect(getNexusCityElevationLevel(100, 20, 'grass')).toBe(2);
    expect(getNexusCityElevationLevel(106, 20, 'stone')).toBe(1);
    expect(getNexusCityElevationLevel(20, 20, 'grass')).toBe(0);
    expect(getNexusCityElevationLevel(65, 20, 'stone')).toBe(0);
    expect(getNexusCityElevationLevel(61, 50, 'grass')).toBe(0);
    expect(getNexusCityElevationLevel(20, 100, 'sand')).toBe(0);
    expect(getNexusCityElevationLevel(60, 60, 'stone')).toBe(0);
    expect(getNexusCityElevationLevel(0, 0, 'grass')).toBe(0);
    expect(getNexusCityElevationLevel(100, 20, 'water')).toBe(0);
    const low = nexusGridToIso(100, 20, 0);
    const raised = nexusGridToIso(100, 20, 2);
    expect(low.x).toBe(raised.x);
    expect(low.y - raised.y).toBe(24);
    const halfHeight = nexusGridToIso(100, 20, 0.5);
    expect(low.y - halfHeight.y).toBe(6);
  });

  it('uses one compact two-tier Observatory terrace instead of six wide contour bands', () => {
    const outer = getNexusCityElevationLevel(106, 20, 'grass');
    const inner = getNexusCityElevationLevel(102, 20, 'grass');
    expect(outer).toBe(1);
    expect(inner).toBe(2);
    expect(getNexusCityElevationLevel(107,20,'grass')).toBe(0);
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

  it('uses a broad muted shoreline lip only where water meets land',()=>{
    expect(getNexusIsoTransitionFringeWidth('water','grass')).toBe(8);
    expect(getNexusIsoTransitionFringeWidth('sand','water')).toBe(8);
    expect(getNexusIsoTransitionFringeWidth('stone','water')).toBe(8);
    expect(getNexusIsoTransitionFringeWidth('grass','sand')).toBe(4);
    expect(getNexusIsoTransitionFringeWidth('stone','grass')).toBe(4);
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

  it('renders rounded natural dirt-path joins without changing the one-cell ground footprint',()=>{
    let activeColor=0;
    const pathColor=getNexusIsoPathColor(2,'summer');
    const pathRects:Array<[number,number,number,number]>=[];
    const graphics={
      fillStyle:(color:number)=>{activeColor=color;},
      fillRect:(x:number,y:number,width:number,height:number)=>{
        if(activeColor===pathColor)pathRects.push([x,y,width,height]);
      }
    } as unknown as import('phaser').GameObjects.Graphics;
    drawNexusIsoTileTop(graphics,640,320,'sand',20,20);
    const minX=Math.min(...pathRects.map(([x])=>x));
    const maxX=Math.max(...pathRects.map(([x,,width])=>x+width));
    const minY=Math.min(...pathRects.map(([,y])=>y));
    const maxY=Math.max(...pathRects.map(([,y,,height])=>y+height));
    expect(pathRects.length).toBeGreaterThan(0);
    expect(maxX-minX).toBeLessThanOrEqual(20);
    expect(maxY-minY).toBeLessThanOrEqual(12);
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

  it('keeps winter snow as sparse readable drifts instead of dense white flecks',()=>{
    const snowColors=new Set([0xe4eee6,0xf2f6f0,0xd4e3d8,0xeaf1ec,0xf7faf5,0xdce7e2,0xe7efeb]);
    let currentColor=0;
    const snowRects:Array<[number,number,number,number]>= [];
    for(let y=0;y<40;y++){
      for(let x=0;x<40;x++){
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
    expect(snowRects.length).toBeLessThan(100);
    expect(snowRects.every(([, ,width,height])=>width>=4&&height>=2&&width%2===0&&height%2===0)).toBe(true);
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

  it('connects diagonal packed-earth neighbours with narrow continuous ribbons',()=>{
    const pathColor=getNexusIsoPathColor(2,'summer');
    const render=(neighbours:{northEast?:'sand';southEast?:'sand';southWest?:'sand';northWest?:'sand'})=>{
      let activeColor=0;
      const rects:Array<[number,number,number,number]>=[];
      const graphics={
        fillStyle:(color:number)=>{activeColor=color;},
        fillRect:(x:number,y:number,width:number,height:number)=>{
          if(activeColor===pathColor)rects.push([x,y,width,height]);
        }
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusIsoTileTop(graphics,640,320,'sand',20,20,neighbours);
      return rects;
    };
    const plain=render({});
    const northEast=render({northEast:'sand'});
    const southWest=render({southWest:'sand'});
    const northWest=render({northWest:'sand'});
    const southEast=render({southEast:'sand'});
    const extents=(rects:Array<[number,number,number,number]>)=>({
      left:Math.min(...rects.map(([x])=>x)),
      right:Math.max(...rects.map(([x,,width])=>x+width)),
      top:Math.min(...rects.map(([,y])=>y)),
      bottom:Math.max(...rects.map(([,y,,height])=>y+height))
    });
    const base=extents(plain);
    expect(extents(northEast).right).toBeGreaterThan(base.right);
    expect(extents(southWest).left).toBeLessThan(base.left);
    expect(extents(northWest).top).toBeLessThan(base.top);
    expect(extents(southEast).bottom).toBeGreaterThan(base.bottom);
    const horizontalBridge=extents(northEast.slice(plain.length));
    const verticalBridge=extents(northWest.slice(plain.length));
    expect(horizontalBridge.right-horizontalBridge.left).toBeGreaterThan(horizontalBridge.bottom-horizontalBridge.top);
    expect(verticalBridge.bottom-verticalBridge.top).toBeGreaterThan(verticalBridge.right-verticalBridge.left);
    expect(render({northEast:'sand'})).toEqual(render({northEast:'sand'}));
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
});
