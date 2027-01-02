import { describe, expect, it } from 'vitest';
import { createWorldClockAtTownDate } from '../core/world-clock';
import { getNexusCityTownCalendar } from './nexus-city-town-calendar';

describe('Nexus City upcoming town calendar', () => {
  it('finds the Bloomlight festival using the simulated UTC+7 date', () => {
    const clock = createWorldClockAtTownDate('2026-03-15', 12, 0);
    const calendar = getNexusCityTownCalendar(clock, 'en');

    expect(calendar).toMatchObject({
      schemaVersion: 1,
      townDate: '2026-03-15',
      endDate: '2026-03-28',
      days: 14
    });
    expect(calendar.events).toContainEqual(expect.objectContaining({
      id: 'festival-2026-03-20-bloomlight',
      date: '2026-03-20',
      type: 'festival',
      title: 'Bloomlight Gathering',
      district: 'Meadow Homes',
      districtId: 'meadow-homes',
      timeLabel: '10:00–18:00',
      festivalId: 'bloomlight',
      eventId: 'bloomlight'
    }));
  });

  it('exposes all four seasonal festivals as joinable co-op events', () => {
    const festivalDates = [
      ['2026-03-20', 'bloomlight'],
      ['2026-06-21', 'starfall'],
      ['2026-09-22', 'harvest'],
      ['2026-12-20', 'snowglow']
    ] as const;
    for (const [date, festivalId] of festivalDates) {
      const calendar = getNexusCityTownCalendar(createWorldClockAtTownDate(date, 12, 0), 'en', 1);
      expect(calendar.events).toContainEqual(expect.objectContaining({
        type: 'festival', festivalId, eventId: festivalId
      }));
    }
  });

  it('includes the resident birthday on its scheduled town date', () => {
    const clock = createWorldClockAtTownDate('2026-01-05', 12, 0);
    const calendar = getNexusCityTownCalendar(clock, 'en');

    expect(calendar.events).toContainEqual(expect.objectContaining({
      id: 'birthday-2026-01-11-npc_mira',
      date: '2026-01-11',
      type: 'birthday',
      title: 'Birthday · Mira',
      district: expect.any(String),
      districtId: 'central-atrium',
      timeLabel: 'All day'
    }));
  });

  it('shows recurring weekly gatherings and their available activities in the calendar', () => {
    const clock = createWorldClockAtTownDate('2026-12-28', 8, 0);
    const calendar = getNexusCityTownCalendar(clock, 'vi', 14);
    const market = calendar.events.find((event) =>
      event.type === 'gathering' && event.eventId === 'midweek-market'
    );

    expect(market).toMatchObject({
      id: 'midweek-market:2026-12-30',
      date: '2026-12-30',
      type: 'gathering',
      typeLabel: 'Hoạt động',
      title: 'Dạo Chợ Phố',
      district: 'Phố Chợ',
      districtId: 'market-street',
      timeLabel: '09:00–18:00'
    });
    expect(market?.activityIds).toContain('browse-shops');
  });

  it('does not include events outside the requested range and crosses year boundaries safely', () => {
    const clock = createWorldClockAtTownDate('2026-12-28', 12, 0);
    const calendar = getNexusCityTownCalendar(clock, 'en', 14);

    expect(calendar.endDate).toBe('2027-01-10');
    expect(calendar.events.every((event) =>
      event.date >= '2026-12-28' && event.date <= '2027-01-10'
    )).toBe(true);
  });

  it('localizes dates, event names, districts and empty states in all six languages', () => {
    const languages = ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const;
    const clocks = [
      createWorldClockAtTownDate('2026-03-15', 12, 0),
      createWorldClockAtTownDate('2026-01-05', 12, 0)
    ];

    for (const language of languages) {
      const festivalCalendar = getNexusCityTownCalendar(clocks[0]!, language);
      const birthdayCalendar = getNexusCityTownCalendar(clocks[1]!, language);
      expect(festivalCalendar.title.length).toBeGreaterThan(0);
      expect(festivalCalendar.subtitle.length).toBeGreaterThan(0);
      expect(festivalCalendar.events.some((event) => event.festivalId === 'bloomlight')).toBe(true);
      expect(birthdayCalendar.events.some((event) => event.residentId === 'npc_mira')).toBe(true);
      expect(festivalCalendar.events.every((event) =>
        event.title.length > 0 && event.description.length > 0 &&
        event.dateLabel.length > 0 && event.district.length > 0
      )).toBe(true);
    }
  });

  it('keeps Simplified Chinese and Hindi copy in their own writing systems', () => {
    const clock = createWorldClockAtTownDate('2026-03-15', 12, 0);
    const chinese = getNexusCityTownCalendar(clock, 'zh-CN');
    const hindi = getNexusCityTownCalendar(clock, 'hi');

    expect(chinese.subtitle).toContain('居民生日');
    expect(chinese.subtitle).not.toMatch(/[ぁ-ゟ゠-ヿ]/);
    expect(chinese.emptyMessage).not.toMatch(/[ぁ-ゟ゠-ヿ]/);
    expect(chinese.events.flatMap((event) => [event.title, event.description, event.district]).join(' ')).not.toMatch(/[ぁ-ゟ゠-ヿ]/);
    expect(hindi.subtitle).toContain('जन्मदिन');
    expect(hindi.subtitle).not.toContain('。');
    expect(hindi.emptyMessage).not.toContain('。');
  });

  it('keeps the outlook bounded to one through thirty days', () => {
    const clock = createWorldClockAtTownDate('2026-03-15');
    expect(() => getNexusCityTownCalendar(clock, 'en', 0)).toThrow(RangeError);
    expect(() => getNexusCityTownCalendar(clock, 'en', 31)).toThrow(RangeError);
    expect(getNexusCityTownCalendar(clock, 'en', 1).days).toBe(1);
    expect(getNexusCityTownCalendar(clock, 'en', 30).days).toBe(30);
  });

  it('returns stable, unique event identities for an unchanged town date', () => {
    const clock = createWorldClockAtTownDate('2026-03-15');
    const first = getNexusCityTownCalendar(clock, 'vi');
    const second = getNexusCityTownCalendar(clock, 'vi');

    expect(first).toEqual(second);
    expect(new Set(first.events.map((event) => event.id)).size).toBe(first.events.length);
  });
});
