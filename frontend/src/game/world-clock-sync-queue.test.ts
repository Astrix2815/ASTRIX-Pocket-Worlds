import { describe, expect, it } from 'vitest';
import {
  enqueueWorldClockSyncAction,
  getWorldClockVisibilityAction,
  mergeAuthoritativeWorldClock,
  takeNextWorldClockSyncAction,
  type QueuedWorldClockSyncAction
} from './world-clock-sync-queue';

describe('online WorldClock action queue', () => {
  it('preserves pause and resume while coalescing an already in-flight heartbeat', () => {
    let queue: QueuedWorldClockSyncAction[] = [];
    queue = enqueueWorldClockSyncAction(queue, 'tick', 'pause');
    queue = enqueueWorldClockSyncAction(queue, 'tick', 'resume');
    queue = enqueueWorldClockSyncAction(queue, 'tick', 'tick');
    queue = enqueueWorldClockSyncAction(queue, 'tick', 'tick');
    expect(queue.map((item) => item.action)).toEqual(['pause', 'resume']);
  });

  it('does not queue a duplicate sleep while one is in flight or pending', () => {
    expect(enqueueWorldClockSyncAction([], 'sleep', 'sleep')).toEqual([]);
    const once = enqueueWorldClockSyncAction([], 'tick', 'sleep');
    expect(enqueueWorldClockSyncAction(once, 'tick', 'sleep')).toEqual(once);
  });

  it('retains the final shutdown pause and skips stale gameplay actions', () => {
    const queue: QueuedWorldClockSyncAction[] = [
      { action: 'resume', allowDuringShutdown: false },
      { action: 'tick', allowDuringShutdown: false },
      { action: 'pause', allowDuringShutdown: true }
    ];
    const next = takeNextWorldClockSyncAction(queue, true);
    expect(next.next).toEqual({ action: 'pause', allowDuringShutdown: true });
    expect(next.remaining).toEqual([
      { action: 'resume', allowDuringShutdown: false },
      { action: 'tick', allowDuringShutdown: false }
    ]);
  });

  it('keeps action order while the scene is active', () => {
    const queue: QueuedWorldClockSyncAction[] = [
      { action: 'sleep', allowDuringShutdown: false },
      { action: 'pause', allowDuringShutdown: false }
    ];
    expect(takeNextWorldClockSyncAction(queue, false)).toEqual({
      next: queue[0],
      remaining: [queue[1]]
    });
  });
  it('merges only the authoritative clock and preserves every other local save field', () => {
    const local = {
      worldClock: { worldTimeMs: 100, realMsRemainder: 0, paused: false, serverSyncAt: null, schemaVersion: 2 as const },
      inventory: { items: { wood: 42 } },
      estate: { coins: 1_200, buildings: [{ plotId: 'lot-northwest' }] },
      npcChat: { conversations: { npc_mira: { rapport: 37 } } },
      worldSystems: { skillProgress: { gardening: 12 } }
    };
    const authoritative = {
      worldTimeMs: 200, realMsRemainder: 125, paused: true,
      serverSyncAt: '2026-12-31T03:30:00.000Z', schemaVersion: 2 as const
    };
    const merged = mergeAuthoritativeWorldClock(local, authoritative);
    expect(merged.worldClock).toEqual(authoritative);
    expect(merged.inventory).toBe(local.inventory);
    expect(merged.estate).toBe(local.estate);
    expect(merged.npcChat).toBe(local.npcChat);
    expect(merged.worldSystems).toBe(local.worldSystems);
  });

  it('keeps server time paused when PlayScene starts in a hidden tab', () => {
    expect(getWorldClockVisibilityAction(true)).toBe('pause');
    expect(getWorldClockVisibilityAction(false)).toBe('resume');
  });

});
