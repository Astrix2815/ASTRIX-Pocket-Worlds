import type { WorldClockSeason } from '../core/world-clock';

export const WORLDSEED_SCHEMA_VERSION = 1 as const;
export type WorldseedGrowthStage = 'seed' | 'sprout' | 'budding' | 'flowering' | 'harvestable';
export interface WorldseedSpecies {
  id: string;
  name: string;
  seasons: readonly WorldClockSeason[];
  growthMinutes: number;
  waterEveryMinutes: number;
  parentSpecies?: readonly [string, string];
  harvestItemId: string;
}
export interface WorldseedPlot {
  id: string;
  speciesId: string | null;
  plantedAt: string | null;
  lastWateredAt: string | null;
  growthMinutesAccrued: number;
  hybridParents?: readonly [string, string];
}
export const WORLDSEED_PLOT_IDS = Object.freeze([
  'worldseed-bed-01', 'worldseed-bed-02', 'worldseed-bed-03',
  'worldseed-bed-04', 'worldseed-bed-05', 'worldseed-bed-06'
] as const);
export const WORLDSEED_GARDEN_STORAGE_KEY = 'astrix:nexus-worldseed-garden:v1';
export const WORLDSEED_JOURNAL_LIMIT = 128;
export interface WorldseedJournalEntry {
  speciesId: string;
  harvestedAt: string;
  count: number;
}
export interface WorldseedGardenSave {
  schemaVersion: 1;
  garden: WorldseedGardenState;
  journal: WorldseedJournalEntry[];
}
export interface WorldseedGardenState {
  schemaVersion: typeof WORLDSEED_SCHEMA_VERSION;
  plots: Readonly<Record<string, WorldseedPlot>>;
  unlockedSpecies: readonly string[];
}
export const WORLDSEED_SPECIES: readonly WorldseedSpecies[] = Object.freeze([
  { id: 'lumen-petal', name: 'Lumen Petal', seasons: ['spring', 'summer'], growthMinutes: 720, waterEveryMinutes: 240, harvestItemId: 'lumen-petal' },
  { id: 'moon-bloom', name: 'Moon Bloom', seasons: ['autumn', 'winter'], growthMinutes: 1080, waterEveryMinutes: 360, harvestItemId: 'moon-bloom' },
  { id: 'resonance-vine', name: 'Resonance Vine', seasons: ['summer', 'autumn'], growthMinutes: 1440, waterEveryMinutes: 300, harvestItemId: 'resonance-shard' },
  { id: 'stardust-orchid', name: 'Stardust Orchid', seasons: ['spring', 'winter'], growthMinutes: 1800, waterEveryMinutes: 420, harvestItemId: 'stardust' },
  { id: 'glass-daisy', name: 'Glass Daisy', seasons: ['spring', 'summer', 'autumn', 'winter'], growthMinutes: 900, waterEveryMinutes: 300, harvestItemId: 'glass-bead' },
  { id: 'aurora-bloom', name: 'Aurora Bloom', seasons: ['spring', 'summer', 'autumn', 'winter'], growthMinutes: 1500, waterEveryMinutes: 300, harvestItemId: 'aurora-pollen' },
  { id: 'echo-orchid', name: 'Echo Orchid', seasons: ['spring', 'summer', 'autumn', 'winter'], growthMinutes: 1800, waterEveryMinutes: 360, harvestItemId: 'echo-seed' }
]);
export const WORLDSEED_HYBRIDS = Object.freeze([
  { id: 'aurora-bloom', parents: ['lumen-petal', 'moon-bloom'] as const, result: 'aurora-bloom', harvestItemId: 'aurora-pollen' },
  { id: 'echo-orchid', parents: ['resonance-vine', 'stardust-orchid'] as const, result: 'echo-orchid', harvestItemId: 'echo-seed' }
]);
export function createDefaultWorldseedGardenSave(): WorldseedGardenSave {
  return {
    schemaVersion: 1,
    garden: createWorldseedGarden(WORLDSEED_PLOT_IDS),
    journal: []
  };
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function isValidWorldseedTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 40) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}
function hasExactWorldseedKeys(value: unknown, required: readonly string[], optional: readonly string[] = []): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  return required.every((key) => Object.prototype.hasOwnProperty.call(value, key)) &&
    keys.every((key) => required.includes(key) || optional.includes(key));
}
export function isValidWorldseedGardenSave(value: unknown): value is WorldseedGardenSave {
  if (!hasExactWorldseedKeys(value, ['schemaVersion', 'garden', 'journal']) || value.schemaVersion !== 1 ||
      !hasExactWorldseedKeys(value.garden, ['schemaVersion', 'plots', 'unlockedSpecies']) ||
      value.garden.schemaVersion !== WORLDSEED_SCHEMA_VERSION || !isRecord(value.garden.plots) ||
      !Array.isArray(value.garden.unlockedSpecies) || !Array.isArray(value.journal) ||
      value.journal.length > WORLDSEED_JOURNAL_LIMIT) return false;
  const speciesIds = new Set(WORLDSEED_SPECIES.map((species) => species.id));
  const unlocked = value.garden.unlockedSpecies;
  const requiredStarterSpecies = ['lumen-petal', 'moon-bloom', 'resonance-vine', 'stardust-orchid', 'glass-daisy'];
  if (unlocked.length > speciesIds.size || unlocked.some((id) => typeof id !== 'string' || !speciesIds.has(id)) ||
      !requiredStarterSpecies.every((id) => unlocked.includes(id)) || new Set(unlocked).size !== unlocked.length) return false;
  const plotKeys = Object.keys(value.garden.plots);
  if (plotKeys.length !== WORLDSEED_PLOT_IDS.length ||
      !WORLDSEED_PLOT_IDS.every((id) => plotKeys.includes(id))) return false;
  for (const id of WORLDSEED_PLOT_IDS) {
    const plot = value.garden.plots[id];
    if (!hasExactWorldseedKeys(plot, ['id', 'speciesId', 'plantedAt', 'lastWateredAt', 'growthMinutesAccrued'], ['hybridParents']) || plot.id !== id ||
        !(plot.speciesId === null || (typeof plot.speciesId === 'string' && speciesIds.has(plot.speciesId))) ||
        !(plot.plantedAt === null || isValidWorldseedTimestamp(plot.plantedAt)) ||
        !(plot.lastWateredAt === null || isValidWorldseedTimestamp(plot.lastWateredAt)) ||
        !Number.isSafeInteger(plot.growthMinutesAccrued) || Number(plot.growthMinutesAccrued) < 0 ||
        Number(plot.growthMinutesAccrued) > 100_000) return false;
    if (plot.speciesId === null) {
      if (plot.plantedAt !== null || plot.lastWateredAt !== null || Number(plot.growthMinutesAccrued) !== 0 ||
          plot.hybridParents !== undefined) return false;
    } else {
      if (!isValidWorldseedTimestamp(plot.plantedAt) || !isValidWorldseedTimestamp(plot.lastWateredAt) ||
          Date.parse(plot.lastWateredAt) < Date.parse(plot.plantedAt)) return false;
    }
    if (plot.hybridParents !== undefined) {
      if (!Array.isArray(plot.hybridParents) || plot.hybridParents.length !== 2 ||
          plot.hybridParents.some((parent) => typeof parent !== 'string' || !speciesIds.has(parent)) ||
          plot.hybridParents[0] === plot.hybridParents[1]) return false;
      const parents = plot.hybridParents as string[];
      const recipe = WORLDSEED_HYBRIDS.find((item) => item.result === plot.speciesId);
      if (!recipe || !recipe.parents.every((parent) => parents.includes(parent))) return false;
    }
    if (plot.speciesId && WORLDSEED_HYBRIDS.some((item) => item.result === plot.speciesId) &&
        plot.hybridParents === undefined) return false;
  }
  return value.journal.every((entry) => hasExactWorldseedKeys(entry, ['speciesId', 'harvestedAt', 'count']) &&
    typeof entry.speciesId === 'string' && speciesIds.has(entry.speciesId) &&
    isValidWorldseedTimestamp(entry.harvestedAt) &&
    Number.isSafeInteger(entry.count) && Number(entry.count) >= 1 && Number(entry.count) <= 10_000);
}
export function parseWorldseedGardenSave(serialized: string): WorldseedGardenSave {
  if (new TextEncoder().encode(serialized).byteLength > 32_768) throw new RangeError('Worldseed garden save is too large.');
  let value: unknown;
  try { value = JSON.parse(serialized); }
  catch { throw new Error('Worldseed garden save contains invalid JSON.'); }
  if (!isValidWorldseedGardenSave(value)) throw new Error('Worldseed garden save is invalid.');
  return {
    schemaVersion: 1,
    garden: {
      schemaVersion: WORLDSEED_SCHEMA_VERSION,
      plots: Object.fromEntries(WORLDSEED_PLOT_IDS.map((id) => {
        const plot = value.garden.plots[id];
        return [id, { ...plot, hybridParents: plot.hybridParents ? [...plot.hybridParents] as [string, string] : undefined }];
      })),
      unlockedSpecies: [...value.garden.unlockedSpecies]
    },
    journal: value.journal.map((entry) => ({ ...entry }))
  };
}
export function serializeWorldseedGardenSave(value: WorldseedGardenSave): string {
  if (!isValidWorldseedGardenSave(value)) throw new Error('Cannot serialize an invalid Worldseed garden save.');
  const serialized = JSON.stringify(value);
  if (new TextEncoder().encode(serialized).byteLength > 32_768) throw new RangeError('Worldseed garden save is too large.');
  return serialized;
}

export function createWorldseedGarden(plotIds: readonly string[]): WorldseedGardenState {
  if (!plotIds.length || plotIds.length > 64 || new Set(plotIds).size !== plotIds.length ||
      plotIds.some((id) => !id || id.length > 96)) throw new TypeError('Invalid Worldseed plot IDs');
  return { schemaVersion: WORLDSEED_SCHEMA_VERSION, plots: Object.fromEntries(plotIds.map((id) => [id, {
    id, speciesId: null, plantedAt: null, lastWateredAt: null, growthMinutesAccrued: 0
  }])), unlockedSpecies: ['lumen-petal', 'moon-bloom', 'resonance-vine', 'stardust-orchid', 'glass-daisy'] };
}
export function plantWorldseed(state: WorldseedGardenState, plotId: string, speciesId: string, plantedAt: string, season: WorldClockSeason): WorldseedGardenState {
  const plot = state.plots[plotId];
  const species = WORLDSEED_SPECIES.find((item) => item.id === speciesId);
  if (!plot || !species || !state.unlockedSpecies.includes(speciesId) || !species.seasons.includes(season) ||
      plot.speciesId || !Number.isFinite(Date.parse(plantedAt))) throw new RangeError('Worldseed cannot be planted in this plot');
  return { ...state, plots: { ...state.plots, [plotId]: { ...plot, speciesId, plantedAt, lastWateredAt: plantedAt, growthMinutesAccrued: 0 } } };
}
export function waterWorldseed(state: WorldseedGardenState, plotId: string, wateredAt: string): WorldseedGardenState {
  const plot = state.plots[plotId];
  if (!plot?.speciesId || !Number.isFinite(Date.parse(wateredAt)) ||
      (plot.lastWateredAt && Date.parse(wateredAt) < Date.parse(plot.lastWateredAt))) throw new RangeError('Invalid Worldseed watering action');
  return { ...state, plots: { ...state.plots, [plotId]: { ...plot, lastWateredAt: wateredAt } } };
}
export function getWorldseedGrowthStage(plot: WorldseedPlot, now: string): WorldseedGrowthStage {
  const species = WORLDSEED_SPECIES.find((item) => item.id === plot.speciesId);
  if (!species || !plot.plantedAt || !Number.isFinite(Date.parse(now))) return 'seed';
  const minutes = Math.max(0, (Date.parse(now) - Date.parse(plot.plantedAt)) / 60000);
  const watered = plot.lastWateredAt ? Math.max(0, (Date.parse(now) - Date.parse(plot.lastWateredAt)) / 60000) <= species.waterEveryMinutes : false;
  const progress = watered ? minutes : Math.min(minutes, species.growthMinutes * 0.35);
  if (progress >= species.growthMinutes) return 'harvestable';
  if (progress >= species.growthMinutes * 0.75) return 'flowering';
  if (progress >= species.growthMinutes * 0.45) return 'budding';
  if (progress >= species.growthMinutes * 0.15) return 'sprout';
  return 'seed';
}
export function crossbreedWorldseed(state: WorldseedGardenState, plotId: string, firstParent: string, secondParent: string, createdAt: string): WorldseedGardenState {
  const plot = state.plots[plotId];
  const recipe = WORLDSEED_HYBRIDS.find((item) => item.parents.includes(firstParent as never) && item.parents.includes(secondParent as never));
  if (!plot || plot.speciesId || !recipe || !Number.isFinite(Date.parse(createdAt)) || firstParent === secondParent ||
      !state.unlockedSpecies.includes(firstParent) || !state.unlockedSpecies.includes(secondParent)) throw new RangeError('Worldseed hybrid recipe is unavailable');
  return { ...state, plots: { ...state.plots, [plotId]: { ...plot, speciesId: recipe.result, plantedAt: createdAt, lastWateredAt: createdAt, hybridParents: [firstParent, secondParent] } } };
}
