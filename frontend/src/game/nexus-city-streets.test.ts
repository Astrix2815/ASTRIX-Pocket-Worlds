import { getNexusBuildingDoorstepCandidates } from './nexus-building-access';
import { getNexusCityDistrict, NEXUS_CITY_DISTRICT_PLANS, NEXUS_CITY_COURTS, NEXUS_STREET_SECTIONS } from './nexus-city-block-plan';
import { NEXUS_CITY_FRONTAGES } from '../core/nexus-city-frontages';
import { describe, expect, it } from 'vitest';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import { createMultiverseLobbyWorld, NEXUS_CITY_PREVIEW_DISTRICTS } from './multiverse-lobby';
import { NEXUS_BUILDING_BLUEPRINTS } from './nexus-building-art';

describe('unified Nexus City streets', () => {
  it('connects every district and canonical building doorstep through paved streets and grassy footpaths', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    const queue = [{ x: 61, y: 60 }];
    const visited = new Set(['61,60']);
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i]!;
      for (const [dx, dy] of [[0,1],[1,0],[-1,0],[0,-1]]) {
        const x = p.x + dx!, y = p.y + dy!, key = x + ',' + y;
        // Secondary paths are intentionally natural grass footpaths. Reachability
        // follows the collision grid, not only the material painted on top.
        if (visited.has(key) || !isAvatarCellWalkableInGrid(grid, { x, y })) continue;
        visited.add(key);
        queue.push({ x, y });
      }
    }
    for (const district of NEXUS_CITY_PREVIEW_DISTRICTS) {
      const near = queue.some(p => Math.abs(p.x-district.x)+Math.abs(p.y-district.y)<=3);
      expect(near, district.id).toBe(true);
    }
    for (const [x,y] of [[17,68],[32,74],[100,74],[112,64],[48,109],[60,114],[73,109]]) {
      expect(visited.has(x+','+y), 'greenway ' + x + ',' + y).toBe(true);
    }
    const missing: unknown[] = [];
    const canonical = world.decorations.filter(d => d.id.startsWith('city-building-'))
      .map(d => ({ id:d.id, x:d.x, y:d.y, templateId:d.id }));
    const secondary = NEXUS_CITY_FRONTAGES.map(d => ({ ...d, templateId:d.buildingId }));
    for (const building of [...canonical, ...secondary]) {
      const blueprint = NEXUS_BUILDING_BLUEPRINTS.find(b => b.id === building.templateId)!;
      const candidates = getNexusBuildingDoorstepCandidates(building, blueprint.footprint);
      const door = candidates.find(p => isAvatarCellWalkableInGrid(grid, p));
      if (!door || !visited.has(door.x + ',' + door.y)) {
        missing.push({ id:building.id, door, candidates });
      } else {
        expect(['stone','sand'], building.id + ' selected doorway hardstand').toContain(world.tiles[door.y]?.[door.x]);
      }
    }
    expect(missing).toEqual([]);
  });

  it('blocks every decorative frontage on both movement grids without covering water', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    for (const front of NEXUS_CITY_FRONTAGES) {
      const [w, h] = NEXUS_BUILDING_BLUEPRINTS.find(item => item.id === front.buildingId)!.footprint;
      const left = front.x - Math.floor(w / 2), top = front.y - Math.floor(h / 2);
      for (let y = top; y < top + h; y++) for (let x = left; x < left + w; x++) {
        expect(isAvatarCellWalkableInGrid(grid, { x, y }), front.id).toBe(false);
        expect(world.tiles[y]?.[x], front.id).not.toBe('water');
      }
    }
  });


  it('assigns all six connected neighborhoods and curves their boundaries', () => {
    expect(new Set(NEXUS_CITY_DISTRICT_PLANS.map(plan => plan.id)).size).toBe(6);
    for (const plan of NEXUS_CITY_DISTRICT_PLANS) {
      expect(getNexusCityDistrict(...plan.center)).toBe(plan.id);
      expect(NEXUS_CITY_COURTS.some(court => court.district === plan.id)).toBe(true);
    }
    expect(getNexusCityDistrict(-1, 20)).toBeUndefined();
    expect(getNexusCityDistrict(120, 20)).toBeUndefined();
    const boundary = Array.from({ length: 35 }, (_, y) =>
      Array.from({ length: 120 }, (_, x) => x).find(x => getNexusCityDistrict(x, y) === 'commercial')
    );
    expect(new Set(boundary).size).toBeGreaterThan(1);
  });

  it('provides fine-grain pedestrian block connections and pocket courts in every district', () => {
    expect(NEXUS_STREET_SECTIONS.length).toBeGreaterThanOrEqual(100);
    const microCourts = NEXUS_CITY_COURTS.filter(court =>
      court.bounds[2] <= 8 && court.bounds[3] <= 7
    );
    expect(microCourts.length).toBeGreaterThanOrEqual(10);
    for (const district of NEXUS_CITY_DISTRICT_PLANS) {
      expect(microCourts.some(court => court.district === district.id), district.id).toBe(true);
    }
  });

  it('retains planted cores in garden courts and paved surfaces in civic courts', () => {
    const world = createMultiverseLobbyWorld();
    const counts = (kind: 'garden' | 'square' | 'market' | 'clearing') => {
      let grass = 0, stone = 0, sand = 0;
      for (const { bounds: [left, top, w, h] } of NEXUS_CITY_COURTS.filter(c => c.kind === kind)) {
        for (let y = top; y < top + h; y++) for (let x = left; x < left + w; x++) {
          const tile = world.tiles[y]?.[x];
          if (tile === 'grass') grass++;
          if (tile === 'stone') stone++;
          if (tile === 'sand') sand++;
        }
      }
      return { grass, stone, sand };
    };
    expect(counts('garden').grass).toBeGreaterThan(10);
    expect(counts('clearing').grass).toBeGreaterThan(10);
    expect(counts('square').stone).toBeGreaterThan(25);
    expect(counts('square').grass).toBeGreaterThan(45);
    expect(counts('square').sand).toBeGreaterThan(10);
    // Market courts keep planted pockets between the promenade, trading aisle
    // and vendor pads instead of turning into solid paved rectangles.
    expect(counts('market').grass).toBeGreaterThan(200);
    expect(counts('market').stone).toBeGreaterThan(40);
    // Aggregate counts guarantee that market courts are predominantly
    // planted while enough compact vendor hardstands remain code-paved.
  });
});
