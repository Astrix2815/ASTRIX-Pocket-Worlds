import { describe, expect, it } from 'vitest';
import { ASTRIX_ARCADE_GAMES, createArcadeIdempotencyKey, createAstrixArcadeLaunch, parseAstrixArcadeReceipt } from './astrix-arcade-bridge';
describe('ASTRIX Astral Arcade bridge', () => {
  it('maps all four canonical ASTRIX bot games and their six difficulty tiers', () => {
    expect(ASTRIX_ARCADE_GAMES.map((game) => game.id)).toEqual(['memory', 'cipher', 'expedition', 'raid']);
    expect(ASTRIX_ARCADE_GAMES.every((game) => Object.keys(game.encounterCounts).length === 6)).toBe(true);
  });
  it('creates validated launch intents with a stable idempotency key', () => {
    expect(createAstrixArcadeLaunch({
      schemaVersion: 1, source: 'astrix-astral-arcade', game: 'raid', difficulty: 'impossible',
      worldId: 'nexus-city', venueId: 'arcade-hall', idempotencyKey: 'pw:p1:intent1', locale: 'vi'
    }).game).toBe('raid');
    expect(createArcadeIdempotencyKey('player-1', 'intent-1')).toBe('pw:player-1:intent-1');
    expect(() => createArcadeIdempotencyKey('', 'intent-1')).toThrow();
  });
  it('accepts only server-completed receipts with bounded non-negative scores', () => {
    const receipt = { schemaVersion: 1, source: 'astrix-astral-arcade', sessionId: 's1', game: 'cipher',
      difficulty: 'expert', state: 'completed', score: 120, won: true, completedAt: '2027-01-01T00:00:00Z',
      resultId: 'r1', signature: 'signed' };
    expect(parseAstrixArcadeReceipt(receipt).resultId).toBe('r1');
    expect(() => parseAstrixArcadeReceipt({ ...receipt, score: -1 })).toThrow();
    expect(() => parseAstrixArcadeReceipt({ ...receipt, state: 'active' })).toThrow();
  });
});
