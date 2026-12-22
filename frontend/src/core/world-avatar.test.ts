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
});
