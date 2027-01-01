import { describe, expect, it } from 'vitest';
import {
  enqueueWorldClockSyncAction,
  takeNextWorldClockSyncAction,
  type QueuedWorldClockSyncAction
} from './world-clock-sync-queue';

describe('online WorldClock action queue', () => {
  it('preserves pause and resume transitions while coalescing redundant heartbeats', () => {
    let queue: QueuedWorldClockSyncAction[] = [];
    queue = enqueueWorldClockSyncAction(queue, 'tick', 'pause');
    queue = enqueueWorldClockSyncAction(queue, 'tick', 'resume');
    queue = enqueueWorldClockSyncAction(queue, 'tick', 'tick');
    queue = enqueueWorldClockSyncAction(queue, 'tick', 'tick');
    expect(queue.map((item) => item.action)).toEqual(['pause', 'resume', 'tick']);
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
});
