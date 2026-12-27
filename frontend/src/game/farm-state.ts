import type { InventoryState } from './inventory';

export const FARM_SCHEMA_VERSION = 1 as const;
export const NEXUS_CITY_GARDEN_PLANTER_ID = 'garden-planter' as const;
export const NEXUS_CITY_GARDEN_CROP_ID = 'sunroom-petal' as const;

const LEGACY_PLANTED_KEY = 'nexus-city:crop:planted:garden-planter';
const LEGACY_WATERED_PREFIX = 'nexus-city:crop:watered:';
const LEGACY_WATERED_SUFFIX = ':garden-planter';

export interface FarmPlanterState {
  cropId: typeof NEXUS_CITY_GARDEN_CROP_ID;
  plantedDay: string | null;
  wateredDays: string[];
}

export interface FarmState {
  schemaVersion: typeof FARM_SCHEMA_VERSION;
  planters: Partial<Record<typeof NEXUS_CITY_GARDEN_PLANTER_ID, FarmPlanterState>>;
}

export interface LegacyFarmMigration {
  farm: FarmState;
  inventory: InventoryState;
}

export function createDefaultFarmState(): FarmState {
  return { schemaVersion: FARM_SCHEMA_VERSION, planters: {} };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isCanonicalFarmDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidFarmState(value: unknown): value is FarmState {
  if (!isPlainRecord(value) || value.schemaVersion !== FARM_SCHEMA_VERSION ||
      !isPlainRecord(value.planters) ||
      Object.keys(value).some((key) => key !== 'schemaVersion' && key !== 'planters') ||
      Object.keys(value.planters).some((key) => key !== NEXUS_CITY_GARDEN_PLANTER_ID)) {
    return false;
  }

  const planter = value.planters[NEXUS_CITY_GARDEN_PLANTER_ID];
  if (planter === undefined) return true;
  if (!isPlainRecord(planter) ||
      planter.cropId !== NEXUS_CITY_GARDEN_CROP_ID ||
      !(planter.plantedDay === null || isCanonicalFarmDay(planter.plantedDay)) ||
      !Array.isArray(planter.wateredDays) ||
      planter.wateredDays.length > 2 ||
      Object.keys(planter).some((key) =>
        key !== 'cropId' && key !== 'plantedDay' && key !== 'wateredDays')) {
    return false;
  }

  const days = planter.wateredDays;
  if (!days.every(isCanonicalFarmDay) || new Set(days).size !== days.length) return false;
  for (let index = 1; index < days.length; index += 1) {
    if ((days[index - 1] ?? '') >= (days[index] ?? '')) return false;
  }
  if (planter.plantedDay !== null &&
      days.some((day) => day < (planter.plantedDay as string))) return false;
  return true;
}

function legacyWateredDay(key: string): string | null {
  if (!key.startsWith(LEGACY_WATERED_PREFIX) || !key.endsWith(LEGACY_WATERED_SUFFIX)) return null;
  const day = key.slice(LEGACY_WATERED_PREFIX.length, -LEGACY_WATERED_SUFFIX.length);
  return isCanonicalFarmDay(day) ? day : null;
}

/**
 * Move the v4 planter markers out of the bounded harvest-history list.
 * The existing crop has only two required watering days, so the first two
 * canonical dates are sufficient to preserve its complete growth progress.
 */
export function migrateLegacyFarmState(inventory: InventoryState): LegacyFarmMigration {
  const wateredDays = [...new Set(inventory.harvestedNodes
    .map(legacyWateredDay)
    .filter((day): day is string => day !== null))].sort().slice(0, 2);
  const hasPlantMarker = inventory.harvestedNodes.includes(LEGACY_PLANTED_KEY);
  const hasLegacyCrop = hasPlantMarker || wateredDays.length > 0;
  const farm: FarmState = hasLegacyCrop
    ? {
        schemaVersion: FARM_SCHEMA_VERSION,
        planters: {
          [NEXUS_CITY_GARDEN_PLANTER_ID]: {
            cropId: NEXUS_CITY_GARDEN_CROP_ID,
            plantedDay: wateredDays[0] ?? null,
            wateredDays
          }
        }
      }
    : createDefaultFarmState();

  const remainingNodes = inventory.harvestedNodes.filter((key) =>
    key !== LEGACY_PLANTED_KEY && legacyWateredDay(key) === null);
  return {
    farm,
    inventory: {
      ...inventory,
      harvestedNodes: remainingNodes.slice(-512)
    }
  };
}

export function parseFarmState(serialized: string): FarmState {
  if (serialized.length > 32 * 1024) throw new RangeError('Farm data exceeds the 32 KB safety limit.');
  let parsed: unknown;
  try { parsed = JSON.parse(serialized); }
  catch { throw new Error('Farm data contains invalid JSON.'); }
  if (!isValidFarmState(parsed)) throw new Error('Farm data is invalid or unsupported.');
  const planter = parsed.planters[NEXUS_CITY_GARDEN_PLANTER_ID];
  return {
    schemaVersion: FARM_SCHEMA_VERSION,
    planters: planter ? {
      [NEXUS_CITY_GARDEN_PLANTER_ID]: {
        cropId: NEXUS_CITY_GARDEN_CROP_ID,
        plantedDay: planter.plantedDay,
        wateredDays: [...planter.wateredDays]
      }
    } : {}
  };
}

export function serializeFarmState(farm: FarmState): string {
  if (!isValidFarmState(farm)) throw new Error('Cannot save an invalid farm state.');
  const planter = farm.planters[NEXUS_CITY_GARDEN_PLANTER_ID];
  return JSON.stringify({
    schemaVersion: FARM_SCHEMA_VERSION,
    planters: planter ? {
      [NEXUS_CITY_GARDEN_PLANTER_ID]: {
        cropId: NEXUS_CITY_GARDEN_CROP_ID,
        plantedDay: planter.plantedDay,
        wateredDays: [...planter.wateredDays]
      }
    } : {}
  });
}
