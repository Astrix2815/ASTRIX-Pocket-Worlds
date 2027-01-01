import { describe, expect, it } from 'vitest';
import { createDefaultInventory, addInventoryItem, INVENTORY_SLOT_CAPACITY, INVENTORY_STACK_LIMIT } from './inventory';
import { createNexusActivityProgress, recordNexusActivityAction } from './nexus-activity-progress';
import { grantCompletedWorldLifeRewards } from './nexus-world-life-rewards';

const definitions = [{ id: 'daily-residents', activityId: 'greet-resident' as const, goal: 1 }];
const complete = () => {
  const start = createNexusActivityProgress('2027-01-01', definitions);
  return recordNexusActivityAction(start, {
    actionId: 'greet:2027-01-01:npc-mira',
    townDate: '2027-01-01',
    activityId: 'greet-resident',
    targetId: 'npc-mira'
  });
};

describe('Nexus world-life rewards', () => {
  it('grants the configured material when a mission first completes', () => {
    const next = complete();
    const result = grantCompletedWorldLifeRewards(createDefaultInventory(), [], next.missions);
    expect(result.inventory.items.petal).toBe(2);
    expect(result.granted).toEqual([{ itemId: 'petal', amount: 2 }]);
    expect(result.ungranted).toEqual([]);
  });

  it('does not grant the same completed mission twice', () => {
    const next = complete();
    const result = grantCompletedWorldLifeRewards(createDefaultInventory(), next.missions, next.missions);
    expect(result.inventory.items.petal).toBeUndefined();
    expect(result.granted).toEqual([]);
  });

  it('keeps the inventory bounded and reports a reward that cannot fit', () => {
    let inventory = createDefaultInventory();
    for (let index = 0; index < INVENTORY_SLOT_CAPACITY; index += 1) {
      inventory = addInventoryItem(inventory, 'wood', INVENTORY_STACK_LIMIT).inventory;
    }
    const next = complete();
    const result = grantCompletedWorldLifeRewards(inventory, [], next.missions);
    expect(result.inventory).toEqual(inventory);
    expect(result.granted).toEqual([]);
    expect(result.ungranted).toEqual([{ itemId: 'petal', amount: 2 }]);
  });
});
