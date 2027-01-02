import { getNexusInteriorLayout } from './nexus-city-interiors';
import { quantizePixelColor } from './pixel-art-palette';

export interface NexusCityInteriorArtSpec {
  buildingId:string;
  wall:string;
  wallShade:string;
  floor:string;
  floorAlt:string;
  floorLine:string;
  accent:string;
  accentDark:string;
  rug:string;
  pattern:'plank'|'tile'|'stone'|'woven';
  motif:'home'|'glass'|'market'|'workshop'|'bakery'|'guild'|'astral'|'clock'|'archive'|'gallery'|'inn'|'river'|'boat'|'forest'|'herbal'|'garden'|'canal'|'woodland';
}

/**
 * Twenty individually art-directed rooms. The palette and room motif are
 * deliberately data-driven, while every room is raster-painted on the same
 * 2px canvas grid used by Nexus City. No source atlas is blindly sliced.
 */
export const NEXUS_CITY_INTERIOR_ART_SPECS:readonly NexusCityInteriorArtSpec[]=Object.freeze([
  {buildingId:'city-building-cottage-01',wall:'#d7bd8d',wallShade:'#9b7857',floor:'#936345',floorAlt:'#b27c50',floorLine:'#674936',accent:'#91a65b',accentDark:'#456b43',rug:'#d9a66d',pattern:'plank',motif:'home'},
  {buildingId:'city-building-greenhouse-02',wall:'#b8d2ac',wallShade:'#6d9476',floor:'#8d9c83',floorAlt:'#b5b995',floorLine:'#596d59',accent:'#68a66b',accentDark:'#3d714f',rug:'#d4e2ae',pattern:'tile',motif:'glass'},
  {buildingId:'city-building-townhouse-03',wall:'#c9b4a0',wallShade:'#876d60',floor:'#956b53',floorAlt:'#bd8b68',floorLine:'#634638',accent:'#7e8ca5',accentDark:'#4c5a78',rug:'#c98e77',pattern:'plank',motif:'home'},
  {buildingId:'city-building-cottage-04',wall:'#c7d2c0',wallShade:'#7d9b96',floor:'#8a735b',floorAlt:'#b4956c',floorLine:'#5e5145',accent:'#609ca7',accentDark:'#365f6d',rug:'#d6b88c',pattern:'plank',motif:'river'},
  {buildingId:'city-building-market-workshop-05',wall:'#d5bd92',wallShade:'#99734c',floor:'#a4784c',floorAlt:'#c2955e',floorLine:'#6d4c35',accent:'#d29a52',accentDark:'#805332',rug:'#d7b06f',pattern:'tile',motif:'market'},
  {buildingId:'city-building-market-workshop-06',wall:'#b8a18a',wallShade:'#786253',floor:'#706451',floorAlt:'#91806a',floorLine:'#494538',accent:'#7b9b9a',accentDark:'#405c62',rug:'#b58a56',pattern:'stone',motif:'workshop'},
  {buildingId:'city-building-market-workshop-07',wall:'#d8b49a',wallShade:'#9a6754',floor:'#a16d50',floorAlt:'#c38a61',floorLine:'#6a4436',accent:'#cf8768',accentDark:'#8a4e43',rug:'#e3c18c',pattern:'tile',motif:'bakery'},
  {buildingId:'city-building-artisan-guild-08',wall:'#c8b38f',wallShade:'#866d50',floor:'#775a45',floorAlt:'#9e7857',floorLine:'#4b3b34',accent:'#9b7bff',accentDark:'#59447f',rug:'#b18b6b',pattern:'woven',motif:'guild'},
  {buildingId:'city-building-observatory-09',wall:'#7d819c',wallShade:'#4d5275',floor:'#3d4567',floorAlt:'#58658a',floorLine:'#292f4d',accent:'#9b7bff',accentDark:'#53477e',rug:'#617da4',pattern:'tile',motif:'astral'},
  {buildingId:'city-building-observatory-10',wall:'#a7a59a',wallShade:'#69685e',floor:'#645b4b',floorAlt:'#88775a',floorLine:'#403b35',accent:'#d3ad62',accentDark:'#80623f',rug:'#a48659',pattern:'stone',motif:'clock'},
  {buildingId:'city-building-observatory-11',wall:'#9c9db4',wallShade:'#5d607e',floor:'#51445e',floorAlt:'#75607b',floorLine:'#342d43',accent:'#b4a2da',accentDark:'#62547f',rug:'#8b77ad',pattern:'woven',motif:'archive'},
  {buildingId:'city-building-artisan-guild-12',wall:'#d0bda5',wallShade:'#8d786b',floor:'#8e7059',floorAlt:'#b18a68',floorLine:'#5d483b',accent:'#d18e9f',accentDark:'#81536c',rug:'#c8a2ad',pattern:'tile',motif:'gallery'},
  {buildingId:'city-building-riverside-inn-13',wall:'#d3b08b',wallShade:'#987052',floor:'#8d6044',floorAlt:'#b27b51',floorLine:'#624331',accent:'#6e9e9b',accentDark:'#3f6869',rug:'#d1a16c',pattern:'plank',motif:'inn'},
  {buildingId:'city-building-cottage-14',wall:'#c2c99d',wallShade:'#7c8c5b',floor:'#876b4a',floorAlt:'#aa8758',floorLine:'#574535',accent:'#86a66a',accentDark:'#496b45',rug:'#d4ba80',pattern:'plank',motif:'garden'},
  {buildingId:'city-building-riverside-inn-15',wall:'#b9c8be',wallShade:'#6e8b89',floor:'#78644f',floorAlt:'#a28665',floorLine:'#4b433b',accent:'#5e9eab',accentDark:'#365d70',rug:'#b7c7b5',pattern:'plank',motif:'boat'},
  {buildingId:'city-building-townhouse-16',wall:'#b5c5c0',wallShade:'#6b827f',floor:'#7b6a56',floorAlt:'#a48a67',floorLine:'#4a433a',accent:'#5b9da5',accentDark:'#365f70',rug:'#c0a17c',pattern:'tile',motif:'canal'},
  {buildingId:'city-building-forest-cabin-17',wall:'#a98b6d',wallShade:'#6e503f',floor:'#6c4b36',floorAlt:'#94704d',floorLine:'#3d3028',accent:'#8c9b59',accentDark:'#4d6840',rug:'#ae8155',pattern:'plank',motif:'forest'},
  {buildingId:'city-building-forest-cabin-18',wall:'#b0a68c',wallShade:'#76684f',floor:'#75634b',floorAlt:'#9a8057',floorLine:'#483c30',accent:'#8a9c62',accentDark:'#4b6748',rug:'#b9a16c',pattern:'woven',motif:'herbal'},
  {buildingId:'city-building-garden-house-19',wall:'#c9d6b4',wallShade:'#7f9c78',floor:'#9c8a69',floorAlt:'#c0a77a',floorLine:'#5c5945',accent:'#83b37a',accentDark:'#47754f',rug:'#d5c38d',pattern:'tile',motif:'glass'},
  {buildingId:'city-building-cottage-20',wall:'#aeb69a',wallShade:'#657454',floor:'#72583f',floorAlt:'#95724c',floorLine:'#42372d',accent:'#9b7b67',accentDark:'#594c3d',rug:'#b9a17d',pattern:'plank',motif:'woodland'}
]);


export type NexusInteriorArtPropFamily =
  | 'seed-box'|'watering-can'|'herb-rack'|'star-chart'|'tide-chart'
  | 'reading-desk'|'dough-table'|'mortar'|'keepsake'
  | 'shop-counter'|'supply-shelf'|'shop-ledger'|'workbench'|'parts-cabinet'
  | 'seedling-bed'|'front-desk'|'dining-table'|'guild-board'|'craft-table'
  | 'display-case'|'archive-shelf'|'catalogue'|'gallery-exhibit'
  | 'clock-face'|'gear-wall'|'pendulum'|'rope-rack'|'herbal-shelf'
  | 'potting-bench'|'sunroom-window'|'home-tea-table'|'guestbook'
  | 'telescope'|'orrery'|'bed'|'hearth'|'boat'|'oven'
  | 'entry-console'|'staircase'|'reading-nook'
  | 'arcade-cabinet'|'arcade-scoreboard'|'ticket-counter';

const SPECIAL_PROP_FAMILIES:Readonly<Record<string,NexusInteriorArtPropFamily>>=Object.freeze({
  'seed-box':'seed-box','watering':'watering-can','drying-rack':'herb-rack','herbs':'herb-rack',
  'star-chart':'star-chart','tide-chart':'tide-chart','reading-desk':'reading-desk','blueprint':'reading-desk',
  'dough-table':'dough-table','mortar':'mortar','keepsake':'keepsake',
  'counter':'shop-counter','shelf':'supply-shelf','ledger':'shop-ledger','workbench':'workbench','parts':'parts-cabinet',
  'seedling':'seedling-bed','front-desk':'front-desk','dining':'dining-table','guild-board':'guild-board',
  'craft-table':'craft-table','display':'display-case','bookshelf':'archive-shelf','catalogue':'catalogue',
  'exhibit-a':'gallery-exhibit','exhibit-b':'gallery-exhibit','guestbook':'guestbook',
  'clock-face':'clock-face','gear-wall':'gear-wall','pendulum':'pendulum','rope-rack':'rope-rack',
  'herbal-shelf':'herbal-shelf','potting':'potting-bench','sunroom':'sunroom-window','table':'home-tea-table',
  'entry-console':'entry-console','staircase':'staircase','reading-nook':'reading-nook',
  'arcade-cabinet':'arcade-cabinet','arcade-scoreboard':'arcade-scoreboard','ticket-counter':'ticket-counter',
  'bed':'bed','hearth':'hearth','boat':'boat','oven':'oven','orrery':'orrery','telescope':'telescope'
});
export function getNexusInteriorArtPropFamily(interactionId:string):NexusInteriorArtPropFamily|undefined{
  const normalized=interactionId.toLowerCase();
  const exact=SPECIAL_PROP_FAMILIES[normalized];
  if(exact)return exact;
  // Secondary street-frontage fixtures retain a stable, authored identity.
  // Strip only recognized frontage IDs before resolving the fixture suffix;
  // arbitrary labels such as "generic-table" must never gain bespoke art.
  const frontageFixture = normalized.match(
    /^(?:meadow-townhouse-row|market-workshop-row|market-shopfront-row|observatory-rowhouse|riverside-inn-row|forest-cabin-row)-\\d{2}-(.+)$/
  )?.[1] ?? null;
  if (!frontageFixture) return undefined;
  const suffixes=Object.entries(SPECIAL_PROP_FAMILIES)
    .sort(([left],[right])=>right.length-left.length);
  for(const [suffix,family] of suffixes){
    if(frontageFixture===suffix)return family;
  }
  return undefined;
}

const BY_ID=new Map(NEXUS_CITY_INTERIOR_ART_SPECS.map(spec=>[spec.buildingId,spec]));
export function getNexusCityInteriorArtSpec(buildingId:string):NexusCityInteriorArtSpec|undefined{return BY_ID.get(buildingId);}
export function getNexusCityInteriorArtKey(buildingId:string):string|undefined{
  return BY_ID.has(buildingId)?'nexus-city-interior-'+buildingId:undefined;
}
export function getNexusCityInteriorArtCoverage():{buildings:number;uniqueRoomPlates:number;unassigned:number}{
  return {buildings:NEXUS_CITY_INTERIOR_ART_SPECS.length,uniqueRoomPlates:new Set(NEXUS_CITY_INTERIOR_ART_SPECS.map(item=>item.buildingId)).size,unassigned:0};
}

type CanvasContext=CanvasRenderingContext2D;
export type NexusInteriorAmbientPropKind='plant-stand'|'book-stack'|'side-lamp'|'storage-basket';
export interface NexusInteriorAmbientPropSlot {x:number;y:number;kind:NexusInteriorAmbientPropKind;}
const AMBIENT_PROP_CANDIDATES:readonly {x:number;y:number;kind:NexusInteriorAmbientPropKind}[]=Object.freeze([
  {x:28,y:88,kind:'plant-stand'},
  {x:228,y:88,kind:'book-stack'},
  {x:28,y:150,kind:'storage-basket'},
  {x:228,y:150,kind:'side-lamp'},
  {x:52,y:96,kind:'plant-stand'},
  {x:204,y:96,kind:'book-stack'}
]);
/** Secondary, non-interactive room dressing always stays clear of the three authored stations and door. */
export function getNexusCityInteriorAmbientProps(buildingId:string):readonly NexusInteriorAmbientPropSlot[]{
  const layout=getNexusInteriorLayout(buildingId);
  if(!BY_ID.has(buildingId)||!layout)return [];
  return AMBIENT_PROP_CANDIDATES.filter(slot=>
    layout.interactions.every(item=>Math.hypot(item.position.x-slot.x,item.position.y-slot.y)>=38)&&
    Math.hypot(layout.exit.x-slot.x,layout.exit.y-slot.y)>=38
  ).slice(0,4);
}

/** Convert every room material to the shared 32-colour ASTRIX palette. */
export function normalizeNexusInteriorColor(color:string):string{
  if(!/^#[0-9a-f]{6}$/i.test(color))return '#262431';
  const rgb=Number.parseInt(color.slice(1),16);
  const normalized=quantizePixelColor(rgb);
  return '#'+normalized.toString(16).padStart(6,'0');
}

/** Interior geometry follows the same two-source-pixel cluster grammar as the outdoor world. */
export function snapNexusInteriorRect(x:number,y:number,w:number,h:number):{x:number;y:number;width:number;height:number}{
  const step=2;
  const left=Math.round(x/step)*step;
  const top=Math.round(y/step)*step;
  const right=Math.max(left+step,Math.round((x+w)/step)*step);
  const bottom=Math.max(top+step,Math.round((y+h)/step)*step);
  return {x:left,y:top,width:right-left,height:bottom-top};
}

function rect(ctx:CanvasContext,x:number,y:number,w:number,h:number,color:string):void{
  const snapped=snapNexusInteriorRect(x,y,w,h);
  ctx.fillStyle=normalizeNexusInteriorColor(color);
  ctx.fillRect(snapped.x,snapped.y,snapped.width,snapped.height);
}
function drawWindow(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec,wide=false):void{
  const w=wide?56:42,h=30;
  // Deep inset, sill shadow and warm glass reflections give the wall a layered read.
  rect(ctx,x-5,y-5,w+10,h+12,spec.floorLine);
  rect(ctx,x-3,y-3,w+6,h+6,spec.wallShade);
  rect(ctx,x,y,w,h,'#493d37');
  rect(ctx,x+3,y+3,w-6,h-6,'#6f9eaa');
  rect(ctx,x+5,y+5,w-10,h-10,'#c1e1d3');
  rect(ctx,x+5,y+5,w-10,3,'#edf0cf');
  rect(ctx,x+Math.floor(w/2)-1,y+3,2,h-6,'#6d7168');
  rect(ctx,x+3,y+Math.floor(h/2),w-6,2,'#6d7168');
  rect(ctx,x+7,y+8,Math.max(5,w-24),3,'#f6e9bb');
  rect(ctx,x+9,y+11,Math.max(4,w-30),2,spec.accent);
  rect(ctx,x-4,y-5,w+8,3,spec.accentDark);
  rect(ctx,x-4,y+h+2,w+8,4,spec.floorLine);
  rect(ctx,x-5,y+2,4,h-2,spec.accent);
  rect(ctx,x+w+1,y+2,4,h-2,spec.accent);
  rect(ctx,x+5,y+h+6,8,7,spec.accentDark);
  rect(ctx,x+w-13,y+h+6,8,7,spec.accentDark);
  rect(ctx,x+7,y+h+8,w-14,2,spec.rug);
}
function drawWallFrame(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec,variant:number):void{
  rect(ctx,x-2,y-2,26,22,spec.floorLine);
  rect(ctx,x,y,22,18,spec.accent);
  rect(ctx,x+3,y+3,16,12,spec.wall);
  if(variant%3===0){
    rect(ctx,x+6,y+5,4,7,spec.accentDark);
    rect(ctx,x+12,y+5,5,3,spec.rug);
    rect(ctx,x+12,y+10,5,5,spec.accent);
  }else if(variant%3===1){
    rect(ctx,x+4,y+4,14,2,spec.rug);
    rect(ctx,x+9,y+7,4,8,spec.accentDark);
  }else{
    rect(ctx,x+5,y+5,12,3,spec.accentDark);
    rect(ctx,x+7,y+10,8,4,spec.accent);
  }
}
function drawRug(ctx:CanvasContext,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,80,126,96,30,spec.floorLine);
  rect(ctx,84,128,88,26,spec.rug);
  rect(ctx,88,132,80,18,spec.accentDark);
  rect(ctx,92,134,72,14,spec.rug);
  for(let x=96;x<164;x+=12)rect(ctx,x,136,4,8,spec.accent);
  rect(ctx,84,126,6,3,spec.accent);
  rect(ctx,166,126,6,3,spec.accent);
  rect(ctx,84,153,6,3,spec.accent);
  rect(ctx,166,153,6,3,spec.accent);
}
function drawPlant(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec,size=1):void{
  const s=size;
  rect(ctx,x-9*s,y+5*s,18*s,5*s,spec.floorLine);
  rect(ctx,x-7*s,y,14*s,8*s,spec.accentDark);
  rect(ctx,x-6*s,y-2*s,12*s,7*s,spec.accent);
  rect(ctx,x-11*s,y-9*s,7*s,7*s,spec.accentDark);
  rect(ctx,x-5*s,y-14*s,8*s,8*s,spec.accent);
  rect(ctx,x+2*s,y-11*s,9*s,7*s,spec.accentDark);
  rect(ctx,x+4*s,y-17*s,6*s,7*s,'#b4cd83');
  rect(ctx,x-2*s,y-8*s,4*s,5*s,'#d6e3a8');
}
function drawBookShelf(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-19,y-13,38,28,spec.floorLine);
  rect(ctx,x-16,y-10,32,22,spec.accentDark);
  rect(ctx,x-14,y-8,28,5,spec.wall);
  rect(ctx,x-14,y,28,5,spec.wall);
  const colors=[spec.accent,spec.rug,'#c88c5a','#718f9a','#d7c28d'];
  for(let i=0;i<6;i++){
    rect(ctx,x-13+i*4,y-8+(i%2),3,8,colors[i%colors.length]!);
    rect(ctx,x-13+i*4,y,3,8,colors[(i+2)%colors.length]!);
  }
  rect(ctx,x-20,y-14,40,3,spec.rug);
  rect(ctx,x-20,y+12,40,3,spec.wallShade);
}
function drawTable(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec,wide=false):void{
  const w=wide?38:30;
  rect(ctx,x-w/2+3,y+7,w-6,7,spec.floorLine);
  rect(ctx,x-w/2,y-2,w,12,spec.floorLine);
  rect(ctx,x-w/2+2,y-4,w-4,9,spec.accentDark);
  rect(ctx,x-w/2+4,y-4,w-8,6,spec.rug);
  rect(ctx,x-w/2+6,y-3,w-16,2,spec.wall);
  rect(ctx,x-w/2+5,y+9,4,6,spec.floorLine);
  rect(ctx,x+w/2-9,y+9,4,6,spec.floorLine);
  rect(ctx,x-4,y-9,8,4,'#e8ddc2');
  rect(ctx,x-2,y-11,5,3,spec.accent);
}
function drawBed(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-22,y-17,44,34,spec.floorLine);
  rect(ctx,x-19,y-14,38,27,spec.accentDark);
  rect(ctx,x-17,y-12,34,22,spec.rug);
  rect(ctx,x-16,y-11,32,11,spec.wall);
  rect(ctx,x-13,y-8,11,7,'#efe4c7');
  rect(ctx,x+3,y-8,10,7,'#efe4c7');
  rect(ctx,x-17,y+1,34,9,spec.accent);
  rect(ctx,x-19,y-17,38,3,spec.floorLine);
}
function drawHearth(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-22,y-18,44,32,spec.floorLine);
  rect(ctx,x-19,y-15,38,26,spec.wallShade);
  rect(ctx,x-14,y-10,28,19,'#3b3534');
  rect(ctx,x-11,y-7,22,14,'#8b4e3e');
  rect(ctx,x-7,y-5,14,11,'#e49a51');
  rect(ctx,x-3,y-8,6,13,'#f2d18a');
  rect(ctx,x-24,y+12,48,4,spec.rug);
  rect(ctx,x-19,y-20,38,3,spec.accent);
}

function drawSeedBox(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-18,y-10,36,23,spec.floorLine);
  rect(ctx,x-16,y-8,32,18,spec.accentDark);
  rect(ctx,x-14,y-7,28,7,spec.floorAlt);
  rect(ctx,x-12,y+2,24,6,spec.rug);
  for(let i=0;i<3;i++){
    const px=x-10+i*10;
    rect(ctx,px,y-18,8,12,spec.wall);
    rect(ctx,px+2,y-16,4,8,i===1?spec.accent:spec.rug);
    rect(ctx,px+3,y-14,2,2,'#e4d3a3');
  }
  rect(ctx,x-4,y-3,8,4,'#d8c28a');
}
function drawWateringCan(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-12,y-7,25,19,spec.accentDark);
  rect(ctx,x-10,y-5,21,15,'#6c9e9b');
  rect(ctx,x-7,y-2,15,8,'#9fc8b8');
  rect(ctx,x+10,y-5,14,5,spec.floorLine);
  rect(ctx,x+19,y-4,5,3,spec.accent);
  rect(ctx,x-7,y-14,15,3,spec.floorLine);
  rect(ctx,x-6,y-17,4,8,spec.floorLine);
  rect(ctx,x-4,y-16,10,3,spec.rug);
  rect(ctx,x-2,y-1,5,5,'#e2d4a6');
  for(let drop=0;drop<3;drop++)rect(ctx,x+20+drop*4,y+2+drop*3,2,4,'#8ac8d0');
}
function drawHerbRack(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-22,y-20,44,4,spec.floorLine);
  rect(ctx,x-20,y-17,40,3,spec.rug);
  rect(ctx,x-19,y-13,3,19,spec.accentDark);
  rect(ctx,x+16,y-13,3,19,spec.accentDark);
  for(let bundle=0;bundle<5;bundle++){
    const bx=x-17+bundle*8;
    rect(ctx,bx,y-11,3,5,spec.accent);
    rect(ctx,bx-2,y-6,7,8,bundle%2===0?'#7d9b5c':'#a5af67');
    rect(ctx,bx-1,y+1,5,7,spec.accentDark);
    rect(ctx,bx,y+7,3,5,spec.rug);
    rect(ctx,bx-1,y+11,5,2,spec.floorLine);
  }
}
function drawChartBoard(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec,kind:'star-chart'|'tide-chart'):void{
  rect(ctx,x-20,y-14,40,30,spec.floorLine);
  rect(ctx,x-18,y-12,36,26,spec.accentDark);
  rect(ctx,x-15,y-9,30,21,'#e1d6ae');
  rect(ctx,x-13,y-7,26,17,kind==='star-chart'?'#343d62':'#8ebcbe');
  if(kind==='star-chart'){
    const stars=[[x-8,y-3],[x+3,y-6],[x+10,y+2],[x-2,y+6],[x+7,y-1]] as const;
    for(let i=0;i<stars.length;i++){
      const [sx,sy]=stars[i]!;
      rect(ctx,sx,sy,3,3,i%2===0?'#f4e7b6':'#b8a8ec');
    }
    rect(ctx,x-7,y+1,12,2,'#c8b8ec');rect(ctx,x+2,y-5,2,9,'#c8b8ec');
  }else{
    rect(ctx,x-12,y-4,24,2,'#e7e2c9');
    rect(ctx,x-8,y+1,16,2,'#d5eadf');
    rect(ctx,x-3,y-7,2,12,'#3d7887');
    rect(ctx,x+5,y-3,2,10,'#3d7887');
    rect(ctx,x-13,y+7,26,2,'#dfbd7d');
  }
  rect(ctx,x-3,y+17,6,4,spec.floorLine);
}
function drawReadingDesk(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  drawTable(ctx,x,y,spec,true);
  rect(ctx,x-12,y-12,10,7,'#d8c9a1');
  rect(ctx,x-10,y-10,6,3,'#7580a2');
  rect(ctx,x+2,y-12,10,7,'#e7d8ad');
  rect(ctx,x+4,y-10,6,3,'#7c9d9a');
  rect(ctx,x-1,y-15,2,8,spec.floorLine);
  rect(ctx,x-3,y-17,6,3,spec.accent);
  rect(ctx,x+13,y-8,5,4,'#f2d58c');
  rect(ctx,x-16,y-7,4,2,spec.rug);
}
function drawDoughTable(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  drawTable(ctx,x,y,spec,true);
  rect(ctx,x-11,y-9,22,5,'#ead9b0');
  rect(ctx,x-8,y-7,16,3,'#f4e8c6');
  rect(ctx,x-14,y-13,9,3,spec.floorLine);
  rect(ctx,x-12,y-15,14,2,spec.rug);
  rect(ctx,x+9,y-12,12,3,spec.floorLine);
  rect(ctx,x+13,y-15,4,8,spec.accent);
  rect(ctx,x+14,y-18,2,4,spec.wall);
}
function drawMortar(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-16,y+2,32,9,spec.floorLine);
  rect(ctx,x-13,y-3,26,8,spec.accentDark);
  rect(ctx,x-10,y-6,20,7,'#aeb49a');
  rect(ctx,x-8,y-4,16,4,spec.rug);
  rect(ctx,x+5,y-17,5,15,spec.floorLine);
  rect(ctx,x+8,y-20,7,5,spec.wallShade);
  rect(ctx,x+3,y-13,5,4,spec.accent);
  rect(ctx,x-3,y-3,6,3,'#8aa45f');
}

function drawShopCounter(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-29,y-1,58,14,spec.floorLine);rect(ctx,x-27,y-5,54,12,spec.accentDark);
  rect(ctx,x-25,y-7,50,9,spec.rug);rect(ctx,x-25,y+5,50,7,spec.floorAlt);
  rect(ctx,x-28,y+12,7,5,spec.floorLine);rect(ctx,x+21,y+12,7,5,spec.floorLine);
  rect(ctx,x-23,y-15,16,7,spec.accent);rect(ctx,x-20,y-17,10,3,spec.wall);
  rect(ctx,x-3,y-15,13,7,'#9fc8b8');rect(ctx,x,y-17,7,3,spec.wall);
  rect(ctx,x+14,y-14,10,6,'#d99b5e');rect(ctx,x+16,y-17,6,3,'#f0d59e');
}
function drawShopLedger(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-21,y+8,42,7,spec.floorLine);rect(ctx,x-17,y+2,34,8,spec.accentDark);
  rect(ctx,x-16,y-10,15,19,'#d8c9a8');rect(ctx,x+1,y-10,15,19,'#e9dfc4');
  rect(ctx,x-15,y-8,13,14,'#f1e8cc');rect(ctx,x+3,y-8,12,14,'#f1e8cc');
  for(let row=0;row<3;row++){rect(ctx,x-12,y-5+row*4,8,1,spec.accentDark);rect(ctx,x+5,y-5+row*4,8,1,spec.accentDark);}
  rect(ctx,x-2,y-11,4,20,spec.rug);rect(ctx,x+17,y-13,3,13,spec.floorLine);rect(ctx,x+15,y-15,7,3,spec.accent);
}
function drawPartsCabinet(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-20,y-18,40,34,spec.floorLine);rect(ctx,x-17,y-15,34,28,spec.accentDark);
  for(let row=0;row<3;row++){
    rect(ctx,x-15,y-13+row*9,30,7,spec.floorAlt);
    for(let col=0;col<3;col++){const px=x-12+col*10;rect(ctx,px,y-11+row*9,6,4,(row+col)%2===0?spec.rug:spec.wall);rect(ctx,px+2,y-6+row*9,2,2,spec.floorLine);}
  }
  rect(ctx,x-4,y-22,8,4,spec.accent);
}
function drawSeedlingBed(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-25,y+6,50,9,spec.floorLine);rect(ctx,x-23,y+1,46,8,spec.accentDark);rect(ctx,x-21,y-1,42,5,'#72553a');
  for(let i=0;i<4;i++){const px=x-17+i*11;rect(ctx,px,y-9,5,9,spec.accent);rect(ctx,px-3,y-13,5,5,spec.accentDark);rect(ctx,px+3,y-16,5,7,spec.accent);rect(ctx,px+2,y-18,3,3,'#c6df8e');rect(ctx,px+1,y-1,4,3,'#dfc18a');}
}
function drawDiningTable(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-23,y+8,46,7,spec.floorLine);rect(ctx,x-26,y-3,52,13,spec.floorLine);
  rect(ctx,x-24,y-5,48,10,spec.accentDark);rect(ctx,x-21,y-5,42,6,spec.rug);
  rect(ctx,x-17,y-8,10,6,'#efe2c5');rect(ctx,x+8,y-8,10,6,'#efe2c5');
  rect(ctx,x-14,y-6,4,4,'#d18b65');rect(ctx,x+11,y-6,4,4,'#d18b65');
  rect(ctx,x-3,y-9,7,5,spec.accent);rect(ctx,x+1,y-12,3,4,spec.wall);
}
function drawGuildBoard(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-22,y-19,44,38,spec.floorLine);rect(ctx,x-19,y-16,38,32,spec.accentDark);rect(ctx,x-16,y-13,32,25,'#d9c39b');
  rect(ctx,x-13,y-10,10,8,'#f0e3c2');rect(ctx,x+1,y-10,10,8,'#e4d0a4');
  rect(ctx,x-13,y+1,24,2,spec.floorLine);rect(ctx,x-13,y+5,18,2,spec.floorLine);
  rect(ctx,x-14,y-11,3,3,spec.accent);rect(ctx,x+9,y-10,3,3,'#d58e9d');
  rect(ctx,x-18,y-21,36,3,spec.rug);rect(ctx,x-18,y+16,36,3,spec.floorLine);
}
function drawCraftTable(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  drawTable(ctx,x,y,spec,true);rect(ctx,x-18,y-12,9,8,spec.accent);rect(ctx,x-16,y-10,5,4,spec.rug);
  rect(ctx,x-4,y-13,8,6,'#c7898a');rect(ctx,x-2,y-17,4,5,spec.floorLine);
  rect(ctx,x+10,y-13,11,7,spec.floorLine);rect(ctx,x+12,y-11,7,3,spec.wall);
  rect(ctx,x+20,y-5,3,10,spec.accentDark);
}
function drawDisplayCase(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-23,y+7,46,8,spec.floorLine);rect(ctx,x-20,y+1,40,8,spec.accentDark);
  rect(ctx,x-19,y-9,38,10,'#8ab2b4');rect(ctx,x-17,y-7,34,6,'#c9e0d8');
  rect(ctx,x-14,y-4,8,4,spec.accent);rect(ctx,x-2,y-6,9,6,spec.rug);rect(ctx,x+10,y-3,6,4,'#d7b86d');
  rect(ctx,x-18,y-11,36,2,'#e9e4ce');rect(ctx,x-4,y-12,8,3,spec.wall);
}
function drawCatalogue(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  drawShopLedger(ctx,x,y,spec);rect(ctx,x-20,y-17,13,6,spec.rug);rect(ctx,x-18,y-15,9,2,spec.accentDark);
  rect(ctx,x+9,y-17,12,6,spec.accent);rect(ctx,x+12,y-18,6,3,spec.wall);
}
function drawGalleryExhibit(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec,index:number):void{
  drawWallFrame(ctx,x-12,y-19,spec,index);rect(ctx,x-17,y+8,34,7,spec.floorLine);
  rect(ctx,x-14,y+3,28,7,spec.accentDark);rect(ctx,x-10,y-2,20,6,spec.rug);
  rect(ctx,x-7,y-8,14,7,spec.wall);rect(ctx,x-5,y-6,10,4,index%2===0?'#81b7b5':'#d58f9f');
}
function drawClockFace(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-20,y-18,40,34,spec.floorLine);rect(ctx,x-17,y-15,34,28,spec.accentDark);
  rect(ctx,x-12,y-12,24,22,'#e0ce9c');rect(ctx,x-9,y-9,18,16,'#f0dfb5');
  rect(ctx,x-1,y-8,2,7,spec.floorLine);rect(ctx,x+1,y-2,7,2,spec.floorLine);rect(ctx,x-2,y-2,4,4,spec.accent);
  for(let mark=0;mark<4;mark++){rect(ctx,x-1,y-11+mark*7,2,2,spec.accentDark);rect(ctx,x-10+mark*7,y-1,2,2,spec.accentDark);}
}
function drawGearWall(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-22,y-17,44,33,spec.floorLine);rect(ctx,x-19,y-14,38,27,spec.accentDark);
  for(const gear of [{dx:-9,dy:-2,r:6},{dx:8,dy:-5,r:5},{dx:4,dy:7,r:4}]){
    rect(ctx,x+gear.dx-gear.r,y+gear.dy-gear.r,gear.r*2+2,gear.r*2+2,spec.rug);
    rect(ctx,x+gear.dx-gear.r+2,y+gear.dy-gear.r+2,gear.r*2-2,gear.r*2-2,spec.wallShade);
    rect(ctx,x+gear.dx-2,y+gear.dy-2,5,5,spec.accent);
  }
  rect(ctx,x-19,y-18,38,3,spec.accent);
}
function drawPendulum(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-14,y-20,28,39,spec.floorLine);rect(ctx,x-11,y-17,22,33,spec.accentDark);
  rect(ctx,x-2,y-15,4,22,spec.rug);rect(ctx,x-8,y+5,16,8,spec.floorAlt);
  rect(ctx,x-6,y+6,12,5,spec.accent);rect(ctx,x-17,y+18,34,4,spec.floorLine);rect(ctx,x-11,y-23,22,3,spec.accent);
}
function drawRopeRack(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-22,y-18,44,4,spec.floorLine);rect(ctx,x-19,y-15,3,34,spec.accentDark);
  rect(ctx,x+16,y-15,3,34,spec.accentDark);rect(ctx,x-18,y-11,36,3,spec.rug);
  for(let coil=0;coil<4;coil++){const cx=x-13+coil*9;rect(ctx,cx,y-7,5,3,'#c59a5f');rect(ctx,cx-2,y-3,9,3,spec.rug);rect(ctx,cx,y+1,5,3,'#c59a5f');rect(ctx,cx-1,y+5,7,3,spec.wallShade);}
  rect(ctx,x-8,y+11,16,4,spec.floorLine);
}
function drawHerbalShelf(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-22,y-17,44,4,spec.floorLine);rect(ctx,x-20,y-14,40,3,spec.rug);rect(ctx,x-19,y+1,38,4,spec.floorLine);
  const liquid=['#7da55f','#9d7bc2','#d29b63','#68a6a4','#b77d81'];
  for(let jar=0;jar<5;jar++){const jx=x-17+jar*8;rect(ctx,jx,y-9,6,10,spec.wall);rect(ctx,jx+1,y-7,4,7,liquid[jar]!);rect(ctx,jx+1,y-11,4,2,spec.floorLine);rect(ctx,jx+2,y-2,2,2,'#f0e3c2');}
}
function drawPottingBench(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  drawTable(ctx,x,y,spec,true);rect(ctx,x-15,y-14,11,8,'#80563e');rect(ctx,x-13,y-18,7,6,spec.accentDark);
  rect(ctx,x-12,y-22,4,5,spec.accent);rect(ctx,x+1,y-14,10,6,spec.floorLine);rect(ctx,x+3,y-17,6,4,spec.rug);
  rect(ctx,x+14,y-12,8,4,'#d1b47c');rect(ctx,x+19,y-17,4,12,spec.floorLine);
}
function drawSunroomWindow(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  drawWindow(ctx,x-20,y-25,spec,true);drawPlant(ctx,x-26,y+17,spec,0.78);drawPlant(ctx,x+28,y+16,spec,0.78);
  rect(ctx,x-8,y+10,16,4,spec.floorLine);
}
function drawHomeTeaTable(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  drawTable(ctx,x,y,spec,false);rect(ctx,x-13,y-13,8,5,'#e8ddc2');rect(ctx,x-11,y-11,4,2,'#a95f4e');
  rect(ctx,x+4,y-13,10,7,'#eadab7');rect(ctx,x+6,y-11,6,2,spec.accent);rect(ctx,x+12,y-10,3,5,spec.floorLine);
  rect(ctx,x-4,y-17,6,4,spec.rug);
}
function drawGuestbook(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,x-20,y+8,40,6,spec.floorLine);rect(ctx,x-16,y+2,32,7,spec.accentDark);
  rect(ctx,x-13,y-11,13,17,'#d9c6a3');rect(ctx,x+1,y-11,13,17,'#f0e5ca');
  rect(ctx,x-11,y-9,9,13,'#f7ecd5');rect(ctx,x+3,y-9,9,13,'#f7ecd5');
  for(let row=0;row<3;row++){rect(ctx,x-9,y-6+row*4,6,1,spec.accent);rect(ctx,x+5,y-6+row*4,6,1,spec.accentDark);}
  rect(ctx,x-1,y-12,3,18,spec.rug);rect(ctx,x+17,y-17,3,14,spec.floorLine);rect(ctx,x+14,y-19,8,4,spec.accent);
}
function drawSpecialProp(ctx:CanvasContext,id:string,x:number,y:number,spec:NexusCityInteriorArtSpec,index:number):void{
  switch(getNexusInteriorArtPropFamily(id)){
    case 'seed-box':drawSeedBox(ctx,x,y,spec);return;
    case 'watering-can':drawWateringCan(ctx,x,y,spec);return;
    case 'herb-rack':drawHerbRack(ctx,x,y,spec);return;
    case 'star-chart':drawChartBoard(ctx,x,y,spec,'star-chart');return;
    case 'tide-chart':drawChartBoard(ctx,x,y,spec,'tide-chart');return;
    case 'reading-desk':drawReadingDesk(ctx,x,y,spec);return;
    case 'dough-table':drawDoughTable(ctx,x,y,spec);return;
    case 'mortar':drawMortar(ctx,x,y,spec);return;
    case 'keepsake':drawWallFrame(ctx,x-11,y-11,spec,index);return;
    case 'shop-counter':drawShopCounter(ctx,x,y,spec);return;
    case 'supply-shelf':drawShopCounter(ctx,x,y,spec);drawBookShelf(ctx,x,y-7,spec);return;
    case 'shop-ledger':drawShopLedger(ctx,x,y,spec);return;
    case 'workbench':drawCraftTable(ctx,x,y,spec);return;
    case 'parts-cabinet':drawPartsCabinet(ctx,x,y,spec);return;
    case 'seedling-bed':drawSeedlingBed(ctx,x,y,spec);return;
    case 'front-desk':drawShopCounter(ctx,x,y,spec);return;
    case 'dining-table':drawDiningTable(ctx,x,y,spec);return;
    case 'guild-board':drawGuildBoard(ctx,x,y,spec);return;
    case 'craft-table':drawCraftTable(ctx,x,y,spec);return;
    case 'display-case':drawDisplayCase(ctx,x,y,spec);return;
    case 'archive-shelf':drawBookShelf(ctx,x,y,spec);return;
    case 'catalogue':drawCatalogue(ctx,x,y,spec);return;
    case 'gallery-exhibit':drawGalleryExhibit(ctx,x,y,spec,index);return;
    case 'clock-face':drawClockFace(ctx,x,y,spec);return;
    case 'gear-wall':drawGearWall(ctx,x,y,spec);return;
    case 'pendulum':drawPendulum(ctx,x,y,spec);return;
    case 'rope-rack':drawRopeRack(ctx,x,y,spec);return;
    case 'herbal-shelf':drawHerbalShelf(ctx,x,y,spec);return;
    case 'potting-bench':drawPottingBench(ctx,x,y,spec);return;
    case 'sunroom-window':drawSunroomWindow(ctx,x,y,spec);return;
    case 'home-tea-table':drawHomeTeaTable(ctx,x,y,spec);return;
    case 'guestbook':drawGuestbook(ctx,x,y,spec);return;
    case 'telescope':
      rect(ctx,x-4,y+4,8,11,spec.floorLine);rect(ctx,x-2,y-1,4,8,spec.accentDark);
      rect(ctx,x-21,y-12,30,8,spec.floorLine);rect(ctx,x-17,y-10,22,4,spec.accent);
      rect(ctx,x+6,y-13,7,10,spec.accentDark);rect(ctx,x+8,y-11,4,6,'#b7d9dd');rect(ctx,x-2,y+8,4,4,spec.rug);return;
    case 'orrery':
      rect(ctx,x-19,y-17,38,33,spec.floorLine);rect(ctx,x-16,y-14,32,27,spec.accentDark);
      rect(ctx,x-12,y-10,24,19,spec.rug);rect(ctx,x-2,y-17,4,34,spec.accent);
      rect(ctx,x-15,y-2,30,4,spec.accent);rect(ctx,x-10,y-10,20,3,spec.wall);
      rect(ctx,x-5,y-7,10,10,'#f1d58d');rect(ctx,x-2,y-4,4,4,spec.accentDark);return;
    case 'arcade-cabinet':
      rect(ctx,x-22,y+10,44,5,spec.floorLine);
      rect(ctx,x-18,y-24,36,34,spec.accentDark);
      rect(ctx,x-14,y-20,28,23,spec.floorLine);
      rect(ctx,x-11,y-17,22,16,'#24334a');
      rect(ctx,x-8,y-14,6,5,spec.accent);
      rect(ctx,x+2,y-14,7,5,spec.rug);
      rect(ctx,x-6,y-7,12,3,'#e7cc83');
      rect(ctx,x-9,y+2,7,3,spec.rug);
      rect(ctx,x+2,y+2,7,3,spec.accent);
      rect(ctx,x-4,y+5,8,2,spec.wall);
      return;
    case 'arcade-scoreboard':
      rect(ctx,x-27,y-20,54,40,spec.floorLine);
      rect(ctx,x-23,y-16,46,32,spec.accentDark);
      rect(ctx,x-19,y-12,38,24,'#263a55');
      rect(ctx,x-15,y-9,30,3,spec.rug);
      for(let row=0;row<3;row++){
        rect(ctx,x-14,y-3+row*6,5,2,spec.accent);
        rect(ctx,x-5,y-3+row*6,18-row*2,2,spec.wall);
      }
      rect(ctx,x-3,y+12,6,5,spec.floorLine);
      return;
    case 'ticket-counter':
      drawShopCounter(ctx,x,y,spec);
      rect(ctx,x-12,y-13,9,5,spec.wall);
      rect(ctx,x-10,y-11,5,1,spec.accentDark);
      rect(ctx,x+5,y-15,10,7,spec.rug);
      rect(ctx,x+7,y-13,6,3,spec.wall);
      rect(ctx,x+6,y-4,14,3,spec.accent);
      return;
    case 'entry-console':
      drawTable(ctx,x,y,spec,true);
      rect(ctx,x-3,y-12,6,3,spec.accent);
      rect(ctx,x+7,y-16,8,8,spec.accentDark);
      rect(ctx,x+9,y-14,4,4,spec.rug);
      rect(ctx,x-15,y-10,5,5,spec.wall);
      return;
    case 'staircase':
      rect(ctx,x-27,y+14,54,5,spec.floorLine);
      for(let step=0;step<5;step++){
        const rise=step*4;
        rect(ctx,x-22+step*9,y+8-rise,9,5,spec.accentDark);
        rect(ctx,x-22+step*9,y+7-rise,9,2,spec.rug);
      }
      rect(ctx,x-24,y-14,3,28,spec.floorLine);
      rect(ctx,x-24,y-14,42,3,spec.accent);
      rect(ctx,x+16,y-14,3,21,spec.floorLine);
      return;
    case 'reading-nook':
      drawWindow(ctx,x-28,y-38,spec,true);
      rect(ctx,x-22,y+9,44,8,spec.floorLine);
      rect(ctx,x-19,y+3,38,8,spec.accentDark);
      rect(ctx,x-17,y+1,34,5,spec.rug);
      rect(ctx,x-14,y-4,8,7,spec.wall);
      rect(ctx,x+6,y-4,8,7,spec.wall);
      return;
    case 'hearth':drawHearth(ctx,x,y,spec);return;
    case 'bed':drawBed(ctx,x,y,spec);return;
    case 'boat':
      rect(ctx,x-22,y+6,44,7,spec.floorLine);rect(ctx,x-18,y+2,36,7,spec.accentDark);
      rect(ctx,x-12,y-5,24,7,spec.rug);rect(ctx,x-2,y-16,4,19,spec.wallShade);
      rect(ctx,x+2,y-13,12,12,'#d8c9a4');rect(ctx,x+3,y-10,9,8,'#9dc0c1');return;
    case 'oven':
      rect(ctx,x-21,y-16,42,31,spec.floorLine);rect(ctx,x-18,y-13,36,25,spec.wallShade);
      rect(ctx,x-12,y-8,24,17,'#5a4034');rect(ctx,x-9,y-5,18,13,'#d18758');
      rect(ctx,x-6,y-2,12,8,'#f0c27c');rect(ctx,x-15,y-17,30,3,spec.accent);
      rect(ctx,x+11,y+3,5,4,'#e8ddc2');return;
    default:drawTable(ctx,x,y,spec,index%2===0);return;
  }
}
function drawWallSconce(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec,variant:number):void{
  rect(ctx,x-5,y-2,10,3,spec.floorLine);
  rect(ctx,x-3,y-7,6,6,spec.accentDark);
  rect(ctx,x-2,y-6,4,4,variant%2===0?'#f3d28c':'#c8e2d3');
  rect(ctx,x-1,y-5,2,2,'#fff0c4');
  rect(ctx,x-4,y-10,8,2,spec.rug);
  rect(ctx,x-2,y+1,4,3,spec.wallShade);
}
function drawAmbientRoomProp(ctx:CanvasContext,x:number,y:number,spec:NexusCityInteriorArtSpec,kind:NexusInteriorAmbientPropKind,variant:number):void{
  if(kind==='plant-stand'){
    rect(ctx,x-13,y+9,26,4,spec.floorLine);rect(ctx,x-10,y-1,20,11,spec.accentDark);
    rect(ctx,x-8,y-3,16,4,spec.rug);rect(ctx,x-3,y-14,6,13,spec.accentDark);
    rect(ctx,x-11,y-12,8,7,spec.accent);rect(ctx,x+3,y-18,9,8,spec.accent);
    rect(ctx,x-2,y-23,8,7,variant%2===0?'#b4cd83':spec.rug);rect(ctx,x-7,y-9,6,3,'#d6e3a8');
    return;
  }
  if(kind==='book-stack'){
    rect(ctx,x-14,y+8,28,4,spec.floorLine);rect(ctx,x-12,y-2,24,9,spec.accentDark);
    rect(ctx,x-10,y-5,20,5,spec.rug);rect(ctx,x-8,y-4,5,4,spec.accent);
    rect(ctx,x-1,y-4,5,4,'#6f91a0');rect(ctx,x+6,y-4,4,4,'#cf916d');
    rect(ctx,x-9,y-10,18,3,spec.floorLine);rect(ctx,x-6,y-9,12,2,spec.wall);
    return;
  }
  if(kind==='side-lamp'){
    rect(ctx,x-13,y+10,26,4,spec.floorLine);rect(ctx,x-10,y+1,20,10,spec.accentDark);
    rect(ctx,x-7,y-2,14,4,spec.rug);rect(ctx,x-2,y-13,4,11,spec.floorLine);
    rect(ctx,x-8,y-19,16,7,spec.accentDark);rect(ctx,x-6,y-17,12,5,'#f1d18a');
    rect(ctx,x-3,y-16,6,3,'#fff0c4');rect(ctx,x-10,y-21,20,2,spec.rug);
    return;
  }
  rect(ctx,x-14,y+9,28,4,spec.floorLine);rect(ctx,x-12,y-4,24,13,spec.accentDark);
  rect(ctx,x-10,y-7,20,5,spec.rug);rect(ctx,x-8,y-4,16,8,spec.accent);
  for(let weave=0;weave<4;weave++)rect(ctx,x-8+weave*5,y-3,2,8,spec.accentDark);
  rect(ctx,x-5,y-12,10,6,variant%2===0?'#b6ca87':spec.wall);rect(ctx,x-3,y-14,6,3,spec.accent);
}
function drawRoomLighting(ctx:CanvasContext,spec:NexusCityInteriorArtSpec,seed:number):void{
  // Pixel-stepped pools of lamplight and ceiling beams; no blur or vector gradients.
  const warm=seed%3===0?'#f5d99a':seed%3===1?'#d7e8d2':'#c6d7ef';
  rect(ctx,18,60,220,2,spec.wallShade);
  for(let x=28+(seed%4)*8;x<236;x+=56){
    rect(ctx,x,50,18,3,spec.floorLine);
    rect(ctx,x+4,53,10,4,spec.accentDark);
    rect(ctx,x+6,55,6,3,warm);
    rect(ctx,x+2,58,14,2,spec.rug);
  }
  rect(ctx,42,72,36,2,warm);rect(ctx,48,74,24,2,spec.rug);
  rect(ctx,180,72,30,2,warm);rect(ctx,184,74,22,2,spec.rug);
  rect(ctx,54,78,2,12,spec.floorAlt);rect(ctx,190,78,2,10,spec.floorAlt);
}
function drawFloor(ctx:CanvasContext,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,4,66,248,122,spec.floor);
  for(let y=70,row=0;y<188;y+=10,row++){
    const shift=row%2===0?0:12;
    if(spec.pattern==='plank'){
      rect(ctx,5,y,246,2,spec.floorLine);
      for(let x=8+shift;x<250;x+=48)rect(ctx,x,y+2,2,7,spec.floorLine);
      rect(ctx,6,y+3,242,1,spec.floorAlt);
    }else if(spec.pattern==='tile'||spec.pattern==='stone'){
      rect(ctx,5,y,246,1,spec.floorLine);
      for(let x=8+shift;x<250;x+=32)rect(ctx,x,y,1,10,spec.floorLine);
      for(let x=14+shift;x<250;x+=32)rect(ctx,x,y+2,8,2,spec.floorAlt);
    }else{
      rect(ctx,5,y,246,1,spec.floorAlt);
      for(let x=10+shift;x<250;x+=24)rect(ctx,x,y+2,3,3,spec.accentDark);
      for(let x=20+shift;x<250;x+=24)rect(ctx,x,y+6,3,2,spec.rug);
    }
  }
}
function drawRoomFrame(ctx:CanvasContext,spec:NexusCityInteriorArtSpec):void{
  rect(ctx,0,0,256,192,'#24252f');
  rect(ctx,4,4,248,184,spec.wall);
  rect(ctx,4,4,248,62,spec.wall);
  rect(ctx,4,58,248,8,spec.wallShade);
  rect(ctx,4,62,248,4,spec.accentDark);
  rect(ctx,4,66,248,3,spec.rug);
  rect(ctx,4,69,248,2,spec.wallShade);
  rect(ctx,4,182,248,6,spec.floorLine);
  rect(ctx,4,186,248,2,spec.wallShade);
  // Low wall panelling: warm, ordered blocks rather than smooth gradients.
  for(let x=8;x<248;x+=32){
    rect(ctx,x,40,2,16,spec.wallShade);
    rect(ctx,x+3,42,24,2,spec.rug);
    rect(ctx,x+3,53,24,1,spec.wallShade);
  }
}
function drawMotif(ctx:CanvasContext,spec:NexusCityInteriorArtSpec):void{
  switch(spec.motif){
    case 'glass':
      drawWindow(ctx,38,15,spec,true);drawWindow(ctx,174,15,spec,true);
      rect(ctx,120,7,4,55,spec.accentDark);rect(ctx,112,31,20,3,spec.accent);
      drawPlant(ctx,18,91,spec,0.85);drawPlant(ctx,238,91,spec,0.85);
      break;
    case 'astral':
      drawWindow(ctx,96,11,spec,true);
      rect(ctx,110,19,36,3,spec.accentDark);rect(ctx,126,12,4,22,spec.rug);
      rect(ctx,115,23,26,3,spec.accent);rect(ctx,123,18,10,10,'#f4df9b');
      break;
    case 'clock':
      rect(ctx,108,12,40,35,spec.wallShade);rect(ctx,112,16,32,27,spec.accentDark);
      rect(ctx,117,21,22,17,'#d9c28d');rect(ctx,127,22,2,16,spec.floorLine);
      rect(ctx,119,29,18,2,spec.floorLine);rect(ctx,126,28,4,4,spec.accent);
      break;
    case 'archive':
      drawBookShelf(ctx,38,35,spec);drawBookShelf(ctx,218,35,spec);
      break;
    case 'gallery':
      drawWallFrame(ctx,36,17,spec,0);drawWallFrame(ctx,112,17,spec,1);drawWallFrame(ctx,190,17,spec,2);
      break;
    case 'market':
      drawWallFrame(ctx,40,18,spec,0);drawWallFrame(ctx,188,18,spec,1);
      rect(ctx,88,34,80,5,spec.accentDark);rect(ctx,92,36,72,2,spec.rug);
      break;
    case 'workshop':
      rect(ctx,22,18,58,30,spec.wallShade);rect(ctx,26,22,50,22,spec.accentDark);
      rect(ctx,32,26,4,14,spec.accent);rect(ctx,42,24,4,16,spec.rug);
      rect(ctx,54,27,16,4,spec.wall);rect(ctx,56,34,12,3,spec.wall);
      break;
    case 'bakery':
      rect(ctx,18,24,56,28,spec.wallShade);rect(ctx,22,28,48,20,'#754b3c');
      rect(ctx,29,33,34,11,'#e69c62');rect(ctx,36,37,20,5,'#f3ce8d');
      break;
    case 'guild':
      drawWallFrame(ctx,40,16,spec,2);drawWallFrame(ctx,190,16,spec,1);
      rect(ctx,108,10,40,36,spec.accentDark);rect(ctx,114,15,28,26,spec.rug);
      rect(ctx,124,18,8,18,spec.accent);rect(ctx,116,25,24,5,spec.wall);
      break;
    case 'inn':
      drawWallFrame(ctx,36,18,spec,1);drawWallFrame(ctx,194,18,spec,0);
      rect(ctx,102,10,52,28,spec.accentDark);rect(ctx,107,14,42,20,spec.rug);
      rect(ctx,123,20,10,10,spec.accent);
      break;
    case 'boat':
      drawWindow(ctx,34,16,spec,true);
      rect(ctx,112,17,32,4,spec.accentDark);rect(ctx,126,8,4,42,spec.floorLine);
      rect(ctx,106,29,44,4,spec.accent);rect(ctx,116,35,24,3,spec.rug);
      break;
    case 'river':
      drawWindow(ctx,40,16,spec,true);rect(ctx,116,18,24,20,spec.accentDark);
      rect(ctx,120,22,16,12,'#8dc4c3');rect(ctx,122,24,12,2,'#e6e1c1');
      break;
    case 'forest':
    case 'woodland':
      rect(ctx,20,10,216,5,spec.floorLine);rect(ctx,26,15,4,45,spec.accentDark);
      rect(ctx,226,15,4,45,spec.accentDark);
      drawWallFrame(ctx,104,18,spec,2);drawPlant(ctx,20,89,spec,0.78);
      break;
    case 'herbal':
      drawBookShelf(ctx,38,34,spec);drawWallFrame(ctx,188,18,spec,0);
      for(let i=0;i<5;i++){rect(ctx,86+i*17,24,7,12,spec.accentDark);rect(ctx,88+i*17,26,3,7,spec.rug);}
      break;
    case 'garden':
      drawWindow(ctx,34,14,spec,true);drawWindow(ctx,180,14,spec,true);
      drawPlant(ctx,128,42,spec,0.72);
      break;
    case 'canal':
      drawWindow(ctx,28,15,spec,true);drawWallFrame(ctx,184,17,spec,1);
      rect(ctx,112,11,32,8,spec.accentDark);rect(ctx,118,13,20,4,'#a9d2cf');
      break;
    case 'home':
    default:
      drawWindow(ctx,31,16,spec,true);drawWallFrame(ctx,190,17,spec,1);
      break;
  }
}
function drawWallDetails(ctx:CanvasContext,spec:NexusCityInteriorArtSpec,seed:number):void{
  drawWallSconce(ctx,15,46,spec,seed);
  drawWallSconce(ctx,241,46,spec,seed+1);
  const frameX=112+(seed%3)*4;
  rect(ctx,frameX-2,6,28,22,spec.floorLine);rect(ctx,frameX,8,24,18,spec.accentDark);
  rect(ctx,frameX+3,11,18,12,spec.wall);
  if(seed%4===0){
    rect(ctx,frameX+7,14,10,4,spec.accent);rect(ctx,frameX+10,12,4,8,spec.rug);
  }else if(seed%4===1){
    rect(ctx,frameX+6,13,12,8,spec.rug);rect(ctx,frameX+9,15,6,4,spec.accentDark);
  }else if(seed%4===2){
    rect(ctx,frameX+7,12,10,10,spec.accent);rect(ctx,frameX+10,14,4,6,spec.wall);
  }else{
    rect(ctx,frameX+6,14,12,4,spec.rug);rect(ctx,frameX+9,11,6,10,spec.accent);
  }
}
function drawFloorDecor(ctx:CanvasContext,spec:NexusCityInteriorArtSpec):void{
  drawRug(ctx,spec);
  drawPlant(ctx,20,164,spec,0.72);
  drawPlant(ctx,236,164,spec,0.72);
  rect(ctx,20,179,34,3,spec.floorLine);
  rect(ctx,202,179,34,3,spec.floorLine);
  // Little footlights frame the exit without covering the walkable path.
  rect(ctx,105,176,8,4,spec.accentDark);
  rect(ctx,143,176,8,4,spec.accentDark);
}
export function createNexusCityInteriorCanvas(buildingId:string):HTMLCanvasElement|undefined{
  const spec=BY_ID.get(buildingId);
  const layout=getNexusInteriorLayout(buildingId);
  if(!spec||!layout)return undefined;
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=192;
  const context=canvas.getContext('2d');
  if(!context)return undefined;
  context.imageSmoothingEnabled=false;
  drawRoomFrame(context,spec);
  drawFloor(context,spec);
  const seed=NEXUS_CITY_INTERIOR_ART_SPECS.findIndex(item=>item.buildingId===buildingId);
  drawMotif(context,spec);
  drawWallDetails(context,spec,seed);
  drawRoomLighting(context,spec,seed);
  drawFloorDecor(context,spec);
  for(const [index,slot] of getNexusCityInteriorAmbientProps(buildingId).entries()){
    drawAmbientRoomProp(context,slot.x,slot.y,spec,slot.kind,seed+index);
  }
  for(let index=0;index<layout.interactions.length;index++){
    const interaction=layout.interactions[index]!;
    drawSpecialProp(context,interaction.id,interaction.position.x,interaction.position.y,spec,index);
  }
  // Distinct finishing details make repeated room families feel resident-owned.
  rect(context,12+(seed%4)*4,72,18,3,spec.accent);
  rect(context,226-(seed%3)*4,72,16,3,spec.accentDark);
  for(let i=0;i<3;i++){
    rect(context,18+i*8,100+(seed%2)*6,3,3,i===seed%3?spec.accent:'#e9d1a2');
    rect(context,224-i*8,102+(seed%3)*4,3,3,i===(seed+1)%3?spec.rug:spec.accentDark);
  }
  // The entrance stays visually aligned with NexusInteriorLayout.exit (128,176).
  rect(context,108,174,40,14,spec.floorLine);
  rect(context,112,174,32,10,spec.accentDark);
  rect(context,116,174,24,7,spec.floor);
  rect(context,124,177,8,7,'#d8b46e');
  rect(context,126,179,4,5,'#f1d99e');
  return canvas;
}
