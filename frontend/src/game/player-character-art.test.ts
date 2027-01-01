import { describe, expect, it } from 'vitest';
import {
  NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_HEIGHT,
  NEXUS_CITY_IMPORTED_PLAYER_AVATAR_RIG_HEIGHT,
  NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_SCALE
} from './player-character-art';

describe('Nexus City imported player avatar scale', () => {
  it('matches the 28-unit native player and NPC height at the 2x world scale', () => {
    expect(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_HEIGHT).toBe(110);
    expect(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_RIG_HEIGHT).toBe(108);
    expect(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_SCALE).toBeCloseTo(110 / 108, 8);
    expect(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_RIG_HEIGHT * NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_SCALE).toBeCloseTo(110, 8);
  });
});
