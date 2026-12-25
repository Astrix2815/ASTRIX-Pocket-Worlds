import type Phaser from 'phaser';
import { getNexusBuildingBlueprint, NEXUS_BUILDING_BLUEPRINTS } from './nexus-building-art';
import { ASTRIX_PIXEL_PALETTE } from './pixel-art-palette';

export interface NexusCityAtlasSource { key: string; file: string; kind: 'complete' | 'modules' | 'nature' | 'buildings-grid'; }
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
  { key: 'nexus-city-magnific-buildings-grid', file: '/images/nexus-city/source-atlases/magnific/buildings.jpg', kind: 'buildings-grid' }
]);

/** Each finished sheet is a 2×2 contact sheet; component sheets remain reusable transparent atlases. */
export const NEXUS_CITY_BUILDING_SPRITES: readonly NexusCityBuildingSpriteAssignment[] = Object.freeze([
  { id: 'city-building-cottage-01', atlasKey: 'nexus-city-full-buildings-0', quadrant: 0 },
  { id: 'city-building-riverside-inn-13', atlasKey: 'nexus-city-full-buildings-0', quadrant: 1 },
  { id: 'city-building-market-workshop-06', atlasKey: 'nexus-city-full-buildings-0', quadrant: 2 },
  { id: 'city-building-observatory-11', atlasKey: 'nexus-city-full-buildings-0', quadrant: 3 },
  { id: 'city-building-townhouse-03', atlasKey: 'nexus-city-full-buildings-1', quadrant: 0 },
  { id: 'city-building-garden-house-19', atlasKey: 'nexus-city-full-buildings-1', quadrant: 1 },
  { id: 'city-building-market-workshop-07', atlasKey: 'nexus-city-full-buildings-1', quadrant: 2 },
  { id: 'city-building-observatory-09', atlasKey: 'nexus-city-full-buildings-1', quadrant: 3 },
  { id: 'city-building-cottage-04', atlasKey: 'nexus-city-full-buildings-2', quadrant: 0 },
  { id: 'city-building-artisan-guild-12', atlasKey: 'nexus-city-full-buildings-2', quadrant: 1 },
  { id: 'city-building-market-workshop-05', atlasKey: 'nexus-city-full-buildings-2', quadrant: 2 },
  { id: 'city-building-observatory-10', atlasKey: 'nexus-city-full-buildings-2', quadrant: 3 },
  { id: 'city-building-townhouse-16', atlasKey: 'nexus-city-full-buildings-3', quadrant: 0 },
  { id: 'city-building-cottage-20', atlasKey: 'nexus-city-full-buildings-3', quadrant: 1 },
  { id: 'city-building-riverside-inn-15', atlasKey: 'nexus-city-full-buildings-3', quadrant: 2 },
  { id: 'city-building-artisan-guild-08', atlasKey: 'nexus-city-full-buildings-3', quadrant: 3 },
  // Four distinct cells from the 10×5 Magnific architecture atlas complete the
  // specialty building roster without generic substitutes.
  { id: 'city-building-greenhouse-02', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 28 },
  { id: 'city-building-cottage-14', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 33 },
  { id: 'city-building-forest-cabin-17', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 7 },
  { id: 'city-building-forest-cabin-18', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 37 }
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

function isBackgroundPixel(data: Uint8ClampedArray, offset: number): boolean {
  const r=data[offset]??0, g=data[offset+1]??0, b=data[offset+2]??0;
  return r>=210 && g>=195 && b>=175 && Math.max(r,g,b)-Math.min(r,g,b)<=78;
}

/** Border-connected flood fill preserves enclosed white plaster/stone and removes only the sheet background. */
function removeWhiteBorder(context: CanvasRenderingContext2D, width: number, height: number): void {
  const image=context.getImageData(0,0,width,height), data=image.data;
  const visited=new Uint8Array(width*height), stack=new Int32Array(width*height);
  let top=0;
  const push=(index:number):void=>{
    if(visited[index] || !isBackgroundPixel(data,index*4)) return;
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
  const scale = fixedCanvas
    ? Math.min(targetWidth! / source.width, targetHeight! / source.height)
    : 1 / blockSize;
  const reducedWidth = Math.max(1, Math.round(source.width * scale));
  const reducedHeight = Math.max(1, Math.round(source.height * scale));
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
    // Bottom-align the raster so the existing bottom-centre ground anchor remains exact.
    outputContext.drawImage(reduced, Math.floor((output.width - reducedWidth) / 2), output.height - reducedHeight);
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
  const cellWidth=Math.floor(source.width/columns),cellHeight=Math.floor(source.height/rows);
  const col=index%columns,row=Math.floor(index/columns),insetX=6,insetY=5;
  const left=col*cellWidth+insetX,top=row*cellHeight+insetY;
  const width=cellWidth-insetX*2,height=cellHeight-insetY*2;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;
  context.drawImage(source,left,top,width,height,0,0,width,height);
  removeWhiteBorder(context,width,height);
  return trimAlpha(canvas);
}
function makeCrop(source:CanvasImageSource&{width:number;height:number},quadrant:0|1|2|3):HTMLCanvasElement|undefined{
  const width=Math.floor(source.width/2),height=Math.floor(source.height/2);
  const x=(quadrant%2)*width,y=Math.floor(quadrant/2)*height;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;
  context.drawImage(source,x,y,width,height,0,0,width,height);
  removeWhiteBorder(context,width,height);
  return trimAlpha(canvas);
}

const NEXUS_CITY_TREE_CROPS = Object.freeze([
  // Six large, separate tree species along the atlas upper-left row.
  // Crops are narrow enough to avoid joining neighbouring canopies.
  { left: 23, top: 0, width: 104, height: 128 },
  { left: 148, top: 0, width: 104, height: 128 },
  { left: 263, top: 0, width: 104, height: 128 },
  { left: 384, top: 0, width: 104, height: 128 },
  { left: 502, top: 0, width: 104, height: 128 },
  { left: 617, top: 0, width: 110, height: 128 }
] as const);

function makeNatureCrop(
  source: CanvasImageSource & { width:number; height:number },
  rect: { left:number; top:number; width:number; height:number }
): HTMLCanvasElement | undefined {
  if (rect.left + rect.width > source.width || rect.top + rect.height > source.height) return;
  const canvas=document.createElement('canvas');
  canvas.width=rect.width; canvas.height=rect.height;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context)return;
  context.drawImage(source,rect.left,rect.top,rect.width,rect.height,0,0,rect.width,rect.height);
  removeWhiteBorder(context,canvas.width,canvas.height);
  return trimAlpha(canvas);
}

/** Stable per-tree species assignment; the saved world only stores the tree ID. */
export function getNexusCityNatureTextureKey(decorationId:string):string {
  let hash=2166136261;
  for(let index=0;index<decorationId.length;index++){
    hash^=decorationId.charCodeAt(index);
    hash=Math.imul(hash,16777619);
  }
  return 'nexus-city-tree-'+((hash>>>0)%NEXUS_CITY_TREE_CROPS.length);
}

/** Called only in Nexus Play Mode after its eight source atlases have loaded. */
export function registerNexusCityArtTextures(scene:Phaser.Scene):number{
  let count=0;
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
  for(let i=0;i<4;i++){
    const sourceKey='nexus-city-modular-buildings-'+i, targetKey='nexus-city-modular-transparent-'+i;
    if(scene.textures.exists(targetKey)||!scene.textures.exists(sourceKey))continue;
    const source=scene.textures.get(sourceKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
    const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
    const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)continue;
    context.drawImage(source,0,0);removeWhiteBorder(context,canvas.width,canvas.height);
    const pixelAtlas=pixelateCanvas(canvas);
    if(!pixelAtlas)continue;
    scene.textures.addCanvas(targetKey,pixelAtlas);count++;
  }
  const natureKey='nexus-city-nature-atlas';
  if(scene.textures.exists(natureKey)){
    const source=scene.textures.get(natureKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
    NEXUS_CITY_TREE_CROPS.forEach((rect,index)=>{
      const key='nexus-city-tree-'+index;
      if(scene.textures.exists(key))return;
      const crop=makeNatureCrop(source,rect);
      if(!crop)return;
      const canvas=pixelateCanvas(crop,72,112);
      if(!canvas)return;
      scene.textures.addCanvas(key,canvas);count++;
    });
  }
  return count;
}
