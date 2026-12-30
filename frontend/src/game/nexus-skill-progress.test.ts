import { describe, expect, it } from 'vitest';
import {
  createDefaultNexusSkillProgress,
  getNexusSkillAwardForEstateAction,
  getNexusSkillLevel,
  getNexusSkillLevelProgress,
  isValidNexusSkillProgress,
  NEXUS_SKILL_ACTION_LEDGER_LIMIT,
  NEXUS_SKILL_MAX_XP,
  recordNexusSkillXp
} from './nexus-skill-progress';

describe('Nexus skill mastery progression', () => {
  it('starts with four independent zeroed skills and ten progression levels', () => {
    const state = createDefaultNexusSkillProgress();
    expect(state.xp).toEqual({ gardening: 0, foraging: 0, crafting: 0, community: 0 });
    expect(getNexusSkillLevel(0)).toBe(0);
    expect(getNexusSkillLevel(100)).toBe(1);
    expect(getNexusSkillLevel(15_000)).toBe(10);
    expect(getNexusSkillLevelProgress(100)).toMatchObject({
      level: 1, currentLevelXp: 0, nextLevelXp: 280, remainingXp: 280, maxLevel: false
    });
    expect(getNexusSkillLevelProgress(15_000)).toMatchObject({
      level: 10, progress: 1, remainingXp: 0, maxLevel: true
    });
  });

  it('awards gardening, foraging, crafting and community XP from supported actions only', () => {
    const beforeMidnightUtc = new Date('2026-12-30T16:59:00.000Z');
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-gather', buildingId: 'city-building-greenhouse-02', interactionId: 'seedling'
    }, beforeMidnightUtc)).toMatchObject({
      skillId: 'foraging', xp: 20,
      actionId: 'foraging:gather:2026-12-30:city-building-greenhouse-02:seedling'
    });
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-crop', buildingId: 'city-building-garden-house-19', interactionId: 'potting', step: 'water'
    }, beforeMidnightUtc)?.skillId).toBe('gardening');
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-crop', buildingId: 'city-building-garden-house-19', interactionId: 'potting', step: 'harvest'
    }, new Date('2026-12-30T16:59:00.000Z'), '2026-12-28')?.actionId)
      .toContain('gardening:harvest:2026-12-28:');
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-order', buildingId: 'city-building-artisan-guild-08',
      interactionId: 'guild-board', orderId: 'guildhall-supply-delivery'
    }, beforeMidnightUtc)?.skillId).toBe('crafting');
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-festival', buildingId: 'city-building-market-workshop-05',
      interactionId: 'festival-board', festivalId: 'harvest'
    }, beforeMidnightUtc)?.skillId).toBe('community');
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-buy-stock', buildingId: 'city-building-market-workshop-05', interactionId: 'counter'
    }, beforeMidnightUtc)).toBeNull();
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-crop', buildingId: 'other-planter', interactionId: 'potting', step: 'harvest'
    }, beforeMidnightUtc)).toBeNull();
  });

  it('is idempotent, bounded and capped at level ten', () => {
    const initial = createDefaultNexusSkillProgress();
    const awarded = recordNexusSkillXp(initial, 'foraging', 20, 'foraging:gather:2026-12-30:spot');
    expect(awarded.xp.foraging).toBe(20);
    expect(recordNexusSkillXp(awarded, 'foraging', 20, 'foraging:gather:2026-12-30:spot')).toBe(awarded);

    const capped = recordNexusSkillXp({ ...awarded, xp: { ...awarded.xp, gardening: NEXUS_SKILL_MAX_XP - 5 } },
      'gardening', 35, 'gardening:harvest:2026-12-30:pot');
    expect(capped.xp.gardening).toBe(NEXUS_SKILL_MAX_XP);

    let rolling = createDefaultNexusSkillProgress();
    for (let index = 0; index < NEXUS_SKILL_ACTION_LEDGER_LIMIT + 80; index += 1) {
      rolling = recordNexusSkillXp(rolling, 'community', 1, 'community:festival:2026-12-30:event-' + index);
    }
    expect(rolling.awardedActionIds).toHaveLength(NEXUS_SKILL_ACTION_LEDGER_LIMIT);
    expect(isValidNexusSkillProgress(rolling)).toBe(true);
    expect(isValidNexusSkillProgress({
      ...rolling,
      xp: { ...rolling.xp, foraging: NEXUS_SKILL_MAX_XP + 1 }
    })).toBe(false);
    expect(recordNexusSkillXp(rolling, 'community', 101, 'community:too-much')).toBe(rolling);
  });
  it('awards crafting XP only from an identified recipe and deduplicates the same recipe within a town day', () => {
    const now = new Date('2026-12-30T09:00:00.000Z');
    const award = getNexusSkillAwardForEstateAction({
      action: 'city-craft',
      buildingId: 'city-building-artisan-guild-08',
      interactionId: 'craft-table',
      recipeId: 'petal-bookmark'
    }, now);
    expect(award).toEqual({
      skillId: 'crafting',
      xp: 20,
      actionId: 'crafting:recipe:2026-12-30:petal-bookmark'
    });
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-craft', recipeId: 'not-a-recipe'
    }, now)).toBeNull();
    const first = recordNexusSkillXp(createDefaultNexusSkillProgress(),
      award!.skillId, award!.xp, award!.actionId);
    const second = recordNexusSkillXp(first, award!.skillId, award!.xp, award!.actionId);
    expect(first.xp.crafting).toBe(20);
    expect(second).toBe(first);
  });

});
