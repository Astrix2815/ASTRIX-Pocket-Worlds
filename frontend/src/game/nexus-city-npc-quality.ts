import { getWorldCharacter } from './world-characters';
import {
  getNexusCityResidentPositions,
  getNexusNpcBirthday,
  getNexusNpcRoutine,
  NEXUS_CITY_DISTRICTS,
  NEXUS_CITY_RESIDENT_IDS
} from './nexus-city-life';
import { getNpcCharacterArtSheet, NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS, NPC_CHARACTER_ART_MAPPING_REVIEW_IDS } from './npc-character-art';
import {
  NEXUS_NATIVE_IDENTITY_REDRAW_IDS,
  NEXUS_NATIVE_ROLE_MOTIFS,
  NEXUS_PLAYABLE_SOURCE_ART_IDS,
  NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS,
  NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS,
  NEXUS_RUNTIME_MAPPED_SOURCE_IDS
} from './fine-voxel-character';

export type NexusNpcArtReadiness =
  | 'playable-source-rig'
  | 'native-identity-redraw'
  | 'native-role-redraw'
  | 'native-procedural-fallback'
  | 'blocked-no-fallback';

export interface NexusNpcQualityEntry {
  id: string;
  name: string;
  district: string;
  home: { x: number; y: number };
  birthday: { month: number; day: number };
  artReadiness: NexusNpcArtReadiness;
  runtimeRenderer: 'native-code';
  reviewFlags: readonly string[];
  schedulePhases: readonly string[];
}

export interface NexusNpcQualityReport {
  residentCount: number;
  districtCount: number;
  uniqueHomes: number;
  residentsWithBirthdays: number;
  residentsWithScheduleCoverage: number;
  sourceArtResidents: number;
  codeDrawnNativeResidents: number;
  nativeIdentityRedraws: number;
  nativeRoleRedraws: number;
  nativeProceduralFallbacks: number;
  unavailablePlayableSourceArt: number;
  blockedArtIdentities: number;
  entries: readonly NexusNpcQualityEntry[];
}

const PLAYABLE_SOURCE_ART = new Set(NEXUS_PLAYABLE_SOURCE_ART_IDS);
const NATIVE_IDENTITY_REDRAWS = new Set(NEXUS_NATIVE_IDENTITY_REDRAW_IDS);
const NATIVE_ROLE_REDRAWS = new Set(Object.keys(NEXUS_NATIVE_ROLE_MOTIFS));
const PROVISIONAL_SOURCE_MAPPINGS = new Set(NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS);
const OWNER_REVIEW_REQUIRED = new Set(NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS);
const RUNTIME_MAPPED_SOURCE_ART = new Set(NEXUS_RUNTIME_MAPPED_SOURCE_IDS);
const FRAME_COMPLETENESS_PENDING = new Set(NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS);
const IDENTITY_MAPPING_PENDING = new Set(NPC_CHARACTER_ART_MAPPING_REVIEW_IDS);

/**
 * Reports the actual Nexus City runtime path. Every resident is drawn by the
 * shared native pixel renderer; source sheets and compiled rigs are reference-only.
 */
export function getNexusCityNpcQualityReport(): NexusNpcQualityReport {
  const positions = new Map(getNexusCityResidentPositions().map((resident) => [resident.id, resident]));
  // Cover every weekday in four seasons and eight shared local dayparts.
  // Dates 2–8 avoid the four fixed annual festivals, so ordinary routines are sampled.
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
    const sourceArtReady = PLAYABLE_SOURCE_ART.has(id) && Boolean(getNpcCharacterArtSheet(id));
    const nativeIdentityReady = !sourceArtReady && NATIVE_IDENTITY_REDRAWS.has(id);
    const nativeRoleReady = !sourceArtReady && !nativeIdentityReady && NATIVE_ROLE_REDRAWS.has(id);
    const artReadiness: NexusNpcArtReadiness = sourceArtReady
      ? 'playable-source-rig'
      : nativeIdentityReady
        ? 'native-identity-redraw'
        : nativeRoleReady
          ? 'native-role-redraw'
          : !PLAYABLE_SOURCE_ART.has(id)
            ? 'native-procedural-fallback'
            : 'blocked-no-fallback';
    const reviewFlags = [
      ...(FRAME_COMPLETENESS_PENDING.has(id) ? ['source-frame-completeness'] : []),
      ...(IDENTITY_MAPPING_PENDING.has(id) ? ['source-identity-mapping'] : []),
      ...(OWNER_REVIEW_REQUIRED.has(id) ? ['owner-visual-review'] : []),
      ...(PROVISIONAL_SOURCE_MAPPINGS.has(id) ? ['provisional-source-pairing'] : []),
      ...(RUNTIME_MAPPED_SOURCE_ART.has(id) ? ['runtime-source-owner-signoff'] : [])
    ];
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
      runtimeRenderer: 'native-code',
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
    sourceArtResidents: entries.filter((entry) => entry.runtimeRenderer !== 'native-code').length,
    codeDrawnNativeResidents: entries.filter((entry) => entry.runtimeRenderer === 'native-code').length,
    nativeIdentityRedraws: entries.filter((entry) => entry.artReadiness === 'native-identity-redraw').length,
    nativeRoleRedraws: entries.filter((entry) => entry.artReadiness === 'native-role-redraw').length,
    nativeProceduralFallbacks: entries.filter((entry) => entry.artReadiness === 'native-procedural-fallback').length,
    unavailablePlayableSourceArt: entries.filter((entry) => PLAYABLE_SOURCE_ART.has(entry.id) && !getNpcCharacterArtSheet(entry.id)).length,
    blockedArtIdentities: entries.filter((entry) => entry.artReadiness === 'blocked-no-fallback').length,
    entries
  };
}
