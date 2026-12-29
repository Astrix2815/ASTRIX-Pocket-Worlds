/**
 * Pocket Worlds entry point for the canonical ASTRIX Astral Arcade engines.
 * A run is hosted/validated by the ASTRIX service; clients never calculate or
 * grant Astral Activity Points. The adapter intentionally mirrors the bot's
 * four stable game keys and six canonical difficulty tiers.
 */
export const ASTRIX_ARCADE_SCHEMA = 1 as const;
export const ASTRIX_ARCADE_SOURCE = 'astrix-astral-arcade' as const;
export type AstrixArcadeGame = 'memory' | 'cipher' | 'expedition' | 'raid';
export type AstrixArcadeDifficulty = 'initiate' | 'adept' | 'expert' | 'master' | 'nightmare' | 'impossible';
export type AstrixArcadeSessionState = 'briefing' | 'active' | 'completed' | 'abandoned';

export interface AstrixArcadeGameDefinition {
  id: AstrixArcadeGame;
  title: string;
  description: string;
  questionType: string;
  encounterCounts: Readonly<Record<AstrixArcadeDifficulty, number>>;
  soloEnabled: boolean;
  multiplayerEnabled: boolean;
}
export interface AstrixArcadeLaunch {
  schemaVersion: typeof ASTRIX_ARCADE_SCHEMA;
  source: typeof ASTRIX_ARCADE_SOURCE;
  game: AstrixArcadeGame;
  difficulty: AstrixArcadeDifficulty;
  worldId: string;
  venueId: string;
  idempotencyKey: string;
  locale: 'en' | 'vi' | 'ja' | 'zh-CN' | 'hi' | 'ko';
}
export interface AstrixArcadeSessionReceipt {
  schemaVersion: typeof ASTRIX_ARCADE_SCHEMA;
  source: typeof ASTRIX_ARCADE_SOURCE;
  sessionId: string;
  game: AstrixArcadeGame;
  difficulty: AstrixArcadeDifficulty;
  state: AstrixArcadeSessionState;
  score: number;
  won: boolean;
  completedAt: string;
  resultId: string;
  signature: string;
}
export const ASTRIX_ARCADE_GAMES: readonly AstrixArcadeGameDefinition[] = Object.freeze([
  { id: 'memory', title: 'Astral Paradox', description: 'Investigate causal records and prove the impossible claim.', questionType: 'investigation', encounterCounts: { initiate: 3, adept: 4, expert: 5, master: 6, nightmare: 7, impossible: 8 }, soloEnabled: true, multiplayerEnabled: false },
  { id: 'cipher', title: 'Astral Cipher', description: 'Decode layered signals, keys and transformations.', questionType: 'cryptography', encounterCounts: { initiate: 3, adept: 4, expert: 5, master: 6, nightmare: 7, impossible: 8 }, soloEnabled: true, multiplayerEnabled: false },
  { id: 'expedition', title: 'Geode Fracture Protocol', description: 'Solve resource constraints and stabilize a fractured expedition.', questionType: 'constraint_challenge', encounterCounts: { initiate: 3, adept: 4, expert: 5, master: 6, nightmare: 7, impossible: 8 }, soloEnabled: true, multiplayerEnabled: false },
  { id: 'raid', title: 'Astral Raid', description: 'Coordinate tactical choices across a multi-turn encounter.', questionType: 'strategy', encounterCounts: { initiate: 3, adept: 4, expert: 5, master: 6, nightmare: 7, impossible: 8 }, soloEnabled: true, multiplayerEnabled: false }
]);

export function createAstrixArcadeLaunch(input: AstrixArcadeLaunch): AstrixArcadeLaunch {
  if (input.schemaVersion !== ASTRIX_ARCADE_SCHEMA || input.source !== ASTRIX_ARCADE_SOURCE ||
      !ASTRIX_ARCADE_GAMES.some((game) => game.id === input.game) ||
      !['initiate', 'adept', 'expert', 'master', 'nightmare', 'impossible'].includes(input.difficulty) ||
      !input.idempotencyKey || input.idempotencyKey.length > 128 ||
      !input.worldId || input.worldId.length > 96 || !input.venueId || input.venueId.length > 96 ||
      !['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'].includes(input.locale)) {
    throw new TypeError('Invalid ASTRIX Arcade launch request');
  }
  return { ...input };
}

export function parseAstrixArcadeReceipt(value: unknown): AstrixArcadeSessionReceipt {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Invalid ASTRIX Arcade receipt');
  const receipt = value as Record<string, unknown>;
  if (receipt.schemaVersion !== ASTRIX_ARCADE_SCHEMA || receipt.source !== ASTRIX_ARCADE_SOURCE ||
      typeof receipt.sessionId !== 'string' || !receipt.sessionId ||
      !ASTRIX_ARCADE_GAMES.some((game) => game.id === receipt.game) ||
      !['initiate', 'adept', 'expert', 'master', 'nightmare', 'impossible'].includes(String(receipt.difficulty)) ||
      !['completed', 'abandoned'].includes(String(receipt.state)) ||
      !Number.isSafeInteger(receipt.score) || Number(receipt.score) < 0 ||
      typeof receipt.won !== 'boolean' || typeof receipt.completedAt !== 'string' ||
      !Number.isFinite(Date.parse(receipt.completedAt)) ||
      typeof receipt.resultId !== 'string' || !receipt.resultId ||
      typeof receipt.signature !== 'string' || !receipt.signature) {
    throw new TypeError('Invalid ASTRIX Arcade receipt');
  }
  return receipt as unknown as AstrixArcadeSessionReceipt;
}

/** Idempotency key is stable for a player intent; server enforces one result claim. */
export function createArcadeIdempotencyKey(playerId: string, intentId: string): string {
  if (!playerId || playerId.length > 128 || !intentId || intentId.length > 128) {
    throw new TypeError('Invalid Arcade idempotency identity');
  }
  return 'pw:' + playerId + ':' + intentId;
}
