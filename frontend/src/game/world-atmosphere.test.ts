import { describe, expect, it } from 'vitest';
import { getWorldAtmosphere } from './world-atmosphere';

describe('local world atmosphere', () => {
  it('derives a time of day and season from the local clock', () => {
    const morning = getWorldAtmosphere(new Date(2026, 3, 14, 9, 0), 'meadow');
    const night = getWorldAtmosphere(new Date(2026, 3, 14, 22, 0), 'meadow');
    const autumn = getWorldAtmosphere(new Date(2026, 9, 14, 9, 0), 'meadow');
    expect(morning.dayPart).toBe('morning');
    expect(night.dayPart).toBe('night');
    expect(morning.season).toBe('spring');
    expect(autumn.season).toBe('autumn');
  });

  it('derives atmosphere from UTC calendar fields without using the device timezone', () => {
    const morning = getWorldAtmosphere(new Date(Date.UTC(2026, 3, 14, 9, 0)), 'meadow', 'utc');
    const night = getWorldAtmosphere(new Date(Date.UTC(2026, 3, 14, 22, 0)), 'meadow', 'utc');
    const autumn = getWorldAtmosphere(new Date(Date.UTC(2026, 9, 14, 9, 0)), 'meadow', 'utc');
    expect(morning.dayPart).toBe('morning');
    expect(night.dayPart).toBe('night');
    expect(morning.season).toBe('spring');
    expect(autumn.season).toBe('autumn');
  });

  it('keeps weather stable for the same world and date but allows different worlds to vary', () => {
    const date = new Date(2026, 6, 14, 12, 0);
    const first = getWorldAtmosphere(date, 'little-meadow');
    const repeated = getWorldAtmosphere(date, 'little-meadow');
    const other = getWorldAtmosphere(date, 'moonlit-cove');
    expect(repeated.weather).toBe(first.weather);
    expect(['sunny', 'breezy', 'cloudy', 'drizzle', 'misty']).toContain(first.weather);
    expect(['sunny', 'breezy', 'cloudy', 'drizzle', 'misty']).toContain(other.weather);
    expect(first.label).toContain(first.seasonLabel);
  });
});
