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
import { NEXUS_CITY_FESTIVAL_SERVICES } from './nexus-city-economy';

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
      interactionId: 'counter', festivalId: 'harvest'
    }, new Date('2026-09-22T03:00:00.000Z'))?.skillId).toBe('community');
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-festival', buildingId: 'city-building-market-workshop-05',
      interactionId: 'festival-board', festivalId: 'harvest'
    }, beforeMidnightUtc)).toBeNull();
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-buy-stock', buildingId: 'city-building-market-workshop-05', interactionId: 'counter'
    }, beforeMidnightUtc)).toBeNull();
    expect(getNexusSkillAwardForEstateAction({
      action: 'city-crop', buildingId: 'other-planter', interactionId: 'potting', step: 'harvest'
    }, beforeMidnightUtc)).toBeNull();
  });

  it('mirrors all twelve server Festival station XP markers and preserves the four legacy markers', () => {
    const dates = {
      bloomlight: new Date('2026-03-20T03:00:00.000Z'),
      starfall: new Date('2026-06-21T11:00:00.000Z'),
      harvest: new Date('2026-09-22T03:00:00.000Z'),
      snowglow: new Date('2026-12-20T10:00:00.000Z')
    } as const;
    const legacyStations = new Set([
      'bloomlight:city-building-greenhouse-02:seed-box',
      'starfall:city-building-observatory-09:telescope',
      'harvest:city-building-market-workshop-05:counter',
      'snowglow:city-building-riverside-inn-13:hearth'
    ]);
    expect(NEXUS_CITY_FESTIVAL_SERVICES).toHaveLength(12);
    const awards = NEXUS_CITY_FESTIVAL_SERVICES.map((station) => {
      const award = getNexusSkillAwardForEstateAction({
        action: 'city-festival',
        festivalId: station.id,
        buildingId: station.buildingId,
        interactionId: station.interactionId
      }, dates[station.id]);
      expect(award, station.id + ':' + station.interactionId).not.toBeNull();
      expect(award).toMatchObject({ skillId: 'community', xp: 35 });
      const key = station.id + ':' + station.buildingId + ':' + station.interactionId;
      const suffix = legacyStations.has(key) ? '' : ':' + station.buildingId + ':' + station.interactionId;
      expect(award?.actionId).toBe(
        'community:festival:' + dates[station.id].toISOString().slice(0, 10) + ':' + station.id + suffix
      );
      return award!;
    });
    expect(new Set(awards.map((award) => award.actionId)).size).toBe(12);

    const state = awards.slice(0, 2).reduce(
      (current, award) => recordNexusSkillXp(current, award.skillId, award.xp, award.actionId),
      createDefaultNexusSkillProgress()
    );
    expect(state.xp.community).toBe(70);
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
