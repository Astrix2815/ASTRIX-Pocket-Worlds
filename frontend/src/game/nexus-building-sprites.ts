import type Phaser from 'phaser';
import { getNexusBuildingBlueprint, NEXUS_BUILDING_BLUEPRINTS } from './nexus-building-art';
import { ASTRIX_PIXEL_PALETTE } from './pixel-art-palette';

export interface NexusCityAtlasSource { key: string; file: string; kind: 'complete' | 'modules' | 'nature' | 'buildings-grid' | 'ground' | 'paths' | 'elevation' | 'biomes' | 'vfx' | 'interiors' | 'weather-vfx' | 'ai-gates' | 'ai-gates-secondary' | 'ai-road-tiles' | 'ai-city-props' | 'ai-generated-nature'; }
export interface NexusCityBuildingSpriteAssignment { id: string; atlasKey: string; quadrant: 0 | 1 | 2 | 3; cellIndex?: number; }

export const NEXUS_CITY_ATLAS_SOURCES: readonly NexusCityAtlasSource[] = Object.freeze([
  { key: 'nexus-city-full-buildings-0', file: '/images/nexus-city/source-atlases/from-PixAI-2092839781952793032-0.png', kind: 'complete' },
  { key: 'nexus-city-full-buildings-1', file: '/images/nexus-city/source-atlases/from-PixAI-2092839781952793032-1.png', kind: 'complete' },
  { key: 'nexus-city-full-buildings-2', file: '/images/nexus-city/source-atlases/from-PixAI-2092839781952793032-2.png', kind: 'complete' },
  { key: 'nexus-city-full-buildings-3', file: '/images/nexus-city/source-atlases/from-PixAI-2092839781952793032-3.png', kind: 'complete' },
  { key: 'nexus-city-modular-buildings-0', file: '/images/nexus-city/source-atlases/from-PixAI-2092832707994616112-0.png', kind: 'modules' },
  { key: 'nexus-city-modular-buildings-1', file: '/images/nexus-city/source-atlases/from-PixAI-2092832707994616112-1.png', kind: 'modules' },
  { key: 'nexus-city-modular-buildings-2', file: '/images/nexus-city/source-atlases/from-PixAI-2092832707994616112-2.png', kind: 'modules' },
  { key: 'nexus-city-modular-buildings-3', file: '/images/nexus-city/source-atlases/from-PixAI-2092832707994616112-3.png', kind: 'modules' },
  { key: 'nexus-city-nature-atlas', file: '/images/nexus-city/source-atlases/magnific/props-nature.jpg', kind: 'nature' },
  { key: 'nexus-city-magnific-buildings-grid', file: '/images/nexus-city/source-atlases/magnific/buildings.jpg', kind: 'buildings-grid' },
  { key: 'nexus-city-ground-atlas', file: '/images/nexus-city/source-atlases/magnific/ground-tiles.jpg', kind: 'ground' },
  { key: 'nexus-city-path-atlas', file: '/images/nexus-city/source-atlases/magnific/paths.jpg', kind: 'paths' },
  { key: 'nexus-city-elevation-atlas', file: '/images/nexus-city/source-atlases/magnific/elevation-waterfalls-bridges.jpg', kind: 'elevation' },
  { key: 'nexus-city-biome-atlas', file: '/images/nexus-city/source-atlases/magnific/biome-tiles.jpg', kind: 'biomes' },
  { key: 'nexus-city-vfx-atlas', file: '/images/nexus-city/source-atlases/magnific/vfx-effects.jpg', kind: 'vfx' },
  { key: 'nexus-city-interior-atlas', file: '/images/nexus-city/source-atlases/magnific/general-store-interiors.jpg', kind: 'interiors' },
  { key: 'nexus-city-weather-atlas', file: '/images/nexus-city/source-atlases/gemini-city-atlas-01.png', kind: 'weather-vfx' },
  { key: 'nexus-city-ai-gates-atlas', file: '/images/nexus-city/ai-art/gate-atlas.png', kind: 'ai-gates' },
  { key: 'nexus-city-ai-gates-secondary-atlas', file: '/images/nexus-city/ai-art/gateway-atlas-community-voice-creator.jpg', kind: 'ai-gates-secondary' },
  { key: 'nexus-city-ai-road-atlas', file: '/images/nexus-city/ai-art/road-top-atlas.png', kind: 'ai-road-tiles' },
  { key: 'nexus-city-ai-props-atlas', file: '/images/nexus-city/ai-art/city-props-atlas.jpg', kind: 'ai-city-props' },
  { key: 'nexus-city-generated-nature-atlas', file: '/images/nexus-city/source-atlases/generated-20261228/nature-props-atlas.jpg', kind: 'ai-generated-nature' }
]);

/** Slightly smaller building art keeps large landmarks from swallowing nearby paths and residents. */
export const NEXUS_CITY_BUILDING_DISPLAY_SCALE = 0.84;

export function getNexusCityBuildingDisplayScale(
  sourceWidth:number,
  sourceHeight:number,
  targetWidth:number,
  targetHeight:number
):number {
  if (![sourceWidth,sourceHeight,targetWidth,targetHeight].every(Number.isFinite) ||
      sourceWidth<=0 || sourceHeight<=0 || targetWidth<=0 || targetHeight<=0) return 0;
  return Math.min(targetWidth/sourceWidth,targetHeight/sourceHeight)*NEXUS_CITY_BUILDING_DISPLAY_SCALE;
}

/** All twenty building identities use unique, visually reviewed cells from one coherent Magnific 10×5 pixel-art atlas. */
export const NEXUS_CITY_BUILDING_SPRITES: readonly NexusCityBuildingSpriteAssignment[] = Object.freeze([
  { id: 'city-building-cottage-01', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 0 },
  { id: 'city-building-greenhouse-02', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 28 },
  { id: 'city-building-townhouse-03', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 35 },
  { id: 'city-building-cottage-04', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 31 },
  // Existing source cells selected from the CI contact sheets; no stable IDs or footprints change.
  { id: 'city-building-market-workshop-05', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 47 },
  { id: 'city-building-market-workshop-06', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 24 },
  { id: 'city-building-market-workshop-07', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 41 },
  { id: 'city-building-artisan-guild-08', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 33 },
  { id: 'city-building-observatory-09', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 6 },
  { id: 'city-building-observatory-10', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 49 },
  { id: 'city-building-observatory-11', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 21 },
  { id: 'city-building-artisan-guild-12', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 43 },
  { id: 'city-building-riverside-inn-13', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 39 },
  { id: 'city-building-cottage-14', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 27 },
  { id: 'city-building-riverside-inn-15', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 18 },
  { id: 'city-building-townhouse-16', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 36 },
  { id: 'city-building-forest-cabin-17', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 25 },
  { id: 'city-building-forest-cabin-18', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 37 },
  { id: 'city-building-garden-house-19', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 48 },
  { id: 'city-building-cottage-20', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 44 },
]);

export const NEXUS_CITY_PROCEDURAL_SPECIALTIES = Object.freeze([] as const);

export function getNexusCityBuildingSpriteAssignment(id: string): NexusCityBuildingSpriteAssignment | undefined {
  return NEXUS_CITY_BUILDING_SPRITES.find((item) => item.id === id);
}
export function getNexusCityBuildingTextureKey(id: string): string | undefined {
  return getNexusCityBuildingSpriteAssignment(id) ? 'nexus-city-sprite-' + id : undefined;
}

export type NexusCityBuildingArtMode = 'raster' | 'procedural';

export function getNexusCityBuildingArtMode(id:string):NexusCityBuildingArtMode|undefined {
  if(getNexusCityBuildingSpriteAssignment(id))return 'raster';
  return NEXUS_CITY_PROCEDURAL_SPECIALTIES.some((specialty)=>specialty===id)?'procedural':undefined;
}

export function getNexusCityBuildingArtCoverage():{total:number;raster:number;procedural:number;covered:number}{
  const raster=NEXUS_CITY_BUILDING_SPRITES.length;
  const procedural=NEXUS_CITY_PROCEDURAL_SPECIALTIES.length;
  const covered=new Set([
    ...NEXUS_CITY_BUILDING_SPRITES.map((item)=>item.id),
    ...NEXUS_CITY_PROCEDURAL_SPECIALTIES
  ]).size;
  return {total:NEXUS_BUILDING_BLUEPRINTS.length,raster,procedural,covered};
}

/**
 * Match the raster bottom anchor to the existing vector renderer's ground shadow.
 * The shared building painter's shadow extends from local y=37 by 10px.
 */
export function getNexusCityBuildingGroundOffset(footprintHeight: number, tileSize = 32): number {
  if (!Number.isFinite(footprintHeight) || footprintHeight <= 0 || !Number.isFinite(tileSize) || tileSize <= 0) return 0;
  return Math.round((footprintHeight * tileSize * (47 / 160)) / 2) * 2;
}

function samplePaperColor(data: Uint8ClampedArray, width: number, height: number): [number,number,number] {
  const samples: [number,number,number][] = [];
  const stepX=Math.max(1,Math.floor(width/96)),stepY=Math.max(1,Math.floor(height/64));
  const add=(x:number,y:number):void=>{
    const offset=(y*width+x)*4,r=data[offset]??0,g=data[offset+1]??0,b=data[offset+2]??0;
    const brightness=r*0.299+g*0.587+b*0.114,chroma=Math.max(r,g,b)-Math.min(r,g,b);
    if(brightness>=150&&chroma<=68)samples.push([r,g,b]);
  };
  for(let x=0;x<width;x+=stepX){add(x,0);add(x,height-1);}
  for(let y=0;y<height;y+=stepY){add(0,y);add(width-1,y);}
  if(samples.length<4)return [245,238,224];
  const median=(channel:number):number=>{
    const values=samples.map(sample=>sample[channel]).sort((a,b)=>a-b);
    return values[Math.floor(values.length/2)]??245;
  };
  return [median(0),median(1),median(2)];
}

function isBackgroundPixel(data: Uint8ClampedArray, offset: number, paper: readonly [number,number,number]): boolean {
  const r=data[offset]??0,g=data[offset+1]??0,b=data[offset+2]??0;
  const brightness=r*0.299+g*0.587+b*0.114,chroma=Math.max(r,g,b)-Math.min(r,g,b);
  const dr=r-paper[0],dg=g-paper[1],db=b-paper[2];
  // Magnific and PixAI both use warm cream stock; fixed near-white thresholds
  // leave a visible rectangular fringe on those sheets.
  return brightness>=145&&chroma<=82&&dr*dr+dg*dg+db*db<=108*108;
}

/**
 * PixAI finished-building sheets use clean white paper, while the architecture
 * itself contains large ivory/limestone surfaces. The broader Magnific cream
 * threshold above can erase those connected pale surfaces, so PixAI crops use
 * a deliberately narrow near-white key.
 */
export function isPixAiPaperPixel(
  data:Uint8ClampedArray,
  offset:number,
  paper:readonly [number,number,number]
):boolean{
  const r=data[offset]??0,g=data[offset+1]??0,b=data[offset+2]??0;
  const brightness=r*0.299+g*0.587+b*0.114;
  const chroma=Math.max(r,g,b)-Math.min(r,g,b);
  const dr=r-paper[0],dg=g-paper[1],db=b-paper[2];
  return Math.min(r,g,b)>=246&&brightness>=247&&chroma<=18&&
    dr*dr+dg*dg+db*db<=42*42;
}

export function removePixAiPaperBorderPixels(
  data:Uint8ClampedArray,
  width:number,
  height:number,
  paper:readonly [number,number,number]=[255,255,255]
):void{
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||
     data.length<width*height*4)throw new RangeError('Invalid PixAI image pixel buffer.');
  const visited=new Uint8Array(width*height),stack=new Int32Array(width*height);
  let top=0;
  const push=(index:number):void=>{
    if(visited[index]||(data[index*4+3]??0)<=0||!isPixAiPaperPixel(data,index*4,paper))return;
    visited[index]=1;stack[top++]=index;
  };
  for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
  for(let y=0;y<height;y++){push(y*width);push(y*width+width-1);}
  while(top){
    const index=stack[--top]!,x=index%width,y=Math.floor(index/width);
    data[index*4+3]=0;
    if(x>0)push(index-1);
    if(x+1<width)push(index+1);
    if(y>0)push(index-width);
    if(y+1<height)push(index+width);
  }
}

function removePixAiWhiteBorder(context:CanvasRenderingContext2D,width:number,height:number):void{
  const image=context.getImageData(0,0,width,height);
  const paper=samplePaperColor(image.data,width,height);
  removePixAiPaperBorderPixels(image.data,width,height,paper);
  context.putImageData(image,0,0);
}

function getCanvasAlphaCoverage(source:CanvasImageSource&{width:number;height:number}):number{
  const canvas=source as HTMLCanvasElement;
  if(typeof canvas.getContext!=='function')return 0;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context||source.width<=0||source.height<=0)return 0;
  const data=context.getImageData(0,0,source.width,source.height).data;
  let visible=0;
  for(let offset=3;offset<data.length;offset+=4)if((data[offset]??0)>16)visible++;
  return Number((visible/(source.width*source.height)).toFixed(4));
}

/** Border-connected flood fill preserves enclosed pale material and removes the sampled paper stock. */
function removeWhiteBorder(context: CanvasRenderingContext2D, width: number, height: number): void {
  const image=context.getImageData(0,0,width,height), data=image.data;
  const paper=samplePaperColor(data,width,height);
  const visited=new Uint8Array(width*height), stack=new Int32Array(width*height);
  let top=0;
  const push=(index:number):void=>{
    if(visited[index] || !isBackgroundPixel(data,index*4,paper)) return;
    visited[index]=1; stack[top++]=index;
  };
  for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
  for(let y=0;y<height;y++){push(y*width);push(y*width+width-1);}
  while(top){
    const i=stack[--top]!, x=i%width, y=Math.floor(i/width);
    data[i*4+3]=0;
    if(x>0)push(i-1); if(x+1<width)push(i+1);
    if(y>0)push(i-width); if(y+1<height)push(i+width);
  }
  context.putImageData(image,0,0);
}
/** Remove JPEG-baked neutral checkerboard stock without erasing enclosed pale prop details. */
function removeCheckerboardBorder(context:CanvasRenderingContext2D,width:number,height:number):void{
  const image=context.getImageData(0,0,width,height),data=image.data;
  const isCheckerPixel=(index:number):boolean=>{
    const offset=index*4;
    if((data[offset+3]??0)<=16)return false;
    const red=data[offset]??0,green=data[offset+1]??0,blue=data[offset+2]??0;
    const brightness=red*0.299+green*0.587+blue*0.114;
    const chroma=Math.max(red,green,blue)-Math.min(red,green,blue);
    // The source JPEG alternates neutral grey squares around RGB 222–243.
    // Border connectivity protects similarly pale stone/cloth inside each sprite.
    return brightness>=188&&chroma<=34;
  };
  const visited=new Uint8Array(width*height),stack=new Int32Array(width*height);
  let top=0;
  const push=(index:number):void=>{
    if(visited[index]||!isCheckerPixel(index))return;
    visited[index]=1;stack[top++]=index;
  };
  for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
  for(let y=0;y<height;y++){push(y*width);push(y*width+width-1);}
  while(top){
    const index=stack[--top]!,x=index%width,y=Math.floor(index/width);
    data[index*4+3]=0;
    if(x>0)push(index-1);
    if(x+1<width)push(index+1);
    if(y>0)push(index-width);
    if(y+1<height)push(index+width);
  }
  context.putImageData(image,0,0);
}

/** Reduce the illustration to a hard-edged, palette-quantized pixel grid. */
export const NEXUS_PIXEL_ART_BLOCK_SIZE = 2;
export const NEXUS_PIXEL_ART_PALETTE_SIZE = ASTRIX_PIXEL_PALETTE.length;

export function getNexusCityBuildingPixelCanvasSize(id: string): { width: number; height: number } | undefined {
  const blueprint = getNexusBuildingBlueprint(id);
  if (!blueprint) return undefined;
  return { width: blueprint.footprint[0] * 16 + 8, height: blueprint.footprint[1] * 16 + 16 };
}

function nearestPaletteColor(red:number,green:number,blue:number):number{
  let best=ASTRIX_PIXEL_PALETTE[0]??0,bestDistance=Number.POSITIVE_INFINITY;
  for(const color of ASTRIX_PIXEL_PALETTE){
    const dr=red-((color>>>16)&255),dg=green-((color>>>8)&255),db=blue-(color&255);
    const distance=dr*dr*0.30+dg*dg*0.59+db*db*0.11;
    if(distance<bestDistance){bestDistance=distance;best=color;}
  }
  return best;
}
function pixelateCanvas(
  source: HTMLCanvasElement,
  targetWidth?: number,
  targetHeight?: number,
  blockSize = NEXUS_PIXEL_ART_BLOCK_SIZE
): HTMLCanvasElement | undefined {
  const fixedCanvas = targetWidth !== undefined && targetHeight !== undefined;
  const fittedScale = fixedCanvas
    ? Math.min(targetWidth! / source.width, targetHeight! / source.height)
    : 1;
  const scale = fittedScale / Math.max(1,blockSize);
  const reducedWidth = Math.max(1, Math.floor(source.width * scale));
  const reducedHeight = Math.max(1, Math.floor(source.height * scale));
  const reduced = document.createElement('canvas');
  reduced.width = reducedWidth;
  reduced.height = reducedHeight;
  const reducedContext = reduced.getContext('2d', { willReadFrequently: true });
  if (!reducedContext) return;
  reducedContext.imageSmoothingEnabled = true;
  reducedContext.drawImage(source, 0, 0, reducedWidth, reducedHeight);
  const frame = reducedContext.getImageData(0, 0, reducedWidth, reducedHeight);
  const data = frame.data;
  for (let offset = 0; offset < data.length; offset += 4) {
    if ((data[offset + 3] ?? 0) < 112) {
      data[offset] = 0; data[offset + 1] = 0; data[offset + 2] = 0; data[offset + 3] = 0;
      continue;
    }
    const color = nearestPaletteColor(data[offset] ?? 0, data[offset + 1] ?? 0, data[offset + 2] ?? 0);
    data[offset] = color >>> 16;
    data[offset + 1] = (color >>> 8) & 255;
    data[offset + 2] = color & 255;
    data[offset + 3] = 255;
  }
  reducedContext.putImageData(frame, 0, 0);
  const output = document.createElement('canvas');
  output.width = fixedCanvas ? targetWidth! : source.width;
  output.height = fixedCanvas ? targetHeight! : source.height;
  const outputContext = output.getContext('2d');
  if (!outputContext) return;
  outputContext.imageSmoothingEnabled = false;
  if (fixedCanvas) {
    // Each reduced source pixel becomes a hard-edged 2×2 display block. Keep
    // the same bottom-centre ground anchor used by building placement.
    const displayWidth=Math.min(output.width,reducedWidth*Math.max(1,blockSize));
    const displayHeight=Math.min(output.height,reducedHeight*Math.max(1,blockSize));
    outputContext.drawImage(reduced,Math.floor((output.width-displayWidth)/2),output.height-displayHeight,displayWidth,displayHeight);
  } else {
    outputContext.drawImage(reduced, 0, 0, output.width, output.height);
  }
  return output;
}

function trimAlpha(source:HTMLCanvasElement):HTMLCanvasElement|undefined {
  const context=source.getContext('2d',{willReadFrequently:true}); if(!context)return;
  const data=context.getImageData(0,0,source.width,source.height).data;
  let minX=source.width,minY=source.height,maxX=-1,maxY=-1;
  for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++){
    if((data[(y*source.width+x)*4+3]??0)<=8)continue;
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
  }
  if(maxX<minX||maxY<minY)return;
  minX=Math.max(0,minX-8);minY=Math.max(0,minY-8);
  maxX=Math.min(source.width-1,maxX+8);maxY=Math.min(source.height-1,maxY+8);
  const out=document.createElement('canvas');out.width=maxX-minX+1;out.height=maxY-minY+1;
  const ctx=out.getContext('2d');if(!ctx)return;
  ctx.drawImage(source,minX,minY,out.width,out.height,0,0,out.width,out.height);
  return out;
}
function makeGridCrop(
  source:CanvasImageSource&{width:number;height:number},
  index:number,
  columns=10,
  rows=5
):HTMLCanvasElement|undefined{
  if(!Number.isInteger(index)||index<0||index>=columns*rows)return;
  // Use the exact fractional grid boundaries. Flooring a 204.8px cell before
  // multiplying its row/column drifts progressively across the 10×5 atlas and
  // can pull neighbouring artwork into the bottom of a building crop.
  const bounds=getNexusCityAtlasGridCellBounds(
    source.width,source.height,index,columns,rows,6,6,(index===28||index===33)?12:6
  );
  if(!bounds)return;
  const {left,top,width,height}=bounds;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;
  context.drawImage(source,left,top,width,height,0,0,width,height);
  removeWhiteBorder(context,width,height);
  return trimAlpha(canvas);
}
type AtlasBackgroundMode='paper'|'black'|'charcoal'|'transparent'|'checkerboard';

function removeDarkBorder(context:CanvasRenderingContext2D,width:number,height:number,mode:'black'|'charcoal'):void{
  const image=context.getImageData(0,0,width,height),data=image.data;
  const samples:[number,number,number][]=[];
  const stepX=Math.max(1,Math.floor(width/48)),stepY=Math.max(1,Math.floor(height/48));
  const add=(x:number,y:number):void=>{
    const offset=(y*width+x)*4,r=data[offset]??0,g=data[offset+1]??0,b=data[offset+2]??0;
    const brightness=r*0.299+g*0.587+b*0.114,chroma=Math.max(r,g,b)-Math.min(r,g,b);
    if(mode==='black' ? brightness<=100 : brightness>=28&&brightness<=160&&chroma<=48)samples.push([r,g,b]);
  };
  for(let x=0;x<width;x+=stepX){add(x,0);add(x,height-1);}
  for(let y=0;y<height;y+=stepY){add(0,y);add(width-1,y);}
  if(samples.length<4)return;
  const median=(channel:number):number=>{
    const values=samples.map(s=>s[channel]).sort((a,b)=>a-b);
    return values[Math.floor(values.length/2)]??0;
  };
  const bg:[number,number,number]=[median(0),median(1),median(2)];
  const tolerance=mode==='black'?72:54;
  const visited=new Uint8Array(width*height),stack=new Int32Array(width*height);
  let top=0;
  const push=(index:number):void=>{
    if(visited[index])return;
    const offset=index*4,r=data[offset]??0,g=data[offset+1]??0,b=data[offset+2]??0;
    const brightness=r*0.299+g*0.587+b*0.114,chroma=Math.max(r,g,b)-Math.min(r,g,b);
    const dr=r-bg[0],dg=g-bg[1],db=b-bg[2];
    const looksLikeBackground=mode==='black'
      ? brightness<=115&&dr*dr+dg*dg+db*db<=tolerance*tolerance
      : brightness>=22&&brightness<=172&&chroma<=60&&dr*dr+dg*dg+db*db<=tolerance*tolerance;
    if(!looksLikeBackground)return;
    visited[index]=1;stack[top++]=index;
  };
  for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
  for(let y=0;y<height;y++){push(y*width);push(y*width+width-1);}
  while(top){
    const index=stack[--top]!,x=index%width,y=Math.floor(index/width);
    data[index*4+3]=0;
    if(x>0)push(index-1);if(x+1<width)push(index+1);
    if(y>0)push(index-width);if(y+1<height)push(index+width);
  }
  context.putImageData(image,0,0);
}

/**
 * Integer-safe atlas crop bounds. Fractional grid cells (for example 102.4px
 * in a 1024px / 10-column sheet) must be rounded inward so the crop always
 * keeps the requested padding from both neighbouring cells.
 */
export function getNexusCityAtlasGridCellBounds(
  sourceWidth:number,sourceHeight:number,index:number,columns:number,rows:number,
  insetX=6,insetY=5,insetBottom=insetY
):{left:number;top:number;width:number;height:number}|undefined{
  if(![sourceWidth,sourceHeight,index,columns,rows,insetX,insetY,insetBottom].every(Number.isFinite)||
    !Number.isInteger(index)||!Number.isInteger(columns)||!Number.isInteger(rows)||
    index<0||columns<1||rows<1||index>=columns*rows||sourceWidth<1||sourceHeight<1||
    insetX<0||insetY<0||insetBottom<0)return;
  const column=index%columns,row=Math.floor(index/columns);
  const left=Math.ceil(column*sourceWidth/columns+insetX);
  const right=Math.floor((column+1)*sourceWidth/columns-insetX);
  const top=Math.ceil(row*sourceHeight/rows+insetY);
  const bottom=Math.floor((row+1)*sourceHeight/rows-insetBottom);
  const width=right-left,height=bottom-top;
  if(width<8||height<8)return;
  return {left,top,width,height};
}

function makeAtlasGridCrop(
  source:CanvasImageSource&{width:number;height:number},
  index:number,
  columns:number,
  rows:number,
  background:AtlasBackgroundMode='paper'
):HTMLCanvasElement|undefined{
  if(!Number.isInteger(index)||index<0||index>=columns*rows)return;
  const bounds=getNexusCityAtlasGridCellBounds(
    source.width,source.height,index,columns,rows,
    columns>=14?3:6,rows>=7?3:5
  );
  if(!bounds)return;
  const {left,top,width,height}=bounds;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;
  context.drawImage(source,left,top,width,height,0,0,width,height);
  if(background==='paper')removeWhiteBorder(context,width,height);
  else if(background==='checkerboard')removeCheckerboardBorder(context,width,height);
  else if(background==='black'||background==='charcoal')removeDarkBorder(context,width,height,background);
  return trimAlpha(canvas);
}

function registerGridAtlas(
  scene:Phaser.Scene,
  sourceKey:string,
  columns:number,
  rows:number,
  targetPrefix:string,
  targetWidth:number,
  targetHeight:number,
  background:AtlasBackgroundMode='paper'
):number{
  if(!scene.textures.exists(sourceKey))return 0;
  const source=scene.textures.get(sourceKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
  let count=0;
  for(let index=0;index<columns*rows;index++){
    const key=targetPrefix+index;
    if(scene.textures.exists(key))continue;
    const crop=makeAtlasGridCrop(source,index,columns,rows,background);
    if(!crop)continue;
    const canvas=pixelateCanvas(crop,targetWidth,targetHeight);
    if(!canvas)continue;
    scene.textures.addCanvas(key,canvas);count++;
  }
  return count;
}

function registerSelectedGridAtlas(
  scene:Phaser.Scene,
  sourceKey:string,
  indices:readonly number[],
  columns:number,
  rows:number,
  targetPrefix:string,
  targetWidth:number,
  targetHeight:number,
  background:AtlasBackgroundMode='paper'
):number{
  if(!scene.textures.exists(sourceKey))return 0;
  const source=scene.textures.get(sourceKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
  let count=0;
  for(const index of indices){
    const key=targetPrefix+index;
    if(scene.textures.exists(key))continue;
    const crop=makeAtlasGridCrop(source,index,columns,rows,background);
    if(!crop)continue;
    const canvas=pixelateCanvas(crop,targetWidth,targetHeight);
    if(!canvas)continue;
    scene.textures.addCanvas(key,canvas);count++;
  }
  return count;
}

function makeWideIsoDiamondCrop(
  source:CanvasImageSource&{width:number;height:number},
  index:number,
  columns=2,
  rows=2
):HTMLCanvasElement|undefined{
  if(!Number.isInteger(index)||index<0||index>=columns*rows)return;
  const bounds=getNexusCityAtlasGridCellBounds(source.width,source.height,index,columns,rows,0,0,0);
  if(!bounds)return;
  const cell=document.createElement('canvas');
  cell.width=bounds.width;cell.height=bounds.height;
  const cellContext=cell.getContext('2d',{willReadFrequently:true});if(!cellContext)return;
  cellContext.drawImage(source,bounds.left,bounds.top,bounds.width,bounds.height,0,0,bounds.width,bounds.height);
  const trimmed=trimAlpha(cell);
  if(!trimmed)return;
  // The source diamonds are square; expand horizontally to the existing 64×32 plane.
  const wide=document.createElement('canvas');
  wide.width=Math.max(1,trimmed.height*2);
  wide.height=trimmed.height;
  const wideContext=wide.getContext('2d',{willReadFrequently:true});if(!wideContext)return;
  wideContext.imageSmoothingEnabled=true;
  wideContext.drawImage(trimmed,0,0,trimmed.width,trimmed.height,0,0,wide.width,wide.height);
  return wide;
}

function registerWideIsoDiamondAtlas(scene:Phaser.Scene,sourceKey:string,targetPrefix:string):number{
  if(!scene.textures.exists(sourceKey))return 0;
  const source=scene.textures.get(sourceKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
  let count=0;
  for(let index=0;index<4;index++){
    const key=targetPrefix+index;
    if(scene.textures.exists(key))continue;
    const crop=makeWideIsoDiamondCrop(source,index,2,2);
    if(!crop)continue;
    const canvas=pixelateCanvas(crop,64,32);
    if(!canvas)continue;
    scene.textures.addCanvas(key,canvas);count++;
  }
  return count;
}

function stableCellHash(x:number,y:number):number{
  let hash=2166136261;
  hash=Math.imul(hash^Math.floor(x),16777619);
  hash=Math.imul(hash^Math.floor(y),16777619);
  return hash>>>0;
}

const SAND_GROUND_CELLS=[2,3,9,10,11,12,13,14,15,16,17,18,19,20,21,22] as const;
const STONE_GROUND_CELLS=[7,8,40] as const;
const WATER_GROUND_CELLS=[27,28,29,30,31,32,33,34,35,36,37] as const;

export function getNexusCityGroundTextureKey(tile:'grass'|'sand'|'stone'|'water',x:number,y:number):string|undefined{
  const hash=stableCellHash(x,y);
  if(tile==='grass')return hash%29===0?'nexus-city-ground-1':undefined;
  if(tile==='sand')return 'nexus-city-ground-'+SAND_GROUND_CELLS[hash%SAND_GROUND_CELLS.length];
  if(tile==='stone')return 'nexus-city-ground-'+STONE_GROUND_CELLS[hash%STONE_GROUND_CELLS.length];
  return 'nexus-city-ground-'+WATER_GROUND_CELLS[hash%WATER_GROUND_CELLS.length];
}

export function getNexusCityPathTextureKey(_tile:'sand'|'stone',_x:number,_y:number):undefined{
  // Live road tops are painted by drawNexusIsoTileTop in the shared 2px pixel
  // grammar. The four-cell generated atlas remains archived as a reference;
  // repeating its diamonds created a stamped, ribbon-like path surface.
  return undefined;
}

/** Select a real room from the inspected interior atlas for each building family. */
/** Every stable city building has a room plate chosen for its actual role. */
const NEXUS_CITY_INTERIOR_ASSIGNMENTS:Readonly<Record<string,number>>=Object.freeze({
  'city-building-cottage-01':2,          // Meadow Cottage
  'city-building-greenhouse-02':7,      // Glasshouse Conservatory
  'city-building-townhouse-03':6,        // Meadow Rowhouse
  'city-building-cottage-04':2,          // Riverside Cottage
  'city-building-market-workshop-05':0,  // Market Hall
  'city-building-market-workshop-06':1,  // Clockwork Workshop
  'city-building-market-workshop-07':4,  // Village Bakery
  'city-building-artisan-guild-08':3,    // Artisan Guildhall
  'city-building-observatory-09':10,     // Astral Dome Observatory
  'city-building-observatory-10':9,      // Meridian Clocktower
  'city-building-observatory-11':5,      // Moon Archive
  'city-building-artisan-guild-12':12,   // Creator Gallery
  'city-building-riverside-inn-13':8,    // Willowbank Inn
  'city-building-cottage-14':2,          // Willow Cottage
  'city-building-riverside-inn-15':1,    // Harbour Boathouse
  'city-building-townhouse-16':6,        // Canal Corner House
  'city-building-forest-cabin-17':2,     // Pinecrest A-Frame
  'city-building-forest-cabin-18':11,    // Herbalist Cabin
  'city-building-garden-house-19':7,     // Sunroom Garden House
  'city-building-cottage-20':2           // Whisperwood Cottage
});

export function getNexusCityInteriorTextureKey(buildingId:string):string|undefined{
  const index=NEXUS_CITY_INTERIOR_ASSIGNMENTS[buildingId];
  return index===undefined?undefined:'nexus-city-interior-'+index;
}

export function getNexusCityInteriorArtCoverage():{buildings:number;uniqueRoomPlates:number;unassigned:number}{
  const ids=Object.keys(NEXUS_CITY_INTERIOR_ASSIGNMENTS);
  return {buildings:ids.length,uniqueRoomPlates:new Set(Object.values(NEXUS_CITY_INTERIOR_ASSIGNMENTS)).size,unassigned:0};
}

export function getNexusCityWeatherEffectTextureKeys(
  season:'spring'|'summer'|'autumn'|'winter',
  weather:'sunny'|'breezy'|'cloudy'|'drizzle'|'misty',
  dayPart:'dawn'|'morning'|'afternoon'|'evening'|'night'
):string[]{
  const seasonalCells:Record<typeof season,number[]> = {
    spring:[0,1,2,3,4,5],
    summer:[12,13,14,15,16,17],
    autumn:[30,31,32,33,34,35],
    winter:[42,43,44,45,46,47]
  };
  let cells=[...(seasonalCells[season]??seasonalCells.spring)];
  if(weather==='drizzle')cells=[24,25,26,27,28,29];
  else if(weather==='misty')cells=[48,49,50,51,52,53];
  else if(weather==='breezy'&&season==='autumn')cells=[30,31,32,33,34,35];
  else if(dayPart==='night')cells=[18,19,20,21,22,23];
  return cells.map(index=>'nexus-city-weather-'+index);
}

export function getNexusCityDecorationTextureKey(type:string,id:string):string|undefined{
  const hash=stableCellHash(id.length,id.charCodeAt(0)||0);
  const propCells:Readonly<Record<string,number>>=Object.freeze({
    fountain:0,bench:1,lamp:2,'market-stall':3,planter:4,'flower-bed':5,
    shrub:6,reeds:7,sign:8,banner:9,'cafe-table':10,'notice-board':11,
    'astral-orrery':12,'astral-crystal':13,'star-lantern':14,'flower-cart':15
  });
  const propCell=propCells[type];
  if(propCell!==undefined)return 'nexus-city-ai-prop-'+propCell;
  if(type==='bridge')return 'nexus-city-elevation-'+([21,29][hash%2]);
  if(type==='waterfall')return 'nexus-city-elevation-'+([4,12][hash%2]);
  // Gateways are drawn by drawWorldDecoration as authored Phaser pixel art.
  // Keep the atlas files available as references, but do not ship mismatched
  // generated silhouettes into the live city renderer.
  if(type==='portal')return undefined;
  if(type==='rock')return 'nexus-city-ground-'+(hash%2===0?38:39);
  if(type==='fence')return 'nexus-city-path-'+(98+(hash%14));
  return undefined;
}

function makeCrop(source:CanvasImageSource&{width:number;height:number},quadrant:0|1|2|3):HTMLCanvasElement|undefined{
  const width=Math.floor(source.width/2),height=Math.floor(source.height/2);
  const x=(quadrant%2)*width,y=Math.floor(quadrant/2)*height;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;
  context.drawImage(source,x,y,width,height,0,0,width,height);
  // Keep near-white architecture intact on PixAI; its clean paper stock is
  // distinguishable from ivory stone by a much tighter border-only key.
  removePixAiWhiteBorder(context,width,height);
  return trimAlpha(canvas);
}

function registerModularComponentCrops(
  scene:Phaser.Scene,
  sourceKey:string,
  sheetIndex:number
):number{
  if(!scene.textures.exists(sourceKey))return 0;
  const source=scene.textures.get(sourceKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
  const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return 0;
  context.drawImage(source,0,0);
  removeWhiteBorder(context,canvas.width,canvas.height);
  const image=context.getImageData(0,0,canvas.width,canvas.height),data=image.data;
  const total=canvas.width*canvas.height;
  const visited=new Uint8Array(total),stack=new Int32Array(total);
  const components:{left:number;top:number;right:number;bottom:number;area:number}[]=[];
  for(let start=0;start<total;start++){
    if(visited[start])continue;
    const alpha=data[start*4+3]??0;
    if(alpha<=12){visited[start]=1;continue;}
    let stackSize=0,area=0;
    stack[stackSize++]=start;visited[start]=1;
    let minX=canvas.width,minY=canvas.height,maxX=-1,maxY=-1;
    while(stackSize){
      const index=stack[--stackSize]!,x=index%canvas.width,y=Math.floor(index/canvas.width);
      area++;
      minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      const neighbours=[
        x>0?index-1:-1,x+1<canvas.width?index+1:-1,
        y>0?index-canvas.width:-1,y+1<canvas.height?index+canvas.width:-1
      ];
      for(const next of neighbours){
        if(next<0||visited[next])continue;
        visited[next]=1;
        if((data[next*4+3]??0)>12)stack[stackSize++]=next;
      }
    }
    const width=maxX-minX+1,height=maxY-minY+1;
    if(area<850||width<18||height<20||width>canvas.width*0.48||height>canvas.height*0.72)continue;
    components.push({left:minX,top:minY,right:maxX,bottom:maxY,area});
  }
  components.sort((a,b)=>a.top-b.top||a.left-b.left||b.area-a.area);
  let registered=0;
  for(let index=0;index<Math.min(components.length,48);index++){
    const item=components[index]!;
    const pad=6,left=Math.max(0,item.left-pad),topY=Math.max(0,item.top-pad);
    const right=Math.min(canvas.width-1,item.right+pad),bottom=Math.min(canvas.height-1,item.bottom+pad);
    const crop=document.createElement('canvas');crop.width=right-left+1;crop.height=bottom-topY+1;
    const cropContext=crop.getContext('2d',{willReadFrequently:true});if(!cropContext)continue;
    cropContext.drawImage(canvas,left,topY,crop.width,crop.height,0,0,crop.width,crop.height);
    const trimmed=trimAlpha(crop);if(!trimmed)continue;
    const scale=Math.min(88/trimmed.width,112/trimmed.height);
    const targetWidth=Math.max(16,Math.round(trimmed.width*scale/2)*2);
    const targetHeight=Math.max(20,Math.round(trimmed.height*scale/2)*2);
    const pixel= pixelateCanvas(trimmed,targetWidth,targetHeight);
    if(!pixel)continue;
    const key=getNexusCityModuleTextureKey(sheetIndex,index);
    if(scene.textures.exists(key))continue;
    scene.textures.addCanvas(key,pixel);registered++;
  }
  return registered;
}

export function getNexusCityModuleTextureKey(sheetIndex:number,componentIndex:number):string{
  return 'nexus-city-module-'+Math.max(0,Math.floor(sheetIndex))+'-'+Math.max(0,Math.floor(componentIndex));
}

// The first nature-atlas row contains six separately authored tree silhouettes.
// Keeping their crops explicit prevents nearby canopy/shrub cells from merging
// into a single oversized sprite when the paper-keying pass changes slightly.
const NEXUS_CITY_TREE_SOURCE_CROPS = Object.freeze([
  {left:0.004,top:0,width:0.098,height:0.19},
  {left:0.105,top:0,width:0.098,height:0.19},
  {left:0.204,top:0,width:0.093,height:0.19},
  {left:0.298,top:0,width:0.088,height:0.19},
  {left:0.389,top:0,width:0.091,height:0.19},
  {left:0.483,top:0,width:0.090,height:0.22}
] as const);

function findNexusCityTreeCrops(
  _source:CanvasImageSource&{width:number;height:number}
):{left:number;top:number;width:number;height:number}[]{
  return NEXUS_CITY_TREE_SOURCE_CROPS.map(rect=>({...rect}));
}

function makeNatureCrop(
  source: CanvasImageSource & { width:number; height:number },
  rect: { left:number; top:number; width:number; height:number }
): HTMLCanvasElement | undefined {
  const left=Math.round(rect.left*source.width),top=Math.round(rect.top*source.height);
  const width=Math.round(rect.width*source.width),height=Math.round(rect.height*source.height);
  if (left + width > source.width || top + height > source.height) return;
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context)return;
  context.drawImage(source,left,top,width,height,0,0,width,height);
  removeWhiteBorder(context,canvas.width,canvas.height);
  return trimAlpha(canvas);
}

/** Complete, individually reviewed tree cells from the 2026-12-28 Magnific nature atlas. */
export const NEXUS_CITY_GENERATED_TREE_SOURCE_CELLS = Object.freeze([0,2,3,4,5,7,8] as const);

/** Stable per-tree species assignment; the saved world only stores the tree ID. */
export function getNexusCityNatureTextureKey(decorationId:string):string {
  let hash=2166136261;
  for(let index=0;index<decorationId.length;index++){
    hash^=decorationId.charCodeAt(index);
    hash=Math.imul(hash,16777619);
  }
  const sourceCell=NEXUS_CITY_GENERATED_TREE_SOURCE_CELLS[(hash>>>0)%NEXUS_CITY_GENERATED_TREE_SOURCE_CELLS.length]!;
  return 'nexus-city-tree-v2-cell-'+sourceCell;
}

/** Called only in Nexus Play Mode after its eight source atlases have loaded. */
export function registerNexusCityArtTextures(scene:Phaser.Scene):number{
  let count=0;
  const buildingAlphaCoverage:Record<string,number>={};
  for(const item of NEXUS_CITY_BUILDING_SPRITES){
    const key=getNexusCityBuildingTextureKey(item.id)!;
    if(scene.textures.exists(key)||!scene.textures.exists(item.atlasKey))continue;
    const source=scene.textures.get(item.atlasKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
    const crop=item.cellIndex!==undefined
      ? makeGridCrop(source,item.cellIndex,10,5)
      : makeCrop(source,item.quadrant);
    if(!crop)continue;
    const dimensions=getNexusCityBuildingPixelCanvasSize(item.id);if(!dimensions)continue;
    const canvas=pixelateCanvas(crop,dimensions.width,dimensions.height);
    if(!canvas)continue;
    scene.textures.addCanvas(key,canvas);count++;
  }
  for(const item of NEXUS_CITY_BUILDING_SPRITES){
    const key=getNexusCityBuildingTextureKey(item.id)!;
    if(!scene.textures.exists(key))continue;
    const rendered=scene.textures.get(key).getSourceImage() as CanvasImageSource&{width:number;height:number};
    buildingAlphaCoverage[item.id]=getCanvasAlphaCoverage(rendered);
  }
  document.documentElement.dataset.nexusCityBuildingArtCoverage=JSON.stringify(buildingAlphaCoverage);
  let modularComponentCount=0;
  for(let i=0;i<4;i++){
    const sourceKey='nexus-city-modular-buildings-'+i, targetKey='nexus-city-modular-transparent-'+i;
    if(scene.textures.exists(sourceKey)){
      modularComponentCount+=registerModularComponentCrops(scene,sourceKey,i);
    }
    if(scene.textures.exists(targetKey)||!scene.textures.exists(sourceKey))continue;
    const source=scene.textures.get(sourceKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
    const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
    const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)continue;
    context.drawImage(source,0,0);removeWhiteBorder(context,canvas.width,canvas.height);
    const pixelAtlas=pixelateCanvas(canvas);
    if(!pixelAtlas)continue;
    scene.textures.addCanvas(targetKey,pixelAtlas);count++;
  }
  document.documentElement.dataset.nexusModuleComponents=String(modularComponentCount);
  const natureKey='nexus-city-nature-atlas';
  if(scene.textures.exists(natureKey)){
    const source=scene.textures.get(natureKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
    const treeCrops=findNexusCityTreeCrops(source);
    treeCrops.forEach((rect,index)=>{
      const key='nexus-city-tree-'+index;
      if(scene.textures.exists(key))return;
      const crop=makeNatureCrop(source,rect);
      if(!crop)return;
      const canvas=pixelateCanvas(crop,72,112);
      if(!canvas)return;
      scene.textures.addCanvas(key,canvas);count++;
    });
    document.documentElement.dataset.nexusCityTreeArt=String(
      NEXUS_CITY_TREE_SOURCE_CROPS.filter((_,index)=>scene.textures.exists('nexus-city-tree-'+index)).length
    );
  }
  // Seven complete first-row tree silhouettes from the new Magnific atlas.
  // Cropped/non-tree lower-row props remain archived for later review.
  count+=registerSelectedGridAtlas(scene,'nexus-city-generated-nature-atlas',NEXUS_CITY_GENERATED_TREE_SOURCE_CELLS,9,4,'nexus-city-tree-v2-cell-',72,112,'paper');
  document.documentElement.dataset.nexusCityTreeArtV2=String(
    NEXUS_CITY_GENERATED_TREE_SOURCE_CELLS.filter(index=>scene.textures.exists('nexus-city-tree-v2-cell-'+index)).length+'/7'
  );
  // Additional environment sheets are cut into individual 2px-grid sprites.
  count+=registerGridAtlas(scene,'nexus-city-ground-atlas',9,5,'nexus-city-ground-',64,48,'paper');
  count+=registerGridAtlas(scene,'nexus-city-path-atlas',14,8,'nexus-city-path-',64,48,'paper');
  count+=registerGridAtlas(scene,'nexus-city-elevation-atlas',8,4,'nexus-city-elevation-',96,72,'paper');
  count+=registerGridAtlas(scene,'nexus-city-biome-atlas',15,8,'nexus-city-biome-',64,56,'black');
  count+=registerGridAtlas(scene,'nexus-city-vfx-atlas',7,4,'nexus-city-vfx-',96,96,'charcoal');
  count+=registerGridAtlas(scene,'nexus-city-interior-atlas',5,3,'nexus-city-interior-',256,192,'paper');
  // Gemini Atlas 01 is seasonal atmosphere art, not ground geometry.
  count+=registerGridAtlas(scene,'nexus-city-weather-atlas',6,9,'nexus-city-weather-',96,64,'black');
  // Magnific Auto v1: isolated transparent sprites from a coherent new city art pass.
  count+=registerGridAtlas(scene,'nexus-city-ai-gates-atlas',3,2,'nexus-city-ai-gate-',128,152,'transparent');
  count+=registerGridAtlas(scene,'nexus-city-ai-gates-secondary-atlas',2,2,'nexus-city-ai-gate-secondary-',128,152,'checkerboard');
  count+=registerWideIsoDiamondAtlas(scene,'nexus-city-ai-road-atlas','nexus-city-ai-road-');
  // Magnific Auto v2: sixteen isolated scenic fixture sprites. The source sheet
  // uses checkerboard stock; border-connected paper removal clears it per cell.
  count+=registerGridAtlas(scene,'nexus-city-ai-props-atlas',4,4,'nexus-city-ai-prop-',128,152,'checkerboard');
  document.documentElement.dataset.nexusCityAiPropArt=String(Array.from({length:16},(_,index)=>index).filter(index=>scene.textures.exists('nexus-city-ai-prop-'+index)).length);
  // Require every generated prop cell to retain real alpha, not its JPEG stock background.
  document.documentElement.dataset.nexusCityAiPropTransparentState=String(Array.from({length:16},(_,index)=>{
    const key='nexus-city-ai-prop-'+index;
    if(!scene.textures.exists(key))return false;
    const source=scene.textures.get(key).getSourceImage() as CanvasImageSource&{width:number;height:number};
    const coverage=getCanvasAlphaCoverage(source);
    return coverage>0.05&&coverage<0.92;
  }).filter(Boolean).length+'/16');
  document.documentElement.dataset.nexusCityAiGateArt=String([0,1,2,3,4,5].filter(index=>scene.textures.exists('nexus-city-ai-gate-'+index)).length);
  document.documentElement.dataset.nexusCityAiSecondaryGateArt=String([0,1,2,3].filter(index=>scene.textures.exists('nexus-city-ai-gate-secondary-'+index)).length);
  document.documentElement.dataset.nexusCityAiRoadArt=String([0,1,2,3].filter(index=>scene.textures.exists('nexus-city-ai-road-'+index)).length);
  return count;
}
