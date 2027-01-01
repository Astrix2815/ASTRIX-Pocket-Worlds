import { describe,expect,it } from 'vitest';
import type { CityFixtureType } from './world-art';
import { getNexusCityFixtureDisplayScale,NEXUS_CITY_FIXTURE_DISPLAY_SCALES } from './nexus-city-fixture-scale';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

const CITY_FIXTURE_TYPES:readonly CityFixtureType[]=[
  'lamp','bench','fountain','market-stall','planter','bridge','sign','shrub','flower-bed','rock',
  'reeds','banner','fence','waterfall','tree','astral-crystal','star-lantern','astral-orrery',
  'cafe-table','notice-board','flower-cart','fern','mushroom-cluster','flower-arch','festival-bunting',
  'pumpkin-crate','snowman','star-map-table','harvest-crate','herb-patch','wildflower-island',
  'cattails','fallen-log','mossy-stone','clover-patch','lily-pad','berry-bush','world-tree',
  'residential-house','songbird','butterfly','rabbit','squirrel','pond-fish','bird-nest','firefly-cluster'
];

describe('Nexus City fixture visual scale contract',()=>{
  it('assigns an explicit positive scale to every authored fixture type',()=>{
    expect(Object.keys(NEXUS_CITY_FIXTURE_DISPLAY_SCALES).sort()).toEqual([...CITY_FIXTURE_TYPES].sort());
    for(const type of CITY_FIXTURE_TYPES){
      expect(Number.isFinite(getNexusCityFixtureDisplayScale(type))&&getNexusCityFixtureDisplayScale(type)>0,type).toBe(true);
    }
  });
  it('keeps building, landmark, tree and fixture size classes within one readable contract',()=>{
    expect(getNexusCityFixtureDisplayScale('residential-house')).toBe(NEXUS_CITY_VISUAL_SCALE.buildingFit);
    expect(getNexusCityFixtureDisplayScale('world-tree')).toBe(NEXUS_CITY_VISUAL_SCALE.heartroot);
    expect(getNexusCityFixtureDisplayScale('tree')).toBe(NEXUS_CITY_VISUAL_SCALE.tree);
    expect(getNexusCityFixtureDisplayScale('bridge')).toBe(NEXUS_CITY_VISUAL_SCALE.fixtureLarge);
    expect(getNexusCityFixtureDisplayScale('flower-bed')).toBe(NEXUS_CITY_VISUAL_SCALE.fixtureSmall);
  });
});
