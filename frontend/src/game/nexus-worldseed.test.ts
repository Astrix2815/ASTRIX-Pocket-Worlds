import { describe, expect, it } from 'vitest';
import { addInventoryItem, createDefaultInventory, INVENTORY_ITEMS, INVENTORY_SLOT_CAPACITY, INVENTORY_STACK_LIMIT, getInventorySlotCount } from './inventory';
import {
  areLegacyWorldseedGardenSavesEqual,
  createWorldseedGarden,
  crossbreedWorldseed,
  harvestWorldseed,
  WORLDSEED_SPECIES,
  getWorldseedGrowthStage,
  plantWorldseed,
  waterWorldseed,
  WORLDSEED_PLOT_IDS
} from './nexus-worldseed';
describe('Worldseed Garden', () => {
  it('creates bounded stable plots and plants species only in their season', () => {
    const state = createWorldseedGarden(['plot-a', 'plot-b']);
    const planted = plantWorldseed(state, 'plot-a', 'lumen-petal', '2027-03-20T08:00:00Z', 'spring');
    expect(planted.plots['plot-a']?.speciesId).toBe('lumen-petal');
    expect(() => plantWorldseed(state, 'plot-a', 'moon-bloom', '2027-03-20T08:00:00Z', 'spring')).toThrow();
  });
  it('unlocks seasonal starter seeds but keeps hybrid species behind crossbreeding', () => {
    const state = createWorldseedGarden(['plot-a']);
    expect(state.unlockedSpecies).toEqual([
      'lumen-petal', 'moon-bloom', 'resonance-vine', 'stardust-orchid', 'glass-daisy'
    ]);
    expect(state.unlockedSpecies).not.toContain('aurora-bloom');
    expect(state.unlockedSpecies).not.toContain('echo-orchid');
  });
  it('keeps conflicting legacy Garden progress distinct from a cloud v8 save', () => {
    const garden = createWorldseedGarden(WORLDSEED_PLOT_IDS);
    const legacy = { schemaVersion: 1 as const, garden, journal: [] };
    const same = {
      schemaVersion: 1 as const,
      garden: { ...garden, unlockedSpecies: [...garden.unlockedSpecies] },
      journal: []
    };
    expect(areLegacyWorldseedGardenSavesEqual(legacy, same)).toBe(true);

    const cloudUnlockOnly = {
      schemaVersion: 1 as const,
      garden: { ...garden, unlockedSpecies: [...garden.unlockedSpecies, 'aurora-bloom'] },
      journal: []
    };
    expect(areLegacyWorldseedGardenSavesEqual(legacy, cloudUnlockOnly)).toBe(false);

    const localPlant = {
      schemaVersion: 1 as const,
      garden: plantWorldseed(garden, 'worldseed-bed-01', 'lumen-petal',
        '2026-12-29T03:00:00.000Z', 'spring'),
      journal: []
    };
    expect(areLegacyWorldseedGardenSavesEqual(legacy, localPlant)).toBe(false);
  });
  it('tracks growth and validates monotonic watering', () => {
    let state = createWorldseedGarden(['plot-a']);
    state = plantWorldseed(state, 'plot-a', 'lumen-petal', '2027-03-20T08:00:00Z', 'spring');
    expect(getWorldseedGrowthStage(state.plots['plot-a']!, '2027-03-20T10:00:00Z')).toBe('sprout');
    state = waterWorldseed(state, 'plot-a', '2027-03-20T10:00:00Z');
    expect(state.plots['plot-a']?.lastWateredAt).toBe('2027-03-20T10:00:00Z');
    expect(() => waterWorldseed(state, 'plot-a', '2027-03-20T09:00:00Z')).toThrow();
  });
  it('supports hybrid recipes without overwriting the parent plots', () => {
    let state = createWorldseedGarden(['plot-a', 'plot-b', 'plot-c']);
    state = { ...state, unlockedSpecies: ['lumen-petal', 'moon-bloom'] };
    const hybrid = crossbreedWorldseed(state, 'plot-c', 'lumen-petal', 'moon-bloom', '2027-03-20T12:00:00Z');
    expect(hybrid.plots['plot-c']?.speciesId).toBe('aurora-bloom');
    expect(getWorldseedGrowthStage(hybrid.plots['plot-c']!, '2027-03-20T13:00:00Z')).toBe('seed');
    expect(hybrid.plots['plot-a']).toEqual(state.plots['plot-a']);
  });
  it('rejects duplicate/oversized plot definitions', () => {
    expect(() => createWorldseedGarden([])).toThrow();
    expect(() => createWorldseedGarden(['same', 'same'])).toThrow();
    expect(() => createWorldseedGarden(Array.from({ length: 65 }, (_, i) => 'plot-' + i))).toThrow();
  });
  it('harvests a mature Worldseed crop into Pocket Inventory and the garden journal atomically',()=>{
    let garden=createWorldseedGarden(['plot-a']);
    garden=plantWorldseed(garden,'plot-a','lumen-petal','2027-03-20T08:00:00.000Z','spring');
    garden=waterWorldseed(garden,'plot-a','2027-03-20T12:00:00.000Z');
    garden=waterWorldseed(garden,'plot-a','2027-03-20T16:00:00.000Z');
    garden=waterWorldseed(garden,'plot-a','2027-03-20T20:00:00.000Z');
    const inventory=createDefaultInventory();
    const result=harvestWorldseed(garden,'plot-a','2027-03-20T20:00:00.000Z',[],inventory);
    expect(result.status).toBe('harvested');
    expect(result.itemId).toBe('lumen-petal');
    expect(result.added).toBe(1);
    expect(result.inventory.items['lumen-petal']).toBe(1);
    expect(result.journal).toEqual([{speciesId:'lumen-petal',harvestedAt:'2027-03-20T20:00:00.000Z',count:1}]);
    expect(result.garden.plots['plot-a']).toMatchObject({speciesId:null,plantedAt:null,lastWateredAt:null,growthMinutesAccrued:0});
  });
  it('does not consume a mature crop or journal entry when Pocket Inventory is full',()=>{
    let garden=createWorldseedGarden(['plot-a']);
    garden=plantWorldseed(garden,'plot-a','lumen-petal','2027-03-20T08:00:00.000Z','spring');
    garden=waterWorldseed(garden,'plot-a','2027-03-20T12:00:00.000Z');
    garden=waterWorldseed(garden,'plot-a','2027-03-20T16:00:00.000Z');
    garden=waterWorldseed(garden,'plot-a','2027-03-20T20:00:00.000Z');
    const inventory=addInventoryItem(createDefaultInventory(),'wood',INVENTORY_SLOT_CAPACITY*INVENTORY_STACK_LIMIT).inventory;
    expect(getInventorySlotCount(inventory)).toBe(INVENTORY_SLOT_CAPACITY);
    const result=harvestWorldseed(garden,'plot-a','2027-03-20T20:00:00.000Z',[],inventory);
    expect(result.status).toBe('bag-full');
    expect(result.garden).toEqual(garden);
    expect(result.journal).toEqual([]);
    expect(result.inventory).toEqual(inventory);
  });
  it('maps every Worldseed harvest to a registered, localized inventory item',()=>{
    expect(WORLDSEED_SPECIES.every(species=>INVENTORY_ITEMS.some(item=>item.id===species.harvestItemId))).toBe(true);
  });
});
