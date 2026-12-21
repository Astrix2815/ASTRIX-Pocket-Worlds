import { describe, expect, it } from 'vitest';
import { cellToWorldCenter, isInsideGrid, worldToCell } from '../src/core/grid';

describe('grid coordinate helpers', () => {
  it('maps world coordinates to the cell containing the point', () => {
    expect(worldToCell(0, 0, 32)).toEqual({ x: 0, y: 0 });
    expect(worldToCell(63.99, 32, 32)).toEqual({ x: 1, y: 1 });
    expect(worldToCell(64, 96, 32)).toEqual({ x: 2, y: 3 });
  });

  it('uses floor semantics for points just outside the top-left edge', () => {
    expect(worldToCell(-0.01, -32, 32)).toEqual({ x: -1, y: -1 });
  });

  it('converts a cell to its world-space center', () => {
    expect(cellToWorldCenter({ x: 2, y: 3 }, 32)).toEqual({ x: 80, y: 112 });
  });

  it('validates grid bounds without accepting fractional cells', () => {
    expect(isInsideGrid({ x: 0, y: 0 }, 4, 3)).toBe(true);
    expect(isInsideGrid({ x: 3, y: 2 }, 4, 3)).toBe(true);
    expect(isInsideGrid({ x: 4, y: 2 }, 4, 3)).toBe(false);
    expect(isInsideGrid({ x: 1.5, y: 0 }, 4, 3)).toBe(false);
    expect(isInsideGrid({ x: -1, y: 0 }, 4, 3)).toBe(false);
  });

  it('rejects invalid tile sizes and non-finite points', () => {
    expect(() => worldToCell(1, 1, 0)).toThrow(RangeError);
    expect(() => worldToCell(Number.NaN, 1, 32)).toThrow(TypeError);
    expect(() => cellToWorldCenter({ x: 0, y: 0 }, -1)).toThrow(RangeError);
  });
});
