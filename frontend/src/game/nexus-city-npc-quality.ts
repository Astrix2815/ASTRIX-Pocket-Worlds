import { getWorldCharacter } from './world-characters';
import {
  getNexusCityResidentPositions,
  getNexusNpcBirthday,
  getNexusNpcRoutine,
  NEXUS_CITY_DISTRICTS,
  NEXUS_CITY_RESIDENT_IDS
} from './nexus-city-life';
import {
  getNpcCharacterArtSheet,
  NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS,
  NPC_CHARACTER_ART_MAPPING_REVIEW_IDS
} from './npc-character-art';
import { NEXUS_NATIVE_IDENTITY_REDRAW_IDS } from './fine-voxel-character';

export type NexusNpcArtReadiness = 'runtime-source-rig' | 'native-identity-fallback' | 'blocked-no-fallback';

export interface NexusNpcQualityEntry {
  id: string;
  name: string;
  district: string;
  home: { x: number; y: number };
  birthday: { month: number; day: number };
  artReadiness: NexusNpcArtReadiness;
  reviewFlags: readonly string[];
  schedulePhases: readonly string[];
}

export interface NexusNpcQualityReport {
  residentCount: number;
  districtCount: number;
  uniqueHomes: number;
  residentsWithBirthdays: number;
  residentsWithScheduleCoverage: number;
  runtimeSourceRigs: number;
  nativeIdentityFallbacks: number;
  blockedArtIdentities: number;
  entries: readonly NexusNpcQualityEntry[];
}

const ART_FRAME_FLAGS = new Set(NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS);
const ART_MAPPING_FLAGS = new Set(NPC_CHARACTER_ART_MAPPING_REVIEW_IDS);
const NATIVE_FALLBACKS = new Set(NEXUS_NATIVE_IDENTITY_REDRAW_IDS);

/**
 * Deterministic readiness report for all 80 residents. Source-rig runtime availability is kept
 * separate from the native identity renderer: a fallback keeps a resident
 * visible, but does not sign off the original source sheet or missing frames.
 */
export function getNexusCityNpcQualityReport(): NexusNpcQualityReport {
  const positions = new Map(getNexusCityResidentPositions().map((resident) => [resident.id, resident]));
  // Sample every weekday in all four seasons at the same local dayparts.
  // Dates 2–8 avoid the four fixed town festivals so ordinary schedules remain
  // observable; UTC values are offset from the town's canonical UTC+7 clock.
  const sampleTimes = [3, 6, 9, 12].flatMap((month) =>
    Array.from({ length: 7 }, (_, dayIndex) => dayIndex + 2).flatMap((day) =>
      [6, 8, 10, 12, 15, 18, 20, 22].map((hour) =>
        new Date(Date.UTC(2026, month - 1, day, hour - 7))
      )
    )
  );

  const entries = NEXUS_CITY_RESIDENT_IDS.map((id): NexusNpcQualityEntry => {
    const position = positions.get(id);
    const birthday = getNexusNpcBirthday(id);
    const source = getNpcCharacterArtSheet(id);
    const reviewFlags = [
      ...(ART_FRAME_FLAGS.has(id) ? ['source-frame-completeness'] : []),
      ...(ART_MAPPING_FLAGS.has(id) ? ['source-identity-mapping'] : [])
    ];
    const artReadiness: NexusNpcArtReadiness = source
      ? 'runtime-source-rig'
      : NATIVE_FALLBACKS.has(id)
        ? 'native-identity-fallback'
        : 'blocked-no-fallback';
    const schedulePhases = [...new Set(sampleTimes.flatMap((date) => {
      const routine = getNexusNpcRoutine(id, date);
      return routine ? [routine.phase] : [];
    }))].sort();
    const character = getWorldCharacter(id);
    const district = NEXUS_CITY_DISTRICTS.find((item) => item.residentIds.includes(id));
    return {
      id,
      name: character.name,
      district: district?.id ?? 'missing-district',
      home: position ? { x: position.x, y: position.y } : { x: -1, y: -1 },
      birthday: birthday ? { month: birthday.month, day: birthday.day } : { month: 0, day: 0 },
      artReadiness,
      reviewFlags,
      schedulePhases
    };
  });

  return {
    residentCount: entries.length,
    districtCount: NEXUS_CITY_DISTRICTS.length,
    uniqueHomes: new Set(entries.map((entry) => entry.home.x + ':' + entry.home.y)).size,
    residentsWithBirthdays: entries.filter((entry) => entry.birthday.month >= 1 && entry.birthday.month <= 12 && entry.birthday.day >= 1 && entry.birthday.day <= 31).length,
    residentsWithScheduleCoverage: entries.filter((entry) => entry.schedulePhases.length >= 4).length,
    runtimeSourceRigs: entries.filter((entry) => entry.artReadiness === 'runtime-source-rig').length,
    nativeIdentityFallbacks: entries.filter((entry) => entry.artReadiness === 'native-identity-fallback').length,
    blockedArtIdentities: entries.filter((entry) => entry.artReadiness === 'blocked-no-fallback').length,
    entries
  };
}
