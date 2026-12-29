import {describe,expect,it} from 'vitest';
import {
  NEXUS_CITY_INTERIOR_ART_SPECS,
  getNexusCityInteriorArtCoverage,
  getNexusCityInteriorArtKey,
  getNexusCityInteriorArtSpec,
  getNexusInteriorArtPropFamily
} from './nexus-city-interior-art';
import {getNexusInteriorLayout} from './nexus-city-interiors';

describe('Nexus City bespoke pixel-art interiors',()=>{
  it('assigns twenty unique art identities to the twenty stable buildings',()=>{
    const ids=NEXUS_CITY_INTERIOR_ART_SPECS.map(spec=>spec.buildingId);
    const keys=ids.map(id=>getNexusCityInteriorArtKey(id));
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
    expect(keys.every(Boolean)).toBe(true);
    expect(new Set(keys).size).toBe(20);
    expect(getNexusCityInteriorArtCoverage()).toEqual({
      buildings:20,uniqueRoomPlates:20,unassigned:0
    });
  });

  it('matches each room to its own walkable layout and three interaction props',()=>{
    for(const spec of NEXUS_CITY_INTERIOR_ART_SPECS){
      const layout=getNexusInteriorLayout(spec.buildingId);
      expect(layout, spec.buildingId+' should have a room layout').toBeDefined();
      expect(layout?.interactions).toHaveLength(3);
      expect(getNexusCityInteriorArtSpec(spec.buildingId)).toEqual(spec);
      expect(getNexusCityInteriorArtKey(spec.buildingId)).toBe(
        'nexus-city-interior-'+spec.buildingId
      );
    }
  });

  it('uses a restrained warm/cool pixel palette and varied room motifs',()=>{
    const color=/^#[0-9a-f]{6}$/i;
    for(const spec of NEXUS_CITY_INTERIOR_ART_SPECS){
      for(const key of ['wall','wallShade','floor','floorAlt','floorLine','accent','accentDark','rug'] as const){
        expect(spec[key],spec.buildingId+' '+key).toMatch(color);
      }
    }
    expect(new Set(NEXUS_CITY_INTERIOR_ART_SPECS.map(spec=>spec.motif)).size).toBeGreaterThanOrEqual(12);
    expect(new Set(NEXUS_CITY_INTERIOR_ART_SPECS.map(spec=>spec.pattern)).size).toBe(4);
  });

  it('gives each formerly generic interaction a bespoke pixel-art prop family',()=>{
    const expected:Record<string,string>={
      'seed-box':'seed-box',
      'watering':'watering-can',
      'drying-rack':'herb-rack',
      'herbs':'herb-rack',
      'star-chart':'star-chart',
      'tide-chart':'tide-chart',
      'reading-desk':'reading-desk',
      'blueprint':'reading-desk',
      'dough-table':'dough-table',
      'mortar':'mortar',
      'keepsake':'keepsake'
    };
    for(const [id,family] of Object.entries(expected)){
      expect(getNexusInteriorArtPropFamily(id),id).toBe(family);
      expect(getNexusInteriorArtPropFamily(id.toUpperCase()),id+' is case-insensitive').toBe(family);
    }
    expect(getNexusInteriorArtPropFamily('generic-table')).toBeUndefined();
  });

  it('does not invent art for an unknown building ID',()=>{
    expect(getNexusCityInteriorArtKey('unknown-building')).toBeUndefined();
    expect(getNexusCityInteriorArtSpec('unknown-building')).toBeUndefined();
  });
});
