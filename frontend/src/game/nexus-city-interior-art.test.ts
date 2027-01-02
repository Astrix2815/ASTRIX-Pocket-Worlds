import {describe,expect,it} from 'vitest';
import {
  NEXUS_CITY_INTERIOR_ART_SPECS,
  getNexusCityInteriorArtCoverage,
  getNexusCityInteriorArtKey,
  getNexusCityInteriorArtSpec,
  getNexusCityInteriorAmbientProps,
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

  it('adds four secondary room details without covering interaction stations or the exit',()=>{
    for(const spec of NEXUS_CITY_INTERIOR_ART_SPECS){
      const layout=getNexusInteriorLayout(spec.buildingId)!;
      const props=getNexusCityInteriorAmbientProps(spec.buildingId);
      expect(props.length,spec.buildingId+' should feel lived in').toBeGreaterThanOrEqual(4);
      expect(new Set(props.map(item=>item.x+','+item.y)).size).toBe(props.length);
      for(const prop of props){
        expect(prop.x).toBeGreaterThan(8);expect(prop.x).toBeLessThan(248);
        expect(prop.y).toBeGreaterThan(70);expect(prop.y).toBeLessThan(174);
        for(const interaction of layout.interactions){
          expect(Math.hypot(prop.x-interaction.position.x,prop.y-interaction.position.y)).toBeGreaterThanOrEqual(38);
        }
        expect(Math.hypot(prop.x-layout.exit.x,prop.y-layout.exit.y)).toBeGreaterThanOrEqual(38);
      }
    }
    expect(getNexusCityInteriorAmbientProps('unknown-building')).toEqual([]);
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

  it('maps all stable room interaction IDs to their intended bespoke prop families',()=>{
    const expected:Record<string,string>={
      'bed':'bed','blueprint':'reading-desk','boat':'boat','bookshelf':'archive-shelf',
      'catalogue':'catalogue','clock-face':'clock-face','counter':'shop-counter',
      'craft-table':'craft-table','dining':'dining-table','display':'display-case',
      'dough-table':'dough-table','drying-rack':'herb-rack','exhibit-a':'gallery-exhibit',
      'exhibit-b':'gallery-exhibit','front-desk':'front-desk','gear-wall':'gear-wall',
      'guestbook':'guestbook','guild-board':'guild-board','hearth':'hearth',
      'herbal-shelf':'herbal-shelf','herbs':'herb-rack','keepsake':'keepsake',
      'ledger':'shop-ledger','mortar':'mortar','orrery':'orrery','oven':'oven',
      'parts':'parts-cabinet','pendulum':'pendulum','potting':'potting-bench',
      'reading-desk':'reading-desk','rope-rack':'rope-rack','seed-box':'seed-box',
      'entry-console':'entry-console','staircase':'staircase','reading-nook':'reading-nook',
      'arcade-cabinet':'arcade-cabinet','arcade-scoreboard':'arcade-scoreboard','ticket-counter':'ticket-counter',
      'seedling':'seedling-bed','shelf':'supply-shelf','star-chart':'star-chart',
      'sunroom':'sunroom-window','table':'home-tea-table','telescope':'telescope',
      'tide-chart':'tide-chart','watering':'watering-can','workbench':'workbench'
    };
    const layoutIds=[...new Set(NEXUS_CITY_INTERIOR_ART_SPECS.flatMap(spec=>
      getNexusInteriorLayout(spec.buildingId)?.interactions.map(item=>item.id)??[]
    ))].sort();
    expect(layoutIds).toEqual(Object.keys(expected).sort());
    for(const [id,family] of Object.entries(expected)){
      expect(getNexusInteriorArtPropFamily(id),id).toBe(family);
      expect(getNexusInteriorArtPropFamily(id.toUpperCase()),id+' is case-insensitive').toBe(family);
    }
    expect(Object.keys(expected)).toHaveLength(47);
    expect(getNexusInteriorArtPropFamily('market-shopfront-row-09-arcade-cabinet')).toBe('arcade-cabinet');
    expect(getNexusInteriorArtPropFamily('market-shopfront-row-09-arcade-scoreboard')).toBe('arcade-scoreboard');
    expect(getNexusInteriorArtPropFamily('market-shopfront-row-09-ticket-counter')).toBe('ticket-counter');
    expect(getNexusInteriorArtPropFamily('generic-table')).toBeUndefined();
  });

  it('does not invent art for an unknown building ID',()=>{
    expect(getNexusCityInteriorArtKey('unknown-building')).toBeUndefined();
    expect(getNexusCityInteriorArtSpec('unknown-building')).toBeUndefined();
  });
});
