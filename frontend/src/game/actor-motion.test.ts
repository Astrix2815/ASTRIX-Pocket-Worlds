import { describe, expect, it } from 'vitest';
import { alignMotionPointToPixel, consumeFixedSteps, dampMotionPoint, resolveFacingDirection, WORLD_MOVEMENT_STYLE } from './actor-motion';

describe('shared world movement tuning', () => {
  it('uses cozy-sim walk/run speeds and integer-pixel animation timing', () => {
    expect(WORLD_MOVEMENT_STYLE.walkSpeedPixelsPerSecond / 32).toBe(3);
    expect(WORLD_MOVEMENT_STYLE.runSpeedPixelsPerSecond / 32).toBe(4.5);
    expect(WORLD_MOVEMENT_STYLE.walkFrameIntervalMs).toBe(125);
    expect(WORLD_MOVEMENT_STYLE.runFrameIntervalMs).toBe(100);
  });
});

describe('remote actor motion presentation', () => {
  it('moves toward a target without overshooting or reversing', () => {
    const target = { x: 96, y: 64 };
    let current = { x: 32, y: 32 };
    let previousDistance = Math.hypot(target.x - current.x, target.y - current.y);
    for (let frame = 0; frame < 30; frame += 1) {
      current = dampMotionPoint(current, target, 16.667);
      const distance = Math.hypot(target.x - current.x, target.y - current.y);
      expect(distance).toBeLessThanOrEqual(previousDistance);
      previousDistance = distance;
    }
    expect(current.x).toBeCloseTo(target.x, 1);
    expect(current.y).toBeCloseTo(target.y, 1);
  });

  it('continues smoothly when a new network target arrives mid-motion', () => {
    let current = { x: 32, y: 32 };
    current = dampMotionPoint(current, { x: 64, y: 32 }, 50);
    const beforeUpdate = { ...current };
    const afterUpdate = dampMotionPoint(current, { x: 64, y: 64 }, 16.667);
    expect(afterUpdate.x).toBeGreaterThanOrEqual(beforeUpdate.x);
    expect(afterUpdate.y).toBeGreaterThan(beforeUpdate.y);
    expect(afterUpdate.x).toBeLessThan(64);
    expect(afterUpdate.y).toBeLessThan(64);
  });

  it('is frame-rate independent over equal elapsed time', () => {
    const target = { x: 160, y: 96 };
    let at30 = { x: 0, y: 0 };
    let at60 = { x: 0, y: 0 };
    for (let i = 0; i < 30; i += 1) at30 = dampMotionPoint(at30, target, 1000 / 30);
    for (let i = 0; i < 60; i += 1) at60 = dampMotionPoint(at60, target, 1000 / 60);
    expect(at30.x).toBeCloseTo(at60.x, 1);
    expect(at30.y).toBeCloseTo(at60.y, 1);
  });

  it('snaps sprite and camera coordinates onto the same pixel grid', () => {
    expect(alignMotionPointToPixel({ x: 32.49, y: 47.51 })).toEqual({ x: 32, y: 48 });
  });

  it('does not move for a non-positive delta and handles invalid response values', () => {
    expect(dampMotionPoint({ x: 1, y: 2 }, { x: 10, y: 20 }, 0)).toEqual({ x: 1, y: 2 });
    expect(dampMotionPoint({ x: 1, y: 2 }, { x: 10, y: 20 }, 1, 0)).toEqual({ x: 10, y: 20 });
  });
});


describe('eight-way character facing', () => {
  it.each([
    [0, 1, 'down'],
    [0, -1, 'up'],
    [-1, 0, 'left'],
    [1, 0, 'right'],
    [-1, -1, 'up-left'],
    [1, -1, 'up-right'],
    [-1, 1, 'down-left'],
    [1, 1, 'down-right']
  ] as const)('resolves vector (%s, %s) to %s', (dx, dy, expected) => {
    expect(resolveFacingDirection(dx, dy)).toBe(expected);
  });

  it('avoids unstable diagonal facings for strongly dominant axes', () => {
    expect(resolveFacingDirection(1, 0.1)).toBe('right');
    expect(resolveFacingDirection(-0.1, -1)).toBe('up');
    expect(resolveFacingDirection(0, 0)).toBe('down');
  });
});


describe('fixed-step simulation clock', () => {
  it('runs the same number of simulation steps at 30, 60 and 120 render FPS', () => {
    const stepMs = 1000 / 60;
    const counts = [30, 60, 120].map((fps) => {
      let accumulator = 0;
      let steps = 0;
      for (let frame = 0; frame < fps; frame += 1) {
        const result = consumeFixedSteps(accumulator, 1000 / fps, stepMs, 6);
        accumulator = result.accumulatorMs;
        steps += result.steps;
      }
      return { steps, accumulator };
    });
    expect(counts[0]?.steps).toBe(60);
    expect(counts[1]?.steps).toBe(60);
    expect(counts[2]?.steps).toBe(60);
    for (const result of counts) expect(result.accumulator).toBeLessThan(0.001);
  });

  it('bounds catch-up work after a long frame stall', () => {
    expect(consumeFixedSteps(0, 2_000, 1000 / 60, 6).steps).toBe(6);
  });

  it('keeps the interpolation alpha between zero and one', () => {
    for (const delta of [0, 4, 8, 16, 33, 50, 100, 2_000]) {
      const result = consumeFixedSteps(3, delta);
      expect(result.alpha).toBeGreaterThanOrEqual(0);
      expect(result.alpha).toBeLessThanOrEqual(1);
    }
  });
});
