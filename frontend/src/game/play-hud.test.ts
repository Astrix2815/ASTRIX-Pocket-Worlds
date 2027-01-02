import { describe, expect, it } from 'vitest';
import { getPlayHudInventoryLayout } from './play-hud-layout';

describe('Play Mode inventory HUD layout', () => {
  it('keeps all sixteen phone inventory markers on the left, clear of the right-side D-pad', () => {
    const layout = getPlayHudInventoryLayout(390, 844);
    expect(layout).toHaveLength(16);
    expect(layout.map((item) => item.x)).toEqual([12, 43, 74, 12, 43, 74, 12, 43, 74, 12, 43, 74, 12, 43, 74, 12]);
    expect(layout.map((item) => item.y)).toEqual([804, 804, 804, 773, 773, 773, 742, 742, 742, 711, 711, 711, 680, 680, 680, 649]);
    expect(new Set(layout.map((item) => item.x + ':' + item.y)).size).toBe(16);
    expect(layout.every((item) => item.x + item.slot <= 102 && item.y + item.slot <= 844)).toBe(true);
  });

  it('preserves mirrored bottom-corner inventory groups on desktop', () => {
    const layout = getPlayHudInventoryLayout(1280, 800);
    expect(layout).toHaveLength(16);
    expect(layout[0]).toEqual({ x: 12, y: 754, slot: 34 });
    expect(layout[8]).toEqual({ x: 1158, y: 754, slot: 34 });
    expect(layout.slice(0, 8).every((item) => item.x < 200)).toBe(true);
    expect(layout.slice(8).every((item) => item.x >= 1100)).toBe(true);
  });
});
