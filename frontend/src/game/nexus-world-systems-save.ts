import {
  isValidNexusActivityProgress,
  parseNexusActivityProgress,
  type NexusActivityProgressState
} from './nexus-activity-progress';
import {
  WORLDSEED_SPECIES,
  createWorldseedGarden,
  isValidWorldseedGardenState,
  parseWorldseedGardenState,
  type WorldseedGardenState
} from './nexus-worldseed';
import { ASTRIX_MUSEUM_GALLERIES, parseAstrixMuseumGalleryState, type AstrixMuseumGalleryState } from './astrix-museum-gallery';
import {
  createNexusCreatorStudio,
  isValidNexusCreatorStudio,
  parseNexusCreatorStudio,
  type NexusCreatorStudioState
} from './nexus-creator-studio';

export const NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA = 1 as const;
export const MAX_WORLDSEED_JOURNAL_ENTRIES = 128;
export const MAX_NEXUS_WORLD_SYSTEMS_BYTES = 384 * 1024;
export const NEXUS_WORLDSEED_PLOT_IDS = Object.freeze([
  'worldseed-bed-01', 'worldseed-bed-02', 'worldseed-bed-03',
  'worldseed-bed-04', 'worldseed-bed-05', 'worldseed-bed-06'
]);

export interface WorldseedJournalEntry {
  speciesId: string;
  harvestedAt: string;
  count: number;
}

export interface NexusWorldSystemsSave {
  schemaVersion: typeof NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA;
  activityProgress: NexusActivityProgressState | null;
  worldseedGarden: WorldseedGardenState;
  worldseedJournal: readonly WorldseedJournalEntry[];
  creatorStudio: NexusCreatorStudioState;
  museumGalleryLayouts: readonly AstrixMuseumGalleryState[];
}

const SPECIES_IDS = new Set(WORLDSEED_SPECIES.map((species) => species.id));

export function createDefaultNexusWorldSystemsSave(): NexusWorldSystemsSave {
  return {
    schemaVersion: NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA,
    activityProgress: null,
    worldseedGarden: createWorldseedGarden(NEXUS_WORLDSEED_PLOT_IDS),
    worldseedJournal: [],
    creatorStudio: createNexusCreatorStudio(),
    museumGalleryLayouts: []
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidNexusWorldSystemsSave(value: unknown): value is NexusWorldSystemsSave {
  if (!isRecord(value) || value.schemaVersion !== NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA ||
      !(value.activityProgress === null || isValidNexusActivityProgress(value.activityProgress)) ||
      !isValidWorldseedGardenState(value.worldseedGarden) ||
      !Array.isArray(value.worldseedJournal) ||
      value.worldseedJournal.length > MAX_WORLDSEED_JOURNAL_ENTRIES ||
      !isValidNexusCreatorStudio(value.creatorStudio) ||
      !Array.isArray(value.museumGalleryLayouts) || value.museumGalleryLayouts.length > 8 ||
      Object.keys(value).some((key) => ![
        'schemaVersion', 'activityProgress', 'worldseedGarden', 'worldseedJournal', 'creatorStudio', 'museumGalleryLayouts'
      ].includes(key))) return false;

  const garden = value.worldseedGarden as NexusWorldSystemsSave['worldseedGarden'];
  const journal = value.worldseedJournal as NexusWorldSystemsSave['worldseedJournal'];
  const plotIds = Object.keys(garden.plots);
  if (plotIds.length !== NEXUS_WORLDSEED_PLOT_IDS.length ||
      NEXUS_WORLDSEED_PLOT_IDS.some((id) => !Object.prototype.hasOwnProperty.call(garden.plots, id)) ||
      journal.some((entry) =>
        !isRecord(entry) ||
        typeof entry.speciesId !== 'string' || !SPECIES_IDS.has(entry.speciesId) ||
        typeof entry.harvestedAt !== 'string' || !Number.isFinite(Date.parse(entry.harvestedAt)) ||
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

export function parseNexusWorldSystemsSave(value: unknown): NexusWorldSystemsSave {
  if (!isValidNexusWorldSystemsSave(value)) {
    throw new Error('Nexus world systems save is invalid or unsupported.');
  }
  return {
    schemaVersion: NEXUS_WORLD_SYSTEMS_SAVE_SCHEMA,
    activityProgress: value.activityProgress
      ? parseNexusActivityProgress(JSON.stringify(value.activityProgress))
      : null,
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
