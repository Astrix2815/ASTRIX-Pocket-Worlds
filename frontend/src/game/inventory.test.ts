import { describe, expect, it } from 'vitest';
import { APP_LANGUAGES } from './language';
import {
  INVENTORY_SLOT_CAPACITY,
  INVENTORY_STACK_LIMIT,
  addInventoryItem,
  collectWorldObject,
  createDefaultInventory,
  getInventoryEntries,
  getInventoryItemCopy,
  getInventorySlotCount,
  parseInventoryState,
  removeInventoryItem,
  serializeInventoryState
} from './inventory';

describe('player inventory', () => {
  it('starts empty and round-trips a validated inventory document', () => {
    const inventory = createDefaultInventory();
    expect(getInventorySlotCount(inventory)).toBe(0);
    const gathered = collectWorldObject(inventory, 'meadow', 'tree-1', 'tree');
    const parsed = parseInventoryState(serializeInventoryState(gathered.inventory));
    expect(parsed).toEqual(gathered.inventory);
    expect(getInventoryEntries(parsed, 'en').map((item) => [item.id, item.quantity])).toEqual([
      ['wood', 1], ['leaf', 1]
    ]);
  });

  it('collects each world object once and keeps different worlds independent', () => {
    const first = collectWorldObject(createDefaultInventory(), 'meadow', 'tree-1', 'tree');
    expect(first.status).toBe('collected');
    const duplicate = collectWorldObject(first.inventory, 'meadow', 'tree-1', 'tree');
    expect(duplicate.status).toBe('already-collected');
    expect(duplicate.inventory).toEqual(first.inventory);
    const otherWorld = collectWorldObject(first.inventory, 'forest', 'tree-1', 'tree');
    expect(otherWorld.status).toBe('collected');
  });

  it('returns the correct resources for flowers and homes', () => {
    const flower = collectWorldObject(createDefaultInventory(), 'meadow', 'flower-1', 'flower');
    expect(flower.inventory.items).toEqual({ petal: 2, seed: 1 });
    const home = collectWorldObject(flower.inventory, 'meadow', 'house-1', 'house');
    expect(home.inventory.items).toEqual({ petal: 2, seed: 1, thread: 1, glass_bead: 1 });
  });

  it('does not partially collect when the bag has no free slot for all drops', () => {
    let inventory = createDefaultInventory();
    for (const item of ['wood', 'leaf', 'petal', 'seed', 'thread', 'glass_bead'] as const) {
      const added = addInventoryItem(inventory, item, INVENTORY_STACK_LIMIT * 4);
      inventory = added.inventory;
    }
    const full = collectWorldObject(inventory, 'meadow', 'flower-1', 'flower');
    expect(full.status).toBe('bag-full');
    expect(full.inventory).toEqual(inventory);
    expect(full.inventory.harvestedNodes).toEqual([]);
  });

  it('allows multiple 99-item stacks while enforcing the 24-slot and per-item limits', () => {
    const inventory = createDefaultInventory();
    const multipleStacks = addInventoryItem(inventory, 'wood', INVENTORY_STACK_LIMIT + 4);
    expect(multipleStacks.added).toBe(INVENTORY_STACK_LIMIT + 4);
    expect(multipleStacks.remaining).toBe(0);
    expect(getInventorySlotCount(multipleStacks.inventory)).toBe(2);

    const maximumCapacity = addInventoryItem(inventory, 'wood',
      INVENTORY_SLOT_CAPACITY * INVENTORY_STACK_LIMIT);
    expect(maximumCapacity.added).toBe(INVENTORY_SLOT_CAPACITY * INVENTORY_STACK_LIMIT);
    expect(getInventorySlotCount(maximumCapacity.inventory)).toBe(INVENTORY_SLOT_CAPACITY);
    expect(addInventoryItem(maximumCapacity.inventory, 'leaf', 1).remaining).toBe(1);

    expect(() => parseInventoryState(JSON.stringify({
      schemaVersion: 1,
      items: { wood: INVENTORY_SLOT_CAPACITY * INVENTORY_STACK_LIMIT + 1 },
      harvestedNodes: []
    }))).toThrow(/invalid or unsupported/);
    expect(() => parseInventoryState(JSON.stringify({
      schemaVersion: 1,
      items: { wood: INVENTORY_SLOT_CAPACITY * INVENTORY_STACK_LIMIT, leaf: 1 },
      harvestedNodes: []
    }))).toThrow(/invalid or unsupported/);
    expect(() => parseInventoryState(JSON.stringify({
      schemaVersion: 1, items: { hacked_item: 1 }, harvestedNodes: []
    }))).toThrow(/invalid or unsupported/);
  });

  it('removes quantities without allowing negative counts and reclaims empty slots', () => {
    const added = addInventoryItem(createDefaultInventory(), 'wood', 3);
    expect(removeInventoryItem(added.inventory, 'wood', 4).removed).toBe(0);
    const removed = removeInventoryItem(added.inventory, 'wood', 3);
    expect(removed.removed).toBe(3);
    expect(removed.inventory.items.wood).toBeUndefined();
    expect(getInventorySlotCount(removed.inventory)).toBe(0);
  });

  it('counts slots by stack count and reclaims a slot when a stack becomes empty', () => {
    let inventory = createDefaultInventory();
    for (const id of ['wood', 'leaf', 'petal', 'seed', 'thread', 'glass_bead'] as const) {
      inventory = addInventoryItem(inventory, id, INVENTORY_STACK_LIMIT * 4).inventory;
    }
    expect(getInventorySlotCount(inventory)).toBe(INVENTORY_SLOT_CAPACITY);
    expect(inventory.items.wood).toBe(INVENTORY_STACK_LIMIT * 4);

    inventory = removeInventoryItem(inventory, 'wood', INVENTORY_STACK_LIMIT).inventory;
    expect(getInventorySlotCount(inventory)).toBe(INVENTORY_SLOT_CAPACITY - 1);
    inventory = addInventoryItem(inventory, 'leaf', 1).inventory;
    expect(getInventorySlotCount(inventory)).toBe(INVENTORY_SLOT_CAPACITY);
    expect(inventory.items.leaf).toBe(INVENTORY_STACK_LIMIT * 4 + 1);
  });

  it('localizes every Worldseed harvest material in all six supported languages',()=>{
    const ids=['lumen-petal','moon-bloom','resonance-shard','stardust','aurora-pollen','echo-seed'] as const;
    for(const language of APP_LANGUAGES){
      for(const id of ids){
        const copy=getInventoryItemCopy(id,language);
        expect(copy.name.length).toBeGreaterThan(0);
        expect(copy.description.length).toBeGreaterThan(0);
      }
    }
  });

  it('localizes item copy for all six supported languages', () => {
    for (const language of ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const inventory = collectWorldObject(createDefaultInventory(), 'meadow', 'flower-1', 'flower').inventory;
      const entries = getInventoryEntries(inventory, language);
      expect(entries).toHaveLength(2);
      expect(entries.every((entry) => entry.name.length > 0 && entry.description.length > 0)).toBe(true);
    }
  });
  it('round-trips crafted goods and provides localized names in all production languages', () => {
    let inventory = createDefaultInventory();
    for (const item of ['petal_bookmark', 'woven_lantern', 'garden_stool', 'starwind_chime'] as const) {
      inventory = addInventoryItem(inventory, item, 1).inventory;
    }
    const restored = parseInventoryState(serializeInventoryState(inventory));
    expect(restored.items).toEqual({
      petal_bookmark: 1, woven_lantern: 1, garden_stool: 1, starwind_chime: 1
    });
    for (const language of APP_LANGUAGES) {
      for (const item of ['petal_bookmark', 'woven_lantern', 'garden_stool', 'starwind_chime'] as const) {
        expect(getInventoryItemCopy(item, language).name.length).toBeGreaterThan(0);
        expect(getInventoryItemCopy(item, language).description.length).toBeGreaterThan(0);
      }
    }
    expect(getInventoryEntries(restored, 'vi').map(item => item.id)).toHaveLength(4);
  });

});
