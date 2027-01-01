import { getNexusSecondaryBuilding } from './nexus-secondary-buildings';
import { getNexusEstateHouseTemplateId } from './nexus-building-identity';
import type Phaser from 'phaser';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';
import { getNexusBuildingBlueprint, NEXUS_BUILDING_BLUEPRINTS } from './nexus-building-art';
import { ASTRIX_PIXEL_PALETTE } from './pixel-art-palette';
import { createNexusCityInteriorCanvas, getNexusCityInteriorArtKey } from './nexus-city-interior-art';

export interface NexusCityAtlasSource { key: string; file: string; kind: 'interiors' | 'buildings' | 'nature' | 'paths'; }
export interface NexusCityBuildingSpriteAssignment { id: string; atlasKey: string; quadrant: 0 | 1 | 2 | 3; cellIndex?: number; background?: 'magenta'; }

/**
 * Reviewed source art already in the repository is loaded only for Nexus Play
 * Mode. The twenty assigned Magnific building cells are cropped to transparent
 * pixel textures; any failed crop safely falls back to its stable blueprint.
 */
export const NEXUS_CITY_ATLAS_SOURCES: readonly NexusCityAtlasSource[] = Object.freeze([
  {
    key: 'nexus-city-magnific-buildings-grid',
    file: '/images/nexus-city/source-atlases/magnific/buildings.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-cottage-01',
    file: '/images/nexus-city/buildings/generated/city-building-cottage-01.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-greenhouse-02',
    file: '/images/nexus-city/buildings/generated/city-building-greenhouse-02.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-townhouse-03',
    file: '/images/nexus-city/buildings/generated/city-building-townhouse-03.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-cottage-04',
    file: '/images/nexus-city/buildings/generated/city-building-cottage-04.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-market-workshop-05',
    file: '/images/nexus-city/buildings/generated/city-building-market-hall-05.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-market-workshop-06',
    file: '/images/nexus-city/buildings/generated/city-building-clockwork-workshop-06.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-market-workshop-07',
    file: '/images/nexus-city/buildings/generated/city-building-village-bakery-07.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-artisan-guild-08',
    file: '/images/nexus-city/buildings/generated/city-building-artisan-guildhall-08.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-observatory-09',
    file: '/images/nexus-city/buildings/generated/city-building-astral-observatory-09.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-observatory-10',
    file: '/images/nexus-city/buildings/generated/city-building-meridian-clocktower-10.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-artisan-guild-12',
    file: '/images/nexus-city/buildings/generated/city-building-creator-gallery-12.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-riverside-inn-13',
    file: '/images/nexus-city/buildings/generated/city-building-willowbank-inn-13.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-riverside-inn-15',
    file: '/images/nexus-city/buildings/generated/city-building-harbour-boathouse-15.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-townhouse-16',
    file: '/images/nexus-city/buildings/generated/city-building-canal-corner-house-16.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-forest-cabin-18',
    file: '/images/nexus-city/buildings/generated/city-building-herbalist-cabin-18.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-building-city-building-garden-house-19',
    file: '/images/nexus-city/buildings/generated/city-building-sunroom-garden-house-19.jpg',
    kind: 'buildings'
  },
  {
    key: 'nexus-city-generated-nature-atlas',
    file: '/images/nexus-city/source-atlases/generated-20261228/nature-props-atlas.jpg',
    kind: 'nature'
  },
  {
    key: 'nexus-city-generated-paths-atlas',
    file: '/images/nexus-city/source-atlases/generated-20261228/paths-bridges-atlas.jpg',
    kind: 'paths'
  }
]);

/** Slightly smaller building art keeps large landmarks from swallowing nearby paths and residents. */
export const NEXUS_CITY_BUILDING_DISPLAY_SCALE = NEXUS_CITY_VISUAL_SCALE.buildingFit;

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

/** Reviewed Magnific source cells, cropped and palette-quantized when Nexus Play Mode starts. */
export const NEXUS_CITY_BUILDING_SPRITES: readonly NexusCityBuildingSpriteAssignment[] = Object.freeze([
  { id: 'city-building-cottage-01', atlasKey: 'nexus-city-generated-building-city-building-cottage-01', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-greenhouse-02', atlasKey: 'nexus-city-generated-building-city-building-greenhouse-02', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-townhouse-03', atlasKey: 'nexus-city-generated-building-city-building-townhouse-03', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-cottage-04', atlasKey: 'nexus-city-generated-building-city-building-cottage-04', quadrant: 0, cellIndex: 0, background: 'magenta' },
  // Existing source cells selected from the CI contact sheets; no stable IDs or footprints change.
  { id: 'city-building-market-workshop-05', atlasKey: 'nexus-city-generated-building-city-building-market-workshop-05', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-market-workshop-06', atlasKey: 'nexus-city-generated-building-city-building-market-workshop-06', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-market-workshop-07', atlasKey: 'nexus-city-generated-building-city-building-market-workshop-07', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-artisan-guild-08', atlasKey: 'nexus-city-generated-building-city-building-artisan-guild-08', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-observatory-09', atlasKey: 'nexus-city-generated-building-city-building-observatory-09', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-observatory-10', atlasKey: 'nexus-city-generated-building-city-building-observatory-10', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-observatory-11', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 21 },
  { id: 'city-building-artisan-guild-12', atlasKey: 'nexus-city-generated-building-city-building-artisan-guild-12', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-riverside-inn-13', atlasKey: 'nexus-city-generated-building-city-building-riverside-inn-13', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-cottage-14', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 27 },
  { id: 'city-building-riverside-inn-15', atlasKey: 'nexus-city-generated-building-city-building-riverside-inn-15', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-townhouse-16', atlasKey: 'nexus-city-generated-building-city-building-townhouse-16', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-forest-cabin-17', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 25 },
  { id: 'city-building-forest-cabin-18', atlasKey: 'nexus-city-generated-building-city-building-forest-cabin-18', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-garden-house-19', atlasKey: 'nexus-city-generated-building-city-building-garden-house-19', quadrant: 0, cellIndex: 0, background: 'magenta' },
  { id: 'city-building-cottage-20', atlasKey: 'nexus-city-magnific-buildings-grid', quadrant: 0, cellIndex: 44 },
]);

export const NEXUS_CITY_PROCEDURAL_SPECIALTIES = Object.freeze([] as const);

export function getNexusCityBuildingSpriteAssignment(id: string): NexusCityBuildingSpriteAssignment | undefined {
  const templateId = getNexusEstateHouseTemplateId(id) ?? id;
  return NEXUS_CITY_BUILDING_SPRITES.find((item) => item.id === templateId);
}
/** Stable texture keys are independent of atlas cell coordinates and saved world IDs. */
export function getNexusCityBuildingTextureKey(id: string): string | undefined {
  const assignment = getNexusCityBuildingSpriteAssignment(id);
  return assignment ? 'nexus-city-building-' + assignment.id : undefined;
}

export type NexusCityBuildingArtMode = 'raster' | 'code';

export const NEXUS_CITY_TREE_DISPLAY_SCALE=NEXUS_CITY_VISUAL_SCALE.tree;
export const NEXUS_CITY_WOODLAND_TREE_DISPLAY_SCALE=NEXUS_CITY_VISUAL_SCALE.woodlandTree;
export function getNexusCityTreeFixtureDisplayScale(fixtureId:string):number{
  return fixtureId.startsWith('woods-tree-')
    ? NEXUS_CITY_WOODLAND_TREE_DISPLAY_SCALE
    : NEXUS_CITY_TREE_DISPLAY_SCALE;
}

export function getNexusCityBuildingArtMode(id:string):NexusCityBuildingArtMode|undefined {
  if (getNexusCityBuildingSpriteAssignment(id)) return 'raster';
  return getNexusBuildingBlueprint(id) ? 'code' : undefined;
}

const NEXUS_CITY_TREE_FIXTURE_IDS = Object.freeze([
  'woods-tree-01','woods-tree-02','woods-tree-03','woods-tree-04',
  'woods-tree-05','woods-tree-06','woods-tree-07','woods-tree-08',
  'woods-tree-09','woods-tree-10',
  'meadow-tree-west-edge','meadow-tree-east-edge',
  'market-tree-west-edge','market-tree-east-edge',
  'atrium-tree-west-edge','atrium-tree-east-edge',
  'observatory-tree-west-approach','observatory-tree-east-approach',
  'riverside-tree-west-bank','riverside-tree-west-south-bank',
  'meadow-tree-09','market-tree-10','riverside-tree-11','observatory-tree-12'
] as const);

/** Seven reviewed tree silhouettes rotate deterministically across all twenty-four fixed district tree fixture IDs. */
export function getNexusCityNatureTextureKey(decorationId:string):string|undefined {
  const fixtureIndex=NEXUS_CITY_TREE_FIXTURE_IDS.indexOf(decorationId as typeof NEXUS_CITY_TREE_FIXTURE_IDS[number]);
  if(fixtureIndex<0)return undefined;
  const sourceCell=NEXUS_CITY_GENERATED_TREE_SOURCE_CELLS[fixtureIndex%NEXUS_CITY_GENERATED_TREE_SOURCE_CELLS.length];
  return sourceCell===undefined?undefined:'nexus-city-tree-v2-cell-'+sourceCell;
}

export function getNexusCityBuildingArtCoverage():{total:number;raster:number;codeFallback:number;archivedSource:number;covered:number}{
  const total=NEXUS_BUILDING_BLUEPRINTS.length;
  return {
    total,
    raster:NEXUS_CITY_BUILDING_SPRITES.length,
    codeFallback:Math.max(0,total-NEXUS_CITY_BUILDING_SPRITES.length),
    archivedSource:0,
    covered:total
  };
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

/** Border-connected magenta flood fill; enclosed magenta details remain opaque. */
export function removeMagentaBorderPixels(data:Uint8ClampedArray,width:number,height:number):void{
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data.length<width*height*4)
    throw new RangeError('Invalid magenta image pixel buffer.');
  const total=width*height,visited=new Uint8Array(total),stack=new Int32Array(total);
  const isMagenta=(index:number):boolean=>{
    const o=index*4;if((data[o+3]??0)<=8)return false;
    const r=data[o]??0,g=data[o+1]??0,b=data[o+2]??0,dr=r-255,dg=g,db=b-255;
    return r>=112&&b>=112&&g<=138&&Math.abs(r-b)<=118&&dr*dr+dg*dg+db*db<=155*155;
  };
  let top=0;
  const visit=(index:number):void=>{if(visited[index])return;visited[index]=1;if(isMagenta(index))stack[top++]=index;};
  for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x);}
  for(let y=0;y<height;y++){visit(y*width);visit(y*width+width-1);}
  while(top){
    const i=stack[--top]!,x=i%width,y=Math.floor(i/width);data[i*4+3]=0;
    if(x>0)visit(i-1);if(x+1<width)visit(i+1);if(y>0)visit(i-width);if(y+1<height)visit(i+width);
    if(x>0&&y>0)visit(i-width-1);if(x+1<width&&y>0)visit(i-width+1);
    if(x>0&&y+1<height)visit(i+width-1);if(x+1<width&&y+1<height)visit(i+width+1);
  }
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
  const blueprint = getNexusBuildingBlueprint(getNexusEstateHouseTemplateId(id) ?? id);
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
type AtlasBackgroundMode='paper'|'black'|'charcoal'|'transparent'|'checkerboard'|'magenta';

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
  else if(background==='magenta'){
    const image=context.getImageData(0,0,width,height);
    removeMagentaBorderPixels(image.data,width,height);
    context.putImageData(image,0,0);
  }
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

/** All live ground surfaces are drawn on the isometric diamond in code. */
export function getNexusCityGroundTextureKey(_tile:'grass'|'sand'|'stone'|'water',_x:number,_y:number):undefined{
  return undefined;
}

export function getNexusCityPathTextureKey(_tile:'sand'|'stone',_x:number,_y:number):undefined{
  // Live road tops are painted by drawNexusIsoTileTop in the shared 2px pixel
  // grammar. The four-cell generated atlas remains archived as a reference;
  // repeating its diamonds created a stamped, ribbon-like path surface.
  return undefined;
}

/** Stable room art keys are derived from canonical building IDs, not saved data. */
const NEXUS_CITY_INTERIOR_ASSIGNMENTS:Readonly<Record<string,number>>=Object.freeze({
  'city-building-cottage-01':0,
  'city-building-greenhouse-02':1,
  'city-building-townhouse-03':2,
  'city-building-cottage-04':3,
  'city-building-market-workshop-05':4,
  'city-building-market-workshop-06':5,
  'city-building-market-workshop-07':6,
  'city-building-artisan-guild-08':7,
  'city-building-observatory-09':8,
  'city-building-observatory-10':9,
  'city-building-observatory-11':10,
  'city-building-artisan-guild-12':11,
  'city-building-riverside-inn-13':12,
  'city-building-cottage-14':13,
  'city-building-riverside-inn-15':14,
  'city-building-townhouse-16':15,
  'city-building-forest-cabin-17':16,
  'city-building-forest-cabin-18':17,
  'city-building-garden-house-19':18,
  'city-building-cottage-20':19
});

export function getNexusCityInteriorTextureKey(buildingId:string):string|undefined{
  const templateId=getNexusSecondaryBuilding(buildingId)?.templateId??
    getNexusEstateHouseTemplateId(buildingId)??buildingId;
  const index=NEXUS_CITY_INTERIOR_ASSIGNMENTS[templateId];
  return index===undefined?undefined:getNexusCityInteriorArtKey(templateId);
}

export function getNexusCityInteriorArtCoverage():{buildings:number;uniqueRoomPlates:number;unassigned:number}{
  const ids=Object.keys(NEXUS_CITY_INTERIOR_ASSIGNMENTS);
  return {buildings:ids.length,uniqueRoomPlates:new Set(Object.values(NEXUS_CITY_INTERIOR_ASSIGNMENTS)).size,unassigned:0};
}

/** Static city fixtures use the hand-authored Phaser pixel renderer. */
export function getNexusCityDecorationTextureKey(_type:string,_id:string):undefined{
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

const NEXUS_CITY_PROP_SOURCE_CELLS_BY_TYPE:Readonly<Record<string,readonly number[]>>=Object.freeze({
  bench:[18],
  lamp:[23],
  'market-stall':[28],
  'cafe-table':[22],
  'flower-cart':[33],
  'notice-board':[31],
  sign:[31],
  planter:[20],
  shrub:[17],
  rock:[24],
  reeds:[21,25,30],
  'astral-crystal':[32,35],
  'star-lantern':[26]
});

export const NEXUS_CITY_PROP_ART_SOURCE_CELLS:readonly number[]=Object.freeze(
  [...new Set(Object.values(NEXUS_CITY_PROP_SOURCE_CELLS_BY_TYPE).flat())].sort((a,b)=>a-b)
);

function getStableAtlasChoice(id:string,count:number):number {
  let hash=2166136261;
  for(let index=0;index<id.length;index+=1){
    hash^=id.charCodeAt(index);
    hash=Math.imul(hash,16777619);
  }
  return (hash>>>0)%count;
}

export function getNexusCityPropTextureKey(fixtureId:string,fixtureType:string):string|undefined {
  const sourceCells=NEXUS_CITY_PROP_SOURCE_CELLS_BY_TYPE[fixtureType];
  if(!sourceCells?.length)return undefined;
  const sourceCell=sourceCells[getStableAtlasChoice(fixtureId,sourceCells.length)];
  return sourceCell===undefined?undefined:'nexus-city-prop-v2-cell-'+sourceCell;
}

export const NEXUS_CITY_PATH_FIXTURE_SOURCE_CELLS:readonly number[]=Object.freeze([23,44]);

const NEXUS_CITY_PATH_FIXTURE_ASSIGNMENTS:Readonly<Record<string,Readonly<Record<string,number>>>>=Object.freeze({
  bridge:Object.freeze({'river-bridge-west':23,'river-bridge-east':23}),
  waterfall:Object.freeze({'river-waterfall-west':44,'river-waterfall-east':44})
});

export function getNexusCityPathFixtureTextureKey(fixtureId:string,fixtureType:string):string|undefined {
  const sourceCell=NEXUS_CITY_PATH_FIXTURE_ASSIGNMENTS[fixtureType]?.[fixtureId];
  return sourceCell===undefined?undefined:'nexus-city-path-fixture-v2-cell-'+sourceCell;
}

/** Outdoor source crops are archived; Play Mode always calls drawCityFixture instead. */
export function getNexusCityFixtureTextureKey(_fixtureId:string,_fixtureType:string):string|undefined {
  return undefined;
}

/** Stable per-tree species assignment; the saved world only stores the tree ID. */

/** Called only in Nexus Play Mode after the reviewed source atlases have loaded. */
export function registerNexusCityArtTextures(scene:Phaser.Scene):number{
  let count=0;
  const buildingAlphaCoverage:Record<string,number>=Object.fromEntries(
    NEXUS_BUILDING_BLUEPRINTS.map((blueprint)=>[blueprint.id,0])
  );
  document.documentElement.dataset.nexusCityBuildingSourceArtCoverage='0/20';
  let interiorArtCount=0;
  for(const buildingId of Object.keys(NEXUS_CITY_INTERIOR_ASSIGNMENTS)){
    const key=getNexusCityInteriorTextureKey(buildingId);
    if(!key||scene.textures.exists(key))continue;
    const canvas=createNexusCityInteriorCanvas(buildingId);
    if(!canvas)continue;
    scene.textures.addCanvas(key,canvas);interiorArtCount++;
  }
  document.documentElement.dataset.nexusCityInteriorArtCoverage=String(interiorArtCount)+'/20';
  document.documentElement.dataset.nexusCityInteriorRenderer='20-unique-2px-pixel-rooms';
  document.documentElement.dataset.nexusCityBuildingCodeBlueprintCoverage='0/20';
  document.documentElement.dataset.nexusCityBuildingRenderer='magnific-raster-source-crops-with-blueprint-fallback';
  document.documentElement.dataset.nexusCityGatewayRenderer='hand-authored-nine-pixel-gateways';
  document.documentElement.dataset.nexusCityFixtureRenderer='hand-authored-2px-pixel-fixtures';
  document.documentElement.dataset.nexusCityOutdoorArtMode='code-drawn';
  for(const item of NEXUS_CITY_BUILDING_SPRITES){
    const key=getNexusCityBuildingTextureKey(item.id);
    if(!key||scene.textures.exists(key)||!scene.textures.exists(item.atlasKey))continue;
    const source=scene.textures.get(item.atlasKey).getSourceImage() as CanvasImageSource&{width:number;height:number};
    const crop=item.background==='magenta'
      ? makeAtlasGridCrop(source,item.cellIndex??0,1,1,'magenta')
      : item.cellIndex!==undefined
        ? makeGridCrop(source,item.cellIndex,10,5)
        : makeCrop(source,item.quadrant);
    if(!crop)continue;
    const dimensions=getNexusCityBuildingPixelCanvasSize(item.id);if(!dimensions)continue;
    const canvas=pixelateCanvas(crop,dimensions.width,dimensions.height);
    if(!canvas)continue;
    scene.textures.addCanvas(key,canvas);count++;
  }
  for(const item of NEXUS_CITY_BUILDING_SPRITES){
    const key=getNexusCityBuildingTextureKey(item.id);
    if(!key||!scene.textures.exists(key))continue;
    const rendered=scene.textures.get(key).getSourceImage() as CanvasImageSource&{width:number;height:number};
    buildingAlphaCoverage[item.id]=getCanvasAlphaCoverage(rendered);
  }
  const sourceCropCount=NEXUS_CITY_BUILDING_SPRITES.filter(item=>
    scene.textures.exists(getNexusCityBuildingTextureKey(item.id)??'')
  ).length;
  document.documentElement.dataset.nexusCityBuildingArtCoverage=JSON.stringify(buildingAlphaCoverage);
  document.documentElement.dataset.nexusCityBuildingSourceCropCount=String(sourceCropCount);
  document.documentElement.dataset.nexusCityBuildingSourceArtCoverage=String(sourceCropCount)+'/20';
  document.documentElement.dataset.nexusCityBuildingCodeBlueprintCoverage=String(
    Math.max(0,NEXUS_BUILDING_BLUEPRINTS.length-sourceCropCount)
  )+'/20';
  document.documentElement.dataset.nexusCityBuildingRenderer=sourceCropCount===20
    ? 'magnific-raster-source-cropped'
    : 'magnific-raster-with-blueprint-fallback';
  document.documentElement.dataset.nexusCityOutdoorArtMode=sourceCropCount===20
    ? 'raster-buildings-code-drawn-terrain'
    : 'code-fallback-buildings';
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
  // Fifteen clean furniture, market, garden and landmark cells from the same
  // reviewed sheet cover ninety-eight existing visual-only fixture positions.
  count+=registerSelectedGridAtlas(scene,'nexus-city-generated-nature-atlas',NEXUS_CITY_PROP_ART_SOURCE_CELLS,9,4,'nexus-city-prop-v2-cell-',96,112,'paper');
  document.documentElement.dataset.nexusCityPropArtV2=String(
    NEXUS_CITY_PROP_ART_SOURCE_CELLS.filter(index=>scene.textures.exists('nexus-city-prop-v2-cell-'+index)).length+'/15'
  );
  // Only the complete arched bridge and waterfall chute are compatible with
  // the live isometric fixture layer; raised ground/path tiles remain archived.
  count+=registerSelectedGridAtlas(
    scene,'nexus-city-generated-paths-atlas',NEXUS_CITY_PATH_FIXTURE_SOURCE_CELLS,
    9,5,'nexus-city-path-fixture-v2-cell-',128,112,'paper'
  );
  document.documentElement.dataset.nexusCityPathFixtureArtV2=String(
    NEXUS_CITY_PATH_FIXTURE_SOURCE_CELLS.filter(index=>scene.textures.exists('nexus-city-path-fixture-v2-cell-'+index)).length+'/2'
  );
  // Additional environment sheets are cut into individual 2px-grid sprites.
  count+=registerGridAtlas(scene,'nexus-city-ground-atlas',9,5,'nexus-city-ground-',64,48,'paper');
  count+=registerGridAtlas(scene,'nexus-city-path-atlas',14,8,'nexus-city-path-',64,48,'paper');
  count+=registerGridAtlas(scene,'nexus-city-elevation-atlas',8,4,'nexus-city-elevation-',96,72,'paper');
  count+=registerGridAtlas(scene,'nexus-city-biome-atlas',15,8,'nexus-city-biome-',64,56,'black');
  count+=registerGridAtlas(scene,'nexus-city-vfx-atlas',7,4,'nexus-city-vfx-',96,96,'charcoal');
  // Seasonal ambience is drawn directly in code; the mixed Gemini weather atlas stays archived.
  // Magnific Auto v1: isolated transparent sprites from a coherent new city art pass.
  count+=registerGridAtlas(scene,'nexus-city-ai-gates-atlas',3,2,'nexus-city-ai-gate-',128,152,'transparent');
  count+=registerGridAtlas(scene,'nexus-city-ai-gates-secondary-atlas',2,2,'nexus-city-ai-gate-secondary-',128,152,'checkerboard');
  count+=registerWideIsoDiamondAtlas(scene,'nexus-city-ai-road-atlas','nexus-city-ai-road-');
  // Magnific Auto v2: sixteen isolated scenic fixture sprites. The source sheet
  // uses checkerboard stock; border-connected paper removal clears it per cell.
  count+=registerGridAtlas(scene,'nexus-city-ai-props-atlas',4,4,'nexus-city-ai-prop-',128,152,'checkerboard');
  // The remaining generated atlases are intentionally reference-only. The
  // corresponding live elements are painted by drawCityFixture and
  // drawWorldDecoration so every district shares one crisp 2px pixel style.
  document.documentElement.dataset.nexusCityCodeFixtureArt='phaser-pixel';
  return count;
}
