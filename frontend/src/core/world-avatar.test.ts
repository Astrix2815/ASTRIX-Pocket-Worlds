import { describe, expect, it } from 'vitest';
import { createWorld } from './world';
import { findAvatarSpawn, moveAvatar } from './world-avatar';

describe('avatar navigation', () => {
  it('finds a non-water spawn when the world centre is a lake', () => {
    const world = createWorld({ id: 'lake-world', width: 5, height: 5 });
    world.tiles[2]![2] = 'water';
    const spawn = findAvatarSpawn(world);
    expect(world.tiles[spawn.y]?.[spawn.x]).not.toBe('water');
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
