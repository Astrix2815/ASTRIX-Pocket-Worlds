import { describe, expect, it } from 'vitest';
import { createWorld, WorldDocumentStore } from '../src/core/world';
import { findAvatarSpawn, findNearbyDecoration, moveAvatar } from '../src/core/world-avatar';

describe('play-mode avatar movement', () => {
  it('starts near the center and avoids spawning on a decoration', () => {
    const store = new WorldDocumentStore(createWorld({ width: 5, height: 5 }));
    store.placeDecoration({ id: 'house-1', type: 'house', x: 2, y: 2, rotation: 0, scale: 1 });
    expect(findAvatarSpawn(store.getSnapshot())).toEqual({ x: 2, y: 1 });
  });

  it('moves one cell in each direction and clamps to world bounds', () => {
    const world = createWorld({ width: 3, height: 3 });
    expect(moveAvatar(world, { x: 1, y: 1 }, 'up')).toEqual({ x: 1, y: 0 });
    expect(moveAvatar(world, { x: 1, y: 1 }, 'down')).toEqual({ x: 1, y: 2 });
    expect(moveAvatar(world, { x: 1, y: 1 }, 'left')).toEqual({ x: 0, y: 1 });
    expect(moveAvatar(world, { x: 1, y: 1 }, 'right')).toEqual({ x: 2, y: 1 });
    expect(moveAvatar(world, { x: 0, y: 0 }, 'left')).toEqual({ x: 0, y: 0 });
    expect(moveAvatar(world, { x: 2, y: 2 }, 'down')).toEqual({ x: 2, y: 2 });
  });

  it('does not walk through placed decorations', () => {
    const store = new WorldDocumentStore(createWorld({ width: 4, height: 4 }));
    store.placeDecoration({ id: 'tree-1', type: 'tree', x: 2, y: 1, rotation: 0, scale: 1 });
    expect(moveAvatar(store.getSnapshot(), { x: 1, y: 1 }, 'right')).toEqual({ x: 1, y: 1 });
  });

  it('finds the closest interactable decoration in Manhattan range', () => {
    const store = new WorldDocumentStore(createWorld({ width: 5, height: 5 }));
    store.placeDecoration({ id: 'tree-far', type: 'tree', x: 4, y: 4, rotation: 0, scale: 1 });
    store.placeDecoration({ id: 'flower-near', type: 'flower', x: 2, y: 1, rotation: 0, scale: 1 });
    expect(findNearbyDecoration(store.getSnapshot(), { x: 2, y: 2 })?.id).toBe('flower-near');
    expect(findNearbyDecoration(store.getSnapshot(), { x: 0, y: 0 })).toBeUndefined();
  });
  it('centers small worlds inside a larger desktop viewport', async () => {
    const { getCenteredWorldBounds } = await import('../src/core/camera-bounds');
    expect(getCenteredWorldBounds(1024, 640, 1024, 768, 1)).toEqual({
      x: 0,
      y: -64,
      width: 1024,
      height: 768
    });
  });

  it('keeps large worlds clamped without adding unnecessary camera padding', async () => {
    const { getCenteredWorldBounds } = await import('../src/core/camera-bounds');
    expect(getCenteredWorldBounds(1024, 640, 800, 500, 1)).toEqual({
      x: 0,
      y: 0,
      width: 1024,
      height: 640
    });
  });

  it('recomputes centered padding when zoom changes', async () => {
    const { getCenteredWorldBounds } = await import('../src/core/camera-bounds');
    expect(getCenteredWorldBounds(1024, 640, 1024, 768, 0.5)).toEqual({
      x: -512,
      y: -448,
      width: 2048,
      height: 1536
    });
    expect(getCenteredWorldBounds(1024, 640, 1024, 768, 2)).toEqual({
      x: 0,
      y: 0,
      width: 1024,
      height: 640
    });
  });

  it('rejects invalid camera geometry instead of producing NaN bounds', async () => {
    const { getCenteredWorldBounds } = await import('../src/core/camera-bounds');
    expect(() => getCenteredWorldBounds(0, 640, 1024, 768)).toThrow(/positive finite/);
    expect(() => getCenteredWorldBounds(1024, 640, 1024, 768, 0)).toThrow(/positive finite/);
  });

});