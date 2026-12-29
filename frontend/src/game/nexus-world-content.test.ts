import { describe, expect, it } from 'vitest';
import { createWorldClockAtTownDate } from '../core/world-clock';
import { getWorldAtmosphere } from './world-atmosphere';
import {
  getNexusDailyActivitySet,
  getNexusWorldClockView,
  isNexusWorldActivityAvailable,
  isValidNexusWorldPack,
  NEXUS_WORLD_ACTIVITIES,
  NEXUS_WORLD_PACKS,
  NEXUS_CROSS_WORLD_RECIPES
} from './nexus-world-content';

describe('Nexus multiverse content foundation', () => {
  it('provides unique, valid activity IDs and complete data-driven world packs', () => {
    const activityIds = NEXUS_WORLD_ACTIVITIES.map((activity) => activity.id);
    expect(new Set(activityIds).size).toBe(activityIds.length);
    expect(activityIds.length).toBeGreaterThanOrEqual(35);
    expect(NEXUS_WORLD_PACKS).toHaveLength(7);
    for (const pack of NEXUS_WORLD_PACKS) {
      expect(isValidNexusWorldPack(pack)).toBe(true);
      expect(pack.activityIds.length).toBeGreaterThan(0);
      expect(pack.districts.length).toBeGreaterThan(0);
      expect(pack.timeProfile.id.length).toBeGreaterThan(0);
    }
  });

  it('projects one saved simulated instant into distinct realm clocks and seasons', () => {
    const clock = createWorldClockAtTownDate('2027-03-20', 23, 30);
    const city = getNexusWorldClockView(clock, 'nexus-city');
    const astral = getNexusWorldClockView(clock, 'astral-garden');
    const wilds = getNexusWorldClockView(clock, 'resonance-wilds');

    expect(city.townDate).toBe('2027-03-20');
    expect(city.hour).toBe(23);
    expect(astral.hour).not.toBe(city.hour);
    expect(wilds.hour).toBe(1);
    expect(new Set([city.profileId, astral.profileId, wilds.profileId]).size).toBe(3);
    expect(wilds.season).not.toBe(city.season);
  });

  it('keeps daily activity choices stable throughout the same realm day', () => {
    const morning = createWorldClockAtTownDate('2027-03-20', 8, 0);
    const evening = createWorldClockAtTownDate('2027-03-20', 21, 30);
    const first = getNexusDailyActivitySet(morning, 5, 'nexus-city');
    const second = getNexusDailyActivitySet(evening, 5, 'nexus-city');

    expect(first.map((item) => item.id)).toEqual(second.map((item) => item.id));
    expect(first).toHaveLength(5);
    expect(new Set(first.map((item) => item.category)).size).toBe(5);
  });

  it('changes the activity rotation across days and across world packs', () => {
    const firstDay = createWorldClockAtTownDate('2027-03-20', 8, 0);
    const nextDay = createWorldClockAtTownDate('2027-03-21', 8, 0);
    const city = getNexusDailyActivitySet(firstDay, 5, 'nexus-city').map((item) => item.id);
    const nextCity = getNexusDailyActivitySet(nextDay, 5, 'nexus-city').map((item) => item.id);
    const garden = getNexusDailyActivitySet(firstDay, 5, 'astral-garden').map((item) => item.id);

    expect(nextCity).not.toEqual(city);
    expect(garden).not.toEqual(city);
  });

  it('gates time- and weather-specific actions without changing the daily agenda', () => {
    let clearDate: string | undefined;
    for (let day = 1; day <= 31; day += 1) {
      const date = '2027-01-' + String(day).padStart(2, '0');
      const weather = getWorldAtmosphere(new Date(date + 'T12:00:00.000Z'), 'nexus-city', 'utc').weather;
      if (['sunny', 'breezy', 'cloudy'].includes(weather)) {
        clearDate = date;
        break;
      }
    }
    expect(clearDate).toBeDefined();
    const morning = createWorldClockAtTownDate(clearDate!, 12, 0);
    const night = createWorldClockAtTownDate(clearDate!, 21, 0);
    expect(isNexusWorldActivityAvailable(morning, 'stargazing', 'nexus-city', 'observatory-hill')).toBe(false);
    expect(isNexusWorldActivityAvailable(night, 'stargazing', 'nexus-city', 'observatory-hill')).toBe(true);
  });

  it('includes cross-world recipes that combine ingredients from different packs', () => {
    expect(NEXUS_CROSS_WORLD_RECIPES.length).toBeGreaterThanOrEqual(4);
    const starLantern = NEXUS_CROSS_WORLD_RECIPES.find((recipe) => recipe.resultId === 'star-lantern');
    expect(starLantern?.ingredients).toEqual({
      stardust: 2,
      'lumen-petal': 2,
      'memory-thread': 1
    });
  });

  it('rejects unsafe or malformed pack data', () => {
    const source = NEXUS_WORLD_PACKS[0]!;
    expect(isValidNexusWorldPack({ ...source, title: '' })).toBe(false);
    expect(isValidNexusWorldPack({ ...source, districts: [] })).toBe(false);
    expect(isValidNexusWorldPack({ ...source, activityIds: ['not-a-known-activity'] })).toBe(false);
    expect(isValidNexusWorldPack({ ...source, timeProfile: { ...source.timeProfile, utcOffsetMinutes: 9000 } })).toBe(false);
  });

  it('bounds the daily activity request', () => {
    const clock = createWorldClockAtTownDate('2027-03-20');
    expect(() => getNexusDailyActivitySet(clock, 0)).toThrow(RangeError);
    expect(() => getNexusDailyActivitySet(clock, 9)).toThrow(RangeError);
  });
});
