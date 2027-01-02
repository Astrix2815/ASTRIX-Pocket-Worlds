export const NEXUS_SKILL_IDS = ['gardening', 'foraging', 'crafting', 'community'] as const;
export type NexusSkillId = (typeof NEXUS_SKILL_IDS)[number];

export const NEXUS_SKILL_MAX_XP = 15_000;
export const NEXUS_SKILL_LEVEL_THRESHOLDS = Object.freeze([
  0, 100, 380, 770, 1_300, 2_150, 3_300, 4_800, 6_900, 10_000, 15_000
] as const);
export const NEXUS_SKILL_ACTION_LEDGER_LIMIT = 512;

export interface NexusSkillProgressState {
  schemaVersion: 1;
  xp: Record<NexusSkillId, number>;
  awardedActionIds: string[];
}

export interface NexusSkillActionInput {
  action: string;
  buildingId?: string;
  interactionId?: string;
  orderId?: string;
  festivalId?: string;
  step?: string;
  plotId?: string;
  recipeId?: string;
}

export interface NexusSkillAward {
  skillId: NexusSkillId;
  xp: number;
  actionId: string;
}

const ACTION_ID_PATTERN = /^[a-z0-9][a-z0-9:_-]{0,179}$/;

export function createDefaultNexusSkillProgress(): NexusSkillProgressState {
  return {
    schemaVersion: 1,
    xp: { gardening: 0, foraging: 0, crafting: 0, community: 0 },
    awardedActionIds: []
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidNexusSkillProgress(value: unknown): value is NexusSkillProgressState {
  if (!isRecord(value) || value.schemaVersion !== 1 ||
      Object.keys(value).some((key) => !['schemaVersion', 'xp', 'awardedActionIds'].includes(key)) ||
      !isRecord(value.xp) || !Array.isArray(value.awardedActionIds)) return false;
  const xp = value.xp;
  const awardedActionIds = value.awardedActionIds;
  if (Object.keys(xp).length !== NEXUS_SKILL_IDS.length ||
      NEXUS_SKILL_IDS.some((id) => !Object.prototype.hasOwnProperty.call(xp, id)) ||
      Object.keys(xp).some((key) => !(NEXUS_SKILL_IDS as readonly string[]).includes(key)) ||
      !NEXUS_SKILL_IDS.every((id) => Number.isSafeInteger(xp[id]) &&
        (xp[id] as number) >= 0 && (xp[id] as number) <= NEXUS_SKILL_MAX_XP) ||
      awardedActionIds.length > NEXUS_SKILL_ACTION_LEDGER_LIMIT ||
      !awardedActionIds.every((id) => typeof id === 'string' && ACTION_ID_PATTERN.test(id)) ||
      new Set(awardedActionIds).size !== awardedActionIds.length) return false;
  return true;
}

export function recordNexusSkillXp(
  current: NexusSkillProgressState,
  skillId: NexusSkillId,
  amount: number,
  actionId: string
): NexusSkillProgressState {
  if (!isValidNexusSkillProgress(current) ||
      !(NEXUS_SKILL_IDS as readonly string[]).includes(skillId) ||
      !Number.isSafeInteger(amount) || amount < 1 || amount > 100 ||
      !ACTION_ID_PATTERN.test(actionId) ||
      current.awardedActionIds.includes(actionId)) return current;

  return {
    schemaVersion: 1,
    xp: {
      ...current.xp,
      [skillId]: Math.min(NEXUS_SKILL_MAX_XP, current.xp[skillId] + amount)
    },
    awardedActionIds: [...current.awardedActionIds, actionId].slice(-NEXUS_SKILL_ACTION_LEDGER_LIMIT)
  };
}

export function getNexusSkillLevel(xp: number): number {
  const safeXp = Number.isSafeInteger(xp) ? Math.max(0, Math.min(NEXUS_SKILL_MAX_XP, xp)) : 0;
  for (let level = NEXUS_SKILL_LEVEL_THRESHOLDS.length - 1; level >= 0; level -= 1) {
    if (safeXp >= NEXUS_SKILL_LEVEL_THRESHOLDS[level]) return level;
  }
  return 0;
}

export function getNexusSkillLevelProgress(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
  remainingXp: number;
  maxLevel: boolean;
} {
  const safeXp = Number.isSafeInteger(xp) ? Math.max(0, Math.min(NEXUS_SKILL_MAX_XP, xp)) : 0;
  const level = getNexusSkillLevel(safeXp);
  if (level >= 10) {
    return { level, currentLevelXp: 0, nextLevelXp: 0, progress: 1, remainingXp: 0, maxLevel: true };
  }
  const currentThreshold = NEXUS_SKILL_LEVEL_THRESHOLDS[level];
  const nextThreshold = NEXUS_SKILL_LEVEL_THRESHOLDS[level + 1];
  const currentLevelXp = safeXp - currentThreshold;
  const nextLevelXp = nextThreshold - currentThreshold;
  return {
    level,
    currentLevelXp,
    nextLevelXp,
    progress: nextLevelXp > 0 ? currentLevelXp / nextLevelXp : 0,
    remainingXp: nextThreshold - safeXp,
    maxLevel: false
  };
}

function townDateKey(now: Date): string {
  return new Date(now.getTime() + 420 * 60_000).toISOString().slice(0, 10);
}

/** Shared XP rules for offline play; the online API mirrors these using server-side constants. */
export function getNexusSkillAwardForEstateAction(
  action: NexusSkillActionInput,
  now: Date,
  plantedDay?: string
): NexusSkillAward | null {
  if (!action || !Number.isFinite(now.getTime())) return null;
  const day = townDateKey(now);

  if (action.action === 'city-gather' &&
      typeof action.buildingId === 'string' && typeof action.interactionId === 'string') {
    return {
      skillId: 'foraging',
      xp: 20,
      actionId: 'foraging:gather:' + day + ':' + action.buildingId + ':' + action.interactionId
    };
  }

  if (action.action === 'city-crop' &&
      action.buildingId === 'city-building-garden-house-19' &&
      action.interactionId === 'potting' &&
      ['plant', 'water', 'harvest'].includes(action.step ?? '')) {
    const step = action.step as 'plant' | 'water' | 'harvest';
    const actionDate = step === 'harvest' && plantedDay && /^\d{4}-\d{2}-\d{2}$/.test(plantedDay)
      ? plantedDay
      : day;
    return {
      skillId: 'gardening',
      xp: step === 'plant' ? 5 : step === 'water' ? 8 : 35,
      actionId: 'gardening:' + step + ':' + actionDate + ':' + action.buildingId + ':' + action.interactionId
    };
  }

  if (action.action === 'city-order' && typeof action.orderId === 'string') {
    return {
      skillId: 'crafting',
      xp: 30,
      actionId: 'crafting:order:' + day + ':' + action.orderId
    };
  }

  if (action.action === 'city-craft' && typeof action.recipeId === 'string') {
    const recipeXp: Readonly<Record<string, number>> = {
      'petal-bookmark': 20,
      'woven-lantern': 30,
      'garden-stool': 40,
      'starwind-chime': 50
    };
    const xp = recipeXp[action.recipeId];
    if (xp === undefined) return null;
    return {
      skillId: 'crafting',
      xp,
      actionId: 'crafting:recipe:' + day + ':' + action.recipeId
    };
  }

  if (action.action === 'build-house' && typeof action.plotId === 'string') {
    return {
      skillId: 'crafting',
      xp: 60,
      actionId: 'crafting:house:' + action.plotId
    };
  }

  if (action.action === 'city-festival' &&
      typeof action.festivalId === 'string' &&
      typeof action.buildingId === 'string' &&
      typeof action.interactionId === 'string') {
    const festivalStations: Readonly<Record<string, Readonly<Record<string, {
      buildingId: string; interactionId: string; legacyClaim?: boolean;
    }>>>> = {
      bloomlight: {
        seedSwap: { buildingId: 'city-building-greenhouse-02', interactionId: 'seed-box', legacyClaim: true },
        flowerWeaving: { buildingId: 'city-building-greenhouse-02', interactionId: 'seedling' },
        pollinatorTrail: { buildingId: 'city-building-greenhouse-02', interactionId: 'watering' }
      },
      starfall: {
        constellationSketch: { buildingId: 'city-building-observatory-09', interactionId: 'star-chart' },
        wishLantern: { buildingId: 'city-building-observatory-09', interactionId: 'orrery' },
        meteorWatch: { buildingId: 'city-building-observatory-09', interactionId: 'telescope', legacyClaim: true }
      },
      harvest: {
        marketTasting: { buildingId: 'city-building-market-workshop-05', interactionId: 'counter', legacyClaim: true },
        recipeExchange: { buildingId: 'city-building-market-workshop-07', interactionId: 'dough-table' },
        pumpkinWeighIn: { buildingId: 'city-building-market-workshop-05', interactionId: 'shelf' }
      },
      snowglow: {
        lanternCraft: { buildingId: 'city-building-artisan-guild-08', interactionId: 'craft-table' },
        warmDrinkShare: { buildingId: 'city-building-riverside-inn-13', interactionId: 'hearth', legacyClaim: true },
        snowSculpture: { buildingId: 'city-building-forest-cabin-17', interactionId: 'hearth' }
      }
    };
    const stations = Object.values(festivalStations[action.festivalId] ?? {});
    const station = stations.find((candidate) =>
      candidate.buildingId === action.buildingId &&
      candidate.interactionId === action.interactionId
    );
    if (!station) return null;
    // The three original festival stations keep their historical XP marker so
    // old Player Save v8 skill ledgers remain idempotent. Added stations get a
    // separate award marker and cannot suppress XP for the original activity.
    const suffix = station.legacyClaim ? '' : ':' + action.buildingId + ':' + action.interactionId;
    return {
      skillId: 'community',
      xp: 35,
      actionId: 'community:festival:' + day + ':' + action.festivalId + suffix
    };
  }

  return null;
}
