/**
 * Deterministic Nexus City simulation clock.
 *
 * The saved value is a simulated UTC instant. All town-calendar consumers must
 * read its UTC+7 projection, never the player's device timezone or Date.now().
 * One real second advances one town minute (24 real minutes per town day).
 * Callers must pause the clock when the game is hidden, closed or paused; this
 * module deliberately has no offline catch-up mechanism.
 */
export const WORLD_CLOCK_SCHEMA_VERSION = 2 as const;
export const WORLD_CLOCK_SERVER_HEARTBEAT_INTERVAL_MS = 5_000;
export const WORLD_CLOCK_SERVER_MAX_TICK_GAP_MS = 10_000;
export const NEXUS_CITY_UTC_OFFSET_MINUTES = 7 * 60;
export const WORLD_CLOCK_REAL_MS_PER_GAME_MINUTE = 1_000;
export const WORLD_CLOCK_GAME_MS_PER_REAL_SECOND = 60_000;
export const WORLD_CLOCK_REAL_MS_PER_GAME_DAY = 24 * 60 * 1_000;
/** ECMAScript Date's supported epoch-millisecond interval. */
export const WORLD_CLOCK_MAX_DATE_MS = 8_640_000_000_000_000;
/** Prevent one delayed animation frame from jumping the town clock forward. */
export const WORLD_CLOCK_MAX_REAL_TICK_MS = 250;
export const WORLD_CLOCK_START_HOUR = 8;
export const WORLD_CLOCK_SLEEP_HOUR = 6;

export type WorldClockSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export type WorldClockDayPart = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';

export interface WorldClockState {
  schemaVersion: typeof WORLD_CLOCK_SCHEMA_VERSION;
  /** Simulated UTC epoch milliseconds; do not replace with the current wall clock. */
  worldTimeMs: number;
  /** Unconsumed real milliseconds, always in the inclusive range 0..999. */
  realMsRemainder: number;
  paused: boolean;
  /** Server-stamped heartbeat instant; null until the first authenticated sync. */
  serverSyncAt: string | null;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isCanonicalTownDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidWorldClockState(value: unknown): value is WorldClockState {
  if (!isPlainRecord(value) ||
      value.schemaVersion !== WORLD_CLOCK_SCHEMA_VERSION ||
      !Number.isSafeInteger(value.worldTimeMs) ||
      Math.abs(value.worldTimeMs as number) > WORLD_CLOCK_MAX_DATE_MS ||
      !Number.isSafeInteger(value.realMsRemainder) ||
      (value.realMsRemainder as number) < 0 ||
      (value.realMsRemainder as number) >= WORLD_CLOCK_REAL_MS_PER_GAME_MINUTE ||
      typeof value.paused !== 'boolean' ||
      !(value.serverSyncAt === null ||
        (typeof value.serverSyncAt === 'string' &&
         Number.isFinite(Date.parse(value.serverSyncAt)) &&
         new Date(value.serverSyncAt).toISOString() === value.serverSyncAt)) ||
      Object.keys(value).some((key) =>
        key !== 'schemaVersion' && key !== 'worldTimeMs' &&
        key !== 'realMsRemainder' && key !== 'paused' && key !== 'serverSyncAt')) {
    return false;
  }
  return true;
}

function isValidLegacyWorldClockState(value: unknown): value is {
  schemaVersion: 1; worldTimeMs: number; realMsRemainder: number; paused: boolean;
} {
  return isPlainRecord(value) && value.schemaVersion === 1 &&
    Number.isSafeInteger(value.worldTimeMs) &&
    Math.abs(value.worldTimeMs as number) <= WORLD_CLOCK_MAX_DATE_MS &&
    Number.isSafeInteger(value.realMsRemainder) &&
    (value.realMsRemainder as number) >= 0 &&
    (value.realMsRemainder as number) < WORLD_CLOCK_REAL_MS_PER_GAME_MINUTE &&
    typeof value.paused === 'boolean' &&
    Object.keys(value).every((key) =>
      ['schemaVersion', 'worldTimeMs', 'realMsRemainder', 'paused'].includes(key));
}

export function migrateWorldClockState(value: unknown): WorldClockState {
  if (isValidWorldClockState(value)) return { ...value };
  if (isValidLegacyWorldClockState(value)) {
    return {
      schemaVersion: WORLD_CLOCK_SCHEMA_VERSION,
      worldTimeMs: value.worldTimeMs,
      realMsRemainder: value.realMsRemainder,
      paused: value.paused,
      serverSyncAt: null
    };
  }
  throw new Error('World clock state is invalid or unsupported.');
}

export function createWorldClockAtTownDate(
  townDate: string,
  hour = WORLD_CLOCK_START_HOUR,
  minute = 0
): WorldClockState {
  if (!isCanonicalTownDate(townDate) ||
      !Number.isInteger(hour) || hour < 0 || hour > 23 ||
      !Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new Error('World clock start date or time is invalid.');
  }

  const [year, month, day] = townDate.split('-').map(Number);
  const townWallTimeDate = new Date(0);
  townWallTimeDate.setUTCFullYear(year!, month! - 1, day!);
  townWallTimeDate.setUTCHours(hour, minute, 0, 0);
  const townWallTime = townWallTimeDate.getTime();
  return {
    schemaVersion: WORLD_CLOCK_SCHEMA_VERSION,
    worldTimeMs: townWallTime - NEXUS_CITY_UTC_OFFSET_MINUTES * 60_000,
    realMsRemainder: 0,
    paused: false,
    serverSyncAt: null
  };
}

/** Create a new town clock. Existing saves should use a migration-aware date. */
export function createDefaultWorldClock(now = new Date()): WorldClockState {
  if (!Number.isFinite(now.getTime())) throw new Error('World clock start instant is invalid.');
  return {
    schemaVersion: WORLD_CLOCK_SCHEMA_VERSION,
    worldTimeMs: now.getTime(),
    realMsRemainder: 0,
    paused: false,
    serverSyncAt: null
  };
}

export function parseWorldClock(serialized: string): WorldClockState {
  if (serialized.length > 2_048) throw new RangeError('World clock state is too large.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error('World clock state contains invalid JSON.');
  }
  return migrateWorldClockState(parsed);
}

export function serializeWorldClock(clock: WorldClockState): string {
  if (!isValidWorldClockState(clock)) throw new Error('Cannot save an invalid world clock.');
  return JSON.stringify({
    schemaVersion: WORLD_CLOCK_SCHEMA_VERSION,
    worldTimeMs: clock.worldTimeMs,
    realMsRemainder: clock.realMsRemainder,
    paused: clock.paused,
    serverSyncAt: clock.serverSyncAt
  });
}

export function getWorldClockDate(clock: WorldClockState): Date {
  if (!isValidWorldClockState(clock)) throw new Error('World clock state is invalid.');
  return new Date(clock.worldTimeMs);
}

/** Returns the in-game calendar date using the fixed UTC+7 town timezone. */
export function getWorldClockTownDate(clock: WorldClockState): string {
  const townWallTime = getWorldClockDate(clock).getTime() +
    NEXUS_CITY_UTC_OFFSET_MINUTES * 60_000;
  return new Date(townWallTime).toISOString().slice(0, 10);
}

export function getWorldClockMinuteOfDay(clock: WorldClockState): number {
  const townWallTime = new Date(getWorldClockDate(clock).getTime() +
    NEXUS_CITY_UTC_OFFSET_MINUTES * 60_000);
  return townWallTime.getUTCHours() * 60 + townWallTime.getUTCMinutes();
}

export function getWorldClockDayOfWeek(clock: WorldClockState): number {
  const townWallTime = new Date(getWorldClockDate(clock).getTime() +
    NEXUS_CITY_UTC_OFFSET_MINUTES * 60_000);
  return townWallTime.getUTCDay();
}

export function getWorldClockSeason(clock: WorldClockState): WorldClockSeason {
  const townWallTime = new Date(getWorldClockDate(clock).getTime() +
    NEXUS_CITY_UTC_OFFSET_MINUTES * 60_000);
  const month = townWallTime.getUTCMonth();
  return month >= 2 && month <= 4 ? 'spring'
    : month >= 5 && month <= 7 ? 'summer'
    : month >= 8 && month <= 10 ? 'autumn' : 'winter';
}

export function getWorldClockDayPart(clock: WorldClockState): WorldClockDayPart {
  const hour = Math.floor(getWorldClockMinuteOfDay(clock) / 60);
  return hour >= 5 && hour < 8 ? 'dawn'
    : hour >= 8 && hour < 12 ? 'morning'
    : hour >= 12 && hour < 17 ? 'afternoon'
    : hour >= 17 && hour < 20 ? 'evening' : 'night';
}

export function setWorldClockPaused(clock: WorldClockState, paused: boolean): WorldClockState {
  if (!isValidWorldClockState(clock)) throw new Error('World clock state is invalid.');
  return clock.paused === paused ? clock : { ...clock, paused };
}

/**
 * Advance from an explicit frame delta only. A large delta is clamped so a
 * suspended browser tab cannot cause many resident/crop days to elapse at once.
 */
export function tickWorldClock(clock: WorldClockState, elapsedRealMs: number): WorldClockState {
  if (!isValidWorldClockState(clock)) throw new Error('World clock state is invalid.');
  if (!Number.isFinite(elapsedRealMs) || elapsedRealMs < 0) {
    throw new RangeError('World clock frame delta must be a finite non-negative number.');
  }
  if (clock.paused || elapsedRealMs === 0) return clock;

  const boundedDelta = Math.min(Math.floor(elapsedRealMs), WORLD_CLOCK_MAX_REAL_TICK_MS);
  const accumulatedRealMs = clock.realMsRemainder + boundedDelta;
  const elapsedWholeSeconds = Math.floor(accumulatedRealMs / 1_000);
  const realMsRemainder = accumulatedRealMs % 1_000;
  if (elapsedWholeSeconds === 0 && realMsRemainder === clock.realMsRemainder) return clock;

  const worldTimeMs = clock.worldTimeMs +
    elapsedWholeSeconds * WORLD_CLOCK_GAME_MS_PER_REAL_SECOND;
  if (!Number.isSafeInteger(worldTimeMs) || Math.abs(worldTimeMs) > WORLD_CLOCK_MAX_DATE_MS) {
    throw new RangeError('World clock advanced outside the supported calendar range.');
  }
  return { ...clock, worldTimeMs, realMsRemainder };
}

/** Player-initiated sleep advances to 06:00 on the next town-calendar day. */
export function sleepUntilNextTownMorning(clock: WorldClockState): WorldClockState {
  if (!isValidWorldClockState(clock)) throw new Error('World clock state is invalid.');
  const townWallTime = new Date(clock.worldTimeMs +
    NEXUS_CITY_UTC_OFFSET_MINUTES * 60_000);
  townWallTime.setUTCHours(WORLD_CLOCK_SLEEP_HOUR, 0, 0, 0);
  townWallTime.setUTCDate(townWallTime.getUTCDate() + 1);

  return {
    ...clock,
    worldTimeMs: townWallTime.getTime() - NEXUS_CITY_UTC_OFFSET_MINUTES * 60_000,
    realMsRemainder: 0,
    paused: false
  };
}


/** Maximum simulated time between local save checkpoints during normal play. */
export const WORLD_CLOCK_CHECKPOINT_INTERVAL_MS = 10 * WORLD_CLOCK_GAME_MS_PER_REAL_SECOND;

export function shouldCheckpointWorldClock(uncheckpointedMs: number): boolean {
  return Number.isFinite(uncheckpointedMs) && uncheckpointedMs >= WORLD_CLOCK_CHECKPOINT_INTERVAL_MS;
}
