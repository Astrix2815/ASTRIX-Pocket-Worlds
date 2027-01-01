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
    // A city-wide density contract catches future regressions where one or
    // more districts quietly become empty after road/building edits.
    expect(fixtures.length).toBeGreaterThanOrEqual(150);
    const fixtureCoordinates=fixtures.map(p=>p.x+','+p.y);
    expect(new Set(fixtureCoordinates).size).toBe(fixtureCoordinates.length);
    for(const district of ['residential','commercial','creative','nature','community','heartroot'] as const){
      expect(fixtures.filter(p=>getNexusCityDistrict(p.x,p.y)===district).length,district+' total public-space fixtures').toBeGreaterThanOrEqual(12);
    }
    const groveTrees=fixtures.filter(p=>p.id.startsWith('city-grove-')&&p.type==='tree');
    const groveBenches=fixtures.filter(p=>p.id.startsWith('city-grove-')&&p.type==='bench');
    expect(groveTrees.length).toBeGreaterThanOrEqual(24);
    expect(groveBenches.length).toBeGreaterThanOrEqual(10);
    expect(fixtures.filter(p=>p.id.startsWith('city-greenway-')).length).toBeGreaterThanOrEqual(45);
    const streetscape=fixtures.filter(p=>p.id.startsWith('city-streetscape-'));
    expect(streetscape.length).toBeGreaterThanOrEqual(12);
    for(const district of ['residential','commercial','creative','nature','community','heartroot'] as const){
      expect(streetscape.some(p=>getNexusCityDistrict(p.x,p.y)===district),district+' authored streetscape').toBe(true);
    }
    expect(new Set(streetscape.map(p=>p.type)).size).toBeGreaterThanOrEqual(5);
    const landmarkKits=fixtures.filter(p=>p.id.startsWith('city-landmark-kit-'));
    expect(landmarkKits.length).toBeGreaterThanOrEqual(36);
    for(const district of ['residential','commercial','creative','nature','community','heartroot'] as const){
      expect(landmarkKits.filter(p=>getNexusCityDistrict(p.x,p.y)===district).length,district+' landmark kit').toBeGreaterThanOrEqual(6);
    }
    const pocketGardens=fixtures.filter(p=>p.id.startsWith('city-pocket-garden-'));
    expect(pocketGardens.length).toBeGreaterThanOrEqual(24);
    for(const district of ['residential','commercial','creative','nature','community','heartroot'] as const){
      expect(pocketGardens.filter(p=>getNexusCityDistrict(p.x,p.y)===district).length,district+' pocket-garden coverage').toBeGreaterThanOrEqual(4);
    }
    expect([...new Set(groveTrees.map(p=>getNexusCityDistrict(p.x,p.y)))].sort()).toEqual(['commercial','community','creative','heartroot','nature','residential']);
    for (const p of fixtures) {
      expect(world.tiles[p.y]?.[p.x]).toBe('grass');
      expect(isAvatarCellWalkableInGrid(grid,p)).toBe(true);
      expect(NEXUS_CITY_FIXTURES.some(q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<2)).toBe(false);
    }
  });
});
