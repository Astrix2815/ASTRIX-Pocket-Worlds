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
  return { ...state, unlockedSpecies: state.unlockedSpecies.includes(recipe.result) ? [...state.unlockedSpecies] : [...state.unlockedSpecies, recipe.result], plots: { ...state.plots, [plotId]: { ...plot, speciesId: recipe.result, plantedAt: createdAt, lastWateredAt: createdAt, hybridParents: [firstParent, secondParent] } } };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Strict, bounded validator used when Worldseed state enters the unified player save. */
export function isValidWorldseedGardenState(value: unknown): value is WorldseedGardenState {
  if (!isPlainRecord(value) || value.schemaVersion !== WORLDSEED_SCHEMA_VERSION ||
      !isPlainRecord(value.plots) || !Array.isArray(value.unlockedSpecies) ||
      Object.keys(value).some((key) => !['schemaVersion', 'plots', 'unlockedSpecies'].includes(key))) return false;
  const speciesIds = new Set(WORLDSEED_SPECIES.map((item) => item.id));
  if (Object.keys(value.plots).length < 1 || Object.keys(value.plots).length > 64 ||
      value.unlockedSpecies.length > WORLDSEED_SPECIES.length ||
      !value.unlockedSpecies.every((id) => typeof id === 'string' && speciesIds.has(id)) ||
      new Set(value.unlockedSpecies).size !== value.unlockedSpecies.length) return false;
  for (const [plotId, raw] of Object.entries(value.plots)) {
    if (!isPlainRecord(raw) || raw.id !== plotId || !/^[a-z0-9][a-z0-9_-]{0,95}$/i.test(plotId) ||
        !(raw.speciesId === null || (typeof raw.speciesId === 'string' && speciesIds.has(raw.speciesId))) ||
        !(raw.plantedAt === null || (typeof raw.plantedAt === 'string' && Number.isFinite(Date.parse(raw.plantedAt)))) ||
        !(raw.lastWateredAt === null || (typeof raw.lastWateredAt === 'string' && Number.isFinite(Date.parse(raw.lastWateredAt)))) ||
        !Number.isFinite(raw.growthMinutesAccrued) || (raw.growthMinutesAccrued as number) < 0 ||
        (raw.growthMinutesAccrued as number) > 10_000_000 ||
        (raw.hybridParents !== undefined && (!Array.isArray(raw.hybridParents) ||
          raw.hybridParents.length !== 2 ||
          !raw.hybridParents.every((id) => typeof id === 'string' && speciesIds.has(id)))) ||
        Object.keys(raw).some((key) => !['id', 'speciesId', 'plantedAt', 'lastWateredAt', 'growthMinutesAccrued', 'hybridParents'].includes(key))) return false;
    if (raw.speciesId === null && (raw.plantedAt !== null || raw.lastWateredAt !== null)) return false;
    if (raw.speciesId !== null && (raw.plantedAt === null || raw.lastWateredAt === null)) return false;
  }
  return true;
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
