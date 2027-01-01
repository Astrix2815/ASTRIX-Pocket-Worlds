import { describe, expect, it } from 'vitest';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';
import {
  NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_HEIGHT,
  NEXUS_CITY_IMPORTED_PLAYER_AVATAR_RIG_HEIGHT,
  NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_SCALE
} from './player-character-art';

describe('Nexus City imported player avatar scale', () => {
  it('matches the 28-unit native player and NPC height at the 2x world scale', () => {
    expect(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_HEIGHT).toBe(110);
    expect(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_RIG_HEIGHT).toBe(NEXUS_CITY_VISUAL_SCALE.actorImportedVisibleHeightPx);
    expect(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_SCALE).toBeCloseTo(NEXUS_CITY_VISUAL_SCALE.actorHeightPx / NEXUS_CITY_VISUAL_SCALE.actorImportedVisibleHeightPx, 8);
    expect(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_RIG_HEIGHT * NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_SCALE).toBeCloseTo(110, 8);
  });
});
