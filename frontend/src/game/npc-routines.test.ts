import { describe, expect, it } from 'vitest';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import { createWorld } from '../core/world';
import { createNpcNavigationGrid, getNpcCharacterId, getNpcStepTowardTarget, getNpcVisualAnimationFrame, getNpcWanderDestination, NPC_PLAYER_COMFORT_DISTANCE, NPC_WANDER_RADIUS } from './npc-routines';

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
  it('resolves generic NPC instances by their stable character ID before using the legacy Mira fallback', () => {
    expect(getNpcCharacterId({ id: 'npc_fern', type: 'npc' })).toBe('npc_fern');
    expect(getNpcCharacterId({ id: 'resident_npc_fern_01', type: 'npc' })).toBe('npc_fern');
    expect(getNpcCharacterId({ id: 'resident:npc_fern:instance-01', type: 'npc' })).toBe('npc_fern');
    expect(getNpcCharacterId({ id: 'legacy-resident-instance', type: 'npc' })).toBe('npc_mira');
    expect(getNpcCharacterId({ id: 'npc_fern+npc_bram', type: 'npc' })).toBe('npc_mira');
    expect(getNpcCharacterId({ id: 'fern-instance', type: 'npc_fern' })).toBe('npc_fern');
  });

  it('distributes ambient work and conversation animation frames across four stable phases', () => {
    const residentIds = Array.from({ length: 80 }, (_, index) => 'npc_resident_' + index);
    const frames = residentIds.map((id) => getNpcVisualAnimationFrame(id, 0, 'work_craft'));
    expect(new Set(frames)).toEqual(new Set([0, 1, 2, 3]));
    expect(frames).toEqual(residentIds.map((id) => getNpcVisualAnimationFrame(id, 0, 'work_craft')));
    expect(getNpcVisualAnimationFrame('npc_resident_1', 0, 'sleep')).toBe(0);
    expect(getNpcVisualAnimationFrame('npc_resident_1', 0, 'walk')).toBe(1);
  });

  it('routes residents around abrupt 2.5D cliffs instead of walking through raised faces',()=>{
    const world=createWorld({id:'npc-cliff-test',width:5,height:3});
    for(let y=0;y<world.height;y+=1)world.tiles[y]![2]='stone';
    const npc={
      id:'npc-cliff-fern',type:'npc_fern' as const,x:0,y:1,rotation:0 as const,scale:1,locked:false
    };
    world.decorations.push(npc);
    expect(getNpcStepTowardTarget(world,npc,{x:4,y:1},{x:4,y:0},0)).toEqual({x:0,y:1});
  });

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

  it('chooses a legal one-tile step that reduces distance to a daily target', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    const destination = getNpcStepTowardTarget(world, npc, {x:9,y:6}, {x:0,y:0}, 0);
    expect(Math.abs(destination.x - npc.x) + Math.abs(destination.y - npc.y)).toBe(1);
    expect(Math.abs(destination.x - 9) + Math.abs(destination.y - 6)).toBeLessThan(3);
  });

  it('reuses one occupancy snapshot without changing deterministic route choices', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    world.tiles[6]![7] = 'water';
    world.decorations.push({
      id: 'blocking-house',
      type: 'house',
      x: 9,
      y: 6,
      rotation: 0,
      scale: 1,
      locked: true
    });
    const target = { x: 10, y: 6 };
    const player = { x: 0, y: 0 };
    const grid = createAvatarWalkabilityGrid(world);
    const shared = getNpcStepTowardTarget(world, npc, target, player, 3, undefined, grid);
    const fallback = getNpcStepTowardTarget(world, npc, target, player, 3);
    expect(shared).toEqual(fallback);
    expect(isAvatarCellWalkableInGrid(grid, shared)).toBe(true);
    expect(shared).not.toEqual(player);
  });

  it('pauses routine movement when a player is within the comfort distance', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    expect(getNpcStepTowardTarget(world, npc, {x:9,y:6}, {x:7,y:6}))
      .toEqual({x:6,y:6});
  });

  it('lets scheduled residents approach within the social interaction radius without entering the player cell', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    const player = { x: 10, y: 6 };
    const target = { x: 10, y: 6 };
    for (let step = 0; step < 12; step += 1) {
      const next = getNpcStepTowardTarget(world, npc, target, player, step);
      npc.x = next.x;
      npc.y = next.y;
      if (Math.abs(npc.x - player.x) + Math.abs(npc.y - player.y) <= 2) break;
    }
    const distance = Math.abs(npc.x - player.x) + Math.abs(npc.y - player.y);
    expect(distance).toBeLessThanOrEqual(2);
    expect(distance).toBeGreaterThan(0);
  });

  it('does not step into water, a prop, or the player even when that is the shortest route', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    world.tiles[6]![7] = 'water';
    world.decorations.push({id:'player-blocker',type:'tree',x:6,y:5,rotation:0,scale:1,locked:false});
    const next = getNpcStepTowardTarget(world,npc,{x:8,y:6},{x:0,y:0});
    expect(next).not.toEqual({x:7,y:6});
    expect(next).not.toEqual({x:6,y:5});
    expect(next).not.toEqual({x:6,y:6});
  });

  it('keeps a resident stationary when every adjacent path tile is blocked', () => {
    const world = createNpcWorld();
    const npc = world.decorations[0];
    if (!npc) throw new Error('Test NPC was not created.');
    const current = { x: npc.x, y: npc.y };
    const blockers = [
      { x: npc.x, y: npc.y - 1 },
      { x: npc.x + 1, y: npc.y },
      { x: npc.x, y: npc.y + 1 },
      { x: npc.x - 1, y: npc.y }
    ];
    blockers.forEach((position, index) => world.decorations.push({
      id: 'sealed-route-' + index, type: 'tree', x: position.x, y: position.y,
      rotation: 0, scale: 1, locked: false
    }));
    for (let step = 0; step < 8; step += 1) {
      expect(getNpcStepTowardTarget(world, npc, { x: 10, y: 10 }, { x: 0, y: 0 }, step))
        .toEqual(current);
    }
  });

  it('does not let an indoor sleeping resident block the outdoor NPC route', () => {
    const world = createNpcWorld();
    world.decorations.push({
      id: 'sleeping-resident',
      type: 'npc_pebble',
      x: 7,
      y: 6,
      rotation: 0,
      scale: 1,
      locked: false
    });

    const occupiedGrid = createNpcNavigationGrid(world, new Set());
    const sleepingGrid = createNpcNavigationGrid(world, new Set(['sleeping-resident']));

    expect(isAvatarCellWalkableInGrid(occupiedGrid, { x: 7, y: 6 })).toBe(false);
    expect(isAvatarCellWalkableInGrid(sleepingGrid, { x: 7, y: 6 })).toBe(true);
    expect(world.decorations.some((item) => item.id === 'sleeping-resident')).toBe(true);
  });

});
