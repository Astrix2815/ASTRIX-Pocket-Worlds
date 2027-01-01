import { describe, expect, it } from 'vitest';
import { createDefaultInventory, addInventoryItem, INVENTORY_SLOT_CAPACITY, INVENTORY_STACK_LIMIT } from './inventory';
import { createNexusActivityProgress, recordNexusActivityAction } from './nexus-activity-progress';
import { grantCompletedNexusMissionRewards, grantCompletedWorldLifeRewards, NEXUS_DAILY_ACTIVITY_REWARDS } from './nexus-world-life-rewards';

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

  it('grants a daily-board material reward only on the first completion transition', () => {
    const start = createNexusActivityProgress('2027-01-01', [
      { id: 'daily-2027-01-01-districts', activityId: 'visit-districts', goal: 1, distinctTargets: true }
    ]);
    const next = recordNexusActivityAction(start, {
      actionId: 'district:2027-01-01:meadow',
      townDate: '2027-01-01',
      activityId: 'visit-districts',
      targetId: 'meadow-homes'
    });
    const granted = grantCompletedNexusMissionRewards(
      createDefaultInventory(), start.missions, next.missions, NEXUS_DAILY_ACTIVITY_REWARDS
    );
    expect(granted.inventory.items.seed).toBe(1);
    const duplicate = grantCompletedNexusMissionRewards(
      granted.inventory, next.missions, next.missions, NEXUS_DAILY_ACTIVITY_REWARDS
    );
    expect(duplicate.inventory.items.seed).toBe(1);
    expect(duplicate.granted).toEqual([]);
  });

  it('defines rewards for every activity that the daily board can generate', () => {
    const activityIds = [
      'greet-resident', 'share-hangout', 'kind-reply', 'visit-districts', 'stroll',
      'visit-homes', 'gather-materials', 'picnic', 'tea-date', 'stargazing',
      'browse-shops', 'dance', 'tend-garden', 'workshop-production', 'celebrate-birthday', 'attend-festival'
    ];
    for (const activityId of activityIds) {
      expect(NEXUS_DAILY_ACTIVITY_REWARDS[activityId], activityId).toBeDefined();
      expect(NEXUS_DAILY_ACTIVITY_REWARDS[activityId]!.amount).toBeGreaterThan(0);
      expect(NEXUS_DAILY_ACTIVITY_REWARDS[activityId]!.amount).toBeLessThanOrEqual(2);
    }
  });

  it('reports partial stack acceptance as both granted and ungranted amounts', () => {
    const start = createNexusActivityProgress('2027-01-01', definitions);
    const next = complete();
    let inventory = createDefaultInventory();
    // Fill 23 inventory stacks, then leave exactly one unit in the final stack.
    inventory = addInventoryItem(inventory, 'wood', INVENTORY_STACK_LIMIT * 23).inventory;
    inventory = addInventoryItem(inventory, 'petal', INVENTORY_STACK_LIMIT - 1).inventory;
    const result = grantCompletedWorldLifeRewards(inventory, start.missions, next.missions);
    expect(result.granted).toEqual([{ itemId: 'petal', amount: 1 }]);
    expect(result.ungranted).toEqual([{ itemId: 'petal', amount: 1 }]);
    expect(result.inventory.items.petal).toBe(INVENTORY_STACK_LIMIT);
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
