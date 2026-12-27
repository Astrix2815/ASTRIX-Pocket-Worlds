export type ActorFacingDirection = 'down' | 'down-left' | 'left' | 'up-left' | 'up' | 'up-right' | 'right' | 'down-right';

/** Shared movement/animation contract in world pixels and real seconds. */
export const WORLD_MOVEMENT_STYLE = Object.freeze({
  walkSpeedPixelsPerSecond: 96, // 3 world tiles / second at 32px per tile
  runSpeedPixelsPerSecond: 144, // 4.5 world tiles / second while Shift is held
  walkFrameIntervalMs: 125, // 8 FPS, four-step walk cycle
  runFrameIntervalMs: 100 // 10 FPS, slightly quicker foot cadence when running
} as const);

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


export interface FixedStepFrame {
  accumulatorMs: number;
  steps: number;
  alpha: number;
}

/**
 * Consume a bounded fixed-step simulation clock.
 * Large frame stalls are capped so a suspended tab cannot trigger an unbounded
 * catch-up spiral. Rendering uses alpha between the last two simulation states.
 */
export function consumeFixedSteps(
  accumulatorMs: number,
  deltaMs: number,
  stepMs = 1000 / 60,
  maxSteps = 6
): FixedStepFrame {
  if (!Number.isFinite(stepMs) || stepMs <= 0 ||
      !Number.isInteger(maxSteps) || maxSteps < 1) {
    throw new RangeError('Fixed-step clock requires a positive step and maxSteps.');
  }
  const safeAccumulator = Number.isFinite(accumulatorMs)
    ? Math.max(0, accumulatorMs)
    : 0;
  const safeDelta = Number.isFinite(deltaMs)
    ? Math.max(0, deltaMs)
    : 0;
  const maximumFrameMs = stepMs * maxSteps;
  const accumulated = Math.min(safeAccumulator + safeDelta, maximumFrameMs);
  const steps = Math.min(maxSteps, Math.floor((accumulated + 1e-7) / stepMs));
  const remainder = Math.max(0, accumulated - steps * stepMs);
  return {
    accumulatorMs: remainder,
    steps,
    alpha: Math.min(1, remainder / stepMs)
  };
}
