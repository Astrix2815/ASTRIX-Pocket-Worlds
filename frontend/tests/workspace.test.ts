import { describe, expect, it } from 'vitest';
import { createWorld, WorldDocumentStore, type PlacedDecoration } from '../src/core/world';
import {
  createWorkspace,
  isValidWorkspaceDocument,
  MAX_WORLDS_PER_WORKSPACE,
  parseWorkspaceDocument,
  serializeWorkspaceDocument,
  WorldCollectionStore
} from '../src/core/workspace';

describe('world object manipulation', () => {
  const makeTree = (id: string, x = 1, y = 1): PlacedDecoration => ({
    id, type: 'tree', x, y, rotation: 0, scale: 1, locked: false
  });

  it('moves, rotates and scales an unlocked object as undoable edits', () => {
    const store = new WorldDocumentStore(createWorld({ width: 4, height: 4 }));
    store.placeDecoration(makeTree('tree-1'));
    expect(store.moveDecoration('tree-1', { x: 2, y: 1 })).toBe(true);
    expect(store.rotateDecoration('tree-1', 1)).toBe(true);
    expect(store.setDecorationScale('tree-1', 1.5)).toBe(true);
    expect(store.getDecoration('tree-1')).toMatchObject({ x: 2, y: 1, rotation: 90, scale: 1.5 });

    expect(store.undo()).toBe(true);
    expect(store.getDecoration('tree-1')?.scale).toBe(1);
    expect(store.undo()).toBe(true);
    expect(store.getDecoration('tree-1')?.rotation).toBe(0);
    expect(store.undo()).toBe(true);
    expect(store.getDecoration('tree-1')?.x).toBe(1);
  });

  it('duplicates into the nearest free cell with an unlocked new id', () => {
    const store = new WorldDocumentStore(createWorld({ width: 3, height: 3 }));
    store.placeDecoration(makeTree('tree-1', 1, 1));
    const copy = store.duplicateDecoration('tree-1', 'tree-2');
    expect(copy).toMatchObject({ id: 'tree-2', x: 1, y: 0, locked: false });
    expect(store.getSnapshot().decorations).toHaveLength(2);
  });

  it('deletes unlocked objects but preserves locked objects from move/delete/erase', () => {
    const store = new WorldDocumentStore(createWorld({ width: 3, height: 3 }));
    store.placeDecoration(makeTree('tree-1', 1, 1));
    expect(store.setDecorationLocked('tree-1', true)).toBe(true);
    expect(store.moveDecoration('tree-1', { x: 2, y: 2 })).toBe(false);
    expect(store.deleteDecoration('tree-1')).toBe(false);
    expect(store.eraseAt({ x: 1, y: 1 })).toBe(false);
    expect(store.getDecoration('tree-1')?.locked).toBe(true);
    expect(store.setDecorationLocked('tree-1', false)).toBe(true);
    expect(store.deleteDecoration('tree-1')).toBe(true);
  });

  it('rejects out-of-bounds moves, collisions and invalid scales', () => {
    const store = new WorldDocumentStore(createWorld({ width: 3, height: 3 }));
    store.placeDecoration(makeTree('tree-1', 0, 0));
    store.placeDecoration(makeTree('tree-2', 1, 0));
    expect(store.moveDecoration('tree-1', { x: 4, y: 4 })).toBe(false);
    expect(store.moveDecoration('tree-1', { x: 1, y: 0 })).toBe(false);
    expect(store.setDecorationScale('tree-1', 2.5)).toBe(false);
    expect(store.getDecoration('tree-1')?.x).toBe(0);
  });
});

describe('workspace collection', () => {
  it('creates, selects, renames, duplicates and deletes worlds', () => {
    const collection = new WorldCollectionStore(createWorkspace(createWorld({ id: 'world-1', name: 'Meadow' })));
    expect(collection.size).toBe(1);
    const second = collection.create('Lake', 'world-2');
    expect(second?.name).toBe('Lake');
    expect(collection.activeId).toBe('world-2');
    expect(collection.rename('world-2', 'Blue Lake')).toBe(true);
    expect(collection.duplicate('world-2', 'world-3')?.name).toBe('Blue Lake Copy');
    expect(collection.activeId).toBe('world-3');
    expect(collection.delete('world-3', 'world-2')).toBe(true);
    expect(collection.activeId).toBe('world-2');
    expect(collection.getActiveWorld().name).toBe('Blue Lake');
  });

  it('does not delete the last world and enforces the world-count cap', () => {
    const collection = new WorldCollectionStore();
    expect(collection.delete(collection.activeId)).toBe(false);
    for (let index = 2; index <= MAX_WORLDS_PER_WORKSPACE; index += 1) {
      expect(collection.create('World ' + index, 'world-' + index)).toBeDefined();
    }
    expect(collection.size).toBe(MAX_WORLDS_PER_WORKSPACE);
    expect(collection.create('Too many', 'world-overflow')).toBeUndefined();
  });

  it('keeps edits isolated between worlds', () => {
    const collection = new WorldCollectionStore(createWorkspace(createWorld({ id: 'world-1' })));
    collection.getActiveStore().setTile({ x: 0, y: 0 }, 'water');
    collection.create('Second', 'world-2');
    expect(collection.getActiveWorld().tiles[0][0]).toBe('grass');
    collection.select('world-1');
    expect(collection.getActiveWorld().tiles[0][0]).toBe('water');
  });

  it('round-trips a versioned workspace and rejects invalid or duplicate world ids', () => {
    const collection = new WorldCollectionStore();
    collection.create('Second', 'world-2');
    const encoded = serializeWorkspaceDocument(collection.toDocument());
    const parsed = parseWorkspaceDocument(encoded);
    expect(parsed.worlds).toHaveLength(2);
    expect(isValidWorkspaceDocument(parsed)).toBe(true);
    expect(parseWorkspaceDocument(encoded).activeWorldId).toBe('world-2');

    const duplicateIds = { ...parsed, worlds: [parsed.worlds[0], { ...parsed.worlds[1], id: parsed.worlds[0].id }] };
    expect(isValidWorkspaceDocument(duplicateIds)).toBe(false);
    expect(() => parseWorkspaceDocument(JSON.stringify({ ...parsed, activeWorldId: 'missing' }))).toThrow();
  });

  it('does not accept invalid world files during workspace replacement', () => {
    const collection = new WorldCollectionStore();
    const invalid = { ...collection.toDocument(), worlds: [] };
    expect(() => collection.replace(invalid)).toThrow();
    expect(collection.size).toBe(1);
  });
});
