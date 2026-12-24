import { describe, expect, it } from 'vitest';
import { alignMotionPointToPixel, dampMotionPoint, resolveFacingDirection } from './actor-motion';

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
