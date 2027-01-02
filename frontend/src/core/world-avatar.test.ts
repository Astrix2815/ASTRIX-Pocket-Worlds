import { describe, expect, it } from 'vitest';
import { createWorld } from './world';
import { createAvatarWalkabilityGrid, findAvatarPathInGrid, findAvatarSpawn, hasAvatarExit, isAvatarCellWalkable, isAvatarCellWalkableInGrid, isNexusBridgeCrossing, moveAvatar } from './world-avatar';
import { createMultiverseLobbyWorld, NEXUS_CITY_SPAWN } from '../game/multiverse-lobby';

describe('avatar navigation', () => {
  it('builds a cached walkability grid equivalent to live collision checks', () => {
    const world = createWorld({ id: 'astrix-multiverse-lobby', width: 12, height: 12 });
    world.tiles[2]![3] = 'water';
    world.decorations.push(
      { id: 'blocking-tree', type: 'tree', x: 1, y: 1, rotation: 0, scale: 1 },
      { id: 'estate-house-observatory-lot', type: 'house', x: 7, y: 7, rotation: 0, scale: 1 }
    );
    const grid = createAvatarWalkabilityGrid(world);
    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const cell = { x, y };
        expect(isAvatarCellWalkableInGrid(grid, cell)).toBe(isAvatarCellWalkable(world, cell));
      }
    }
    expect(isAvatarCellWalkableInGrid(grid, { x: -1, y: 0 })).toBe(false);
    expect(isAvatarCellWalkableInGrid(grid, { x: 0, y: 12 })).toBe(false);
  });

  it('preserves the Nexus fixed-fixture blockers in a cached navigation grid', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    for (const cell of [{ x: 60, y: 60 }, { x: 44, y: 60 }, { x: 76, y: 60 }, { x: 65, y: 65 }]) {
      expect(isAvatarCellWalkableInGrid(grid, cell)).toBe(isAvatarCellWalkable(world, cell));
    }
  });

  it('finds a shortest safe route around water and solid decorations', () => {
    const world = createWorld({ id: 'route-test', width: 7, height: 7 });
    world.tiles[1]![2] = 'water';
    world.decorations.push({ id: 'blocking-tree', type: 'tree', x: 2, y: 2, rotation: 0, scale: 1 });
    const grid = createAvatarWalkabilityGrid(world);
    const start = { x: 1, y: 1 };
    const target = { x: 3, y: 1 };
    const path = findAvatarPathInGrid(grid, start, target);
    expect(path).not.toBeNull();
    expect(path?.at(-1)).toEqual(target);
    expect(path?.length).toBeGreaterThan(2);
    expect([start, ...(path ?? [])].every((cell) => isAvatarCellWalkableInGrid(grid, cell))).toBe(true);
  });

  it('routes to a walkable approach tile and fails closed when a barrier disconnects the target', () => {
    const world = createWorld({ id: 'route-radius-test', width: 7, height: 7 });
    const grid = createAvatarWalkabilityGrid(world);
    const approach = findAvatarPathInGrid(grid, { x: 1, y: 1 }, { x: 5, y: 5 }, 1);
    expect(approach).not.toBeNull();
    const endpoint = approach?.at(-1);
    expect(endpoint).toBeDefined();
    expect(Math.abs(endpoint!.x - 5) + Math.abs(endpoint!.y - 5)).toBeLessThanOrEqual(1);

    for (let y = 0; y < world.height; y += 1) world.tiles[y]![3] = 'water';
    expect(findAvatarPathInGrid(createAvatarWalkabilityGrid(world), { x: 1, y: 1 }, { x: 5, y: 5 }, 1)).toBeNull();
  });

  it('keeps a walkable route from the Central Atrium to all five outer districts', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    const targets = [
      { x: 65, y: 20 },  // Market Street
      { x: 20, y: 20 },  // Meadow Homes
      { x: 20, y: 100 }, // Riverside District
      { x: 100, y: 100 }, // Whispering Woods
      { x: 100, y: 20 }  // Observatory Hill
    ];
    const directions = [
      { x: 0, y: -1 }, { x: 1, y: 0 },
      { x: 0, y: 1 }, { x: -1, y: 0 }
    ];

    for (const target of targets) {
      const queue: Array<{ x: number; y: number }> = [{ ...NEXUS_CITY_SPAWN }];
      const visited = new Set([NEXUS_CITY_SPAWN.y * grid.width + NEXUS_CITY_SPAWN.x]);
      let cursor = 0;
      let reached = false;
      while (cursor < queue.length) {
        const current = queue[cursor++];
        if (!current) continue;
        if (current.x === target.x && current.y === target.y) {
          reached = true;
          break;
        }
        for (const direction of directions) {
          const next = { x: current.x + direction.x, y: current.y + direction.y };
          const key = next.y * grid.width + next.x;
          if (visited.has(key) || !isAvatarCellWalkableInGrid(grid, next)) continue;
          visited.add(key);
          queue.push(next);
        }
      }
      expect(reached, 'Riverside and each district should connect to the central walk network: ' +
        target.x + ',' + target.y).toBe(true);
    }
  });

  it('allows the player to cross only at the two authored Nexus river bridges', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    for (const crossing of [{ x: 40, y: 92 }, { x: 80, y: 92 }]) {
      expect(world.tiles[crossing.y]?.[crossing.x]).toBe('water');
      expect(isAvatarCellWalkable(world, crossing)).toBe(true);
      expect(isAvatarCellWalkableInGrid(grid, crossing)).toBe(true);
      expect(isNexusBridgeCrossing(world,crossing)).toBe(true);
    }
    expect(isNexusBridgeCrossing(world,{x:39,y:92})).toBe(false);
    expect(isAvatarCellWalkable(world, { x: 39, y: 92 })).toBe(false);
    expect(isAvatarCellWalkable(world, { x: 81, y: 92 })).toBe(false);
    expect(isAvatarCellWalkableInGrid(grid, { x: 39, y: 92 })).toBe(false);
    expect(isAvatarCellWalkableInGrid(grid, { x: 81, y: 92 })).toBe(false);
  });

  it('finds a non-water spawn when the world centre is a lake', () => {
    const world = createWorld({ id: 'lake-world', width: 5, height: 5 });
    world.tiles[2]![2] = 'water';
    const spawn = findAvatarSpawn(world);
    expect(world.tiles[spawn.y]?.[spawn.x]).not.toBe('water');
  });

  it('chooses a spawn with at least one free cardinal exit instead of trapping the player', () => {
    const world = createWorld({ id: 'boxed-spawn-world', width: 5, height: 5 });
    world.decorations.push(
      { id: 'north-wall', type: 'tree', x: 2, y: 1, rotation: 0, scale: 1 },
      { id: 'east-wall', type: 'tree', x: 3, y: 2, rotation: 0, scale: 1 },
      { id: 'south-wall', type: 'tree', x: 2, y: 3, rotation: 0, scale: 1 },
      { id: 'west-wall', type: 'tree', x: 1, y: 2, rotation: 0, scale: 1 }
    );
    const boxedCenter = { x: 2, y: 2 };
    expect(isAvatarCellWalkable(world, boxedCenter)).toBe(true);
    expect(hasAvatarExit(world, boxedCenter)).toBe(false);

    const spawn = findAvatarSpawn(world);
    expect(spawn).not.toEqual(boxedCenter);
    expect(hasAvatarExit(world, spawn)).toBe(true);
  });

  it('does not allow the player to step onto water or occupied decorations', () => {
    const world = createWorld({ id: 'walk-test', width: 5, height: 5 });
    world.tiles[1]![2] = 'water';
    world.decorations.push({
      id: 'blocking-tree', type: 'tree', x: 1, y: 2, rotation: 0, scale: 1
    });
    const start = { x: 1, y: 1 };
    expect(moveAvatar(world, start, 'right')).toEqual(start);
    expect(moveAvatar(world, start, 'down')).toEqual(start);
    expect(moveAvatar(world, start, 'left')).toEqual({ x: 0, y: 1 });
  });

  it('keeps the Nexus spawn clear of street furniture and allows an immediate first step', () => {
    const world = createMultiverseLobbyWorld();
    expect(isAvatarCellWalkable(world, NEXUS_CITY_SPAWN)).toBe(true);
    expect(moveAvatar(world, NEXUS_CITY_SPAWN, 'right')).toEqual({ x: 66, y: 65 });
    expect(isAvatarCellWalkable(world, { x: 60, y: 60 })).toBe(false);
    expect(isAvatarCellWalkable(world, { x: 44, y: 60 })).toBe(false);
  });

  it('uses full authored building footprints for the six Nexus house families', () => {
    const world = createWorld({ id: 'astrix-multiverse-lobby', width: 120, height: 120 });
    world.decorations.push(
      { id: 'city-building-observatory-01', type: 'house', x: 60, y: 60, rotation: 0, scale: 1 },
      { id: 'estate-house-riverside-inn-lot', type: 'house', x: 80, y: 80, rotation: 0, scale: 1 },
      { id: 'estate-house-townhouse-lot', type: 'house', x: 30, y: 30, rotation: 0, scale: 1 },
      { id: 'estate-house-greenhouse-lot', type: 'house', x: 15, y: 15, rotation: 0, scale: 1 },
      { id: 'estate-house-market-workshop-lot', type: 'house', x: 95, y: 95, rotation: 0, scale: 1 },
      { id: 'city-building-cottage-01', type: 'house', x: 8, y: 8, rotation: 0, scale: 1 }
    );
    expect(isAvatarCellWalkable(world, { x: 57, y: 57 })).toBe(false);
    expect(isAvatarCellWalkable(world, { x: 77, y: 78 })).toBe(false);
    expect(isAvatarCellWalkable(world, { x: 28, y: 28 })).toBe(false);
    expect(isAvatarCellWalkable(world, { x: 13, y: 13 })).toBe(false);
    expect(isAvatarCellWalkable(world, { x: 93, y: 94 })).toBe(false);
    expect(isAvatarCellWalkable(world, { x: 6, y: 6 })).toBe(false);
  });

  it('treats a house as a small footprint instead of a single occupied point', () => {
    const world = createWorld({ id: 'city-collision', width: 7, height: 7 });
    world.decorations.push({
      id: 'town-house', type: 'house', x: 3, y: 3, rotation: 0, scale: 1
    });
    expect(moveAvatar(world, { x: 2, y: 3 }, 'right')).toEqual({ x: 2, y: 3 });
    expect(moveAvatar(world, { x: 2, y: 2 }, 'right')).toEqual({ x: 2, y: 2 });
    expect(moveAvatar(world, { x: 1, y: 3 }, 'left')).toEqual({ x: 0, y: 3 });
    const spawn = findAvatarSpawn(world);
    expect(Math.abs(spawn.x - 3) <= 1 && Math.abs(spawn.y - 3) <= 1).toBe(false);
  });
});
