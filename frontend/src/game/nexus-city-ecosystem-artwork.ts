/**
 * Nexus City ecosystem artwork inventory for PR #144.
 * Runtime art uses the shared cozy 16-bit pixel grammar in world-art.ts.
 * Fixtures are visual-only: never convert them into collision cells, resident
 * anchors, building footprints, navigation blockers or saved world state.
 *
 * Botanical families: broadleaf, pine, blossom, willow, autumn gold, frost,
 * fern, mushroom clusters, shrubs, flower beds, reeds, mossy rock and planters.
 * Seasonal event dressing: Bloomlight flower arches; Starfall star-map tables,
 * crystals and orrery; Harvest produce and pumpkin crates; Snowglow snowmen,
 * frost canopy and cool lantern highlights.
 * District material language: Meadow Homes uses ferns and herb planters;
 * Market Street uses bunting, crates, stalls and flower carts; Central Atrium
 * uses lanterns, benches and flower borders; Riverside uses reeds, willow and
 * stone terraces; Observatory Hill uses star maps and restrained cool accents;
 * Whispering Woods uses layered crowns, mushrooms and mossy understory.
 *
 * Keep new sprites deterministic by identity seed, on WORLD_ART_STYLE.pixelStep,
 * with upper-left highlights, grounded shadows and no native vector curves.
 */
export const NEXUS_CITY_ARTWORK_FAMILIES = Object.freeze({
  botanical: ['broadleaf','pine','blossom','willow','autumn-gold','frost','fern','mushroom','shrub','flower-bed','reeds','mossy-rock','planter','herb-patch','wildflower-island','cattails','fallen-log','mossy-stone','clover-patch','lily-pad','berry-bush'],
  festival: ['bloomlight','starfall','harvest','snowglow'],
  props: ['flower-arch','festival-bunting','pumpkin-crate','harvest-crate','snowman','star-map-table','star-lantern','astral-orrery'],
  wildlife: ['songbird','bird-nest','butterfly','squirrel','rabbit','pond-fish','firefly-cluster'],
  districts: ['meadow-homes','market-street','central-atrium','riverside','observatory-hill','whispering-woods']
} as const);

import type Phaser from 'phaser';
import { quantizePixelColor } from './pixel-art-palette';
import type { WorldSeason } from './world-atmosphere';

type EcosystemPalette = { shade:number; base:number; light:number; accent:number };

/** Region signatures use only colours from the shared ASTRIX 32-colour palette. */
export const NEXUS_CITY_DISTRICT_ACCENTS = Object.freeze({
  'meadow-homes': 0xd8b454,
  'market-street': 0xdb8a93,
  'central-atrium': 0x9b7bff,
  riverside: 0x65adb4,
  'observatory-hill': 0x82b3bd,
  'whispering-woods': 0x65518d
} as const);

export function getNexusCityDistrictAccent(identity:string):number|undefined {
  const key=identity.toLowerCase();
  if(key.includes('meadow'))return NEXUS_CITY_DISTRICT_ACCENTS['meadow-homes'];
  if(key.includes('market'))return NEXUS_CITY_DISTRICT_ACCENTS['market-street'];
  if(key.includes('atrium'))return NEXUS_CITY_DISTRICT_ACCENTS['central-atrium'];
  if(key.includes('river')||key.includes('willow')||key.includes('pond'))return NEXUS_CITY_DISTRICT_ACCENTS.riverside;
  if(key.includes('observatory')||key.includes('astral')||key.includes('starfall'))return NEXUS_CITY_DISTRICT_ACCENTS['observatory-hill'];
  if(key.includes('woods')||key.includes('forest')||key.includes('whisper'))return NEXUS_CITY_DISTRICT_ACCENTS['whispering-woods'];
  return undefined;
}
const ECOSYSTEM_PALETTES: Readonly<Record<string,EcosystemPalette>> = Object.freeze({
  fern:{shade:0x31563d,base:0x548b55,light:0xa7c978,accent:0xd8df9a},
  herb:{shade:0x465b3c,base:0x789b55,light:0xc0cf82,accent:0xd8a66b},
  reed:{shade:0x52613c,base:0x91a65c,light:0xd0ce8a,accent:0xe2d5a0},
  moss:{shade:0x435746,base:0x708b5c,light:0xb4c48a,accent:0x8daea0},
  blossom:{shade:0x59465a,base:0x9a718a,light:0xe4b3bd,accent:0xf4dda0},
  berry:{shade:0x3f5940,base:0x668d55,light:0xa9c77a,accent:0xb95c72},
  frost:{shade:0x4c6268,base:0x7eaaa6,light:0xd9e9dc,accent:0xb9d9ed}
});
function ecoPixel(g:Phaser.GameObjects.Graphics,c:number,x:number,y:number,w:number,h:number,a=1):void{
  g.fillStyle(quantizePixelColor(c),a);g.fillRect(Math.round(x/2)*2,Math.round(y/2)*2,Math.max(2,Math.round(w/2)*2),Math.max(2,Math.round(h/2)*2));
}
function ecoOval(g:Phaser.GameObjects.Graphics,c:number,x:number,y:number,w:number,h:number,a=1):void{
  const rx=w/2,ry=h/2;g.fillStyle(quantizePixelColor(c),a);
  for(let row=-ry;row<ry;row+=2){const n=(row+1)/ry;const span=rx*Math.sqrt(Math.max(0,1-n*n));
    const left=Math.round((x-span)/2)*2,right=Math.round((x+span)/2)*2;
    g.fillRect(left,Math.round((y+row)/2)*2,Math.max(2,right-left),2);
  }
}
/** Deterministic, 2px-grid outdoor dressing. Visual-only; never affects navigation. */
export function drawNexusEcosystemFixture(g:Phaser.GameObjects.Graphics,type:string,x:number,y:number,identity='',seasonOverride?:WorldSeason):boolean{
  const hash=[...identity].reduce((n,ch)=>(Math.imul(n,31)+ch.charCodeAt(0))>>>0,17);
  const season=seasonOverride??(identity.includes(':winter')?'winter':identity.includes(':autumn')?'autumn':identity.includes(':spring')?'spring':'summer');
  const p=season==='winter'?ECOSYSTEM_PALETTES.frost:
    type.includes('blossom')||type.includes('flower')?ECOSYSTEM_PALETTES.blossom:
    type.includes('berry')?ECOSYSTEM_PALETTES.berry:
    type.includes('reed')||type.includes('cattail')?ECOSYSTEM_PALETTES.reed:
    type.includes('moss')||type.includes('stone')?ECOSYSTEM_PALETTES.moss:
    type.includes('herb')?ECOSYSTEM_PALETTES.herb:ECOSYSTEM_PALETTES.fern;
  const seasonalBotanical=['fern','herb-patch','wildflower-island','flower-bed','clover-patch','berry-bush','shrub','mushroom-cluster','reeds','cattails','mossy-stone','fallen-log','lily-pad'].includes(type);
  const seasonPalette: EcosystemPalette = season==='autumn'
    ? {shade:0x66503a,base:0xa66f43,light:0xd9a45f,accent:0xc76f55}
    : season==='spring'
      ? {shade:0x385a42,base:0x6fa85d,light:0xc3d98b,accent:0xe7a8b6}
      : {shade:0x31563d,base:0x548b55,light:0xa7c978,accent:0xd8df9a};
  const seasonalPaletteBase = season==='winter' ? p : seasonalBotanical ? seasonPalette : p;
  const districtAccent = getNexusCityDistrictAccent(identity);
  const seasonalPalette: EcosystemPalette = districtAccent===undefined
    ? seasonalPaletteBase
    : {...seasonalPaletteBase,accent:districtAccent};
  const shadow=0x293c32;
  const ground=()=>ecoOval(g,shadow,x+2,y+9,34,11,.28);
  if(['fern','herb-patch','wildflower-island','flower-bed','clover-patch','berry-bush','shrub','mushroom-cluster','reeds','cattails','mossy-stone','fallen-log','lily-pad'].includes(type)){
    ground();
    if(type==='fallen-log'){
      ecoPixel(g,0x543f31,x-22,y-3,44,12);ecoPixel(g,0x8a6443,x-18,y-5,35,5);ecoPixel(g,0x3a302b,x+14,y-2,8,9);
      ecoPixel(g,seasonalPalette.light,x-10,y-4,12,2);ecoPixel(g,0x6c5039,x-15,y-1,5,2);ecoPixel(g,0x6c5039,x+5,y+2,7,2);ecoPixel(g,0x3a302b,x-19,y-3,3,4);ecoPixel(g,0x3a302b,x+18,y-1,3,4);ecoPixel(g,0x755239,x-8,y+4,6,2);ecoPixel(g,0x755239,x+2,y+4,6,2);ecoPixel(g,0xb58a5a,x-2,y-6,4,2);ecoPixel(g,0x49372e,x+22,y+1,4,4);ecoPixel(g,0x49372e,x-24,y+1,4,4);return true;
    }
    if(type==='mossy-stone'){
      ecoPixel(g,0x626b60,x-18,y-9,36,18);ecoPixel(g,0x9ba58b,x-12,y-9,24,8);ecoPixel(g,seasonalPalette.base,x-13,y-12,23,5);
      ecoPixel(g,seasonalPalette.light,x-8,y-12,8,2);
      // Add chipped facets, a darker lower plane and moss seams so the rock
      // reads as a layered stone prop rather than a flat rounded mound.
      ecoPixel(g,0x454f4b,x-16,y-2,12,7);ecoPixel(g,0x737d70,x+5,y-4,10,8);
      ecoPixel(g,0x4c6250,x-12,y-13,7,3);ecoPixel(g,0x8eaa73,x+3,y-13,9,3);
      ecoPixel(g,0xc0c5a8,x-3,y-8,5,3);ecoPixel(g,0x59645b,x+12,y+3,5,3);
      ecoPixel(g,seasonalPalette.accent,x-15,y-8,4,2);ecoPixel(g,seasonalPalette.base,x+9,y-10,5,2);
      return true;
    }
    if(type==='lily-pad'){
      ecoOval(g,0x367d75,x,y,34,15,.95);ecoPixel(g,0x9cc58a,x-4,y-5,10,2);ecoPixel(g,0xd4e6b0,x+7,y-2,8,2);
      ecoPixel(g,0xe6b9c5,x-2,y-11,4,4);ecoPixel(g,0xf5e6b7,x+2,y-13,4,4);return true;
    }
    if(type==='mushroom-cluster'){
      for(let i=0;i<3;i++){const dx=-12+i*12,dy=(i%2)*3;ecoPixel(g,0xe9d7b5,x+dx,y+dy-8,7,8);ecoPixel(g,0x986b62,x+dx-3,y+dy-12,13,5);ecoPixel(g,0xf0b7a7,x+dx,y+dy-12,4,2);}return true;
    }
    if(type==='berry-bush'){
      ecoOval(g,seasonalPalette.shade,x,y-3,38,24);ecoOval(g,seasonalPalette.base,x-3,y-7,30,19);
      for(let i=0;i<7;i++){const bx=x-14+(i*13)%29,by=y-12+(i*7)%14;ecoPixel(g,0xb95c72,bx,by,5,5);ecoPixel(g,0xf0b7b5,bx,by,2,2);}return true;
    }
    if(type==='shrub'){
      const spread=hash%4, crownWidth=24+spread*4, crownHeight=15+(spread%3)*2;ecoOval(g,seasonalPalette.shade,x,y-2,42,25);ecoOval(g,seasonalPalette.base,x-8+spread*4,y-7,crownWidth,crownHeight);ecoOval(g,seasonalPalette.light,x-13+spread*5,y-11,13+(spread%2)*4,6,.7);ecoPixel(g,seasonalPalette.accent,x-16+(hash%17),y-5,3,3,.9);ecoPixel(g,seasonalPalette.light,x+5-(hash%13),y-9,3,3,.8);ecoPixel(g,seasonalPalette.base,x-19+(spread*8),y-1,5,4);return true;
    }
    const count=type==='fern'?7:type==='reeds'||type==='cattails'?8:5;
    for(let i=0;i<count;i++){
      const dx=-15+i*5,lean=((hash>>(i%16))&1)?5:-4;
      const h=type==='fern'?12+(i%3)*4:type==='reeds'||type==='cattails'?22+(i%3)*5:10+(i%3)*3;
      ecoPixel(g,seasonalPalette.shade,x+dx,y-h/2,3,h);
      ecoPixel(g,seasonalPalette.base,x+dx+lean,y-h,4,Math.max(7,h-3));
      ecoPixel(g,seasonalPalette.light,x+dx+lean,y-h,3,3,.9);
      if(type==='cattails'||type==='reeds')ecoPixel(g,0x89664b,x+dx+lean-1,y-h-4,5,7);
    }
    if(type==='wildflower-island'||type==='flower-bed')for(let i=0;i<5;i++){
      const bx=x-14+i*7,by=y-12-(i%2)*5;ecoPixel(g,seasonalPalette.accent,bx,by,5,5);ecoPixel(g,0xffedbd,bx+2,by+2,2,2);
    }
    if(type==='clover-patch')for(let i=0;i<4;i++){ecoOval(g,seasonalPalette.light,x-12+i*8,y-4,8,6);ecoOval(g,seasonalPalette.base,x-8+i*8,y-7,8,6);}
    return true;
  }
  if(['flower-arch','festival-bunting','pumpkin-crate','harvest-crate','snowman','star-map-table','star-lantern','astral-orrery'].includes(type)){
    ground();
    if(type==='flower-arch'){
      ecoPixel(g,0x70513b,x-22,y-1,7,23);ecoPixel(g,0x70513b,x+15,y-1,7,23);
      ecoPixel(g,seasonalPalette.shade,x-22,y-24,44,8);ecoPixel(g,seasonalPalette.base,x-18,y-27,36,6);
      for(let i=0;i<7;i++)ecoPixel(g,[0xe9a8b6,0xf2d58e,0xb6c987][i%3]!,x-18+i*6,y-30-(i%2)*3,5,5);
      return true;
    }
    if(type==='festival-bunting'){
      ecoPixel(g,0x765a47,x-23,y-22,3,28);ecoPixel(g,0x765a47,x+20,y-22,3,28);
      for(let i=0;i<6;i++){ecoPixel(g,[0xd98e9d,0xe7c77e,0x8ab9a0][i%3]!,x-19+i*8,y-20+(i%2)*3,7,9);}
      return true;
    }
    if(type==='pumpkin-crate'||type==='harvest-crate'){
      ecoPixel(g,0x704a35,x-20,y-12,40,24);ecoPixel(g,0xa87849,x-17,y-9,34,18);
      for(let i=0;i<3;i++){ecoOval(g,type==='pumpkin-crate'?0xd98542:0xb98a50,x-10+i*10,y-6,12,12);ecoPixel(g,0x547445,x-11+i*10,y-13,4,5);}
      ecoPixel(g,0x543c31,x-20,y+8,40,3);return true;
    }
    if(type==='snowman'){
      ecoOval(g,0xdce9e7,x,y+1,25,19);ecoOval(g,0xf4f5e9,x,y-13,17,16);ecoPixel(g,0x4b4140,x-8,y-25,16,4);
      ecoPixel(g,0x4a4542,x-4,y-15,3,3);ecoPixel(g,0x4a4542,x+4,y-15,3,3);ecoPixel(g,0xe1a16c,x+6,y-11,7,3);return true;
    }
    if(type==='star-map-table'||type==='astral-orrery'){
      ecoPixel(g,0x674b3b,x-20,y-1,40,6);ecoPixel(g,0x9b7959,x-17,y-7,34,8);
      ecoPixel(g,0x3d4c67,x-14,y-12,28,5);
      for(let i=0;i<5;i++)ecoPixel(g,0xf4dfa0,x-11+i*5,y-12+(i%2)*2,2,2);
      ecoPixel(g,0x9b7bff,x-2,y-18,4,6);ecoPixel(g,0x55c8e8,x+6,y-16,3,3);return true;
    }
    ecoPixel(g,0x574a66,x-10,y-18,20,27);ecoPixel(g,0xb49adf,x-7,y-15,14,21);
    ecoPixel(g,0xffe4a3,x-3,y-12,6,13);ecoPixel(g,0xf9d58d,x-14,y-22,28,4);return true;
  }

  if(['songbird','butterfly','rabbit','squirrel','pond-fish','bird-nest','firefly-cluster'].includes(type)){
    if(type==='songbird'){
      ecoOval(g,0x293b37,x+1,y+5,22,7,.35);
      ecoPixel(g,0x6b9a82,x-8,y-8,16,11);ecoPixel(g,0x9dc99a,x-5,y-11,10,8);
      ecoPixel(g,0x4a6558,x-12,y-4,8,5);ecoPixel(g,0xd9b36b,x+7,y-6,7,3);
      ecoPixel(g,0x2b3432,x+1,y-8,2,2);ecoPixel(g,0xb97862,x-2,y+2,2,5);ecoPixel(g,0xd2e2ae,x-5,y-7,4,2);ecoPixel(g,0x496f63,x-10,y-1,4,3);ecoPixel(g,0x83ad91,x+2,y-2,4,2);ecoPixel(g,0x3c554d,x+8,y-3,4,2);ecoPixel(g,0xd8b879,x+12,y-5,3,2);return true;
    }
    if(type==='butterfly'){
      ecoPixel(g,0x59465a,x-2,y-9,4,18);
      ecoPixel(g,0xe7a4b4,x-15,y-11,13,12);ecoPixel(g,0xf0d08a,x+2,y-11,13,12);
      ecoPixel(g,0x9b7bff,x-13,y+1,11,8);ecoPixel(g,0x65bfd0,x+2,y+1,11,8);
      ecoPixel(g,0xffedbd,x-10,y-7,3,3);ecoPixel(g,0xffedbd,x+7,y-7,3,3);ecoPixel(g,0x9b7bff,x-12,y-4,4,3);ecoPixel(g,0x65bfd0,x+8,y-4,4,3);ecoPixel(g,0xe7a4b4,x-10,y+5,4,2);ecoPixel(g,0xf0d08a,x+6,y+5,4,2);ecoPixel(g,0xffedbd,x-1,y-1,2,2);ecoPixel(g,0x59465a,x-4,y-13,2,4);ecoPixel(g,0x59465a,x+3,y-13,2,4);return true;
    }
    if(type==='rabbit'){
      ecoOval(g,shadow,x+2,y+8,30,8,.3);ecoPixel(g,0xe4d6c2,x-11,y-2,23,14);
      ecoPixel(g,0xf0e5d5,x-7,y-9,15,12);ecoPixel(g,0xe4d6c2,x-7,y-23,5,16);
      ecoPixel(g,0xe4d6c2,x+3,y-22,5,15);ecoPixel(g,0xf0b8b5,x-6,y-20,2,8);
      ecoPixel(g,0xf0b8b5,x+4,y-19,2,7);ecoPixel(g,0x423c3a,x+4,y-7,2,2);
      ecoPixel(g,0xf8eee0,x+10,y+1,6,6);ecoPixel(g,0xcbbca8,x-14,y+3,5,3);ecoPixel(g,0xe4d6c2,x+7,y-2,4,3);ecoPixel(g,0xf8eee0,x-3,y+5,5,2);ecoPixel(g,0x423c3a,x+7,y-6,2,2);return true;
    }
    if(type==='squirrel'){
      ecoOval(g,shadow,x+2,y+8,29,8,.3);ecoPixel(g,0x9a6848,x-10,y-3,20,14);
      ecoPixel(g,0xb77c52,x-5,y-12,13,12);ecoPixel(g,0x9a6848,x-7,y-17,5,7);
      ecoPixel(g,0x9a6848,x+3,y-17,5,7);ecoPixel(g,0x6c493b,x+5,y-8,2,2);
      ecoOval(g,0xb77c52,x+13,y-4,15,17);ecoPixel(g,0xd49a6a,x+10,y-9,8,6);ecoPixel(g,0x6d493b,x+16,y-8,4,3);ecoPixel(g,0xead0a5,x-2,y-1,5,3);ecoPixel(g,0xead0a5,x+4,y+3,5,3);ecoPixel(g,0x6d493b,x-9,y+7,5,3);ecoPixel(g,0xb77c52,x+11,y+7,5,3);return true;
    }
    if(type==='pond-fish'){
      ecoOval(g,0x28677b,x,y+3,38,13,.5);ecoPixel(g,0x5eafae,x-13,y-2,25,10);
      ecoPixel(g,0x9ed8c8,x-9,y-4,15,4);ecoPixel(g,0x3d7e89,x+10,y-2,10,10);
      ecoPixel(g,0xffe7bd,x-8,y-1,3,3);ecoPixel(g,0x344448,x-7,y,2,2);ecoPixel(g,0x8ac9bc,x-3,y-5,6,2);ecoPixel(g,0x3d7e89,x-17,y-1,4,3);ecoPixel(g,0x3d7e89,x+15,y-1,4,3);ecoPixel(g,0xb8e0d0,x+2,y-3,4,2);return true;
    }
    if(type==='bird-nest'){
      ecoOval(g,0x554032,x,y+2,32,13);ecoOval(g,0xa47a4d,x,y-1,27,10);
      for(let i=0;i<5;i++)ecoPixel(g,0x6f4c36,x-13+i*6,y-5+(i%2)*3,8,3);
      ecoPixel(g,0xf0d8a0,x-5,y-8,10,5);ecoPixel(g,0xc78e62,x-2,y-12,5,5);return true;
    }
    for(let i=0;i<7;i++){
      const dx=(i%3)*8-8,dy=Math.floor(i/3)*6-6;
      ecoPixel(g,0xf7df91,x+dx,y+dy,4,4,.3+(i%2)*.12);
      ecoPixel(g,0xfff2bc,x+dx,y+dy,2,2,.7);
    }
    return true;
  }
  return false;
}