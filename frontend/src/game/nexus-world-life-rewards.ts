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

/** Every activity emitted by the daily board has a matching, bounded material reward. */
export const NEXUS_DAILY_ACTIVITY_REWARDS: Readonly<Record<string, NexusWorldLifeReward>> = Object.freeze({
  'greet-resident': { itemId: 'petal', amount: 1 },
  'share-hangout': { itemId: 'leaf', amount: 1 },
  'kind-reply': { itemId: 'petal', amount: 1 },
  'visit-districts': { itemId: 'seed', amount: 1 },
  'stroll': { itemId: 'leaf', amount: 1 },
  'visit-homes': { itemId: 'wood', amount: 1 },
  'gather-materials': { itemId: 'seed', amount: 1 },
  'picnic': { itemId: 'leaf', amount: 2 },
  'tea-date': { itemId: 'glass_bead', amount: 1 },
  'stargazing': { itemId: 'glass_bead', amount: 1 },
  'browse-shops': { itemId: 'thread', amount: 1 },
  'dance': { itemId: 'petal', amount: 1 },
  'tend-garden': { itemId: 'seed', amount: 1 },
  'workshop-production': { itemId: 'thread', amount: 1 },
  'celebrate-birthday': { itemId: 'petal', amount: 2 },
  'attend-festival': { itemId: 'glass_bead', amount: 2 },
  // Retain legacy world-life activity aliases already present in saved mission definitions.
  'stroll-together': { itemId: 'leaf', amount: 1 },
  'hidden-object-hunt': { itemId: 'glass_bead', amount: 1 },
  'join-festival': { itemId: 'glass_bead', amount: 2 }
});

/** Apply rewards only when a mission crosses from incomplete to completed. */
export function grantCompletedNexusMissionRewards(
  inventory: InventoryState,
  previous: readonly NexusActivityMissionProgress[],
  next: readonly NexusActivityMissionProgress[],
  rewards: Readonly<Record<string, NexusWorldLifeReward>>
): { inventory: InventoryState; granted: readonly NexusWorldLifeReward[]; ungranted: readonly NexusWorldLifeReward[] } {
  let result = inventory;
  const granted: NexusWorldLifeReward[] = [];
  const ungranted: NexusWorldLifeReward[] = [];
  const wasCompleted = new Set(previous.filter((mission) => mission.completed).map((mission) => mission.id));

  for (const mission of next) {
    if (!mission.completed || wasCompleted.has(mission.id)) continue;
    const reward = rewards[mission.activityId] ?? rewards[mission.id];
    if (!reward) continue;
    const outcome = addInventoryItem(result, reward.itemId, reward.amount);
    result = outcome.inventory;
    if (outcome.added > 0) granted.push({ itemId: reward.itemId, amount: outcome.added });
    if (outcome.remaining > 0) ungranted.push({ itemId: reward.itemId, amount: outcome.remaining });
  }

  return { inventory: result, granted, ungranted };
}

export function grantCompletedWorldLifeRewards(
  inventory: InventoryState,
  previous: readonly NexusActivityMissionProgress[],
  next: readonly NexusActivityMissionProgress[]
): { inventory: InventoryState; granted: readonly NexusWorldLifeReward[]; ungranted: readonly NexusWorldLifeReward[] } {
  return grantCompletedNexusMissionRewards(inventory, previous, next, NEXUS_WORLD_LIFE_REWARDS);
}
