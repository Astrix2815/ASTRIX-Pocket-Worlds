import { describe, expect, it } from 'vitest';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import { createMultiverseLobbyWorld, NEXUS_CITY_FIXTURES } from './multiverse-lobby';
import { getNexusCityDistrict } from './nexus-city-block-plan';
import { getNexusCityLandscapeFixtures } from './nexus-city-landscape';

describe('Nexus City greenway planting',()=>{
  it('places deterministic low planting in all six districts without covering paths or footprints',()=>{
    const world=createMultiverseLobbyWorld(),grid=createAvatarWalkabilityGrid(world);
    const fixtures=getNexusCityLandscapeFixtures(world,NEXUS_CITY_FIXTURES);
    expect(fixtures).toEqual(getNexusCityLandscapeFixtures(world,NEXUS_CITY_FIXTURES));
    expect([...new Set(fixtures.map(p=>getNexusCityDistrict(p.x,p.y)))].sort()).toEqual(['commercial','community','creative','heartroot','nature','residential']);
    expect(new Set(fixtures.map(p=>p.id)).size).toBe(fixtures.length);
    const groveTrees=fixtures.filter(p=>p.id.startsWith('city-grove-')&&p.type==='tree');
    const groveBenches=fixtures.filter(p=>p.id.startsWith('city-grove-')&&p.type==='bench');
    expect(groveTrees.length).toBeGreaterThanOrEqual(24);
    expect(groveTrees.length).toBeLessThanOrEqual(75);
    expect(groveBenches.length).toBeGreaterThanOrEqual(10);
    expect(groveBenches.length).toBeLessThanOrEqual(25);
    expect(fixtures.filter(p=>p.id.startsWith('city-greenway-')).length).toBeGreaterThanOrEqual(45);
    const infill=fixtures.filter(p=>p.id.startsWith('city-district-detail-'));
    expect(infill.length).toBeGreaterThanOrEqual(60);
    expect(infill.length).toBeLessThanOrEqual(105);
    expect([...new Set(infill.map(p=>getNexusCityDistrict(p.x,p.y)))].sort()).toEqual(['commercial','community','creative','heartroot','nature','residential']);
    expect([...new Set(groveTrees.map(p=>getNexusCityDistrict(p.x,p.y)))].sort()).toEqual(['commercial','community','creative','heartroot','nature','residential']);
    for (const p of fixtures) {
      expect(world.tiles[p.y]?.[p.x]).toBe('grass');
      expect(isAvatarCellWalkableInGrid(grid,p)).toBe(true);
      const microDetail=p.id.startsWith('city-district-detail-');
      expect(NEXUS_CITY_FIXTURES.some(q=>q.x===p.x&&q.y===p.y)).toBe(false);
      if(microDetail){
        expect(world.decorations.some(q=>
          (q.type==='npc'||q.type==='house'||q.type==='portal')&&
          Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<2
        )).toBe(false);
      }else{
        expect(NEXUS_CITY_FIXTURES.some(q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<2)).toBe(false);
        expect(world.decorations.some(q=>
          (q.type==='npc'||q.type==='house'||q.type==='portal')&&
          Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<2
        )).toBe(false);
      }
    }
  });
});
