import { describe, expect, it } from 'vitest';
import { createNexusActivityProgress, isValidNexusActivityProgress, mergeNexusActivityProgress, parseNexusActivityProgress, recordNexusActivityAction, serializeNexusActivityProgress } from './nexus-activity-progress';

describe('Nexus activity mission progress', () => {
  it('records matching gameplay actions and completes a bounded objective', () => {
    const initial = createNexusActivityProgress('2027-01-04', [
      { id: 'daily-photo', activityId: 'photo-walk', goal: 2 }
    ]);
    const one = recordNexusActivityAction(initial, {
      actionId: 'photo:001', activityId: 'photo-walk', townDate: '2027-01-04'
    });
    const two = recordNexusActivityAction(one, {
      actionId: 'photo:002', activityId: 'photo-walk', townDate: '2027-01-04'
    });

    expect(one.missions[0]).toMatchObject({ progress: 1, completed: false });
    expect(two.missions[0]).toMatchObject({ progress: 2, completed: true });
  });

  it('ignores repeated action IDs and repeated target IDs for distinct-target tasks', () => {
    const initial = createNexusActivityProgress('2027-01-04', [
      { id: 'say-hello', activityId: 'greet-resident', goal: 2, distinctTargets: true }
    ]);
    const first = recordNexusActivityAction(initial, {
      actionId: 'hello:001', activityId: 'greet-resident', targetId: 'npc_mira', townDate: '2027-01-04'
    });
    const duplicateAction = recordNexusActivityAction(first, {
      actionId: 'hello:001', activityId: 'greet-resident', targetId: 'npc_clover', townDate: '2027-01-04'
    });
    const duplicateTarget = recordNexusActivityAction(first, {
      actionId: 'hello:002', activityId: 'greet-resident', targetId: 'npc_mira', townDate: '2027-01-04'
    });
    const secondTarget = recordNexusActivityAction(duplicateTarget, {
      actionId: 'hello:003', activityId: 'greet-resident', targetId: 'npc_clover', townDate: '2027-01-04'
    });

    expect(duplicateAction).toBe(first);
    expect(duplicateTarget).toBe(first);
    expect(secondTarget.missions[0]).toMatchObject({ progress: 2, completed: true });
  });

  it('counts two different shop visits once each and ignores repeat visits to the same shop', () => {
    const initial = createNexusActivityProgress('2027-01-04', [
      { id: 'daily-shops', activityId: 'browse-shops', goal: 2, distinctTargets: true }
    ]);
    const first = recordNexusActivityAction(initial, {
      actionId: 'shop:market-hall:01', activityId: 'browse-shops',
      targetId: 'city-building-market-hall-01', townDate: '2027-01-04'
    });
    const repeat = recordNexusActivityAction(first, {
      actionId: 'shop:market-hall:02', activityId: 'browse-shops',
      targetId: 'city-building-market-hall-01', townDate: '2027-01-04'
    });
    const second = recordNexusActivityAction(repeat, {
      actionId: 'shop:general-store:01', activityId: 'browse-shops',
      targetId: 'city-building-general-store-03', townDate: '2027-01-04'
    });
    expect(first.missions[0]).toMatchObject({ progress: 1, completed: false });
    expect(repeat).toBe(first);
    expect(second.missions[0]).toMatchObject({ progress: 2, completed: true });
    expect(parseNexusActivityProgress(serializeNexusActivityProgress(second))).toEqual(second);
  });

  it('counts distinct hidden-find material drops toward the daily gathering mission', () => {
    const initial = createNexusActivityProgress('2027-01-04', [
      { id: 'daily-gather', activityId: 'gather-materials', goal: 3 }
    ]);
    const first = recordNexusActivityAction(initial, {
      actionId: 'collect:hidden-01', activityId: 'gather-materials',
      targetId: 'hidden-01', townDate: '2027-01-04'
    });
    const duplicate = recordNexusActivityAction(first, {
      actionId: 'collect:hidden-01', activityId: 'gather-materials',
      targetId: 'hidden-01', townDate: '2027-01-04'
    });
    const second = recordNexusActivityAction(duplicate, {
      actionId: 'collect:hidden-02', activityId: 'gather-materials',
      targetId: 'hidden-02', townDate: '2027-01-04'
    });
    expect(first.missions[0]).toMatchObject({ progress: 1, completed: false });
    expect(duplicate).toBe(first);
    expect(second.missions[0]).toMatchObject({ progress: 2, completed: false });
  });

  it('rejects malformed optional target and event IDs instead of silently accepting them', () => {
    const state = createNexusActivityProgress('2027-01-04', [
      { id: 'daily-photo', activityId: 'photo-walk', goal: 1 }
    ]);
    expect(() => recordNexusActivityAction(state, {
      actionId: 'photo:001', activityId: 'photo-walk', townDate: '2027-01-04',
      targetId: 'contains spaces'
    })).toThrow(/identity or town date is invalid/);
    expect(() => recordNexusActivityAction(state, {
      actionId: 'photo:002', activityId: 'photo-walk', townDate: '2027-01-04',
      eventId: 'bad/event'
    })).toThrow(/identity or town date is invalid/);
  });

  it('rejects target ledgers attached to missions that do not require distinct targets', () => {
    const state = createNexusActivityProgress('2027-01-04', [
      { id: 'daily-photo', activityId: 'photo-walk', goal: 1 }
    ]);
    const malformed = {
      ...state,
      missions: [{ ...state.missions[0]!, countedTargetIds: ['npc_mira'] }]
    };
    expect(isValidNexusActivityProgress(malformed)).toBe(false);
  });

  it('does not allow stale-day activity actions to progress a new town day', () => {
    const state = createNexusActivityProgress('2027-01-05', [
      { id: 'daily-stroll', activityId: 'stroll-together', goal: 1 }
    ]);
    const stale = recordNexusActivityAction(state, {
      actionId: 'stroll:old', activityId: 'stroll-together', townDate: '2027-01-04'
    });
    expect(stale).toBe(state);
    expect(stale.missions[0]?.progress).toBe(0);
  });

  it('round-trips progress without changing stable identities', () => {
    const initial = createNexusActivityProgress('2027-01-04', [
      { id: 'daily-fishing', activityId: 'pond-fishing', goal: 1 }
    ]);
    const progressed = recordNexusActivityAction(initial, {
      actionId: 'fish:catch:01', activityId: 'pond-fishing', townDate: '2027-01-04'
    });
    const serialized = serializeNexusActivityProgress(progressed);
    expect(parseNexusActivityProgress(serialized)).toEqual(progressed);
    expect(isValidNexusActivityProgress(progressed)).toBe(true);
  });

  it('rejects malformed mission definitions and corrupted progress', () => {
    expect(() => createNexusActivityProgress('not-a-date', [
      { id: 'bad-date', activityId: 'photo-walk', goal: 1 }
    ])).toThrow();
    expect(() => createNexusActivityProgress('2027-01-04', [
      { id: 'not-known', activityId: 'not-a-real-action' as never, goal: 1 }
    ])).toThrow();
    const valid = createNexusActivityProgress('2027-01-04', [
      { id: 'daily-photo', activityId: 'photo-walk', goal: 1 }
    ]);
    expect(isValidNexusActivityProgress({ ...valid, extra: true })).toBe(false);
    expect(() => parseNexusActivityProgress('{broken')).toThrow();
  });

  it('merges same-day progress from two devices without double-counting distinct targets', () => {
    const definitions = [
      { id: 'daily-2027-01-04-greet-resident', activityId: 'greet-resident' as const, goal: 3, distinctTargets: true },
      { id: 'daily-2027-01-04-stroll', activityId: 'stroll' as const, goal: 4 }
    ];
    const first = createNexusActivityProgress('2027-01-04', definitions);
    const second = createNexusActivityProgress('2027-01-04', definitions);
    const firstProgress = recordNexusActivityAction(first, {
      actionId: 'greet-device-a', activityId: 'greet-resident', targetId: 'npc_mira', townDate: '2027-01-04'
    });
    const secondProgress = recordNexusActivityAction(second, {
      actionId: 'greet-device-b', activityId: 'greet-resident', targetId: 'npc_pip', townDate: '2027-01-04'
    });
    const combined = mergeNexusActivityProgress(firstProgress, secondProgress);
    expect(isValidNexusActivityProgress(combined)).toBe(true);
    expect(combined.missions[0]).toMatchObject({
      progress: 2, completed: false, countedTargetIds: ['npc_mira', 'npc_pip']
    });
    expect(combined.missions[0]?.completedActionIds).toHaveLength(2);
    expect(() => mergeNexusActivityProgress(
      createNexusActivityProgress('2027-01-04', definitions),
      createNexusActivityProgress('2027-01-05', definitions)
    )).toThrow();
  });

  it('supports daily-board mission IDs and enforces their specific NPC or event target', () => {
    const initial = createNexusActivityProgress('2027-01-04', [
      { id: 'daily-2027-01-04-greet-resident', activityId: 'greet-resident', goal: 1, targetId: 'npc_mira' },
      { id: 'daily-2027-01-04-festival-bloomlight', activityId: 'attend-festival', goal: 1, eventId: 'bloomlight' }
    ]);
    const wrongNpc = recordNexusActivityAction(initial, {
      actionId: 'wave:wrong', activityId: 'greet-resident', targetId: 'npc_clover', townDate: '2027-01-04'
    });
    const rightNpc = recordNexusActivityAction(wrongNpc, {
      actionId: 'wave:right', activityId: 'greet-resident', targetId: 'npc_mira', townDate: '2027-01-04'
    });
    const wrongFestival = recordNexusActivityAction(rightNpc, {
      actionId: 'festival:wrong', activityId: 'attend-festival', eventId: 'starfall', townDate: '2027-01-04'
    });
    const rightFestival = recordNexusActivityAction(wrongFestival, {
      actionId: 'festival:right', activityId: 'attend-festival', eventId: 'bloomlight', townDate: '2027-01-04'
    });
    expect(rightNpc.missions[0]).toMatchObject({ progress: 1, completed: true });
    expect(wrongFestival.missions[1]?.progress).toBe(0);
    expect(rightFestival.missions[1]).toMatchObject({ progress: 1, completed: true });
    expect(parseNexusActivityProgress(serializeNexusActivityProgress(rightFestival))).toEqual(rightFestival);
  });
});


describe('Nexus workshop daily activity compatibility', () => {
  it('accepts workshop-production as a supported persisted daily mission', () => {
    const state = createNexusActivityProgress('2027-01-01', [
      { id: 'daily-workshop', activityId: 'workshop-production', goal: 1 }
    ]);
    const next = recordNexusActivityAction(state, {
      actionId: 'workshop:2027-01-01:petal-bookmark',
      townDate: '2027-01-01',
      activityId: 'workshop-production',
      targetId: 'petal-bookmark'
    });
    expect(next.missions[0]).toMatchObject({ progress: 1, completed: true });
  });
});
