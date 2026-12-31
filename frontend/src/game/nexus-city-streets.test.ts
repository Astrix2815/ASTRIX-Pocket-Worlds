import { NEXUS_CITY_FRONTAGES } from '../core/nexus-city-frontages';
import { describe, expect, it } from 'vitest';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import { createMultiverseLobbyWorld, NEXUS_CITY_PREVIEW_DISTRICTS } from './multiverse-lobby';
import { NEXUS_BUILDING_BLUEPRINTS } from './nexus-building-art';

describe('unified Nexus City streets', () => {
  it('connects every district and canonical building doorstep through walkable paving', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    const queue = [{ x: 61, y: 60 }];
    const visited = new Set(['61,60']);
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i]!;
      for (const [dx, dy] of [[0,1],[1,0],[-1,0],[0,-1]]) {
        const x = p.x + dx!, y = p.y + dy!, key = x + ',' + y;
        if (visited.has(key) || !isAvatarCellWalkableInGrid(grid, { x, y })) continue;
        if (!['sand','stone','water'].includes(world.tiles[y]![x]!)) continue;
        visited.add(key);
        queue.push({ x, y });
      }
    }
    for (const district of NEXUS_CITY_PREVIEW_DISTRICTS) {
      const near = queue.some(p => Math.abs(p.x-district.x)+Math.abs(p.y-district.y)<=3);
      expect(near, district.id).toBe(true);
    }
    const missing: unknown[] = [];
    for (const building of world.decorations.filter(d => d.id.startsWith('city-building-'))) {
      const blueprint = NEXUS_BUILDING_BLUEPRINTS.find(b => b.id === building.id)!;
      const front = building.y - Math.floor(blueprint.footprint[1]/2) + blueprint.footprint[1];
      const w = blueprint.footprint[0];
      const cells=Array.from({length:w}, (_,i) => building.x-Math.floor(w/2)+i);
      if (!cells.some(x => visited.has(x+','+front))) missing.push({id:building.id,x:building.x,y:building.y,front,cells:cells.map(x=>[x,world.tiles[front]?.[x],isAvatarCellWalkableInGrid(grid,{x,y:front})])});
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

});
