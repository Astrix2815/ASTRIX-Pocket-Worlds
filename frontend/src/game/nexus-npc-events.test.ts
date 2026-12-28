import { describe, expect, it } from 'vitest';
import { createWorldClockAtTownDate } from '../core/world-clock';
import { getNexusNpcEventAttendance } from './nexus-npc-events';
describe('NPC event attendance', () => {
  it('assigns deterministic resident attendance only during active gathering windows', () => {
    const clock = createWorldClockAtTownDate('2026-12-30', 10, 0);
    const residents = ['npc_mira', 'npc_clover', 'npc_mira', 'INVALID ID'];
    const first = getNexusNpcEventAttendance(clock, residents, 'vi');
    const second = getNexusNpcEventAttendance(clock, residents, 'vi');
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThan(0);
    expect(new Set(first.map((item) => item.residentId)).size).toBe(2);
    expect(first.every((item) => item.eventOccurrenceId === 'midweek-market:2026-12-30')).toBe(true);
  });
  it('returns no attendance outside an event time window', () => {
    const clock = createWorldClockAtTownDate('2026-12-30', 20, 0);
    expect(getNexusNpcEventAttendance(clock, ['npc_mira'])).toEqual([]);
  });
});
