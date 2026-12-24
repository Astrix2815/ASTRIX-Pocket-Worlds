export type ActorFacingDirection = 'down' | 'down-left' | 'left' | 'up-left' | 'up' | 'up-right' | 'right' | 'down-right';

export interface MotionPoint {
  x: number;
  y: number;
}

/**
 * Frame-rate independent exponential damping for remote actor presentation.
 * Simulation/authoritative positions remain untouched; this only advances the
 * visual transform toward the newest ordered WebSocket snapshot.
 */
export function dampMotionPoint(
  current: MotionPoint,
  target: MotionPoint,
  deltaMs: number,
  responseMs = 72
): MotionPoint {
  if (![current.x, current.y, target.x, target.y].every(Number.isFinite)) {
    return { x: target.x, y: target.y };
  }
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return { ...current };
  if (!Number.isFinite(responseMs) || responseMs <= 0) return { ...target };

  const elapsed = Math.min(deltaMs, 100);
  const alpha = 1 - Math.exp(-elapsed / responseMs);
  const next = {
    x: current.x + (target.x - current.x) * alpha,
    y: current.y + (target.y - current.y) * alpha
  };

  // Avoid asymptotic one-pixel tails that can leave an actor visibly short
  // of its destination after a long idle period.
  return Math.hypot(target.x - next.x, target.y - next.y) <= 0.35
    ? { ...target }
    : next;
}

/** Apply the same pixel grid to a sprite and its camera-follow target. */
export function alignMotionPointToPixel(point: MotionPoint): MotionPoint {
  return { x: Math.round(point.x), y: Math.round(point.y) };
}


/** Resolve an eight-way facing from the same normalized vector used by movement. */
export function resolveFacingDirection(dx: number, dy: number): ActorFacingDirection {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return 'down';
  const horizontal = dx < 0 ? 'left' : 'right';
  const vertical = dy < 0 ? 'up' : 'down';
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < 0.0001) return vertical;
  if (absY < 0.0001) return horizontal;
  if (absX > absY * 2) return horizontal;
  if (absY > absX * 2) return vertical;
  return `${vertical}-${horizontal}` as ActorFacingDirection;
}
