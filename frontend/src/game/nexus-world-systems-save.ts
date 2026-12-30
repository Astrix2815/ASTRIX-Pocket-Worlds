import {
  isValidNexusActivityProgress,
  parseNexusActivityProgress,
  type NexusActivityProgressState
} from './nexus-activity-progress';
import {
  WORLDSEED_SPECIES,
  createWorldseedGarden,
  isValidWorldseedGardenState,
  isValidWorldseedTimestamp,
  parseWorldseedGardenState,
  type WorldseedGardenState,
  type WorldseedJournalEntry
} from './nexus-worldseed';
import { ASTRIX_MUSEUM_GALLERIES, parseAstrixMuseumGalleryState, type AstrixMuseumGalleryState } from './astrix-museum-gallery';
import {
  createNexusCreatorStudio,
  isValidNexusCreatorStudio,
  parseNexusCreatorStudio,
  type NexusCreatorStudioState
} from './nexus-creator-studio';

export const NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA = 3 as const;
export const NEXUS_SKILL_IDS = ['gardening', 'foraging', 'crafting', 'community'] as const;
export type NexusSkillId = typeof NEXUS_SKILL_IDS[number];
export interface NexusSkillProgress { schemaVersion: 1; xp: Record<NexusSkillId, number>; ledger: readonly { id: string; skill: NexusSkillId; amount: number; townDate: string }[]; }
export function createDefaultNexusSkillProgress(): NexusSkillProgress { return { schemaVersion: 1, xp: { gardening: 0, foraging: 0, crafting: 0, community: 0 }, ledger: [] }; }
export function nexusSkillLevel(xp: number): number { let level = 0; while (level < 10 && xp >= (level + 1) * (level + 1) * 100) level += 1; return level; }
function isValidNexusSkillProgress(value: unknown): value is NexusSkillProgress {
  if (!isRecord(value) || value.schemaVersion !== 1 || !isRecord(value.xp) || !Array.isArray(value.ledger) || value.ledger.length > 512 || Object.keys(value).some((key) => !['schemaVersion','xp','ledger'].includes(key))) return false;
  if (Object.keys(value.xp).length !== NEXUS_SKILL_IDS.length || NEXUS_SKILL_IDS.some((id) => !Number.isSafeInteger(value.xp[id]) || value.xp[id] < 0 || value.xp[id] > 100_000)) return false;
  const ids = new Set<string>();
  return value.ledger.every((entry) => isRecord(entry) && Object.keys(entry).every((key) => ['id','skill','amount','townDate'].includes(key)) && typeof entry.id === 'string' && /^[a-zA-Z0-9:_-]{1,180}$/.test(entry.id) && !ids.has(entry.id) && (ids.add(entry.id), true) && NEXUS_SKILL_IDS.includes(entry.skill as NexusSkillId) && Number.isSafeInteger(entry.amount) && entry.amount > 0 && entry.amount <= 100 && isValidWorldseedTimestamp(entry.townDate + 'T00:00:00.000Z'));
}
export const MAX_WORLDSEED_JOURNAL_ENTRIES = 128;
export const MAX_NEXUS_WORLD_SYSTEMS_BYTES = 384 * 1024;
export const NEXUS_WORLDSEED_PLOT_IDS = Object.freeze([
  'worldseed-bed-01', 'worldseed-bed-02', 'worldseed-bed-03',
  'worldseed-bed-04', 'worldseed-bed-05', 'worldseed-bed-06'
]);

const WORLD_LIFE_MISSION_DEFINITIONS: ReadonlyMap<string, {
  activityId: string;
  goal: number;
  distinctTargets: boolean | undefined;
}> = new Map([
  ['daily-residents', { activityId: 'greet-resident', goal: 3, distinctTargets: true }],
  ['daily-stroll', { activityId: 'stroll-together', goal: 10, distinctTargets: undefined }],
  ['daily-shops', { activityId: 'browse-shops', goal: 2, distinctTargets: true }],
  ['daily-discoveries', { activityId: 'hidden-object-hunt', goal: 3, distinctTargets: true }]
] as const);

export interface NexusWorldSystemsSave {
  schemaVersion: typeof NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA;
  skillProgress: NexusSkillProgress;
  /** Rotating Daily Activity Board missions. */
  activityProgress: NexusActivityProgressState | null;
  /** Persistent Nexus City life missions. Kept separate from the rotating board. */
  worldLifeProgress: NexusActivityProgressState | null;
  /** Unknown legacy progress is retained for recovery rather than discarded. */
  legacyActivityProgress: NexusActivityProgressState | null;
  worldseedGarden: WorldseedGardenState;
  worldseedJournal: readonly WorldseedJournalEntry[];
  creatorStudio: NexusCreatorStudioState;
  museumGalleryLayouts: readonly AstrixMuseumGalleryState[];
}

const SPECIES_IDS = new Set(WORLDSEED_SPECIES.map((species) => species.id));

export function createDefaultNexusWorldSystemsSave(): NexusWorldSystemsSave {
  return {
    schemaVersion: NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA,
    skillProgress: createDefaultNexusSkillProgress(),
    activityProgress: null,
    worldLifeProgress: null,
    legacyActivityProgress: null,
    worldseedGarden: createWorldseedGarden(NEXUS_WORLDSEED_PLOT_IDS),
    worldseedJournal: [],
    creatorStudio: createNexusCreatorStudio(),
    museumGalleryLayouts: []
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDailyBoardProgressOrNull(value: unknown): boolean {
  return value === null || (
    isValidNexusActivityProgress(value) &&
    value.missions.every((mission) => mission.id.startsWith('daily-' + value.townDate + '-'))
  );
}

function isWorldLifeProgressOrNull(value: unknown): boolean {
  return value === null || (
    isValidNexusActivityProgress(value) &&
    value.missions.length === WORLD_LIFE_MISSION_DEFINITIONS.size &&
    value.missions.every((mission) => {
      const expected = WORLD_LIFE_MISSION_DEFINITIONS.get(mission.id);
      if (!expected) return false;
      return mission.activityId === expected.activityId &&
        mission.goal === expected.goal &&
        mission.distinctTargets === expected.distinctTargets &&
        mission.targetId === undefined &&
        mission.eventId === undefined;
    })
  );
}

function hasValidWorldSystemsContent(value: Record<string, unknown>): boolean {
  if (!isValidWorldseedGardenState(value.worldseedGarden) ||
      !Array.isArray(value.worldseedJournal) ||
      value.worldseedJournal.length > MAX_WORLDSEED_JOURNAL_ENTRIES ||
      !isValidNexusCreatorStudio(value.creatorStudio) ||
      !Array.isArray(value.museumGalleryLayouts) || value.museumGalleryLayouts.length > 8) {
    return false;
  }

  const garden = value.worldseedGarden as WorldseedGardenState;
  const journal = value.worldseedJournal as readonly WorldseedJournalEntry[];
  const plotIds = Object.keys(garden.plots);
  if (plotIds.length !== NEXUS_WORLDSEED_PLOT_IDS.length ||
      NEXUS_WORLDSEED_PLOT_IDS.some((id) => !Object.prototype.hasOwnProperty.call(garden.plots, id)) ||
      journal.some((entry) =>
        !isRecord(entry) ||
        typeof entry.speciesId !== 'string' || !SPECIES_IDS.has(entry.speciesId) ||
        !isValidWorldseedTimestamp(entry.harvestedAt) ||
        typeof entry.count !== 'number' || !Number.isInteger(entry.count) || entry.count < 1 || entry.count > 10_000 ||
        Object.keys(entry).some((key) => !['speciesId', 'harvestedAt', 'count'].includes(key)))) {
    return false;
  }

  const museumGalleryLayouts = value.museumGalleryLayouts as unknown[];
  const layoutAccountIds = new Set<string>();
  for (const raw of museumGalleryLayouts) {
    let layout: AstrixMuseumGalleryState;
    try { layout = parseAstrixMuseumGalleryState(raw); } catch { return false; }
    if (!/^[a-f0-9]{24}$/i.test(layout.accountLinkId) ||
        layoutAccountIds.has(layout.accountLinkId) ||
        !layout.placements.every((placement) =>
          /^ASTRIX:CUR-(?:00[1-9]|0[12][0-9]|030)$/.test(placement.canonicalId) &&
          ASTRIX_MUSEUM_GALLERIES.some((gallery) => gallery.id === placement.galleryId))) return false;
    layoutAccountIds.add(layout.accountLinkId);
  }

  try {
    return new TextEncoder().encode(JSON.stringify(value)).byteLength <= MAX_NEXUS_WORLD_SYSTEMS_BYTES;
  } catch {
    return false;
  }
}

/** Current schema: activity progress is partitioned by feature owner. */
export function isValidNexusWorldSystemsSave(value: unknown): value is NexusWorldSystemsSave {
  if (!isRecord(value) || value.schemaVersion !== NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA ||
      !isValidNexusSkillProgress(value.skillProgress) ||
      !isDailyBoardProgressOrNull(value.activityProgress) ||
      !isWorldLifeProgressOrNull(value.worldLifeProgress) ||
      !(value.legacyActivityProgress === null || isValidNexusActivityProgress(value.legacyActivityProgress)) ||
      Object.keys(value).some((key) => ![
        'schemaVersion', 'skillProgress', 'activityProgress', 'worldLifeProgress', 'legacyActivityProgress',
        'worldseedGarden', 'worldseedJournal', 'creatorStudio', 'museumGalleryLayouts'
      ].includes(key))) return false;

  return hasValidWorldSystemsContent(value);
}

/** Schema v1 had one shared activityProgress field; detect its owner before splitting it. */
function isValidLegacyNexusWorldSystemsSave(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value) || (value.schemaVersion !== 1 && value.schemaVersion !== 2)) return false;
  if (value.schemaVersion === 1) {
    if (!(value.activityProgress === null || isValidNexusActivityProgress(value.activityProgress)) ||
        Object.keys(value).some((key) => ![
          'schemaVersion', 'activityProgress', 'worldseedGarden', 'worldseedJournal',
          'creatorStudio', 'museumGalleryLayouts'
        ].includes(key))) return false;
  } else if (!(value.activityProgress === null || isDailyBoardProgressOrNull(value.activityProgress)) ||
      !isWorldLifeProgressOrNull(value.worldLifeProgress) ||
      !(value.legacyActivityProgress === null || isValidNexusActivityProgress(value.legacyActivityProgress)) ||
      Object.keys(value).some((key) => ![
        'schemaVersion', 'activityProgress', 'worldLifeProgress', 'legacyActivityProgress',
        'worldseedGarden', 'worldseedJournal', 'creatorStudio', 'museumGalleryLayouts'
      ].includes(key))) return false;
  return hasValidWorldSystemsContent(value);
}

function classifyLegacyProgress(progress: NexusActivityProgressState): 'daily-board' | 'world-life' | 'unknown' {
  if (isWorldLifeProgressOrNull(progress)) return 'world-life';
  if (progress.missions.every((mission) => mission.id.startsWith('daily-' + progress.townDate + '-'))) {
    return 'daily-board';
  }
  return 'unknown';
}

function parseProgress(value: unknown): NexusActivityProgressState | null {
  return value === null ? null : parseNexusActivityProgress(JSON.stringify(value));
}

function migrateLegacyWorldSystemsSave(value: Record<string, unknown>): NexusWorldSystemsSave {
  const legacyProgress = parseProgress(value.activityProgress);
  const classification = legacyProgress ? classifyLegacyProgress(legacyProgress) : null;
  const isV2 = value.schemaVersion === 2;
  return {
    schemaVersion: NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA,
    skillProgress: createDefaultNexusSkillProgress(),
    activityProgress: isV2 ? parseProgress(value.activityProgress) : classification === 'daily-board' ? legacyProgress : null,
    worldLifeProgress: isV2 ? parseProgress(value.worldLifeProgress) : classification === 'world-life' ? legacyProgress : null,
    legacyActivityProgress: isV2 ? parseProgress(value.legacyActivityProgress) : classification === 'unknown' ? legacyProgress : null,
    worldseedGarden: parseWorldseedGardenState(value.worldseedGarden),
    worldseedJournal: (value.worldseedJournal as readonly WorldseedJournalEntry[]).map((entry) => ({ ...entry })),
    creatorStudio: parseNexusCreatorStudio(value.creatorStudio),
    museumGalleryLayouts: (value.museumGalleryLayouts as unknown[]).map((layout) => parseAstrixMuseumGalleryState(layout))
  };
}

export function parseNexusWorldSystemsSave(value: unknown): NexusWorldSystemsSave {
  if (isValidLegacyNexusWorldSystemsSave(value)) {
    return migrateLegacyWorldSystemsSave(value);
  }
  if (!isValidNexusWorldSystemsSave(value)) {
    throw new Error('Nexus world systems save is invalid or unsupported.');
  }
  return {
    schemaVersion: NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA,
    skillProgress: value.skillProgress,
    activityProgress: parseProgress(value.activityProgress),
    worldLifeProgress: parseProgress(value.worldLifeProgress),
    legacyActivityProgress: parseProgress(value.legacyActivityProgress),
    worldseedGarden: parseWorldseedGardenState(value.worldseedGarden),
    worldseedJournal: value.worldseedJournal.map((entry) => ({ ...entry })),
    creatorStudio: parseNexusCreatorStudio(value.creatorStudio),
    museumGalleryLayouts: value.museumGalleryLayouts.map((layout) => parseAstrixMuseumGalleryState(layout))
  };
}

export function serializeNexusWorldSystemsSave(value: NexusWorldSystemsSave): string {
  const normalized = parseNexusWorldSystemsSave(value);
  const serialized = JSON.stringify(normalized);
  if (new TextEncoder().encode(serialized).byteLength > MAX_NEXUS_WORLD_SYSTEMS_BYTES) {
    throw new RangeError('Nexus world systems save exceeds 384 KB.');
  }
  return serialized;
}
