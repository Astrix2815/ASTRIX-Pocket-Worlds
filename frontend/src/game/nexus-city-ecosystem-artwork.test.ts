import {describe,expect,it} from 'vitest';
import {drawNexusEcosystemFixture,NEXUS_CITY_ARTWORK_FAMILIES,NEXUS_CITY_DISTRICT_ACCENTS,getNexusCityDistrictAccent} from './nexus-city-ecosystem-artwork';
import {ASTRIX_PIXEL_PALETTE} from './pixel-art-palette';

describe('Nexus City ecosystem pixel-art cohesion',()=>{
  it('covers all six named districts and the four seasonal festival families',()=>{
    expect(NEXUS_CITY_ARTWORK_FAMILIES.districts).toEqual([
      'meadow-homes','market-street','central-atrium','riverside','observatory-hill','whispering-woods'
    ]);
    expect(NEXUS_CITY_ARTWORK_FAMILIES.festival).toEqual(['bloomlight','starfall','harvest','snowglow']);
  });
  it('assigns six distinct regional accent signatures from the shared palette',()=>{
    expect(Object.keys(NEXUS_CITY_DISTRICT_ACCENTS)).toEqual(NEXUS_CITY_ARTWORK_FAMILIES.districts);
    const accents=Object.values(NEXUS_CITY_DISTRICT_ACCENTS);
    expect(new Set(accents).size).toBe(6);
    for(const accent of accents)expect(ASTRIX_PIXEL_PALETTE).toContain(accent);
    expect(getNexusCityDistrictAccent('meadow-planter-west')).toBe(NEXUS_CITY_DISTRICT_ACCENTS['meadow-homes']);
    expect(getNexusCityDistrictAccent('market-flower-cart')).toBe(NEXUS_CITY_DISTRICT_ACCENTS['market-street']);
    expect(getNexusCityDistrictAccent('atrium-bench-north')).toBe(NEXUS_CITY_DISTRICT_ACCENTS['central-atrium']);
    expect(getNexusCityDistrictAccent('river-willow-bank')).toBe(NEXUS_CITY_DISTRICT_ACCENTS.riverside);
    expect(getNexusCityDistrictAccent('observatory-star-lantern')).toBe(NEXUS_CITY_DISTRICT_ACCENTS['observatory-hill']);
    expect(getNexusCityDistrictAccent('woods-mushroom-cluster')).toBe(NEXUS_CITY_DISTRICT_ACCENTS['whispering-woods']);
  });
  it('quantizes every tested botanical and festival fixture to the shared 32-colour palette',()=>{
    const types=['fern','herb-patch','wildflower-island','cattails','fallen-log','mossy-stone',
      'clover-patch','lily-pad','berry-bush','shrub','mushroom-cluster','flower-arch',
      'festival-bunting','pumpkin-crate','snowman','star-map-table','star-lantern','astral-orrery',
      'songbird','butterfly','rabbit','squirrel','pond-fish','bird-nest','firefly-cluster'];
    for(const type of types)for(const season of ['spring','summer','autumn','winter'] as const){
      const colours:number[]=[];
      const graphics={
        fillStyle:(colour:number)=>colours.push(colour),
        fillRect:()=>undefined
      } as unknown as import('phaser').GameObjects.Graphics;
      expect(drawNexusEcosystemFixture(graphics,type,128,128,type+':'+season,season),type+' '+season).toBe(true);
      expect(colours.length,type+' '+season+' draw calls').toBeGreaterThan(0);
      for(const colour of colours)expect(ASTRIX_PIXEL_PALETTE,type+' '+season+' palette colour '+colour).toContain(colour);
    }
  });
  it('keeps seasonal botanical output deterministic for the same identity and season',()=>{
    const render=()=>{
      const calls:Array<[number,number,number,number,number]>=[];
      let colour=0;
      const graphics={
        fillStyle:(next:number)=>{colour=next;},
        fillRect:(x:number,y:number,w:number,h:number)=>calls.push([colour,x,y,w,h])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawNexusEcosystemFixture(graphics,'wildflower-island',128,128,'meadow-flower-01','spring');
      return calls;
    };
    expect(render()).toEqual(render());
  });
});
