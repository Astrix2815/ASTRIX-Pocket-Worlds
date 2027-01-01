import { describe, expect, it } from 'vitest';
import { ASTRIX_PIXEL_PALETTE, quantizePixelColor } from './pixel-art-palette';
import { TERRAIN_COLORS, WORLD_ART_STYLE, WORLD_TREE_HERO_ART_BOUNDS, WORLD_TREE_HERO_DISPLAY_SCALE, WORLD_TERRAIN_CHUNK_SIZE, drawCityFixture, drawWorldDecoration, drawWorldTile, getAutoTileEdgeMask, getTileVariationIndex, getWorldTerrainChunkBounds, getWorldTreeHeroRenderBounds, drawTreeCanopyForeground, getCityFixtureAmbientMotion } from './world-art';

describe('ASTRIX Nexus City cozy 16-bit pixel-art direction', () => {
  it('uses only shared palette colours for the four core terrain materials',()=>{
    expect(ASTRIX_PIXEL_PALETTE).toHaveLength(32);
    for(const color of Object.values(TERRAIN_COLORS))expect(ASTRIX_PIXEL_PALETTE).toContain(color);
    expect(TERRAIN_COLORS).toEqual({
      grass:0x719a54,water:0x377f8d,stone:0xa0ab91,sand:0xe1af72
    });
  });

  it('keeps every terrain transition inside the 32-colour palette and 2px pixel grid',()=>{
    const colors=new Set<number>();
    const rectangles:Array<[number,number,number,number]>=[];
    const graphics={
      fillStyle:(color:number)=>{colors.add(color);},
      fillRect:(x:number,y:number,width:number,height:number)=>{
        rectangles.push([x,y,width,height]);
      }
    } as unknown as import('phaser').GameObjects.Graphics;
    const tiles=['grass','water','stone','sand'] as const;
    const masks=[
      {north:'water' as const,east:'stone' as const,south:'sand' as const,west:'grass' as const},
      {north:'grass' as const,east:'grass' as const,south:'grass' as const,west:'grass' as const},
      {north:'stone' as const,east:'stone' as const,south:'stone' as const,west:'stone' as const}
    ];
    tiles.forEach((tile,index)=>{
      masks.forEach((neighbours,maskIndex)=>{
        drawWorldTile(graphics,index*96,maskIndex*40,tile,index*3+maskIndex,maskIndex*7,neighbours);
      });
    });
    expect(colors.size).toBeGreaterThan(8);
    expect([...colors].every(color=>ASTRIX_PIXEL_PALETTE.includes(color))).toBe(true);
    expect(rectangles.length).toBeGreaterThan(250);
    expect(rectangles.every(([x,y,width,height])=>
      [x,y,width,height].every(value=>Number.isInteger(value)&&value%2===0)&&width>0&&height>0
    )).toBe(true);
  });

  it('keeps the Heartroot at landmark scale rather than ordinary tree-prop scale',()=>{
    expect(WORLD_TREE_HERO_ART_BOUNDS.width).toBeGreaterThan(9*WORLD_ART_STYLE.renderTileWidth);
    expect(WORLD_TREE_HERO_ART_BOUNDS.height).toBeGreaterThan(10*WORLD_ART_STYLE.renderTileHeight);
    expect(WORLD_TREE_HERO_ART_BOUNDS.canopyWidth).toBeGreaterThan(500);
    expect(WORLD_TREE_HERO_ART_BOUNDS.rootWidth).toBeGreaterThan(450);
    expect(WORLD_TREE_HERO_DISPLAY_SCALE).toBe(1);
  });

  it('keeps the entire Heartroot crown, trunk, roots and waterfall footprint inside camera culling bounds',()=>{
    const bounds=getWorldTreeHeroRenderBounds(1000,800);
    expect(bounds.left).toBeCloseTo(648,8);
    expect(bounds.top).toBeCloseTo(176,8);
    expect(bounds.right).toBeCloseTo(1352,8);
    expect(bounds.bottom).toBeCloseTo(896,8);
    expect(bounds.right-bounds.left).toBeCloseTo(WORLD_TREE_HERO_ART_BOUNDS.width*WORLD_TREE_HERO_DISPLAY_SCALE,8);
    expect(bounds.bottom-bounds.top).toBeCloseTo(WORLD_TREE_HERO_ART_BOUNDS.height*WORLD_TREE_HERO_DISPLAY_SCALE,8);
  });

  it('uses the exact Heartroot display scale for alternate camera-culling bounds',()=>{
    expect(getWorldTreeHeroRenderBounds(1000,800,0.25))
      .toEqual({left:912,top:644,right:1088,bottom:824});
    // A larger caller value cannot expand the landmark beyond its source-art bounds.
    expect(getWorldTreeHeroRenderBounds(1000,800,2))
      .toEqual({left:648,top:176,right:1352,bottom:896});
    // Invalid scales fall back to the same full-size bounds used by the renderer.
    const fallback=getWorldTreeHeroRenderBounds(1000,800,0);
    expect(fallback.left).toBeCloseTo(648,8);
    expect(fallback.top).toBeCloseTo(176,8);
    expect(fallback.right).toBeCloseTo(1352,8);
    expect(fallback.bottom).toBeCloseTo(896,8);
  });

  it('locks terrain, NPCs and buildings to one 16px source grid rendered at 2×', () => {
    expect(WORLD_ART_STYLE.tileSize).toBe(32);
    expect(WORLD_ART_STYLE.sourceTileSize).toBe(16);
    expect(WORLD_ART_STYLE.renderScale).toBe(2);
    expect(WORLD_ART_STYLE.characterWidth).toBe(16);
    expect(WORLD_ART_STYLE.characterHeight).toBe(32);
    expect(WORLD_ART_STYLE.characterHeight).toBe(WORLD_ART_STYLE.tileSize);
    expect(WORLD_ART_STYLE.id).toBe('astrix-cozy-16bit-pixel');
    expect(WORLD_ART_STYLE.camera).toBe('soft-isometric-2-to-1');
    expect(WORLD_ART_STYLE.buildingProjection).toBe('isometric-pixel-art-with-front-side-faces');
    expect(WORLD_ART_STYLE.worldProjection).toBe('isometric-2.5d-64x32');
    expect(WORLD_ART_STYLE.renderTileWidth).toBe(64);
    expect(WORLD_ART_STYLE.renderTileHeight).toBe(32);
    expect(WORLD_ART_STYLE.depthSortAnchor).toBe('projected-ground-contact');
    expect(WORLD_ART_STYLE.elevationStepPx).toBe(20);
    expect(WORLD_ART_STYLE.maximumVisualElevationPx).toBe(40);
    expect(WORLD_ART_STYLE.structureSideFacePx).toBe(12);
    expect(WORLD_ART_STYLE.tileBevelPx).toBe(2);
    expect(WORLD_ART_STYLE.lighting).toMatchObject({
      direction: 'upper-left', shadowOffsetX: 6, shadowOffsetY: 8, shadowAlpha: 0.18
    });
    expect(WORLD_ART_STYLE.pixelStep).toBe(2);
    expect(WORLD_ART_STYLE.characterPivotX).toBe(8);
    expect(WORLD_ART_STYLE.characterPivotY).toBe(31);
  });

  it('fills meadow macro-cells with deterministic connected groundcover clusters',()=>{
    const render=()=>{
      let colour=0,alpha=1;
      const pixels:Array<[number,number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(next:number,nextAlpha=1)=>{colour=next;alpha=nextAlpha;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([colour,x,y,width,height,alpha])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawWorldTile(graphics,0,0,'grass',0,2);
      return pixels;
    };
    const first=render(),second=render();
    expect(first.length).toBeGreaterThanOrEqual(35);
    expect(first).toEqual(second);
    expect(first.every(([,x,y,width,height])=>
      [x,y,width,height].every(value=>Number.isInteger(value)&&value%2===0)
    )).toBe(true);
  });

  it('renders terrain and nature props with pixel blocks only, never native vector curves or strokes', () => {
    const calls = { rects: 0, ellipses: 0, rounded: 0, lines: 0 };
    const graphics = {
      fillStyle: () => undefined,
      fillRect: () => { calls.rects += 1; },
      fillEllipse: () => { calls.ellipses += 1; },
      fillRoundedRect: () => { calls.rounded += 1; },
      lineStyle: () => { calls.lines += 1; },
      lineBetween: () => { calls.lines += 1; }
    } as unknown as import('phaser').GameObjects.Graphics;

    drawWorldTile(graphics, 0, 0, 'grass', 2, 3);
    drawWorldTile(graphics, 32, 0, 'stone', 3, 3);
    drawWorldDecoration(graphics, 'tree', 96, 96, 'city-tree-pixel-test');
    drawWorldDecoration(graphics, 'flower', 128, 96, 'city-flower-pixel-test');
    drawCityFixture(graphics, 'shrub', 160, 96, 'pixel-shrub');
    drawCityFixture(graphics, 'flower-bed', 192, 96, 'pixel-flower-bed');
    drawCityFixture(graphics, 'astral-orrery', 240, 96, 'pixel-astral-orrery');
    drawCityFixture(graphics, 'bridge', 264, 96, 'pixel-bridge-2.5d');
    drawCityFixture(graphics, 'market-stall', 288, 96, 'pixel-market-stall');

    expect(calls.rects).toBeGreaterThan(140);
    expect(calls.ellipses).toBe(0);
    expect(calls.rounded).toBe(0);
    expect(calls.lines).toBe(0);
  });

  it('gives gardens, shrubs, rocks and reeds distinct pixel details by fixture identity',()=>{
    const render=(type:Parameters<typeof drawCityFixture>[1],identity:string)=>{
      let color=0,alpha=1;
      const pixels:Array<[number,number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(nextColor:number,nextAlpha=1)=>{color=nextColor;alpha=nextAlpha;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([color,x,y,width,height,alpha])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawCityFixture(graphics,type,128,96,identity);
      return pixels;
    };
    const identities=['meadow-planter-a','woods-planter-b','market-flower-border','riverside-reeds-west'];
    for(const type of ['planter','shrub','flower-bed','rock','reeds','market-stall'] as const){
      const variants=identities.map(id=>render(type,id));
      expect(variants.every(pixels=>pixels.length>25),type).toBe(true);
      expect(new Set(variants.map(pixels=>JSON.stringify(pixels))).size,type).toBeGreaterThan(1);
      expect(variants.flat().every(([,x,y,width,height,alpha])=>
        [x,y,width,height].every(value=>Number.isInteger(value)&&value%2===0)&&
        Number.isFinite(alpha)&&alpha>=0&&alpha<=1
      ),type).toBe(true);
    }
  });

  it('renders stable flowers as connected leaf beds with three readable blooms',()=>{
    const render=(identity:string)=>{
      let color=0;
      const pixels:Array<[number,number,number,number,number]>= [];
      const graphics={
        fillStyle:(next:number)=>{color=next;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([color,x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawWorldDecoration(graphics,'flower',128,160,identity);
      return pixels;
    };
    const a=render('city-flower-01'),b=render('city-flower-02');
    expect(a.length).toBeGreaterThan(70);
    expect(b.length).toBeGreaterThan(70);
    expect(a).not.toEqual(b);
    expect([...a,...b].every(([,x,y,width,height])=>
      [x,y,width,height].every(value=>Number.isInteger(value)&&value%2===0)
    )).toBe(true);
  });

  it('renders large layered grove crowns taller than a player sprite', () => {
    const rectangles: Array<[number,number,number,number]> = [];
    const graphics = {
      fillStyle: () => undefined,
      fillRect: (x:number,y:number,width:number,height:number) => rectangles.push([x,y,width,height])
    } as unknown as import('phaser').GameObjects.Graphics;
    drawWorldDecoration(graphics,'tree',128,160,'large-oak-test');
    const minX=Math.min(...rectangles.map(([x])=>x));
    const maxX=Math.max(...rectangles.map(([x,,w])=>x+w));
    const minY=Math.min(...rectangles.map(([,y])=>y));
    const maxY=Math.max(...rectangles.map(([,y,,h])=>y+h));
    expect(maxX-minX).toBeGreaterThanOrEqual(70);
    expect(maxY-minY).toBeGreaterThanOrEqual(78);
    expect(rectangles.every(rect=>rect.every(value=>Number.isInteger(value)&&value%2===0))).toBe(true);
  });

  it('renders twelve distinct, pixel-snapped code-drawn tree species across the city',()=>{
    const render=(identity:string)=>{
      let color=0,alpha=1;
      const pixels:Array<[number,number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(nextColor:number,nextAlpha=1)=>{color=nextColor;alpha=nextAlpha;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([color,x,y,width,height,alpha])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawWorldDecoration(graphics,'tree',128,160,identity);
      return pixels;
    };
    const ids=Array.from({length:12},(_,index)=>index<8?'woods-tree-'+String(index+1).padStart(2,'0'):['meadow-tree-09','market-tree-10','riverside-tree-11','observatory-tree-12'][index-8]!);
    const variants=ids.map(render);
    expect(new Set(variants.map(pixels=>JSON.stringify(pixels))).size).toBe(12);
    for(const pixels of variants){
      expect(pixels.length).toBeGreaterThan(90);
      expect(pixels.every(([color,x,y,width,height,alpha])=>
        Number.isInteger(color)&&[x,y,width,height].every(value=>Number.isInteger(value)&&value%2===0)&&
        Number.isFinite(alpha)&&alpha>=0&&alpha<=1
      )).toBe(true);
    }
  });

  it('repaints the same twelve tree silhouettes with four seasonal canopy palettes',()=>{
    const render=(season:'spring'|'summer'|'autumn'|'winter')=>{
      let color=0;
      const rects:Array<[number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(nextColor:number)=>{color=nextColor;},
        fillRect:(x:number,y:number,width:number,height:number)=>rects.push([color,x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      const atmosphere={season,dayPart:'morning',weather:'sunny'} as Parameters<typeof drawWorldDecoration>[5];
      drawWorldDecoration(graphics,'tree',128,160,'woods-tree-03',atmosphere);
      const minX=Math.min(...rects.map(([,x])=>x));
      const maxX=Math.max(...rects.map(([,x,,w])=>x+w));
      const minY=Math.min(...rects.map(([, ,y])=>y));
      const maxY=Math.max(...rects.map(([, ,y,,h])=>y+h));
      return {rects,bounds:[minX,maxX,minY,maxY]};
    };
    const seasons=(['spring','summer','autumn','winter'] as const).map(render);
    expect(new Set(seasons.map(item=>JSON.stringify(item.rects))).size).toBe(4);
    expect(new Set(seasons.map(item=>JSON.stringify(item.bounds))).size).toBe(1);
    expect(seasons.every(item=>item.rects.length>100)).toBe(true);
  });

  it('draws a separate foreground bough layer with deterministic seasonal pixel art',()=>{
    const render=(season:'spring'|'summer'|'autumn'|'winter')=>{
      let color=0,alpha=1;
      const pixels:Array<[number,number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(next:number,nextAlpha=1)=>{color=next;alpha=nextAlpha;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([color,x,y,width,height,alpha])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawTreeCanopyForeground(graphics,128,160,'woods-tree-09',{season});
      return pixels;
    };
    const seasons=(['spring','summer','autumn','winter'] as const).map(render);
    expect(seasons.every(pixels=>pixels.length>=20)).toBe(true);
    expect(new Set(seasons.map(pixels=>JSON.stringify(pixels))).size).toBe(4);
    expect(seasons.flat().every(([,x,y,w,h,alpha])=>
      [x,y,w,h].every(value=>Number.isInteger(value)&&value%2===0)&&
      Number.isFinite(alpha)&&alpha>=0&&alpha<=1
    )).toBe(true);
  });

  it('animates only the Heartroot and district fauna fixtures that are authored',()=>{
    expect(getCityFixtureAmbientMotion('songbird')).toMatchObject({durationMs:860,offsetY:-4});
    expect(getCityFixtureAmbientMotion('butterfly')).toMatchObject({durationMs:1240,offsetX:5});
    expect(getCityFixtureAmbientMotion('rabbit')).toMatchObject({durationMs:1080});
    expect(getCityFixtureAmbientMotion('squirrel')).toMatchObject({durationMs:960});
    expect(getCityFixtureAmbientMotion('pond-fish')).toMatchObject({durationMs:1580});
    expect(getCityFixtureAmbientMotion('firefly-cluster')).toMatchObject({durationMs:1740,alpha:0.54});
    expect(getCityFixtureAmbientMotion('bird-nest')).toBeUndefined();
    expect(getCityFixtureAmbientMotion('tree')).toBeUndefined();
  });

  it('builds a 2.5D diamond bridge deck with a pixel-snapped front fascia and abutments', () => {
    const rectangles: Array<[number, number, number, number]> = [];
    const graphics = {
      fillStyle: () => undefined,
      fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x, y, width, height]),
      fillEllipse: () => undefined,
      fillRoundedRect: () => undefined,
      lineStyle: () => undefined,
      lineBetween: () => undefined
    } as unknown as import('phaser').GameObjects.Graphics;

    drawCityFixture(graphics, 'bridge', 128, 96, 'bridge-depth-check');
    expect(rectangles.length).toBeGreaterThan(35);
    const minX = Math.min(...rectangles.map(([x]) => x));
    const maxX = Math.max(...rectangles.map(([x,,width]) => x + width));
    const minY = Math.min(...rectangles.map(([,y]) => y));
    const maxY = Math.max(...rectangles.map(([,y,,height]) => y + height));
    expect(maxX-minX).toBeGreaterThanOrEqual(62);
    expect(maxY-minY).toBeGreaterThanOrEqual(34);
    expect(rectangles.every(([x, y, width, height]) =>
      [x, y, width, height].every((value) => Number.isInteger(value) && value % 2 === 0)
    )).toBe(true);
  });

  it('renders a full-height pixel gateway pavilion with stone pillars and a grounded threshold', () => {
    const rectangles: Array<[number, number, number, number]> = [];
    const graphics = {
      fillStyle: () => undefined,
      fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x, y, width, height])
    } as unknown as import('phaser').GameObjects.Graphics;

    drawWorldDecoration(graphics, 'portal', 128, 112, 'gateway-pavilion-test');
    const minX = Math.min(...rectangles.map(([x]) => x));
    const maxX = Math.max(...rectangles.map(([x, , width]) => x + width));
    const minY = Math.min(...rectangles.map(([, y]) => y));
    const maxY = Math.max(...rectangles.map(([, y, , height]) => y + height));
    expect(rectangles.length).toBeGreaterThan(40);
    expect(maxX - minX).toBeGreaterThanOrEqual(60);
    expect(112 - minY).toBeGreaterThanOrEqual(90);
    expect(maxY).toBeGreaterThan(120);
    expect(rectangles.every((rect) => rect.every((value) => Number.isInteger(value) && value % 2 === 0))).toBe(true);
  });

  it('draws nine geometrically distinct destination gateways with one grounded pixel anchor',()=>{
    const ids=['genshin','hsr','zzz','wuwa','endfield','storybook','community','voice','creator'];
    const signatures:string[]=[];
    for(const id of ids){
      let activeColor=0;
      const rectangles:Array<[number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(color:number)=>{activeColor=color;},
        fillRect:(x:number,y:number,width:number,height:number)=>rectangles.push([activeColor,x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawWorldDecoration(graphics,'portal',128,112,'lobby-portal-'+id);
      const minY=Math.min(...rectangles.map(([, ,y])=>y));
      const maxY=Math.max(...rectangles.map(([, ,y,,height])=>y+height));
      const minX=Math.min(...rectangles.map(([,x])=>x));
      const maxX=Math.max(...rectangles.map(([,x,,width])=>x+width));
      expect(rectangles.length,id+' must contain authored pixel geometry').toBeGreaterThan(40);
      expect(maxX-minX,id+' must read as a monumental architectural entrance, not a signboard').toBeGreaterThanOrEqual(112);
      expect(112-minY,id+' must be tall enough to read as a gateway').toBeGreaterThanOrEqual(90);
      expect(maxY,id+' must meet the ground contact line').toBeGreaterThan(120);
      expect(rectangles.every(([,x,y,width,height])=>[x,y,width,height].every(value=>Number.isInteger(value)&&value%2===0))).toBe(true);
      signatures.push(rectangles.map(([,x,y,width,height])=>[x,y,width,height].join(':')).join('|'));
    }
    expect(new Set(signatures).size).toBe(9);
  });

  it('keeps house foundations at ground contact instead of drawing a large raised slab', async () => {
    const { drawNexusIsoBuildingFoundation } = await import('./nexus-city-projection');
    const rectangles: Array<[number,number,number,number]> = [];
    const graphics = {
      fillStyle: () => undefined,
      fillRect: (x:number,y:number,w:number,h:number) => rectangles.push([x,y,w,h])
    } as unknown as import('phaser').GameObjects.Graphics;
    drawNexusIsoBuildingFoundation(graphics,20,20,7,7,1,120);
    expect(rectangles.length).toBeLessThanOrEqual(8);
    expect(Math.max(...rectangles.map(([, ,w])=>w))).toBeLessThanOrEqual(52);
  });

  it('partitions the 120x120 Nexus terrain into camera-cullable 16x16 chunks without gaps', () => {
    const chunks = getWorldTerrainChunkBounds(120, 120);
    expect(WORLD_TERRAIN_CHUNK_SIZE).toBe(16);
    expect(chunks).toHaveLength(64);
    const coverage = new Uint8Array(120 * 120);
    for (const chunk of chunks) {
      expect(chunk.width).toBeLessThanOrEqual(16);
      expect(chunk.height).toBeLessThanOrEqual(16);
      for (let y = chunk.startY; y < chunk.startY + chunk.height; y += 1) {
        for (let x = chunk.startX; x < chunk.startX + chunk.width; x += 1) {
          const index = y * 120 + x;
          coverage[index] = (coverage[index] ?? 0) + 1;
        }
      }
    }
    expect(coverage.every((count) => count === 1)).toBe(true);
  });

  it('keeps partial edge chunks inside the original terrain dimensions', () => {
    expect(getWorldTerrainChunkBounds(19, 17)).toEqual([
      { startX: 0, startY: 0, width: 16, height: 16 },
      { startX: 16, startY: 0, width: 3, height: 16 },
      { startX: 0, startY: 16, width: 16, height: 1 },
      { startX: 16, startY: 16, width: 3, height: 1 }
    ]);
    expect(() => getWorldTerrainChunkBounds(0, 8)).toThrow(RangeError);
    expect(() => getWorldTerrainChunkBounds(8, 8, 0)).toThrow(RangeError);
  });

  it('defines a readable natural palette for every supported terrain tile', () => {
    expect(Object.keys(TERRAIN_COLORS).sort()).toEqual(['grass', 'sand', 'stone', 'water']);
    for (const color of Object.values(TERRAIN_COLORS)) {
      expect(Number.isInteger(color)).toBe(true);
      expect(color).toBeGreaterThanOrEqual(0);
      expect(color).toBeLessThanOrEqual(0xffffff);
    }
  });

  it('builds deterministic four-direction auto-tile edge masks', () => {
    expect(getAutoTileEdgeMask('grass', { north: 'water', east: 'grass', south: 'stone', west: 'sand' })).toBe(13);
    expect(getAutoTileEdgeMask('water', { north: 'water', east: 'grass', south: 'water', west: 'water' })).toBe(2);
    expect(getAutoTileEdgeMask('stone', {})).toBe(0);
  });

  it('uses all four stable texture variants without depending on random state', () => {
    const values = new Set<number>();
    for (let y = 0; y < 24; y += 1) {
      for (let x = 0; x < 24; x += 1) {
        const value = getTileVariationIndex(x, y);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(4);
        expect(getTileVariationIndex(x, y)).toBe(value);
        values.add(value);
      }
    }
    expect(values.size).toBe(4);
  });
  it('renders warm-lit windows and a separate winter snow pass from world atmosphere', async () => {
    const { getWorldAtmosphere } = await import('./world-atmosphere');
    const render = (atmosphere: ReturnType<typeof getWorldAtmosphere>) => {
      const fills: Array<{ color: number; alpha: number; kind: string }> = [];
      const strokes: Array<{ color: number; alpha: number }> = [];
      let activeColor = 0;
      let activeAlpha = 1;
      const record = (kind: string) => fills.push({ color: activeColor, alpha: activeAlpha, kind });
      const graphics = {
        fillStyle: (color: number, alpha = 1) => { activeColor = color; activeAlpha = alpha; },
        fillRect: () => record('rect'),
        fillEllipse: () => record('ellipse'),
        fillRoundedRect: () => record('rounded'),
        lineStyle: (_width: number, color: number, alpha = 1) => { strokes.push({ color, alpha }); },
        lineBetween: () => undefined,
        beginPath: () => undefined,
        moveTo: () => undefined,
        lineTo: () => undefined,
        closePath: () => undefined,
        fillPath: () => record('polygon'),
        strokePath: () => undefined
      } as unknown as import('phaser').GameObjects.Graphics;
      drawWorldDecoration(graphics, 'house', 160, 160, 'city-building-cottage-01', atmosphere);
      return { fills, strokes };
    };
    const cold = render(getWorldAtmosphere(new Date(2026, 11, 24, 14, 0), 'astrix-multiverse-lobby'));
    const warm = render(getWorldAtmosphere(new Date(2026, 3, 24, 14, 0), 'astrix-multiverse-lobby'));
    expect(cold.fills.some((fill) => fill.color === quantizePixelColor(0xe8eff0))).toBe(true);
    expect(cold.fills.some((fill) => fill.color === quantizePixelColor(0xffd58e) && fill.alpha === 0.9)).toBe(true);
    expect(cold.fills.length + cold.strokes.length).toBeGreaterThan(warm.fills.length + warm.strokes.length);
  });

  it('renders large, detailed houses and full-size residential plot boundaries', () => {
    const render = (type: 'house' | 'land-plot', identity: string) => {
      const rectangles: Array<[number, number, number, number]> = [];
      const addBounds = (x: number, y: number, width: number, height: number): void => {
        rectangles.push([Math.round(x), Math.round(y), Math.round(width), Math.round(height)]);
      };
      const graphics = {
        fillStyle: () => undefined,
        fillRect: addBounds,
        fillEllipse: (x: number, y: number, width: number, height: number) => addBounds(x - width / 2, y - height / 2, width, height),
        fillRoundedRect: addBounds,
        lineStyle: () => undefined,
        lineBetween: () => undefined
      } as unknown as import('phaser').GameObjects.Graphics;
      drawWorldDecoration(graphics, type as never, 160, 160, identity);
      return rectangles;
    };
    const styles = ['cottage', 'townhouse', 'observatory', 'forest-cabin', 'garden-house'];
    const styleDraws = styles.map((style) => render('house', 'estate-house-' + style));
    const silhouetteBounds = styleDraws.map((rectangles) => {
      const minX = Math.min(...rectangles.map((rect) => rect[0]));
      const maxX = Math.max(...rectangles.map((rect) => rect[0] + rect[2]));
      const minY = Math.min(...rectangles.map((rect) => rect[1]));
      const maxY = Math.max(...rectangles.map((rect) => rect[1] + rect[3]));
      return [maxX - minX, maxY - minY].join('x');
    });
    expect(new Set(silhouetteBounds).size).toBeGreaterThanOrEqual(4);
    for (const rectangles of styleDraws) {
      expect(rectangles.length).toBeGreaterThan(120);
      const minX = Math.min(...rectangles.map((rect) => rect[0]));
      const maxX = Math.max(...rectangles.map((rect) => rect[0] + rect[2]));
      const minY = Math.min(...rectangles.map((rect) => rect[1]));
      const maxY = Math.max(...rectangles.map((rect) => rect[1] + rect[3]));
      expect(maxX - minX).toBeGreaterThan(90);
      expect(maxY - minY).toBeGreaterThan(95);
      for (const rect of rectangles) expect(rect.every(Number.isInteger)).toBe(true);
    }
    expect(new Set(styleDraws.map((rectangles) => JSON.stringify(rectangles))).size).toBe(5);

    const plot = render('land-plot', 'lot-northwest');
    const plotWidth = Math.max(...plot.map((rect) => rect[0] + rect[2])) - Math.min(...plot.map((rect) => rect[0]));
    expect(plotWidth).toBeGreaterThanOrEqual(180);
  });

  it('renders the full new outdoor dressing set with deterministic 2px geometry and no vector ellipses', () => {
    const types = ['fern','herb-patch','wildflower-island','cattails','fallen-log','mossy-stone','clover-patch','lily-pad','berry-bush','shrub','mushroom-cluster','flower-arch','festival-bunting','pumpkin-crate','snowman','star-map-table','astral-orrery'] as const;
    for (const type of types) {
      let color=0,alpha=1,ellipses=0;
      const pixels:Array<[number,number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(next:number,nextAlpha=1)=>{color=next;alpha=nextAlpha;},
        fillRect:(x:number,y:number,w:number,h:number)=>pixels.push([color,x,y,w,h,alpha]),
        fillEllipse:()=>{ellipses+=1;}
      } as unknown as import('phaser').GameObjects.Graphics;
      drawCityFixture(graphics,type,128,96,'district-fixture-'+type);
      expect(pixels.length,type).toBeGreaterThan(12);
      expect(ellipses,type).toBe(0);
      expect(pixels.every(([c,x,y,w,h,a])=>Number.isInteger(c)&&[x,y,w,h].every(v=>Number.isInteger(v)&&v%2===0)&&w>0&&h>0&&a>=0&&a<=1),type).toBe(true);
    }
  });

  it('renders the expanded botanical and four-season festival fixture family', () => {
    const types = ['fern','mushroom-cluster','flower-arch','festival-bunting','pumpkin-crate','snowman','star-map-table','harvest-crate','herb-patch','wildflower-island','cattails','fallen-log','mossy-stone','clover-patch','lily-pad','berry-bush','world-tree','songbird','butterfly','rabbit','squirrel','pond-fish','bird-nest','firefly-cluster'] as const;
    for (const type of types) {
      const pixels: Array<{ color:number;x:number;y:number;width:number;height:number;alpha:number }> = [];
      let color=0,alpha=1;
      const graphics = {
        fillStyle: (next:number,nextAlpha=1) => { color=next; alpha=nextAlpha; },
        fillRect: (x:number,y:number,width:number,height:number) => pixels.push({color,x,y,width,height,alpha})
      } as unknown as import('phaser').GameObjects.Graphics;
      drawCityFixture(graphics,type,128,96,'seasonal-'+type);
      expect(pixels.length, type).toBeGreaterThan(12);
      expect(pixels.every(p=>Number.isInteger(p.color)&&[p.x,p.y,p.width,p.height].every(Number.isFinite)&&p.width>0&&p.height>0&&p.alpha>=0&&p.alpha<=1),type).toBe(true);
    }
  });


  it('changes botanical pixel palettes across all four seasons',()=>{
    const render=(season:'spring'|'summer'|'autumn'|'winter')=>{
      let color=0,alpha=1;
      const pixels:Array<[number,number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(next:number,nextAlpha=1)=>{color=next;alpha=nextAlpha;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([color,x,y,width,height,alpha])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawCityFixture(graphics,'fern',128,96,'seasonal-fern:'+season);
      return pixels;
    };
    const seasons=(['spring','summer','autumn','winter'] as const).map(render);
    expect(seasons.every(pixels=>pixels.length>12)).toBe(true);
    expect(new Set(seasons.map(pixels=>JSON.stringify(pixels))).size).toBe(4);
    const dominantColors=seasons.map(pixels=>[...new Set(pixels.map(pixel=>pixel[0]))].sort((a,b)=>a-b).join(','));
    expect(new Set(dominantColors).size).toBe(4);
  });


  it('uses the live world atmosphere season for fixed city fixtures, not only identity suffixes',()=>{
    const render=(season:'spring'|'summer'|'autumn'|'winter')=>{
      let color=0,alpha=1;
      const pixels:Array<[number,number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(next:number,nextAlpha=1)=>{color=next;alpha=nextAlpha;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([color,x,y,width,height,alpha])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawCityFixture(graphics,'fern',128,96,'fixed-riverside-fern',{season});
      return pixels;
    };
    const seasons=(['spring','summer','autumn','winter'] as const).map(render);
    expect(seasons.every(pixels=>pixels.length>12)).toBe(true);
    expect(new Set(seasons.map(pixels=>JSON.stringify(pixels))).size).toBe(4);
    expect(new Set(seasons.map(pixels=>[...new Set(pixels.map(pixel=>pixel[0]))].sort((a,b)=>a-b).join(','))).size).toBe(4);
  });
  it('brings street lamps to life at dusk and adds wet-ground reflections in poor weather',()=>{
    const render=(dayPart:'morning'|'evening'|'night',weather:'sunny'|'drizzle')=>{
      let color=0,alpha=1;
      const pixels:Array<[number,number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(next:number,nextAlpha=1)=>{color=next;alpha=nextAlpha;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([color,x,y,width,height,alpha])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawCityFixture(graphics,'lamp',128,96,'district-lamp',{season:'summer',dayPart,weather});
      return pixels;
    };
    const morning=render('morning','sunny');
    const evening=render('evening','sunny');
    const night=render('night','sunny');
    const rainyNight=render('night','drizzle');
    expect(evening).not.toEqual(morning);
    expect(night).not.toEqual(evening);
    expect(rainyNight).not.toEqual(night);
    expect(night.every(([,x,y,w,h,a])=>[x,y,w,h].every(Number.isInteger)&&w>0&&h>0&&a>=0&&a<=1)).toBe(true);
  });

  it('renders distinct pixel-art wayfinding signs for each Nexus City district', () => {
    const render = (identity: string) => {
      const pixels: Array<{ color:number; x:number; y:number; width:number; height:number; alpha:number }> = [];
      let color = 0;
      let alpha = 1;
      let ellipses = 0;
      const graphics = {
        fillStyle: (next:number, nextAlpha=1) => { color=next; alpha=nextAlpha; },
        fillRect: (x:number, y:number, width:number, height:number) =>
          pixels.push({ color, x, y, width, height, alpha }),
        fillEllipse: (x:number, y:number, width:number, height:number) => {
          ellipses += 1;
          pixels.push({ color, x: x-width/2, y: y-height/2, width, height, alpha });
        }
      } as unknown as import('phaser').GameObjects.Graphics;
      drawCityFixture(graphics, 'sign', 128, 96, identity);
      return { pixels, ellipses };
    };
    const signs = ['meadow', 'market', 'river', 'observatory']
      .map((district) => render('district-' + district + '-wayfinding'));
    expect(signs.every((sign) => sign.pixels.length > 25)).toBe(true);
    expect(signs.every((sign) => sign.ellipses === 0)).toBe(true);
    expect(new Set(signs.map((sign) => JSON.stringify(sign.pixels))).size).toBe(4);
  });

});
