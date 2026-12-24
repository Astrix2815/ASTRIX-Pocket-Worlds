import { describe, expect, it } from 'vitest';
import { createWorld } from '../core/world';
import { getNpcWanderDestination, NPC_PLAYER_COMFORT_DISTANCE, NPC_WANDER_RADIUS } from './npc-routines';

function createNpcWorld() {
  const world = createWorld({ id: 'npc-routine-test', width: 12, height: 12 });
  world.decorations.push({
    id: 'npc-home-fern',
    type: 'npc_fern',
    x: 6,
    y: 6,
    rotation: 0,
    scale: 1,
    locked: false
  });
  return world;
}

describe('NPC resident routines', () => {
  it('lets a resident take one step while staying within its home area', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    const home = { x: npc.x, y: npc.y };
    const destination = getNpcWanderDestination(world, npc, home, { x: 0, y: 0 }, 0);
    expect(Math.abs(destination.x - npc.x) + Math.abs(destination.y - npc.y)).toBeLessThanOrEqual(1);
    expect(destination).not.toEqual({ x: npc.x, y: npc.y });
    expect(Math.abs(destination.x - home.x) + Math.abs(destination.y - home.y)).toBeLessThanOrEqual(NPC_WANDER_RADIUS);
  });

  it('pauses a resident when the player is nearby', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    const player = { x: npc.x + NPC_PLAYER_COMFORT_DISTANCE, y: npc.y };
    expect(getNpcWanderDestination(world, npc, { x: npc.x, y: npc.y }, player, 2))
      .toEqual({ x: npc.x, y: npc.y });
  });

  it('does not enter the player cell, blocked decoration cells, or water', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    const home = { x: npc.x, y: npc.y };
    const player = { x: 0, y: 0 };
    const neighbours = [
      { x: npc.x, y: npc.y - 1, type: 'tree' as const },
      { x: npc.x + 1, y: npc.y, type: 'house' as const },
      { x: npc.x, y: npc.y + 1, type: 'flower' as const }
    ];
    neighbours.forEach((item, index) => world.decorations.push({
      id: 'block-' + index,
      type: item.type,
      x: item.x,
      y: item.y,
      rotation: 0,
      scale: 1,
      locked: false
    }));
    world.tiles[npc.y][npc.x - 1] = 'water';
    for (let step = 0; step < 8; step += 1) {
      expect(getNpcWanderDestination(world, npc, home, player, step))
        .toEqual({ x: npc.x, y: npc.y });
    }
  });

  it('does not immediately reverse the previous tile when another safe route exists', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    const home = { x: npc.x, y: npc.y };
    const previous = { x: npc.x, y: npc.y };
    const first = getNpcWanderDestination(world, npc, home, { x: 0, y: 0 }, 0);
    npc.x = first.x;
    npc.y = first.y;
    const next = getNpcWanderDestination(world, npc, home, { x: 0, y: 0 }, 1, previous);
    expect(next).not.toEqual(previous);
    expect(Math.abs(next.x - npc.x) + Math.abs(next.y - npc.y)).toBeLessThanOrEqual(1);
  });

  it('returns to a bounded home radius instead of wandering across the map', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    const home = { x: npc.x, y: npc.y };
    for (let step = 0; step < 40; step += 1) {
      const next = getNpcWanderDestination(world, npc, home, { x: 0, y: 0 }, step);
      npc.x = next.x;
      npc.y = next.y;
      expect(Math.abs(npc.x - home.x) + Math.abs(npc.y - home.y)).toBeLessThanOrEqual(NPC_WANDER_RADIUS);
    }
  });
});
