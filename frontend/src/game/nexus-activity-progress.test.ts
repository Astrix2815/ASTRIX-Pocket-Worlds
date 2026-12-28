import { describe, expect, it } from 'vitest';
import { createNexusActivityProgress, isValidNexusActivityProgress, parseNexusActivityProgress, recordNexusActivityAction, serializeNexusActivityProgress } from './nexus-activity-progress';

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
});
