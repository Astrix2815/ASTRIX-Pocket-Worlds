import { describe, expect, it } from 'vitest';
import {
  createWorld,
  isValidWorldDocument,
  parseWorldDocument,
  serializeWorldDocument,
  WorldDocumentStore,
  MAX_HISTORY_STEPS,
  type PlacedDecoration
} from '../src/core/world';

describe('world document', () => {
  it('creates a bounded, schema-versioned empty world', () => {
    const world = createWorld({ id: 'test-world', name: 'Test Meadow', width: 3, height: 2 });
    expect(world.schemaVersion).toBe(1);
    expect(world.tiles).toEqual([
      ['grass', 'grass', 'grass'],
      ['grass', 'grass', 'grass']
    ]);
    expect(isValidWorldDocument(world)).toBe(true);
  });

  it('rejects unsupported dimensions and invalid names', () => {
    expect(() => createWorld({ width: 129, height: 1 })).toThrow(RangeError);
    expect(() => createWorld({ name: '  ' })).toThrow(RangeError);
    expect(() => createWorld({ id: '  ' })).toThrow(RangeError);
    expect(() => createWorld({ id: 'w'.repeat(129) })).toThrow(RangeError);
  });

  it('validates dimensions, tile rows and decoration references', () => {
    const world = createWorld({ width: 2, height: 2 });
    const malformed = { ...world, tiles: [['grass']] };
    expect(isValidWorldDocument(malformed)).toBe(false);
    expect(isValidWorldDocument({ ...world, schemaVersion: 99 })).toBe(false);
    expect(isValidWorldDocument({ ...world, id: '   ' })).toBe(false);
    expect(isValidWorldDocument({ ...world, updatedAt: 'not-a-date' })).toBe(false);
  });

  it('round-trips a world through the versioned JSON format', () => {
    const world = createWorld({ id: 'round-trip', name: 'A Place' });
    const parsed = parseWorldDocument(serializeWorldDocument(world));
    expect(parsed).toEqual(world);
  });

  it('rejects invalid JSON world files before applying them', () => {
    expect(() => parseWorldDocument('{"schemaVersion":99}')).toThrow(/not a supported/i);
  });
});

describe('world document editing history', () => {
  it('sets a tile, tracks undo and redo, and does not record no-op edits', () => {
    const store = new WorldDocumentStore(createWorld({ width: 2, height: 2 }));
    expect(store.canUndo).toBe(false);
    expect(store.setTile({ x: 1, y: 0 }, 'water')).toBe(true);
    expect(store.setTile({ x: 1, y: 0 }, 'water')).toBe(false);
    expect(store.getSnapshot().tiles[0][1]).toBe('water');
    expect(store.undo()).toBe(true);
    expect(store.getSnapshot().tiles[0][1]).toBe('grass');
    expect(store.canRedo).toBe(true);
    expect(store.redo()).toBe(true);
    expect(store.getSnapshot().tiles[0][1]).toBe('water');
  });

  it('adds and erases decorations and terrain as one undoable operation each', () => {
    const store = new WorldDocumentStore(createWorld({ width: 3, height: 3 }));
    const tree: PlacedDecoration = {
      id: 'tree-1',
      type: 'tree',
      x: 1,
      y: 1,
      rotation: 0,
      scale: 1
    };
    expect(store.placeDecoration(tree)).toBe(true);
    expect(store.setTile({ x: 1, y: 1 }, 'sand')).toBe(true);
    expect(store.eraseAt({ x: 1, y: 1 })).toBe(true);
    expect(store.getSnapshot().tiles[1][1]).toBe('grass');
    expect(store.getSnapshot().decorations).toHaveLength(0);
    expect(store.undo()).toBe(true);
    expect(store.getSnapshot().decorations).toHaveLength(1);
    expect(store.getSnapshot().tiles[1][1]).toBe('sand');
  });

  it('does not mutate the world for out-of-bounds or duplicate decoration edits', () => {
    const store = new WorldDocumentStore(createWorld({ width: 2, height: 2 }));
    const decoration: PlacedDecoration = {
      id: 'flower-1',
      type: 'flower',
      x: 0,
      y: 0,
      rotation: 0,
      scale: 1
    };
    expect(store.setTile({ x: 2, y: 0 }, 'stone')).toBe(false);
    expect(store.placeDecoration(decoration)).toBe(true);
    expect(store.placeDecoration(decoration)).toBe(false);
    expect(store.placeDecoration({ ...decoration, id: 'x'.repeat(129) })).toBe(false);
    expect(store.getSnapshot().decorations).toHaveLength(1);
  });

  it('clears history when a new world is loaded', () => {
    const store = new WorldDocumentStore(createWorld({ width: 2, height: 2 }));
    store.setTile({ x: 0, y: 0 }, 'stone');
    store.replace(createWorld({ id: 'another-world', width: 2, height: 2 }));
    expect(store.canUndo).toBe(false);
    expect(store.getSnapshot().id).toBe('another-world');
  });
});

describe('world document history limits', () => {
  it('keeps only the configured number of undo snapshots', () => {
    const store = new WorldDocumentStore(createWorld({ width: 1, height: 1 }));
    const tileCycle = ['water', 'stone', 'sand', 'grass'] as const;

    for (let index = 0; index < MAX_HISTORY_STEPS + 20; index += 1) {
      expect(store.setTile({ x: 0, y: 0 }, tileCycle[index % tileCycle.length])).toBe(true);
    }

    let undoCount = 0;
    while (store.undo()) undoCount += 1;
    expect(undoCount).toBe(MAX_HISTORY_STEPS);
    expect(store.undo()).toBe(false);
  });
});
