import { describe, expect, it } from 'vitest';
import { getPlayHudInventoryLayout } from './play-hud-layout';

describe('Play Mode inventory HUD layout', () => {
  it('keeps all six phone inventory markers on the left, clear of the right-side D-pad', () => {
    const layout = getPlayHudInventoryLayout(390, 844);
    expect(layout).toHaveLength(6);
    expect(layout.map((item) => item.x)).toEqual([12, 43, 74, 12, 43, 74]);
    expect(layout.map((item) => item.y)).toEqual([804, 804, 804, 773, 773, 773]);
    expect(layout.every((item) => item.x + item.slot <= 102)).toBe(true);
  });

  it('preserves mirrored bottom-corner inventory groups on desktop', () => {
    const layout = getPlayHudInventoryLayout(1280, 800);
    expect(layout[0]).toEqual({ x: 12, y: 754, slot: 34 });
    expect(layout[3]).toEqual({ x: 1158, y: 754, slot: 34 });
  });
});
