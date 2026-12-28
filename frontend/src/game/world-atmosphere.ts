export type WorldDayPart = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';
export type WorldWeather = 'sunny' | 'breezy' | 'cloudy' | 'drizzle' | 'misty';
export type WorldSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export interface WorldAtmosphere {
  dayPart: WorldDayPart;
  weather: WorldWeather;
  season: WorldSeason;
  icon: string;
  label: string;
  dayLabel: string;
  weatherLabel: string;
  seasonLabel: string;
}

const WEATHER_SEQUENCE: readonly WorldWeather[] = ['sunny', 'breezy', 'cloudy', 'drizzle', 'misty'];

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getWorldAtmosphere(
  date: Date,
  worldId: string,
  utcOffsetMinutes?: number
): WorldAtmosphere {
  if (!Number.isFinite(date.getTime())) throw new RangeError('World atmosphere date is invalid.');
  if (utcOffsetMinutes !== undefined &&
      (!Number.isInteger(utcOffsetMinutes) || Math.abs(utcOffsetMinutes) > 14 * 60)) {
    throw new RangeError('World atmosphere UTC offset is invalid.');
  }

  // Most personal worlds follow the device's local calendar. Shared/simulated
  // worlds can supply a fixed offset so identical instants yield identical
  // weather, season and day-part labels on every player's device.
  const shiftedDate = utcOffsetMinutes === undefined
    ? null
    : new Date(date.getTime() + utcOffsetMinutes * 60_000);
  const hour = shiftedDate ? shiftedDate.getUTCHours() : date.getHours();
  const dayPart: WorldDayPart = hour >= 5 && hour < 8 ? 'dawn'
    : hour >= 8 && hour < 12 ? 'morning'
    : hour >= 12 && hour < 17 ? 'afternoon'
    : hour >= 17 && hour < 20 ? 'evening' : 'night';
  const month = shiftedDate ? shiftedDate.getUTCMonth() : date.getMonth();
  const year = shiftedDate ? shiftedDate.getUTCFullYear() : date.getFullYear();
  const day = shiftedDate ? shiftedDate.getUTCDate() : date.getDate();
  const season: WorldSeason = month >= 2 && month <= 4 ? 'spring'
    : month >= 5 && month <= 7 ? 'summer'
    : month >= 8 && month <= 10 ? 'autumn' : 'winter';
  const dateKey = year + '-' + (month + 1) + '-' + day;
  const weatherIndex = stableHash(worldId + '|' + dateKey) % WEATHER_SEQUENCE.length;
  const weather = WEATHER_SEQUENCE[weatherIndex] ?? 'sunny';
  const timeLabels: Record<WorldDayPart, string> = {
    dawn: 'Dawn',
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    night: 'Night'
  };
  const weatherLabels: Record<WorldWeather, string> = {
    sunny: 'Sunny',
    breezy: 'Breezy',
    cloudy: 'Cloudy',
    drizzle: 'Light rain',
    misty: 'Misty'
  };
  const seasonLabels: Record<WorldSeason, string> = {
    spring: 'Spring',
    summer: 'Summer',
    autumn: 'Autumn',
    winter: 'Winter'
  };
  const icon = weather === 'sunny' ? '☀'
    : weather === 'breezy' ? '🍃'
    : weather === 'cloudy' ? '☁'
    : weather === 'drizzle' ? '🌦'
    : '🌫';
  return {
    dayPart,
    weather,
    season,
    icon,
    label: timeLabels[dayPart] + ' · ' + weatherLabels[weather] + ' · ' + seasonLabels[season],
    dayLabel: timeLabels[dayPart],
    weatherLabel: weatherLabels[weather],
    seasonLabel: seasonLabels[season]
  };
}
