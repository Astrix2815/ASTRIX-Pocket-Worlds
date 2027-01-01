import type { WorldClockState } from '../core/world-clock';

export function mergeAuthoritativeWorldClock<T extends { worldClock: WorldClockState }>(
  localSave: T,
  authoritativeClock: WorldClockState
): T {
  // Cloud clock synchronization owns only the world clock field. Preserve
  // local inventory, estate, NPC relationships and gameplay progress.
  return { ...localSave, worldClock: authoritativeClock };
}

export type WorldClockSyncAction = 'resume' | 'tick' | 'pause' | 'sleep';

export function getWorldClockVisibilityAction(hidden: boolean): 'pause' | 'resume' {
  return hidden ? 'pause' : 'resume';
}

export interface QueuedWorldClockSyncAction {
  action: WorldClockSyncAction;
  allowDuringShutdown: boolean;
}

/** Queue state transitions instead of silently dropping them behind an in-flight request. */
export function enqueueWorldClockSyncAction(
  queue: readonly QueuedWorldClockSyncAction[],
  inFlightAction: WorldClockSyncAction | undefined,
  action: WorldClockSyncAction,
  allowDuringShutdown = false
): QueuedWorldClockSyncAction[] {
  // A single later heartbeat is enough to catch up with server time.
  if (action === 'tick' && (inFlightAction === 'tick' || queue.some((item) => item.action === 'tick'))) {
    return [...queue];
  }
  // Repeated taps while Sleep is being processed must not advance multiple days.
  if (action === 'sleep' && (inFlightAction === 'sleep' || queue.some((item) => item.action === 'sleep'))) {
    return [...queue];
  }
  const last = queue[queue.length - 1];
  if (last?.action === action) {
    return queue.map((item, index) => index === queue.length - 1
      ? { ...item, allowDuringShutdown: item.allowDuringShutdown || allowDuringShutdown }
      : item);
  }
  return [...queue, { action, allowDuringShutdown }];
}

/** During shutdown, skip stale gameplay work but retain the final explicit pause. */
export function takeNextWorldClockSyncAction(
  queue: readonly QueuedWorldClockSyncAction[],
  shuttingDown: boolean
): { next?: QueuedWorldClockSyncAction; remaining: QueuedWorldClockSyncAction[] } {
  const index = queue.findIndex((item) => !shuttingDown || item.allowDuringShutdown);
  if (index < 0) return { remaining: [] };
  return {
    next: queue[index],
    remaining: [...queue.slice(0, index), ...queue.slice(index + 1)]
  };
}
