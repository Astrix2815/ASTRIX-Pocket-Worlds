import { describe, expect, it } from 'vitest';
import { KeyboardTapTracker } from './keyboard-tap';

describe('KeyboardTapTracker', () => {
  it('asks for one step when a press ends before the player changed tile', () => {
    const taps = new KeyboardTapTracker();
    taps.press('down', { x: 32, y: 24 });
    expect(taps.release('down', { x: 32, y: 24 })).toBe(true);
    expect(taps.release('down', { x: 32, y: 24 })).toBe(false);
  });

  it('adds no step after held movement already crossed a tile', () => {
    const taps = new KeyboardTapTracker();
    taps.press('right', { x: 4, y: 4 });
    // Key repeat must not move the remembered starting tile.
    taps.press('right', { x: 5, y: 4 });
    expect(taps.release('right', { x: 5, y: 4 })).toBe(false);
  });

  it('judges each axis separately during diagonal movement', () => {
    const taps = new KeyboardTapTracker();
    taps.press('right', { x: 4, y: 4 });
    taps.press('down', { x: 4, y: 4 });
    expect(taps.release('down', { x: 5, y: 4 })).toBe(true);
    expect(taps.release('right', { x: 5, y: 5 })).toBe(false);
  });

  it('forgets pending presses when input is cleared', () => {
    const taps = new KeyboardTapTracker();
    taps.press('up', { x: 1, y: 1 });
    taps.clear();
    expect(taps.release('up', { x: 1, y: 1 })).toBe(false);
  });
});
