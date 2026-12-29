import type { WorldClockState } from '../core/world-clock';
import { getWorldClockMinuteOfDay, getWorldClockTownDate } from '../core/world-clock';
import { getNexusWorldEvents } from './nexus-world-events';
import { NEXUS_CITY_DISTRICTS } from './nexus-city-life';
import type { AppLanguage } from './language';

export interface NexusNpcEventAttendance {
  residentId: string;
  eventOccurrenceId: string;
  district: string;
  activityId: string;
  startsAt: string;
  endsAt: string;
}
export function getNexusNpcEventAttendance(
  clock: WorldClockState,
  residentIds: readonly string[],
  language: AppLanguage = 'en'
): readonly NexusNpcEventAttendance[] {
  const date = getWorldClockTownDate(clock);
  const minute = getWorldClockMinuteOfDay(clock);
  const events = getNexusWorldEvents(clock, 1, language);
  const active = events.filter((event) => event.date === date && minute >= event.startMinute && minute < event.endMinute);
  const residents = [...new Set(residentIds)].filter((id) => /^[a-z0-9_-]{2,64}$/i.test(id)).sort();
  return active.flatMap((event) => residents
    .filter((residentId) => NEXUS_CITY_DISTRICTS.some((district) =>
      district.id === event.district && district.residentIds.includes(residentId)))
    .map((residentId, index) => ({
    residentId,
    eventOccurrenceId: event.id,
    district: event.district,
    activityId: event.activityIds[index % event.activityIds.length]!,
    startsAt: date + 'T' + event.startLabel + ':00',
    endsAt: date + 'T' + event.endLabel + ':00'
  })));
}
