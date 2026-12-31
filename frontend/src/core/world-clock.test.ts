import { describe, expect, it } from 'vitest';
import {
  WORLD_CLOCK_REAL_MS_PER_GAME_DAY,
  WORLD_CLOCK_CHECKPOINT_INTERVAL_MS,
  shouldCheckpointWorldClock,
  createWorldClockAtTownDate,
  getWorldClockDayOfWeek,
  getWorldClockDayPart,
  getWorldClockMinuteOfDay,
  getWorldClockSeason,
  getWorldClockTownDate,
  isCanonicalTownDate,
  isValidWorldClockState,
  migrateWorldClockState,
  parseWorldClock,
  serializeWorldClock,
  setWorldClockPaused,
  sleepUntilNextTownMorning,
  tickWorldClock,
  type WorldClockState
} from './world-clock';

function advanceRealMilliseconds(clock: WorldClockState, totalMs: number): WorldClockState {
  let current = clock;
  let remaining = totalMs;
  while (remaining > 0) {
    const frame = Math.min(250, remaining);
    current = tickWorldClock(current, frame);
    remaining -= frame;
  }
  return current;
}

describe('deterministic Nexus WorldClock', () => {
  it('uses the fixed UTC+7 town date rather than the device timezone', () => {
    const clock = createWorldClockAtTownDate('2026-12-27', 23, 59);
    expect(getWorldClockTownDate(clock)).toBe('2026-12-27');
    expect(getWorldClockMinuteOfDay(clock)).toBe(23 * 60 + 59);

    const nextMinute = advanceRealMilliseconds(clock, 1_000);
    expect(getWorldClockTownDate(nextMinute)).toBe('2026-12-28');
    expect(getWorldClockMinuteOfDay(nextMinute)).toBe(0);
  });

  it('advances one town minute per real second and preserves fractional frames', () => {
    const start = createWorldClockAtTownDate('2027-01-10', 8, 0);
    const half = advanceRealMilliseconds(start, 500);
    expect(getWorldClockMinuteOfDay(half)).toBe(8 * 60);
    const full = advanceRealMilliseconds(half, 500);
    expect(getWorldClockMinuteOfDay(full)).toBe(8 * 60 + 1);
  });

  it('clamps a delayed frame instead of skipping a large amount of town time', () => {
    const start = createWorldClockAtTownDate('2027-01-10', 8, 0);
    const afterDelayedFrame = tickWorldClock(start, 60_000);
    expect(afterDelayedFrame).toEqual(tickWorldClock(start, 250));
    expect(getWorldClockMinuteOfDay(afterDelayedFrame)).toBe(8 * 60);
  });

  it('does not advance while paused and resumes only on explicit request', () => {
    const start = createWorldClockAtTownDate('2027-01-10', 8, 0);
    const paused = setWorldClockPaused(start, true);
    expect(tickWorldClock(paused, 250)).toBe(paused);
    const resumed = setWorldClockPaused(paused, false);
    expect(advanceRealMilliseconds(resumed, 1_000).worldTimeMs)
      .toBe(start.worldTimeMs + 60_000);
  });

  it('takes exactly 24 real minutes of active play to complete one town day', () => {
    const start = createWorldClockAtTownDate('2027-01-10', 8, 0);
    const nextDay = advanceRealMilliseconds(start, WORLD_CLOCK_REAL_MS_PER_GAME_DAY);
    expect(getWorldClockTownDate(nextDay)).toBe('2027-01-11');
    expect(getWorldClockMinuteOfDay(nextDay)).toBe(8 * 60);
  });

  it('sleep advances to 06:00 on the next UTC+7 town day', () => {
    const afternoon = createWorldClockAtTownDate('2027-01-10', 15, 42);
    const morning = sleepUntilNextTownMorning(afternoon);
    expect(getWorldClockTownDate(morning)).toBe('2027-01-11');
    expect(getWorldClockMinuteOfDay(morning)).toBe(6 * 60);
    expect(morning.paused).toBe(false);
    expect(morning.realMsRemainder).toBe(0);
  });

  it('derives weekday, season and day part deterministically', () => {
    const springMorning = createWorldClockAtTownDate('2027-03-01', 9, 0);
    expect(getWorldClockSeason(springMorning)).toBe('spring');
    expect(getWorldClockDayPart(springMorning)).toBe('morning');
    expect(getWorldClockDayOfWeek(springMorning)).toBe(1);

    const winterNight = createWorldClockAtTownDate('2027-12-01', 21, 0);
    expect(getWorldClockSeason(winterNight)).toBe('winter');
    expect(getWorldClockDayPart(winterNight)).toBe('night');
  });

  it('round-trips the validated save representation without changing its clock', () => {
    const initial = advanceRealMilliseconds(
      createWorldClockAtTownDate('2027-05-16', 13, 22), 1_750
    );
    expect(parseWorldClock(serializeWorldClock(initial))).toEqual(initial);
  });

  it('rejects impossible calendar dates and malformed clock data', () => {
    expect(isCanonicalTownDate('2027-02-29')).toBe(false);
    expect(isCanonicalTownDate('2028-02-29')).toBe(true);
    expect(getWorldClockTownDate(createWorldClockAtTownDate('0001-01-01'))).toBe('0001-01-01');
    expect(() => createWorldClockAtTownDate('2027-02-29')).toThrow();
    expect(() => parseWorldClock('{"schemaVersion":1,"worldTimeMs":0,"realMsRemainder":0,"paused":false,"extra":1}')).toThrow();
    expect(() => tickWorldClock(createWorldClockAtTownDate('2027-01-01'), -1)).toThrow();
    expect(() => tickWorldClock({
      schemaVersion: 2,
      worldTimeMs: 8_640_000_000_000_000,
      realMsRemainder: 999,
      paused: false,
      serverSyncAt: null
    }, 1)).toThrow(/supported calendar range/);
    expect(() => parseWorldClock(JSON.stringify({
      schemaVersion: 1,
      worldTimeMs: 8_640_000_000_000_001,
      realMsRemainder: 0,
      paused: false
    }))).toThrow(/invalid or unsupported/);
  });
  it('migrates legacy WorldClock v1 without changing its simulated instant or fractional tick', () => {
    const legacy = {
      schemaVersion: 1,
      worldTimeMs: Date.parse('2026-12-30T01:02:03.000Z'),
      realMsRemainder: 725,
      paused: true
    };
    const migrated = migrateWorldClockState(legacy);
    expect(migrated).toEqual({
      schemaVersion: 2,
      worldTimeMs: legacy.worldTimeMs,
      realMsRemainder: 725,
      paused: true,
      serverSyncAt: null
    });
    expect(parseWorldClock(JSON.stringify(legacy))).toEqual(migrated);
    expect(JSON.parse(serializeWorldClock(migrated))).toEqual(migrated);
  });

  it('accepts only a null or canonical server heartbeat timestamp', () => {
    const clock = createWorldClockAtTownDate('2026-12-30', 8, 0);
    expect(isValidWorldClockState(clock)).toBe(true);
    expect(isValidWorldClockState({ ...clock, serverSyncAt: 'not-a-date' })).toBe(false);
    expect(isValidWorldClockState({ ...clock, serverSyncAt: '2026-12-30T01:00:00Z' })).toBe(false);
    expect(isValidWorldClockState({ ...clock, serverSyncAt: '2026-12-30T01:00:00.000Z' })).toBe(true);
  });

});


describe('world clock checkpoint interval', () => {
  it('checkpoints after ten simulated seconds of real play', () => {
    expect(shouldCheckpointWorldClock(WORLD_CLOCK_CHECKPOINT_INTERVAL_MS - 1)).toBe(false);
    expect(shouldCheckpointWorldClock(WORLD_CLOCK_CHECKPOINT_INTERVAL_MS)).toBe(true);
    expect(shouldCheckpointWorldClock(Number.NaN)).toBe(false);
  });
});
