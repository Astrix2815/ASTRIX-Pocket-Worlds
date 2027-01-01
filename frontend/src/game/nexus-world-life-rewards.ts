import { addInventoryItem, type InventoryItemId, type InventoryState } from './inventory';
import type { NexusActivityMissionProgress } from './nexus-activity-progress';

export interface NexusWorldLifeReward {
  itemId: InventoryItemId;
  amount: number;
}

export const NEXUS_WORLD_LIFE_REWARDS: Readonly<Record<string, NexusWorldLifeReward>> = Object.freeze({
  'daily-residents': { itemId: 'petal', amount: 2 },
  'daily-stroll': { itemId: 'leaf', amount: 2 },
  'daily-shops': { itemId: 'thread', amount: 1 },
  'daily-discoveries': { itemId: 'seed', amount: 2 }
});

/** Apply rewards only for missions that have just crossed into completed state. */
export function grantCompletedWorldLifeRewards(
  inventory: InventoryState,
  previous: readonly NexusActivityMissionProgress[],
  next: readonly NexusActivityMissionProgress[]
): { inventory: InventoryState; granted: readonly NexusWorldLifeReward[]; ungranted: readonly NexusWorldLifeReward[] } {
  let result = inventory;
  const granted: NexusWorldLifeReward[] = [];
  const ungranted: NexusWorldLifeReward[] = [];
  const wasCompleted = new Set(previous.filter((mission) => mission.completed).map((mission) => mission.id));

  for (const mission of next) {
    if (!mission.completed || wasCompleted.has(mission.id)) continue;
    const reward = NEXUS_WORLD_LIFE_REWARDS[mission.id];
    if (!reward) continue;
    const outcome = addInventoryItem(result, reward.itemId, reward.amount);
    result = outcome.inventory;
    if (outcome.added === reward.amount) granted.push(reward);
    else ungranted.push({ itemId: reward.itemId, amount: outcome.remaining });
  }

  return { inventory: result, granted, ungranted };
}
