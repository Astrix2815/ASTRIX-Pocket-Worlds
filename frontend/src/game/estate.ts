import {
  addInventoryItem,
  removeInventoryItem,
  type InventoryItemId,
  type InventoryState
} from "./inventory";

export const ESTATE_SCHEMA_VERSION = 1 as const;
export const ESTATE_STARTING_COINS = 2400;

export const ESTATE_PLOTS = Object.freeze([
  { id: "lot-northwest", x: 4, y: 11, price: 450, size: "6×6" },
  { id: "lot-northeast", x: 11, y: 11, price: 450, size: "6×6" },
  { id: "lot-southwest", x: 36, y: 11, price: 450, size: "6×6" },
  { id: "lot-southeast", x: 43, y: 11, price: 450, size: "6×6" }
] as const);

export const ESTATE_MATERIALS = Object.freeze([
  { id: "wood", price: 8, pack: 10 },
  { id: "leaf", price: 3, pack: 10 },
  { id: "petal", price: 4, pack: 10 },
  { id: "seed", price: 2, pack: 10 },
  { id: "thread", price: 12, pack: 5 },
  { id: "glass_bead", price: 16, pack: 5 }
] as const);

export const HOUSE_STYLES = ["cottage", "townhouse", "observatory", "forest-cabin", "garden-house"] as const;
export type HouseStyle = (typeof HOUSE_STYLES)[number];
export type EstateMaterialId = (typeof ESTATE_MATERIALS)[number]["id"];

export interface EstateBuilding {
  plotId: string;
  style: HouseStyle;
  builtAt: string;
}

export interface EstateState {
  schemaVersion: typeof ESTATE_SCHEMA_VERSION;
  coins: number;
  ownedPlots: string[];
  buildings: EstateBuilding[];
}

export function createDefaultEstateState(): EstateState {
  return { schemaVersion: ESTATE_SCHEMA_VERSION, coins: ESTATE_STARTING_COINS, ownedPlots: [], buildings: [] };
}

export function isValidEstateState(value: unknown): value is EstateState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.schemaVersion !== ESTATE_SCHEMA_VERSION ||
      !Number.isSafeInteger(candidate.coins) || (candidate.coins as number) < 0 ||
      (candidate.coins as number) > 2_000_000_000 ||
      !Array.isArray(candidate.ownedPlots) || candidate.ownedPlots.length > ESTATE_PLOTS.length ||
      !Array.isArray(candidate.buildings) || candidate.buildings.length > ESTATE_PLOTS.length) return false;
  const owned = candidate.ownedPlots;
  if (!owned.every((id) => typeof id === "string" && ESTATE_PLOTS.some((plot) => plot.id === id)) ||
      new Set(owned).size !== owned.length) return false;
  const built = candidate.buildings as unknown[];
  const builtIds = new Set<string>();
  for (const raw of built) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const building = raw as Record<string, unknown>;
    if (typeof building.plotId !== "string" || !owned.includes(building.plotId) ||
        !HOUSE_STYLES.includes(building.style as HouseStyle) ||
        typeof building.builtAt !== "string" || !Number.isFinite(Date.parse(building.builtAt)) ||
        builtIds.has(building.plotId)) return false;
    builtIds.add(building.plotId);
  }
  return true;
}

export function parseEstateState(serialized: string): EstateState {
  if (serialized.length > 32 * 1024) throw new RangeError("Estate data exceeds the 32 KB limit.");
  let value: unknown;
  try { value = JSON.parse(serialized); }
  catch { throw new Error("Estate data contains invalid JSON."); }
  if (!isValidEstateState(value)) throw new Error("Estate data is invalid or unsupported.");
  return {
    schemaVersion: ESTATE_SCHEMA_VERSION,
    coins: value.coins,
    ownedPlots: [...value.ownedPlots],
    buildings: value.buildings.map((building) => ({ ...building }))
  };
}

export function serializeEstateState(state: EstateState): string {
  if (!isValidEstateState(state)) throw new Error("Cannot save an invalid estate.");
  return JSON.stringify({
    schemaVersion: ESTATE_SCHEMA_VERSION,
    coins: state.coins,
    ownedPlots: [...state.ownedPlots].sort(),
    buildings: [...state.buildings].sort((a, b) => a.plotId.localeCompare(b.plotId))
  });
}

export type EstateActionResult =
  | { ok: true; state: EstateState; inventory: InventoryState; message: string }
  | { ok: false; state: EstateState; inventory: InventoryState; code: string; message: string };

function failure(state: EstateState, inventory: InventoryState, code: string, message: string): EstateActionResult {
  return { ok: false, state, inventory, code, message };
}

export function buyEstatePlot(state: EstateState, inventory: InventoryState, plotId: string): EstateActionResult {
  const plot = ESTATE_PLOTS.find((candidate) => candidate.id === plotId);
  if (!plot) return failure(state, inventory, "PLOT_NOT_FOUND", "This land plot is not available.");
  if (state.ownedPlots.includes(plotId)) return failure(state, inventory, "PLOT_ALREADY_OWNED", "You already own this plot.");
  if (state.coins < plot.price) return failure(state, inventory, "NOT_ENOUGH_COINS", "You need more coins to buy this land.");
  const next: EstateState = { ...state, coins: state.coins - plot.price, ownedPlots: [...state.ownedPlots, plotId] };
  return { ok: true, state: next, inventory, message: "Land purchased. This plot is now yours." };
}

export function buyEstateMaterial(
  state: EstateState,
  inventory: InventoryState,
  materialId: EstateMaterialId,
  packs = 1
): EstateActionResult {
  const material = ESTATE_MATERIALS.find((candidate) => candidate.id === materialId);
  if (!material || !Number.isInteger(packs) || packs < 1 || packs > 20) {
    return failure(state, inventory, "INVALID_MATERIAL_ORDER", "Choose a valid material and pack quantity.");
  }
  const cost = material.price * packs;
  if (state.coins < cost) return failure(state, inventory, "NOT_ENOUGH_COINS", "You need more coins for these materials.");
  const added = addInventoryItem(inventory, materialId as InventoryItemId, material.pack * packs);
  if (added.remaining > 0) return failure(state, inventory, "INVENTORY_FULL", "Make room in your bag before buying more materials.");
  return {
    ok: true,
    state: { ...state, coins: state.coins - cost },
    inventory: added.inventory,
    message: "Materials purchased and added to your bag."
  };
}

export function buildEstateHouse(
  state: EstateState,
  inventory: InventoryState,
  plotId: string,
  style: HouseStyle,
  now = new Date()
): EstateActionResult {
  if (!state.ownedPlots.includes(plotId)) return failure(state, inventory, "LAND_NOT_OWNED", "Buy this land before building on it.");
  if (!HOUSE_STYLES.includes(style)) return failure(state, inventory, "INVALID_HOUSE_STYLE", "Choose a valid house design.");
  if (state.buildings.some((building) => building.plotId === plotId)) {
    return failure(state, inventory, "PLOT_ALREADY_BUILT", "This plot already has a house.");
  }
  const requirements: ReadonlyArray<readonly [EstateMaterialId, number]> = [
    ["wood", 40], ["leaf", 10], ["thread", 5], ["glass_bead", 5]
  ];
  let nextInventory = inventory;
  for (const [itemId, amount] of requirements) {
    if ((nextInventory.items[itemId] ?? 0) < amount) {
      return failure(state, inventory, "MISSING_BUILDING_MATERIALS", "Buy 40 wood, 10 leaves, 5 thread and 5 glass beads before building.");
    }
    const removed = removeInventoryItem(nextInventory, itemId, amount);
    if (removed.removed !== amount) return failure(state, inventory, "MISSING_BUILDING_MATERIALS", "Some building materials are missing.");
    nextInventory = removed.inventory;
  }
  const building: EstateBuilding = { plotId, style, builtAt: now.toISOString() };
  return {
    ok: true,
    state: { ...state, buildings: [...state.buildings, building] },
    inventory: nextInventory,
    message: "Your house is built. Welcome home!"
  };
}

export function getEstatePlot(plotId: string) {
  return ESTATE_PLOTS.find((plot) => plot.id === plotId);
}
