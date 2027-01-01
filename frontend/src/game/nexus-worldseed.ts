import type { WorldClockSeason } from '../core/world-clock';
import { addInventoryItem, type InventoryItemId, type InventoryState } from './inventory';

export const WORLDSEED_SCHEMA_VERSION = 1 as const;
export const WORLDSEED_PLOT_IDS = Object.freeze([
  'worldseed-bed-01', 'worldseed-bed-02', 'worldseed-bed-03',
  'worldseed-bed-04', 'worldseed-bed-05', 'worldseed-bed-06'
] as const);
export const WORLDSEED_STARTER_SPECIES_IDS = Object.freeze([
  'lumen-petal', 'moon-bloom', 'resonance-vine', 'stardust-orchid', 'glass-daisy'
] as const);
export const WORLDSEED_GARDEN_STORAGE_KEY = 'astrix:nexus-worldseed-garden:v1';
export const WORLDSEED_JOURNAL_LIMIT = 128;
export interface WorldseedJournalEntry {
  speciesId: string;
  harvestedAt: string;
  count: number;
}
export interface LegacyWorldseedGardenSave {
  schemaVersion: 1;
  garden: WorldseedGardenState;
  journal: WorldseedJournalEntry[];
}
export type WorldseedGrowthStage = 'seed' | 'sprout' | 'budding' | 'flowering' | 'harvestable';
export interface WorldseedSpecies {
  id: string;
  name: string;
  seasons: readonly WorldClockSeason[];
  growthMinutes: number;
  waterEveryMinutes: number;
  parentSpecies?: readonly [string, string];
  harvestItemId: InventoryItemId;
}
export interface WorldseedPlot {
  id: string;
  speciesId: string | null;
  plantedAt: string | null;
  lastWateredAt: string | null;
  growthMinutesAccrued: number;
  hybridParents?: readonly [string, string];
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
  { id: 'glass-daisy', name: 'Glass Daisy', seasons: ['spring', 'summer', 'autumn', 'winter'], growthMinutes: 900, waterEveryMinutes: 300, harvestItemId: 'glass_bead' },
  { id: 'aurora-bloom', name: 'Aurora Bloom', seasons: ['spring', 'summer', 'autumn', 'winter'], growthMinutes: 1500, waterEveryMinutes: 300, harvestItemId: 'aurora-pollen' },
  { id: 'echo-orchid', name: 'Echo Orchid', seasons: ['spring', 'summer', 'autumn', 'winter'], growthMinutes: 1800, waterEveryMinutes: 360, harvestItemId: 'echo-seed' }
]);
export const WORLDSEED_HYBRIDS = Object.freeze([
  { id: 'aurora-bloom', parents: ['lumen-petal', 'moon-bloom'] as const, result: 'aurora-bloom', harvestItemId: 'aurora-pollen' },
  { id: 'echo-orchid', parents: ['resonance-vine', 'stardust-orchid'] as const, result: 'echo-orchid', harvestItemId: 'echo-seed' }
]);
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
export type WorldseedHarvestStatus = 'harvested' | 'not-ready' | 'bag-full';
export interface WorldseedHarvestResult {
  status: WorldseedHarvestStatus;
  garden: WorldseedGardenState;
  journal: WorldseedJournalEntry[];
  inventory: InventoryState;
  itemId?: InventoryItemId;
  added: number;
}

/** Harvest is atomic: a full bag leaves the crop, journal and inventory untouched. */
export function harvestWorldseed(
  state:WorldseedGardenState,
  plotId:string,
  harvestedAt:string,
  journal:readonly WorldseedJournalEntry[],
  inventory:InventoryState
):WorldseedHarvestResult{
  const plot=state.plots[plotId];
  const species=plot?.speciesId?WORLDSEED_SPECIES.find(item=>item.id===plot.speciesId):undefined;
  if(!plot||!species||!isValidWorldseedTimestamp(harvestedAt)||
     getWorldseedGrowthStage(plot,harvestedAt)!=='harvestable'){
    return {status:'not-ready',garden:state,journal:[...journal],inventory,added:0};
  }
  const added=addInventoryItem(inventory,species.harvestItemId,1);
  if(added.remaining>0){
    return {status:'bag-full',garden:state,journal:[...journal],inventory,added:0};
  }
  const garden:WorldseedGardenState={
    ...state,
    plots:{
      ...state.plots,
      [plotId]:{...plot,speciesId:null,plantedAt:null,lastWateredAt:null,growthMinutesAccrued:0,hybridParents:undefined}
    }
  };
  const nextJournal=[...journal,{speciesId:species.id,harvestedAt,count:1}].slice(-WORLDSEED_JOURNAL_LIMIT);
  return {status:'harvested',garden,journal:nextJournal,inventory:added.inventory,itemId:species.harvestItemId,added:added.added};
}

export function crossbreedWorldseed(state: WorldseedGardenState, plotId: string, firstParent: string, secondParent: string, createdAt: string): WorldseedGardenState {
  const plot = state.plots[plotId];
  const recipe = WORLDSEED_HYBRIDS.find((item) => item.parents.includes(firstParent as never) && item.parents.includes(secondParent as never));
  if (!plot || plot.speciesId || !recipe || !Number.isFinite(Date.parse(createdAt)) || firstParent === secondParent ||
      !state.unlockedSpecies.includes(firstParent) || !state.unlockedSpecies.includes(secondParent)) throw new RangeError('Worldseed hybrid recipe is unavailable');
  return { ...state, unlockedSpecies: state.unlockedSpecies.includes(recipe.result) ? [...state.unlockedSpecies] : [...state.unlockedSpecies, recipe.result], plots: { ...state.plots, [plotId]: { ...plot, speciesId: recipe.result, plantedAt: createdAt, lastWateredAt: createdAt, hybridParents: [firstParent, secondParent] } } };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Strict, bounded validator used when Worldseed state enters the unified player save. */
export function isValidWorldseedTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 40) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

function hasExactKeys(value: unknown, required: readonly string[], optional: readonly string[] = []): value is Record<string, unknown> {
  if (!isPlainRecord(value)) return false;
  const allowed = new Set([...required, ...optional]);
  return required.every((key) => Object.prototype.hasOwnProperty.call(value, key)) &&
    Object.keys(value).every((key) => allowed.has(key));
}

/** Strict canonical validator shared by local storage and the unified cloud Player Save. */
export function isValidWorldseedGardenState(value: unknown): value is WorldseedGardenState {
  if (!hasExactKeys(value, ['schemaVersion', 'plots', 'unlockedSpecies']) ||
      value.schemaVersion !== WORLDSEED_SCHEMA_VERSION || !isPlainRecord(value.plots) ||
      !Array.isArray(value.unlockedSpecies) ||
      value.unlockedSpecies.length > WORLDSEED_SPECIES.length) return false;
  const unlockedSpecies = value.unlockedSpecies as unknown[];
  const speciesIds = new Set(WORLDSEED_SPECIES.map((item) => item.id));
  if (!WORLDSEED_STARTER_SPECIES_IDS.every((id) => unlockedSpecies.includes(id)) ||
      !unlockedSpecies.every((id) => typeof id === 'string' && speciesIds.has(id)) ||
      new Set(unlockedSpecies).size !== unlockedSpecies.length) return false;
  const plotKeys = Object.keys(value.plots);
  if (plotKeys.length !== WORLDSEED_PLOT_IDS.length ||
      !WORLDSEED_PLOT_IDS.every((id) => Object.prototype.hasOwnProperty.call(value.plots, id))) return false;

  for (const id of WORLDSEED_PLOT_IDS) {
    const raw = value.plots[id];
    if (!hasExactKeys(raw,
      ['id', 'speciesId', 'plantedAt', 'lastWateredAt', 'growthMinutesAccrued'],
      ['hybridParents']) ||
        raw.id !== id ||
        !(raw.speciesId === null || (typeof raw.speciesId === 'string' && speciesIds.has(raw.speciesId))) ||
        !(raw.plantedAt === null || isValidWorldseedTimestamp(raw.plantedAt)) ||
        !(raw.lastWateredAt === null || isValidWorldseedTimestamp(raw.lastWateredAt)) ||
        !Number.isSafeInteger(raw.growthMinutesAccrued) ||
        Number(raw.growthMinutesAccrued) < 0 || Number(raw.growthMinutesAccrued) > 100_000) return false;

    if (raw.speciesId === null) {
      if (raw.plantedAt !== null || raw.lastWateredAt !== null ||
          Number(raw.growthMinutesAccrued) !== 0 || raw.hybridParents !== undefined) return false;
      continue;
    }
    if (!isValidWorldseedTimestamp(raw.plantedAt) ||
        !isValidWorldseedTimestamp(raw.lastWateredAt) ||
        Date.parse(raw.lastWateredAt) < Date.parse(raw.plantedAt)) return false;

    if (raw.hybridParents !== undefined) {
      if (!Array.isArray(raw.hybridParents) || raw.hybridParents.length !== 2 ||
          raw.hybridParents.some((parent) => typeof parent !== 'string' || !speciesIds.has(parent)) ||
          raw.hybridParents[0] === raw.hybridParents[1]) return false;
      const hybridParents = raw.hybridParents as unknown[];
      const recipe = WORLDSEED_HYBRIDS.find((item) => item.result === raw.speciesId);
      if (!recipe || !recipe.parents.every((parent) => hybridParents.includes(parent))) return false;
    }
    if (WORLDSEED_HYBRIDS.some((item) => item.result === raw.speciesId) &&
        raw.hybridParents === undefined) return false;
  }
  return true;
}

export function isValidLegacyWorldseedGardenSave(value: unknown): value is LegacyWorldseedGardenSave {
  if (!hasExactKeys(value, ['schemaVersion', 'garden', 'journal']) ||
      value.schemaVersion !== 1 ||
      !isValidWorldseedGardenState(value.garden) ||
      !Array.isArray(value.journal) || value.journal.length > WORLDSEED_JOURNAL_LIMIT) return false;
  const speciesIds = new Set(WORLDSEED_SPECIES.map((item) => item.id));
  return value.journal.every((entry) =>
    hasExactKeys(entry, ['speciesId', 'harvestedAt', 'count']) &&
    typeof entry.speciesId === 'string' && speciesIds.has(entry.speciesId) &&
    isValidWorldseedTimestamp(entry.harvestedAt) &&
    Number.isSafeInteger(entry.count) && Number(entry.count) >= 1 && Number(entry.count) <= 10_000
  );
}

export function parseLegacyWorldseedGardenSave(serialized: string): LegacyWorldseedGardenSave {
  if (new TextEncoder().encode(serialized).byteLength > 32_768) {
    throw new RangeError('Legacy Worldseed Garden save exceeds 32 KB.');
  }
  let value: unknown;
  try { value = JSON.parse(serialized); }
  catch { throw new Error('Legacy Worldseed Garden save contains invalid JSON.'); }
  if (!isValidLegacyWorldseedGardenSave(value)) {
    throw new Error('Legacy Worldseed Garden save is invalid or unsupported.');
  }
  return {
    schemaVersion: 1,
    garden: parseWorldseedGardenState(value.garden),
    journal: value.journal.map((entry) => ({ ...entry }))
  };
}

export function areLegacyWorldseedGardenSavesEqual(
  left: LegacyWorldseedGardenSave,
  right: LegacyWorldseedGardenSave
): boolean {
  if (!isValidLegacyWorldseedGardenSave(left) || !isValidLegacyWorldseedGardenSave(right)) return false;
  const sameUnlockedSpecies = left.garden.unlockedSpecies.length === right.garden.unlockedSpecies.length &&
    left.garden.unlockedSpecies.every((id) => right.garden.unlockedSpecies.includes(id));
  if (!sameUnlockedSpecies) return false;

  const samePlots = WORLDSEED_PLOT_IDS.every((id) => {
    const a = left.garden.plots[id];
    const b = right.garden.plots[id];
    const aParents = a.hybridParents ?? [];
    const bParents = b.hybridParents ?? [];
    return a.id === b.id &&
      a.speciesId === b.speciesId &&
      a.plantedAt === b.plantedAt &&
      a.lastWateredAt === b.lastWateredAt &&
      a.growthMinutesAccrued === b.growthMinutesAccrued &&
      aParents.length === bParents.length &&
      aParents.every((parent, index) => parent === bParents[index]);
  });
  if (!samePlots || left.journal.length !== right.journal.length) return false;
  return left.journal.every((entry, index) => {
    const other = right.journal[index];
    return entry.speciesId === other.speciesId &&
      entry.harvestedAt === other.harvestedAt &&
      entry.count === other.count;
  });
}

export function parseWorldseedGardenState(value: unknown): WorldseedGardenState {
  if (!isValidWorldseedGardenState(value)) throw new Error('Worldseed Garden save is invalid or unsupported.');
  return {
    schemaVersion: WORLDSEED_SCHEMA_VERSION,
    plots: Object.fromEntries(Object.entries(value.plots).map(([id, plot]) => [id, {
      ...plot,
      ...(plot.hybridParents ? { hybridParents: [...plot.hybridParents] as [string, string] } : {})
    }])),
    unlockedSpecies: [...value.unlockedSpecies]
  };
}
