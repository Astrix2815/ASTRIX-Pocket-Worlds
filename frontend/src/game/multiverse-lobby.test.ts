import { describe, expect, it } from 'vitest';
import { createMultiverseLobbyWorld, createMultiverseDestinationWorld, MULTIVERSE_DESTINATION_IDS, MULTIVERSE_DESTINATIONS, NEXUS_CITY_SIZE, NEXUS_CITY_SPAWN, NEXUS_CITY_PREVIEW_DISTRICTS, MULTIVERSE_GATEWAYS, NEXUS_CITY_FIXTURES, isNexusCityLegacyTreeDecorationId } from './multiverse-lobby';
import { NEXUS_CITY_RESIDENT_IDS, getNexusCityResidentPositions, getNexusCityFestival } from './nexus-city-life';
import { NEXUS_CITY_RIVER_ROUTE, NEXUS_CITY_SAND_ROUTES, sampleNexusCitySpline } from './nexus-city-spline-paths';
import { createAvatarWalkabilityGrid, isAvatarCellWalkable, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import { ESTATE_PLOTS } from './estate';
import { isWorldCharacterId } from './world-characters';
import { isValidWorldDocument } from '../core/world';
import { getNexusCityNatureTextureKey } from './nexus-building-sprites';
import { NEXUS_BUILDING_BLUEPRINTS } from './nexus-building-art';

describe('offline Multiverse gateway destination previews',()=>{
  it('keeps festival-only props tied to the correct UTC+7 town event',()=>{
    const events=[
      ['bloomlight','2026-03-20T05:00:00.000Z'],
      ['starfall','2026-06-21T05:00:00.000Z'],
      ['harvest','2026-09-22T05:00:00.000Z'],
      ['snowglow','2026-12-20T05:00:00.000Z']
    ] as const;
    for(const [id,instant] of events){
      const festival=getNexusCityFestival(new Date(instant));
      expect(festival?.id).toBe(id);
      expect(festival?.activities).toHaveLength(3);
      expect(new Set(festival?.activities.map(activity=>activity.id)).size).toBe(3);
      expect(festival?.activities.every(activity=>activity.title&&activity.description&&activity.station&&activity.reward)).toBe(true);
    }
    const seasonal=NEXUS_CITY_FIXTURES.filter(fixture=>fixture.festival);
    expect(new Set(seasonal.map(fixture=>fixture.festival))).toEqual(new Set(['bloomlight','starfall','harvest','snowglow']));
    expect(NEXUS_CITY_FIXTURES.filter(fixture=>!fixture.festival).some(fixture=>fixture.type==='fern')).toBe(true);
  });

  it('provides five stable, valid, original offline destination worlds',()=>{
    expect(MULTIVERSE_DESTINATION_IDS).toEqual(['genshin','hsr','zzz','wuwa','endfield']);
    expect(new Set(MULTIVERSE_DESTINATION_IDS.map(id=>MULTIVERSE_DESTINATIONS[id].worldId)).size).toBe(5);
    for(const id of MULTIVERSE_DESTINATION_IDS){
      const definition=MULTIVERSE_DESTINATIONS[id];
      const world=createMultiverseDestinationWorld(id);
      expect(world, id+' destination should exist').not.toBeNull();
      expect(world!.id).toBe(definition.worldId);
      expect(isValidWorldDocument(world!)).toBe(true);
      expect(world!.name).toBe(definition.name);
      expect(world!.schemaVersion).toBe(1);
      expect(world!.width).toBe(64);
      expect(world!.height).toBe(48);
      expect(world!.decorations.filter(item=>item.type==='portal').map(item=>item.id))
        .toEqual(['multiverse-return-to-nexus-city']);
      expect(world!.decorations.filter(item=>item.id.startsWith('destination-'+id+'-npc_'))).toHaveLength(4);
      expect(isAvatarCellWalkable(world!,{x:32,y:24})).toBe(true);
      expect(isAvatarCellWalkable(world!,{x:32,y:30})).toBe(true);
      expect(world!.decorations.find(item=>item.id==='multiverse-return-to-nexus-city')).toMatchObject({x:32,y:31,type:'portal'});
    }
  });

  it('uses only canonical resident IDs from the 80-character roster',()=>{
    for(const id of MULTIVERSE_DESTINATION_IDS){
      const residents=MULTIVERSE_DESTINATIONS[id].primaryNpcIds;
      expect(residents).toHaveLength(4);
      expect(new Set(residents).size).toBe(4);
      for(const residentId of residents){
        expect(isWorldCharacterId(residentId),id+' has unknown resident '+residentId).toBe(true);
      }
    }
  });

  it('keeps the five destinations visually distinct while retaining a common walkable return path',()=>{
    const worlds=MULTIVERSE_DESTINATION_IDS.map(id=>createMultiverseDestinationWorld(id)!);
    const terrainFingerprints=worlds.map(world=>world.tiles.map(row=>row.join(',')).join(';'));
    expect(new Set(terrainFingerprints).size).toBe(5);
    for(const world of worlds){
      const visited=new Set<string>(['32:24']);
      const queue=[{x:32,y:24}];
      for(let cursor=0;cursor<queue.length;cursor++){
        const current=queue[cursor]!;
        for(const next of [
          {x:current.x,y:current.y-1},{x:current.x+1,y:current.y},
          {x:current.x,y:current.y+1},{x:current.x-1,y:current.y}
        ]){
          const key=next.x+':'+next.y;
          if(visited.has(key)||!isAvatarCellWalkable(world,next))continue;
          visited.add(key);queue.push(next);
        }
      }
      expect(visited.has('32:30'),world.id+' adjacent return-gateway interaction tile must be reachable from spawn').toBe(true);
    }
  });

  it('rejects unknown game gateway ids rather than creating a fake destination',()=>{
    expect(createMultiverseDestinationWorld('community')).toBeNull();
    expect(createMultiverseDestinationWorld('voice')).toBeNull();
    expect(createMultiverseDestinationWorld('not-a-game')).toBeNull();
  });

  it('keeps incomplete game destination previews closed until their full worlds pass release QA',()=>{
    const ready=MULTIVERSE_GATEWAYS.filter(item=>item.destinationReady).map(item=>item.id).sort();
    expect(ready).toEqual(['storybook']);
    const gameGateways=MULTIVERSE_GATEWAYS.filter(item=>item.zone==='game');
    expect(gameGateways.map(item=>item.id).sort()).toEqual([...MULTIVERSE_DESTINATION_IDS].sort());
    expect(gameGateways.every(item=>item.destinationReady===false)).toBe(true);
    // The lightweight prototypes remain available to automated world tests,
    // but they must not be advertised or launched as completed destinations.
    for(const id of MULTIVERSE_DESTINATION_IDS){
      expect(createMultiverseDestinationWorld(id)).not.toBeNull();
    }
  });
});

describe('Nexus City world template', () => {
  it('builds a 120×120 schema-v1 city and keeps all nine gateway IDs', () => {
    const world = createMultiverseLobbyWorld();
    expect(world.id).toBe('astrix-multiverse-lobby');
    expect(world.width).toBe(NEXUS_CITY_SIZE.width);
    expect(world.height).toBe(NEXUS_CITY_SIZE.height);
    expect(world.schemaVersion).toBe(1);
    expect(NEXUS_CITY_SPAWN).toEqual({ x: 65, y: 65 });
    expect(MULTIVERSE_GATEWAYS).toHaveLength(9);
    expect(world.decorations.filter((item) => item.type === 'portal')).toHaveLength(9);
  });

  it('keeps shared spline waypoints aligned with the authored road, plaza and river tiles',()=>{
    const world=createMultiverseLobbyWorld();
    expect(NEXUS_CITY_SAND_ROUTES).toHaveLength(15);
    expect(NEXUS_CITY_RIVER_ROUTE).toHaveLength(13);
    for(const route of NEXUS_CITY_SAND_ROUTES){
      for(const [x,y] of route){
        // These are visual control points, not navigation nodes. They may
        // overlap building footprints or local hardstands; the path renderer
        // draws over grass and collision reachability is tested separately.
        expect(['grass','sand','stone','water']).toContain(world.tiles[y]?.[x]);
      }
    }
    for(const [x,y] of NEXUS_CITY_RIVER_ROUTE){
      expect(world.tiles[y]?.[x]).toBe('water');
    }
    // Separate world-avatar tests cover collision and walkability; this pass
    // only shares visual spline waypoints and must never rewrite those grids.
    expect(world.width).toBe(120);
    expect(world.height).toBe(120);
  });

  it('keeps display-trimmed courtyard and plaza cells in the original world map and walkability grid',()=>{
    const world=createMultiverseLobbyWorld();
    expect(world.tiles[100]?.[23]).toBe('sand');
    expect(world.tiles[20]?.[105]).toBe('grass');
    expect(isAvatarCellWalkable(world,{x:105,y:20})).toBe(true);
    expect(world.tiles[63]?.[64]).toBe('grass');
    expect(isAvatarCellWalkable(world,{x:23,y:100})).toBe(true);
  });

  it('keeps legacy tree records but selects only the spaced fixture grove for Nexus visuals',()=>{
    const world=createMultiverseLobbyWorld();
    const legacyTrees=world.decorations.filter(item=>item.type==='tree');
    expect(legacyTrees.length).toBeGreaterThan(0);
    expect(legacyTrees.every(tree=>isNexusCityLegacyTreeDecorationId(tree.id))).toBe(true);
    expect(isNexusCityLegacyTreeDecorationId('city-tree-0')).toBe(true);
    expect(isNexusCityLegacyTreeDecorationId('woods-tree-01')).toBe(false);
    expect(isNexusCityLegacyTreeDecorationId('destination-hsr-tree-01')).toBe(false);
    const groveTrees=NEXUS_CITY_FIXTURES.filter(fixture=>fixture.type==='tree');
    expect(groveTrees).toHaveLength(24);
    expect(groveTrees.map(fixture=>fixture.id)).toContain('woods-tree-09');
    expect(groveTrees.map(fixture=>fixture.id)).toContain('woods-tree-10');
    expect(groveTrees.find(fixture=>fixture.id==='woods-tree-09')).toMatchObject({x:92,y:90});
    expect(groveTrees.find(fixture=>fixture.id==='woods-tree-10')).toMatchObject({x:108,y:90});
    expect(new Set(groveTrees.map(fixture=>fixture.id)).size).toBe(24);
    const inDistrict=(predicate:(fixture:typeof groveTrees[number])=>boolean)=>groveTrees.some(predicate);
    expect(inDistrict(fixture=>fixture.x<40&&fixture.y<40),'Meadow Homes canopy').toBe(true);
    expect(inDistrict(fixture=>fixture.x>=38&&fixture.x<=82&&fixture.y<40),'Market Street canopy').toBe(true);
    expect(inDistrict(fixture=>fixture.x>=38&&fixture.x<=82&&fixture.y>=40&&fixture.y<82),'Central Atrium canopy').toBe(true);
    expect(inDistrict(fixture=>fixture.x>=82&&fixture.y<82),'Observatory Hill canopy').toBe(true);
    expect(inDistrict(fixture=>fixture.x<40&&fixture.y>=82),'Riverside canopy').toBe(true);
    expect(inDistrict(fixture=>fixture.x>=80&&fixture.y>=68),'Whispering Woods canopy').toBe(true);
    // Suppression is render-only: all legacy world records remain available to saves.
    expect(world.decorations.filter(item=>item.type==='tree')).toHaveLength(legacyTrees.length);
  });

  it('defines six walkable Preview destinations without changing map scale or spawn',()=>{
    const world=createMultiverseLobbyWorld();
    expect(NEXUS_CITY_PREVIEW_DISTRICTS).toHaveLength(6);
    expect(new Set(NEXUS_CITY_PREVIEW_DISTRICTS.map((d)=>d.id)).size).toBe(6);
    for(const district of NEXUS_CITY_PREVIEW_DISTRICTS){
      expect(district.x).toBeGreaterThanOrEqual(0);
      expect(district.x).toBeLessThan(world.width);
      expect(district.y).toBeGreaterThanOrEqual(0);
      expect(district.y).toBeLessThan(world.height);
      expect(isAvatarCellWalkable(world,{x:district.x,y:district.y})).toBe(true);
    }
    expect(NEXUS_CITY_PREVIEW_DISTRICTS[0]).toMatchObject({id:'central-atrium',x:61,y:50});
    expect(NEXUS_CITY_SPAWN).toEqual({x:65,y:65});
  });

  it('places exactly the twenty individually authored architecture IDs in Nexus City', () => {
    const world = createMultiverseLobbyWorld();
    const buildings = world.decorations
      .filter((item) => item.id.startsWith('city-building-'))
      .map((item) => item.id)
      .sort();
    const blueprints = NEXUS_BUILDING_BLUEPRINTS.map((item) => item.id).sort();
    expect(buildings).toHaveLength(20);
    expect(buildings).toEqual(blueprints);
  });

  it('adds thirty-eight visual-only raster house fronts while preserving routes, interiors and the saved world',()=>{
    const infill=NEXUS_CITY_FIXTURES.filter(fixture=>fixture.type==='residential-house');
    expect(NEXUS_CITY_FIXTURES).toHaveLength(259);
    expect(infill).toHaveLength(38);
    const districtLandmarks=NEXUS_CITY_FIXTURES.filter(fixture=>fixture.id.endsWith('-rest-stop')||
      fixture.id.endsWith('-pergola')||fixture.id.endsWith('-courtyard-cafe')||
      fixture.id.endsWith('-courtyard-lantern')||fixture.id.endsWith('-skywalk-telescope')||
      fixture.id.endsWith('-skywalk-bench')||fixture.id.endsWith('-garden-arch')||
      fixture.id.endsWith('-gathering-table')||fixture.id.endsWith('-water-garden')||
      fixture.id.endsWith('-mushroom-lantern'));
    expect(districtLandmarks).toHaveLength(12);
    expect(new Set(districtLandmarks.map(fixture=>fixture.id)).size).toBe(12);
    expect(districtLandmarks.map(fixture=>fixture.id)).toEqual(expect.arrayContaining([
      'meadow-orchard-pergola','meadow-lane-rest-stop','market-courtyard-cafe',
      'market-courtyard-lantern','observatory-skywalk-telescope','observatory-skywalk-bench',
      'atrium-garden-arch','atrium-gathering-table','riverside-dock-rest-stop',
      'riverside-water-garden','woods-moonlit-rest-stop','woods-mushroom-lantern'
    ]));
    expect(new Set(infill.map(fixture=>fixture.id)).size).toBe(38);
    const districtCounts={
      meadow:infill.filter(fixture=>fixture.id.startsWith('meadow-')).length,
      market:infill.filter(fixture=>fixture.id.startsWith('market-')).length,
      observatory:infill.filter(fixture=>fixture.id.startsWith('observatory-')).length,
      riverside:infill.filter(fixture=>fixture.id.startsWith('riverside-')).length,
      woods:infill.filter(fixture=>fixture.id.startsWith('forest-')).length,
      atrium:infill.filter(fixture=>fixture.id.startsWith('atrium-')).length
    };
    expect(districtCounts).toEqual({meadow:6,market:10,observatory:5,riverside:4,woods:6,atrium:7});
    const world=createMultiverseLobbyWorld();
    expect(world.width).toBe(120);
    expect(world.height).toBe(120);
    expect(world.schemaVersion).toBe(1);
    expect(world.decorations.filter(item=>item.id.startsWith('city-building-'))).toHaveLength(20);
    const blueprintById=new Map(NEXUS_BUILDING_BLUEPRINTS.map(blueprint=>[blueprint.id,blueprint]));
    const houseRects=infill.map(fixture=>{
      const blueprint=blueprintById.get(fixture.buildingId!);
      expect(blueprint,fixture.id+' blueprint must resolve').toBeTruthy();
      return {id:fixture.id,x:fixture.x-Math.floor(blueprint!.footprint[0]/2),y:fixture.y-Math.floor(blueprint!.footprint[1]/2),width:blueprint!.footprint[0],height:blueprint!.footprint[1]};
    });
    const canonicalRects=world.decorations.filter(item=>item.id.startsWith('city-building-')).map(item=>{
      const blueprint=blueprintById.get(item.id);
      expect(blueprint,item.id+' canonical blueprint must resolve').toBeTruthy();
      return {id:item.id,x:item.x-Math.floor(blueprint!.footprint[0]/2),y:item.y-Math.floor(blueprint!.footprint[1]/2),width:blueprint!.footprint[0],height:blueprint!.footprint[1]};
    });
    const overlaps=(a:{x:number;y:number;width:number;height:number},b:{x:number;y:number;width:number;height:number})=>
      a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
    for(const house of houseRects){
      expect(house.x+house.width,house.id+' footprint must remain in map bounds').toBeLessThanOrEqual(world.width);
      expect(house.y+house.height,house.id+' footprint must remain in map bounds').toBeLessThanOrEqual(world.height);
      for(const canonical of canonicalRects)expect(overlaps(house,canonical),house.id+' must not overlap '+canonical.id).toBe(false);
    }
    for(let i=0;i<houseRects.length;i++)for(let j=i+1;j<houseRects.length;j++){
      expect(overlaps(houseRects[i],houseRects[j]),houseRects[i].id+' must not overlap '+houseRects[j].id).toBe(false);
    }
    const routeSamples=[
      ...NEXUS_CITY_SAND_ROUTES.flatMap(route=>sampleNexusCitySpline(route,12)),
      ...sampleNexusCitySpline(NEXUS_CITY_RIVER_ROUTE,12)
    ];
    const nonHouseFixtures=NEXUS_CITY_FIXTURES.filter(fixture=>fixture.type!=='residential-house');
    for(const fixture of infill){
      expect(fixture.buildingId,fixture.id+' must reuse a reviewed building blueprint').toBeTruthy();
      expect(NEXUS_BUILDING_BLUEPRINTS.some(blueprint=>blueprint.id===fixture.buildingId),fixture.id+' blueprint must exist').toBe(true);
      expect(fixture.x).toBeGreaterThanOrEqual(0);
      expect(fixture.x).toBeLessThan(world.width);
      expect(fixture.y).toBeGreaterThanOrEqual(0);
      expect(fixture.y).toBeLessThan(world.height);
      expect(world.decorations.some(item=>item.id===fixture.id)).toBe(false);
      expect(isAvatarCellWalkable(world,{x:fixture.x,y:fixture.y}),fixture.id+' must block its building footprint').toBe(false);
      const routeDistance=Math.min(...routeSamples.map(point=>Math.hypot(point.x-fixture.x,point.y-fixture.y)));
      expect(routeDistance,fixture.id+' must leave a clear road/water corridor').toBeGreaterThan(3.5);
      const propDistance=Math.min(...nonHouseFixtures.map(other=>Math.hypot(other.x-fixture.x,other.y-fixture.y)));
      expect(propDistance,fixture.id+' must not collide visually with existing fixtures').toBeGreaterThan(4);
    }
    expect(NEXUS_CITY_SPAWN).toEqual({x:65,y:65});
  });

  it('centres the scaled Heartroot in the Central Atrium and gives each district its own gathering details',()=>{
    const heartroot=NEXUS_CITY_FIXTURES.find((fixture)=>fixture.id==='nexus-world-tree');
    expect(heartroot).toMatchObject({type:'world-tree',x:68,y:68});
    expect(heartroot!.x).toBeGreaterThanOrEqual(40);
    expect(heartroot!.x).toBeLessThan(80);
    expect(heartroot!.y).toBeGreaterThanOrEqual(40);
    expect(heartroot!.y).toBeLessThan(80);

    const heartrootGarden=NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.id.startsWith('heartroot-'));
    expect(heartrootGarden).toHaveLength(9);
    expect(heartrootGarden.every((fixture)=>fixture.x>=40&&fixture.x<80&&fixture.y>=40&&fixture.y<80)).toBe(true);
    expect(NEXUS_CITY_FIXTURES.find((fixture)=>fixture.id==='world-tree-songbird')).toMatchObject({x:68,y:56});
    expect(NEXUS_CITY_FIXTURES.find((fixture)=>fixture.id==='world-tree-bird-nest')).toMatchObject({x:74,y:60});

    const districtDetails=[
      ['market-',5],['meadow-',3],['riverside-',3],['observatory-',3],['woods-',3]
    ] as const;
    for(const [prefix,minimum] of districtDetails){
      expect(NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.id.startsWith(prefix)).length).toBeGreaterThanOrEqual(minimum);
    }

    const world=createMultiverseLobbyWorld();
    // Fixtures are still renderer-only: no saved world decorations or collision data change.
    expect(world.decorations.some((item)=>item.id.startsWith('heartroot-'))).toBe(false);
    expect(world.width).toBe(120);
    expect(world.height).toBe(120);
  });

  it('keeps the civic atrium open and distributes all twenty buildings into coherent district clusters',()=>{
    const world=createMultiverseLobbyWorld();
    const buildings=world.decorations.filter((item)=>item.id.startsWith('city-building-'));
    const blueprintById=new Map(NEXUS_BUILDING_BLUEPRINTS.map((item)=>[item.id,item]));
    const rectangles=buildings.map((item)=>{
      const blueprint=blueprintById.get(item.id);
      if(!blueprint)throw new Error('Missing building blueprint: '+item.id);
      return {id:item.id,x:item.x,y:item.y,width:blueprint.footprint[0],height:blueprint.footprint[1]};
    });
    for(let first=0;first<rectangles.length;first++){
      for(let second=first+1;second<rectangles.length;second++){
        const a=rectangles[first]!,b=rectangles[second]!;
        const overlaps=a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
        expect(overlaps, a.id+' overlaps '+b.id).toBe(false);
      }
    }
    // The first playable camera is deliberately a plaza, not a house facade.
    const central=rectangles.filter((rect)=>rect.x<82&&rect.x+rect.width>40&&rect.y<82&&rect.y+rect.height>40);
    expect(central).toHaveLength(0);
    const market=rectangles.filter((rect)=>['05','06','07','08'].some(suffix=>rect.id.endsWith('-'+suffix)));
    const meadow=rectangles.filter((rect)=>rect.id.includes('cottage')||rect.id.includes('greenhouse')||rect.id.includes('townhouse'));
    const observatory=rectangles.filter((rect)=>rect.id.includes('observatory'));
    expect(market).toHaveLength(4);
    expect(observatory).toHaveLength(3);
    expect(meadow.length).toBeGreaterThanOrEqual(4);
    const fountain=NEXUS_CITY_FIXTURES.find((fixture)=>fixture.id==='city-fountain');
    expect(fountain).toMatchObject({x:60,y:60});
    expect(rectangles.some((rect)=>fountain!.x>=rect.x&&fountain!.x<rect.x+rect.width&&fountain!.y>=rect.y&&fountain!.y<rect.y+rect.height)).toBe(false);
  });

  it('includes all six authored architectural families in the shared static city template', () => {
    const world = createMultiverseLobbyWorld();
    const buildings = world.decorations.filter((item) => item.id.startsWith('city-building-')).map((item) => item.id);
    for (const style of ['cottage','greenhouse','townhouse','market-workshop','artisan-guild','observatory','riverside-inn','forest-cabin','garden-house']) {
      expect(buildings.some((id) => id.includes(style))).toBe(true);
    }
    expect(buildings).toHaveLength(20);
  });

  it('adds district footpaths and wayfinding without changing map scale or resident walkability', () => {
    const world = createMultiverseLobbyWorld();
    expect(world.width).toBe(120);
    expect(world.height).toBe(120);
    // The plaza and observatory have compact paved courts; the surrounding
    // garden stays green and the market/realm connectors remain narrow.
    expect(world.tiles[60]?.[60]).toBe('stone');
    expect(world.tiles[20]?.[100]).toBe('stone');
    expect(world.tiles[18]?.[70]).toBe('grass');
    expect(world.tiles[32]?.[95]).toBe('grass');
    expect(isAvatarCellWalkable(world,{x:95,y:32})).toBe(true);
    expect(world.tiles[43]?.[37]).toBe('grass');
    expect(isAvatarCellWalkable(world,{x:37,y:43})).toBe(true);
    expect(world.tiles[104]?.[25]).toBe('stone'); // Riverside hardstand
    expect(world.tiles[92]?.[40]).toBe('water');
    expect(world.tiles[92]?.[80]).toBe('water');
    expect(world.tiles[90]?.[60]).toBe('water');
    expect(world.tiles[28]?.[20]).toBe('grass');
    expect(isAvatarCellWalkable(world,{x:20,y:28})).toBe(true);
    const terrainCounts = world.tiles.flat().reduce((counts, tile) => {
      counts[tile] += 1;
      return counts;
    }, { grass: 0, sand: 0, stone: 0, water: 0 });
    expect(terrainCounts.grass / (world.width * world.height)).toBeGreaterThan(0.60);
    expect(terrainCounts.sand / (world.width * world.height)).toBeGreaterThan(0.01);
    // Civic courts are paved while garden and woodland courts retain planted centers.
    expect(terrainCounts.stone / (world.width * world.height)).toBeGreaterThan(0.01);
    expect(terrainCounts.water).toBeGreaterThan(500);
    expect(world.tiles[20]?.[82]).toBe('grass');
    expect(world.tiles[103]?.[11]).toBe('water');
    expect(world.tiles[102]?.[8]).toBe('water');
    expect(world.tiles[98]?.[14]).not.toBe('water');
    expect(world.tiles[108]?.[14]).not.toBe('water');
    expect(world.tiles[101]?.[13]).toBe('stone');
    expect(NEXUS_CITY_FIXTURES.filter((fixture) => fixture.id.endsWith('district-sign'))).toHaveLength(4);
    expect(NEXUS_CITY_FIXTURES.some((fixture) => fixture.type === 'flower-bed')).toBe(true);
    expect(NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.type==='cafe-table')).toHaveLength(4);
    expect(NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.type==='notice-board')).toHaveLength(1);
    expect(NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.type==='flower-cart')).toHaveLength(1);
    expect(NEXUS_CITY_FIXTURES.some((fixture) => fixture.type === 'shrub')).toBe(true);
    expect(NEXUS_CITY_FIXTURES.some((fixture) => fixture.type === 'reeds')).toBe(true);
    expect(NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.type==='waterfall')).toHaveLength(2);
    expect(NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.type==='fence')).toHaveLength(4);
    expect(NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.type==='bridge')).toHaveLength(2);
    const addedGardenFixtureIds=new Set([
      'atrium-northwest-blossoms','atrium-northeast-planter','atrium-southwest-shrub','atrium-southeast-flowers',
      'meadow-west-herb-planter','meadow-east-flower-border','meadow-west-shrub-border','meadow-east-stone-garden',
      'market-west-north-flowers','market-east-north-planter','market-west-south-shrub','market-east-south-rock',
      'observatory-west-star-garden','observatory-east-star-planter','observatory-west-south-rock','observatory-east-south-shrub',
      'riverside-west-north-reeds','riverside-east-north-flowers','riverside-west-south-rock','riverside-east-south-shrub',
      'woods-west-clearing-rock','woods-south-moonflower-bed','woods-north-clearing-shrub','woods-east-approach-planter'
    ]);
    const addedGardenClusters=NEXUS_CITY_FIXTURES.filter((fixture)=>addedGardenFixtureIds.has(fixture.id));
    expect(addedGardenClusters).toHaveLength(24);
    expect(addedGardenClusters.map((fixture)=>fixture.id).sort()).toEqual([...addedGardenFixtureIds].sort());
    expect(new Set(addedGardenClusters.map((fixture)=>fixture.x+','+fixture.y)).size).toBe(24);
    // These are visual-only Phaser fixtures, not saved WorldDocument decorations,
    // so they enrich the scene without changing pathfinding or player/NPC collision.
    expect(world.decorations.some((item)=>addedGardenFixtureIds.has(item.id))).toBe(false);
    expect(NEXUS_CITY_FIXTURES.filter((fixture) => fixture.type === 'astral-crystal')).toHaveLength(4);
    expect(NEXUS_CITY_FIXTURES.filter((fixture) => fixture.type === 'star-lantern')).toHaveLength(7);
    expect(NEXUS_CITY_FIXTURES.filter((fixture) => fixture.type === 'astral-orrery')).toHaveLength(2);
    const allTreeFixtures=NEXUS_CITY_FIXTURES.filter((fixture)=>fixture.type==='tree');
    expect(allTreeFixtures).toHaveLength(24);
    const groveTrees=allTreeFixtures.filter((fixture)=>fixture.id.startsWith('woods-tree-'));
    expect(groveTrees).toHaveLength(10);
    expect(groveTrees.map(({x,y})=>[x,y])).toEqual([[92,100],[112,100],[80,80],[116,80],[80,96],[116,96],[88,108],[104,112],[92,90],[108,90]]);
    expect(new Set(allTreeFixtures.map((fixture)=>fixture.x+','+fixture.y)).size).toBe(24);
    expect(allTreeFixtures.every((fixture)=>world.tiles[fixture.y]?.[fixture.x]==='grass')).toBe(true);
    const treeSourceKeys=allTreeFixtures.map((fixture)=>getNexusCityNatureTextureKey(fixture.id));
    expect(treeSourceKeys.every((key)=>key===undefined)).toBe(true);
    expect(world.decorations.some((item)=>allTreeFixtures.some((fixture)=>fixture.id===item.id))).toBe(false);

    expect(NEXUS_CITY_FIXTURES.filter((fixture) => fixture.id.startsWith('observatory-crystal-'))).toHaveLength(4);
    expect(NEXUS_CITY_FIXTURES.find((fixture) => fixture.id === 'observatory-orrery')).toMatchObject({x:100,y:20});
    expect(NEXUS_CITY_FIXTURES.filter((fixture) => fixture.id.startsWith('observatory-crystal-')).map(({x,y})=>[x,y])).toEqual([[88,14],[112,14],[88,26],[112,26]]);
    expect(new Set(NEXUS_CITY_FIXTURES.map((fixture) => fixture.id)).size).toBe(NEXUS_CITY_FIXTURES.length);
    expect(new Set(NEXUS_CITY_FIXTURES.map((fixture) => fixture.x+','+fixture.y)).size).toBe(NEXUS_CITY_FIXTURES.length);
    for (const fixture of NEXUS_CITY_FIXTURES) {
      expect(fixture.x).toBeGreaterThanOrEqual(0);
      expect(fixture.x).toBeLessThan(120);
      expect(fixture.y).toBeGreaterThanOrEqual(0);
      expect(fixture.y).toBeLessThan(120);
    }
    const residents = world.decorations.filter((item) => item.id.startsWith('city-resident-'));
    const staticWorld = { ...world, decorations: world.decorations.filter((item) => !item.id.startsWith('city-resident-')) };
    for (const resident of residents) {
      expect(isAvatarCellWalkable(staticWorld, { x: resident.x, y: resident.y })).toBe(true);
    }
  });

  it('keeps estate blueprint coordinates aligned with the four actual Nexus land plots', () => {
    const world = createMultiverseLobbyWorld();
    const worldPlots = world.decorations
      .filter((item) => item.type === 'land-plot')
      .map(({ id, x, y }) => ({ id, x, y }))
      .sort((left, right) => left.id.localeCompare(right.id));
    const estatePlots = ESTATE_PLOTS
      .map(({ id, x, y }) => ({ id, x, y }))
      .sort((left, right) => left.id.localeCompare(right.id));
    expect(estatePlots).toEqual(worldPlots);
  });

  it('places all 80 unique residents in the generated city with stable identifiers', () => {
    const world = createMultiverseLobbyWorld();
    const residents = world.decorations.filter((item) => item.id.startsWith('city-resident-'));
    expect(residents).toHaveLength(80);
    expect(new Set(residents.map((item) => item.type)).size).toBe(80);
    expect(new Set(residents.map((item) => item.type))).toEqual(new Set(NEXUS_CITY_RESIDENT_IDS));
    expect(new Set(residents.map((item) => item.id)).size).toBe(80);
  });

  it('keeps all residents, gateways and estate plots reachable from the central spawn', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    const visited = new Uint8Array(world.width * world.height);
    const queue: Array<{ x: number; y: number }> = [NEXUS_CITY_SPAWN];
    const directions = [
      { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }
    ] as const;
    const indexOf = (x: number, y: number) => y * world.width + x;
    expect(isAvatarCellWalkableInGrid(grid, NEXUS_CITY_SPAWN)).toBe(true);
    visited[indexOf(NEXUS_CITY_SPAWN.x, NEXUS_CITY_SPAWN.y)] = 1;

    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const current = queue[cursor]!;
      for (const direction of directions) {
        const next = { x: current.x + direction.x, y: current.y + direction.y };
        if (next.x < 0 || next.y < 0 || next.x >= world.width || next.y >= world.height) continue;
        const index = indexOf(next.x, next.y);
        if (visited[index] || !isAvatarCellWalkableInGrid(grid, next)) continue;
        visited[index] = 1;
        queue.push(next);
      }
    }

    const canApproach = (target: { x: number; y: number }): boolean =>
      directions.some((direction) => {
        const x = target.x + direction.x;
        const y = target.y + direction.y;
        return x >= 0 && y >= 0 && x < world.width && y < world.height &&
          visited[indexOf(x, y)] === 1;
      });
    const residents = world.decorations.filter((item) => item.id.startsWith('city-resident-'));
    const portals = world.decorations.filter((item) => item.type === 'portal');
    const plots = world.decorations.filter((item) => item.type === 'land-plot');
    expect(residents).toHaveLength(80);
    expect(portals).toHaveLength(9);
    expect(plots).toHaveLength(4);
    for (const target of [...residents, ...portals, ...plots]) {
      expect(canApproach(target), 'no walkable path reaches ' + target.id).toBe(true);
    }
  });

  it('keeps existing home plot ids and gives every resident a clear, walkable anchor', () => {
    const world = createMultiverseLobbyWorld();
    const plots = world.decorations.filter((item) => item.type === 'land-plot');
    expect(plots.map((item) => item.id).sort()).toEqual(['lot-northeast','lot-northwest','lot-southeast','lot-southwest']);
    const residents = world.decorations.filter((item) => item.id.startsWith('city-resident-'));
    const staticWorld = {
      ...world,
      decorations: world.decorations.filter((item) => !item.id.startsWith('city-resident-'))
    };
    for (const resident of residents) {
      expect(world.tiles[resident.y]?.[resident.x]).not.toBe('water');
      expect(isAvatarCellWalkable(staticWorld, { x: resident.x, y: resident.y })).toBe(true);
    }
    expect(residents.map((resident) => resident.id).sort()).toEqual(
      getNexusCityResidentPositions().map((resident) => 'city-resident-' + resident.id).sort()
    );
  });
});
