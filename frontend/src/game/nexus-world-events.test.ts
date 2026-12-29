import { describe, expect, it } from 'vitest';
import { createWorldClockAtTownDate } from '../core/world-clock';
import { getWorldAtmosphere } from './world-atmosphere';
import {
  getNexusFestivalProgramme,
  getNexusWorldEvents,
  NEXUS_WORLD_EVENT_DEFINITIONS
} from './nexus-world-events';

describe('Nexus recurring world events', () => {
  it('generates stable weekly market events with correct upcoming and active states', () => {
    const before = getNexusWorldEvents(
      createWorldClockAtTownDate('2026-12-30', 8, 0), 1, 'vi'
    );
    const active = getNexusWorldEvents(
      createWorldClockAtTownDate('2026-12-30', 10, 0), 1, 'vi'
    );
    const ended = getNexusWorldEvents(
      createWorldClockAtTownDate('2026-12-30', 19, 0), 1, 'vi'
    );

    expect(before).toContainEqual(expect.objectContaining({
      id: 'midweek-market:2026-12-30',
      title: 'Dạo Chợ Phố',
      startLabel: '09:00',
      endLabel: '18:00',
      status: 'upcoming'
    }));
    expect(active.find((event) => event.eventId === 'midweek-market')?.status).toBe('active');
    expect(ended.some((event) => event.eventId === 'midweek-market')).toBe(false);
  });

  it('keeps every event occurrence identity stable and unique across a two-week range', () => {
    const clock = createWorldClockAtTownDate('2026-12-28', 8, 0);
    const first = getNexusWorldEvents(clock, 14, 'en');
    const second = getNexusWorldEvents(clock, 14, 'en');

    expect(first).toEqual(second);
    expect(new Set(first.map((event) => event.id)).size).toBe(first.length);
    expect(first.every((event) => event.date >= '2026-12-28' && event.date <= '2027-01-10')).toBe(true);
  });

  it('filters stargazing when the deterministic town weather is rainy or misty', () => {
    let rainyTuesday: string | undefined;
    for (let day = 1; day <= 31; day += 1) {
      const date = '2027-01-' + String(day).padStart(2, '0');
      const dateInstant = new Date(date + 'T12:00:00.000Z');
      if (dateInstant.getUTCDay() === 2 &&
          ['drizzle', 'misty'].includes(getWorldAtmosphere(dateInstant, 'nexus-city', 'utc').weather)) {
        rainyTuesday = date;
        break;
      }
    }
    expect(rainyTuesday).toBeDefined();
    const events = getNexusWorldEvents(createWorldClockAtTownDate(rainyTuesday!, 8, 0), 1);
    expect(events.some((event) => event.eventId === 'stargazing-circle')).toBe(false);
  });

  it('adds the existing four annual festivals with multi-activity programmes', () => {
    const cases = [
      { date: '2027-03-20', id: 'bloomlight' },
      { date: '2027-06-21', id: 'starfall' },
      { date: '2027-09-22', id: 'harvest' },
      { date: '2027-12-20', id: 'snowglow' }
    ] as const;

    for (const item of cases) {
      const events = getNexusWorldEvents(createWorldClockAtTownDate(item.date, 8, 0), 1);
      expect(events.some((event) => event.eventId === item.id && event.kind === 'festival')).toBe(true);
      const programme = getNexusFestivalProgramme(item.id);
      expect(programme).toHaveLength(4);
      expect(programme.filter((step) => !step.optional).length).toBe(2);
      expect(new Set(programme.map((step) => step.id)).size).toBe(4);
    }
  });

  it('localizes every event in the six production languages', () => {
    const languages = ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const;
    const clock = createWorldClockAtTownDate('2026-12-28', 8, 0);
    for (const language of languages) {
      const events = getNexusWorldEvents(clock, 14, language);
      expect(events.length).toBeGreaterThan(0);
      expect(events.every((event) => event.title.length > 0 && event.description.length > 0)).toBe(true);
    }
  });

  it('validates recurrence data and limits the agenda horizon', () => {
    expect(NEXUS_WORLD_EVENT_DEFINITIONS.length).toBeGreaterThanOrEqual(12);
    expect(() => getNexusWorldEvents(createWorldClockAtTownDate('2026-12-28'), 0)).toThrow(RangeError);
    expect(() => getNexusWorldEvents(createWorldClockAtTownDate('2026-12-28'), 31)).toThrow(RangeError);
  });

  it('validates every published event window and keeps activity IDs unique', () => {
    for (const definition of NEXUS_WORLD_EVENT_DEFINITIONS) {
      expect(definition.startMinute).toBeGreaterThanOrEqual(0);
      expect(definition.endMinute).toBeGreaterThan(definition.startMinute);
      expect(definition.endMinute).toBeLessThanOrEqual(24 * 60);
      expect(definition.activityIds.length).toBeGreaterThan(0);
      expect(new Set(definition.activityIds).size).toBe(definition.activityIds.length);
    }
    const clock = createWorldClockAtTownDate('2026-12-30', 8, 0);
    const first = getNexusWorldEvents(clock, 14, 'en');
    const second = getNexusWorldEvents(clock, 14, 'en');
    expect(first).toEqual(second);
    expect(new Set(first.map((event) => event.id)).size).toBe(first.length);
    expect(first.every((event) => event.startMinute >= 0 &&
      event.endMinute > event.startMinute && event.endMinute <= 24 * 60)).toBe(true);
  });

});
