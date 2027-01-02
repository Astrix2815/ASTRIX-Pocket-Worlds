import { neon } from "../vendor/neon-serverless-1.2.2.mjs";
import { verifyManagedAuthToken } from "./auth.js";
import { run, withRestrictedRole } from "./worlds-api.js";

export const MAX_PLAYER_SAVE_BYTES = 512 * 1024;
export const MAX_PLAYER_SAVE_REQUEST_BYTES = MAX_PLAYER_SAVE_BYTES + 4096;
export const MAX_PLAYER_SAVE_HARVESTS = 512;
export const MAX_PLAYER_SAVE_INVENTORY_SLOTS = 24;
export const MAX_PLAYER_SAVE_STACK = 99;

const NEXUS_DAILY_BOARD_REWARDS = Object.freeze({
  "greet-resident": { itemId: "petal", amount: 1 },
  "share-hangout": { itemId: "leaf", amount: 1 },
  "kind-reply": { itemId: "petal", amount: 1 },
  "visit-districts": { itemId: "seed", amount: 1 },
  "stroll": { itemId: "leaf", amount: 1 },
  "visit-homes": { itemId: "wood", amount: 1 },
  "gather-materials": { itemId: "seed", amount: 1 },
  "picnic": { itemId: "leaf", amount: 2 },
  "tea-date": { itemId: "glass_bead", amount: 1 },
  "stargazing": { itemId: "glass_bead", amount: 1 },
  "browse-shops": { itemId: "thread", amount: 1 },
  "dance": { itemId: "petal", amount: 1 },
  "tend-garden": { itemId: "seed", amount: 1 },
  "workshop-production": { itemId: "thread", amount: 1 }
});
const NEXUS_WORLD_LIFE_REWARDS = Object.freeze({
  "daily-residents": { itemId: "petal", amount: 2 },
  "daily-stroll": { itemId: "leaf", amount: 2 },
  "daily-shops": { itemId: "thread", amount: 1 },
  "daily-discoveries": { itemId: "seed", amount: 2 }
});
const MAX_DAILY_BOARD_REWARD_CLAIMS = 3;
const MAX_WORLD_LIFE_REWARD_CLAIMS = 4;
const DAILY_BOARD_ACTIVITY_GOALS = Object.freeze({
  "greet-resident": { goal: 1, distinctTargets: true },
  "share-hangout": { goal: 1, distinctTargets: false },
  "kind-reply": { goal: 1, distinctTargets: false },
  "visit-districts": { goal: 2, distinctTargets: true },
  "stroll": { goal: 8, distinctTargets: false },
  "visit-homes": { goal: 2, distinctTargets: true },
  "gather-materials": { goal: 3, distinctTargets: false },
  "picnic": { goal: 1, distinctTargets: false },
  "tea-date": { goal: 1, distinctTargets: false },
  "stargazing": { goal: 1, distinctTargets: false },
  "browse-shops": { goal: 2, distinctTargets: true },
  "dance": { goal: 1, distinctTargets: false },
  "tend-garden": { goal: 1, distinctTargets: false },
  "workshop-production": { goal: 1, distinctTargets: false }
});
const WORLD_LIFE_REWARD_BY_ACTIVITY = Object.freeze({
  "greet-resident": "daily-residents",
  "stroll-together": "daily-stroll",
  "browse-shops": "daily-shops",
  "hidden-object-hunt": "daily-discoveries"
});
const NEXUS_CITY_DISTRICT_IDS = new Set([
  "meadow-homes", "market-street", "central-atrium",
  "observatory-hill", "riverside-district", "whispering-woods"
]);

const INVENTORY_ITEM_IDS = new Set([
  "wood", "leaf", "petal", "seed", "thread", "glass_bead", "petal_bookmark", "woven_lantern", "garden_stool", "starwind_chime"
]);

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" }
  });
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function canonicalJsonValue(value) {
  if (Array.isArray(value)) return value.map(canonicalJsonValue);
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalJsonValue(value[key])]));
  }
  return value;
}

function sameJsonValue(left, right) {
  return JSON.stringify(canonicalJsonValue(left)) === JSON.stringify(canonicalJsonValue(right));
}

const DEFAULT_PLAYER_INVENTORY = Object.freeze({
  schemaVersion: 1,
  items: Object.freeze({}),
  harvestedNodes: Object.freeze([])
});
const DEFAULT_PLAYER_ESTATE = Object.freeze({
  schemaVersion: 1,
  coins: 2400,
  ownedPlots: Object.freeze([]),
  buildings: Object.freeze([])
});
const FARM_SCHEMA_VERSION = 1;
const CITY_GARDEN_PLANTER_ID = "garden-planter";
const CITY_GARDEN_CROP_ID = "sunroom-petal";
const LEGACY_CITY_PLANTED_KEY = "nexus-city:crop:planted:garden-planter";
const LEGACY_CITY_WATERED_PREFIX = "nexus-city:crop:watered:";
const LEGACY_CITY_WATERED_SUFFIX = ":garden-planter";
const DEFAULT_PLAYER_FARM = Object.freeze({
  schemaVersion: FARM_SCHEMA_VERSION,
  planters: Object.freeze({})
});

function isCanonicalFarmDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidFarmState(value) {
  if (!isPlainObject(value) || value.schemaVersion !== FARM_SCHEMA_VERSION ||
      !isPlainObject(value.planters) ||
      Object.keys(value).some((key) => key !== "schemaVersion" && key !== "planters") ||
      Object.keys(value.planters).some((key) => key !== CITY_GARDEN_PLANTER_ID)) {
    return false;
  }
  const planter = value.planters[CITY_GARDEN_PLANTER_ID];
  if (planter === undefined) return true;
  if (!isPlainObject(planter) || planter.cropId !== CITY_GARDEN_CROP_ID ||
      !(planter.plantedDay === null || isCanonicalFarmDay(planter.plantedDay)) ||
      !Array.isArray(planter.wateredDays) || planter.wateredDays.length > 2 ||
      Object.keys(planter).some((key) =>
        key !== "cropId" && key !== "plantedDay" && key !== "wateredDays")) {
    return false;
  }
  const days = planter.wateredDays;
  if (!days.every(isCanonicalFarmDay) || new Set(days).size !== days.length) return false;
  for (let index = 1; index < days.length; index += 1) {
    if (days[index - 1] >= days[index]) return false;
  }
  if (planter.plantedDay !== null && days.some((day) => day < planter.plantedDay)) return false;
  return true;
}

function legacyCityWateredDay(key) {
  if (!key.startsWith(LEGACY_CITY_WATERED_PREFIX) || !key.endsWith(LEGACY_CITY_WATERED_SUFFIX)) return null;
  const day = key.slice(LEGACY_CITY_WATERED_PREFIX.length, -LEGACY_CITY_WATERED_SUFFIX.length);
  return isCanonicalFarmDay(day) ? day : null;
}

function migrateLegacyFarmState(inventory) {
  const wateredDays = [...new Set(inventory.harvestedNodes
    .map(legacyCityWateredDay)
    .filter((day) => day !== null))].sort().slice(0, 2);
  const hasPlantMarker = inventory.harvestedNodes.includes(LEGACY_CITY_PLANTED_KEY);
  const hasCrop = hasPlantMarker || wateredDays.length > 0;
  const farm = hasCrop
    ? {
        schemaVersion: FARM_SCHEMA_VERSION,
        planters: {
          [CITY_GARDEN_PLANTER_ID]: {
            cropId: CITY_GARDEN_CROP_ID,
            plantedDay: wateredDays[0] ?? null,
            wateredDays
          }
        }
      }
    : DEFAULT_PLAYER_FARM;
  const remainingNodes = inventory.harvestedNodes.filter((key) =>
    key !== LEGACY_CITY_PLANTED_KEY && legacyCityWateredDay(key) === null);
  return {
    farm,
    inventory: {
      ...inventory,
      harvestedNodes: remainingNodes.slice(-MAX_PLAYER_SAVE_HARVESTS)
    }
  };
}

const WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION = 2;
const WORLD_CLOCK_SERVER_MAX_TICK_GAP_MS = 10_000;
const WORLD_CLOCK_SERVER_UTC_OFFSET_MS = 420 * 60_000;

function isValidWorldClockState(value) {
  if (!isPlainObject(value) ||
      !Number.isSafeInteger(value.worldTimeMs) ||
      Math.abs(value.worldTimeMs) > 8_640_000_000_000_000 ||
      !Number.isSafeInteger(value.realMsRemainder) ||
      value.realMsRemainder < 0 || value.realMsRemainder >= 1_000 ||
      typeof value.paused !== "boolean") return false;

  if (value.schemaVersion === 1) {
    return Object.keys(value).every((key) =>
      ["schemaVersion", "worldTimeMs", "realMsRemainder", "paused"].includes(key));
  }
  return value.schemaVersion === WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION &&
    Object.keys(value).every((key) =>
      ["schemaVersion", "worldTimeMs", "realMsRemainder", "paused", "serverSyncAt"].includes(key)) &&
    (value.serverSyncAt === null ||
      (typeof value.serverSyncAt === "string" &&
       Number.isFinite(Date.parse(value.serverSyncAt)) &&
       new Date(value.serverSyncAt).toISOString() === value.serverSyncAt));
}

function migrateWorldClockForServer(value) {
  if (!isValidWorldClockState(value)) return null;
  if (value.schemaVersion === WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION) return { ...value };
  return {
    schemaVersion: WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION,
    worldTimeMs: value.worldTimeMs,
    realMsRemainder: value.realMsRemainder,
    paused: value.paused,
    serverSyncAt: null
  };
}

function advanceServerWorldClock(clock, now) {
  const nowMs = now.getTime();
  const lastSyncMs = clock.serverSyncAt === null ? null : Date.parse(clock.serverSyncAt);
  if (clock.paused || lastSyncMs === null || !Number.isFinite(lastSyncMs) || nowMs <= lastSyncMs) {
    return { ...clock, serverSyncAt: now.toISOString() };
  }

  // No offline catch-up: even a long disconnect can advance at most 10 real seconds.
  const boundedElapsed = Math.min(WORLD_CLOCK_SERVER_MAX_TICK_GAP_MS, nowMs - lastSyncMs);
  const accumulated = clock.realMsRemainder + boundedElapsed;
  const wholeSeconds = Math.floor(accumulated / 1_000);
  const remainder = accumulated % 1_000;
  const worldTimeMs = clock.worldTimeMs + wholeSeconds * 60_000;
  if (!Number.isSafeInteger(worldTimeMs) || Math.abs(worldTimeMs) > 8_640_000_000_000_000) {
    throw new RangeError("World clock advanced outside the supported calendar range.");
  }
  return {
    ...clock,
    worldTimeMs,
    realMsRemainder: remainder,
    serverSyncAt: now.toISOString()
  };
}

function sleepServerWorldClock(clock, now) {
  const townWallTime = new Date(clock.worldTimeMs + WORLD_CLOCK_SERVER_UTC_OFFSET_MS);
  const alreadyMorningPassed = townWallTime.getUTCHours() >= 6;
  townWallTime.setUTCHours(6, 0, 0, 0);
  if (alreadyMorningPassed) townWallTime.setUTCDate(townWallTime.getUTCDate() + 1);
  return {
    ...clock,
    worldTimeMs: townWallTime.getTime() - WORLD_CLOCK_SERVER_UTC_OFFSET_MS,
    realMsRemainder: 0,
    paused: false,
    serverSyncAt: now.toISOString()
  };
}

function isWorldClockV1ToV2Migration(current, next) {
  return isPlainObject(current) && current.schemaVersion === 1 &&
    isPlainObject(next) && next.schemaVersion === WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION &&
    current.worldTimeMs === next.worldTimeMs &&
    current.realMsRemainder === next.realMsRemainder &&
    current.paused === next.paused && next.serverSyncAt === null;
}

const PLAYER_CHARACTER_ID_PATTERN = /^player_character_[0-9a-f]{16}$/;
const PLAYER_CHARACTER_STYLE_LIMITS = Object.freeze({
  hair: 16, outfit: 16, accessory: 16, eye: 4, head: 8
});
const PLAYER_CHARACTER_FORMATTING = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const PLAYER_CHARACTER_MARKUP_OR_URL = /<\/?[a-z][^>]*>|(?:javascript|data|https?):\s*\/\/|www\./iu;

function hasExactPlayerCharacterKeys(value, required) {
  return isPlainObject(value) &&
    Object.keys(value).length === required.length &&
    required.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

function isSafePlayerCharacterText(value, maximum, required = false) {
  if (typeof value !== "string") return false;
  const normalized = value.normalize("NFC");
  const length = Array.from(normalized).length;
  return length <= maximum &&
    (!required || normalized.trim().length > 0) &&
    !PLAYER_CHARACTER_FORMATTING.test(normalized) &&
    !PLAYER_CHARACTER_MARKUP_OR_URL.test(normalized);
}

function isValidPlayerCharacter(value) {
  if (!hasExactPlayerCharacterKeys(value, [
    "schemaVersion", "id", "name", "bio", "concept", "appearance",
    "personality", "background", "greeting"
  ]) || value.schemaVersion !== 1 ||
      typeof value.id !== "string" || !PLAYER_CHARACTER_ID_PATTERN.test(value.id) ||
      !isSafePlayerCharacterText(value.name, 24, true) ||
      !isSafePlayerCharacterText(value.bio, 240) ||
      !isSafePlayerCharacterText(value.concept, 1_000, true) ||
      !isSafePlayerCharacterText(value.background, 240) ||
      !isSafePlayerCharacterText(value.greeting, 160)) {
    return false;
  }

  const appearance = value.appearance;
  if (!hasExactPlayerCharacterKeys(appearance, ["bodyBase", "palette", "style"]) ||
      !["standard", "petite", "tall"].includes(appearance.bodyBase)) return false;
  const palette = appearance.palette;
  if (!hasExactPlayerCharacterKeys(palette, ["skin", "hair", "outfit", "trim", "accent"]) ||
      !Object.values(palette).every((colour) =>
        Number.isSafeInteger(colour) && colour >= 0 && colour <= 0xffffff)) return false;
  const style = appearance.style;
  if (!hasExactPlayerCharacterKeys(style, ["hair", "outfit", "accessory", "eye", "head"]) ||
      !Object.entries(PLAYER_CHARACTER_STYLE_LIMITS).every(([key, limit]) =>
        Number.isSafeInteger(style[key]) && style[key] >= 0 && style[key] < limit)) return false;

  const personality = value.personality;
  if (!hasExactPlayerCharacterKeys(personality, ["traits", "hobbies", "likes", "dislikes"])) return false;
  const limits = { traits: 6, hobbies: 8, likes: 8, dislikes: 8 };
  return Object.entries(limits).every(([key, maximum]) =>
    Array.isArray(personality[key]) && personality[key].length <= maximum &&
    personality[key].every((item) => isSafePlayerCharacterText(item, 40, true)));
}

function isValidPlayerCharacterCollection(value, activeId) {
  if (!hasExactPlayerCharacterKeys(value, ["schemaVersion", "characters"]) ||
      value.schemaVersion !== 1 || !Array.isArray(value.characters) ||
      value.characters.length > 3 || !value.characters.every(isValidPlayerCharacter)) return false;
  const ids = value.characters.map((character) => character.id);
  if (new Set(ids).size !== ids.length) return false;
  return activeId === null || (typeof activeId === "string" && ids.includes(activeId));
}

const NEXUS_WORLD_SYSTEMS_SCHEMA_VERSION = 3;
const NEXUS_WORLD_SYSTEMS_PREVIOUS_SCHEMA_VERSION = 2;
const NEXUS_WORLD_SYSTEMS_LEGACY_SCHEMA_VERSION = 1;
const NEXUS_SKILL_MAX_XP = 15_000;
const NEXUS_SKILL_ACTION_LEDGER_LIMIT = 512;
const NEXUS_SKILL_IDS = ["gardening", "foraging", "crafting", "community"];
const NEXUS_SKILL_LEVEL_THRESHOLDS = [0, 100, 380, 770, 1300, 2150, 3300, 4800, 6900, 10000, 15000];
function getNexusSkillLevel(xp) {
  const value = Number.isSafeInteger(xp) ? Math.max(0, Math.min(NEXUS_SKILL_MAX_XP, xp)) : 0;
  for (let level = NEXUS_SKILL_LEVEL_THRESHOLDS.length - 1; level >= 0; level -= 1) {
    if (value >= NEXUS_SKILL_LEVEL_THRESHOLDS[level]) return level;
  }
  return 0;
}
const DEFAULT_NEXUS_SKILL_PROGRESS = Object.freeze({
  schemaVersion: 1,
  xp: Object.freeze({ gardening: 0, foraging: 0, crafting: 0, community: 0 }),
  awardedActionIds: Object.freeze([])
});
const WORLD_LIFE_MISSION_DEFINITIONS = new Map([
  ["daily-residents", { activityId: "greet-resident", goal: 3, distinctTargets: true }],
  ["daily-stroll", { activityId: "stroll-together", goal: 10, distinctTargets: undefined }],
  ["daily-shops", { activityId: "browse-shops", goal: 2, distinctTargets: true }],
  ["daily-discoveries", { activityId: "hidden-object-hunt", goal: 3, distinctTargets: true }]
]);
const MAX_NEXUS_WORLD_SYSTEMS_BYTES = 384 * 1024;
const WORLDSEED_PLOT_IDS = new Set([
  "worldseed-bed-01", "worldseed-bed-02", "worldseed-bed-03",
  "worldseed-bed-04", "worldseed-bed-05", "worldseed-bed-06"
]);
const WORLDSEED_SPECIES_IDS = new Set([
  "lumen-petal", "moon-bloom", "resonance-vine", "stardust-orchid",
  "glass-daisy", "aurora-bloom", "echo-orchid"
]);
const NEXUS_ACTIVITY_IDS = new Set([
  "greet-resident", "share-hangout", "kind-reply", "visit-districts", "stroll",
  "visit-homes", "gather-materials", "picnic", "tea-date", "stargazing", "photo",
  "dance", "tend-garden", "celebrate-birthday", "attend-festival",
  "companion-date", "coffee-chat", "picnic-together",
  "stroll-together", "dance-together", "write-a-letter", "browse-shops",
  "deliver-parcel", "ride-transit", "taste-street-food", "visit-hidden-shop",
  "decorate-home", "cook-together", "read-together", "care-for-pet",
  "tea-at-home", "photo-walk", "short-clip-remix", "reaction-photo",
  "duet-performance", "fashion-lookbook", "tend-worldseed", "crossbreed-worldseed",
  "butterfly-watch", "pond-fishing", "echo-creature-care", "stargazing",
  "arcade-round", "karaoke", "board-game", "baking-contest", "hidden-object-hunt",
  "collect-postcards", "museum-donation", "community-cleanup", "flower-arrangement",
  "craft-furniture", "workshop-production", "cloud-watching"
]);
function exactKeys(value, allowed) {
  return isPlainObject(value) && Object.keys(value).every((key) => allowed.includes(key)) &&
    allowed.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}
function isStableWorldSystemId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(value);
}
function isValidNexusActivityProgress(value) {
  if (!exactKeys(value, ["schemaVersion", "townDate", "missions"]) ||
      value.schemaVersion !== 1 || !isCanonicalFarmDay(value.townDate) ||
      !Array.isArray(value.missions) || value.missions.length < 1 || value.missions.length > 20) return false;
  const missionIds = new Set();
  for (const mission of value.missions) {
    if (!isPlainObject(mission) ||
        !["id", "activityId", "goal", "progress",
          "completedActionIds", "countedTargetIds", "completed"].every((key) =>
          Object.prototype.hasOwnProperty.call(mission, key)) ||
        Object.keys(mission).some((key) => ![
          "id", "activityId", "goal", "distinctTargets", "targetId", "eventId", "progress",
          "completedActionIds", "countedTargetIds", "completed"
        ].includes(key)) ||
        !isStableWorldSystemId(mission.id) || missionIds.has(mission.id) ||
        typeof mission.activityId !== "string" || !NEXUS_ACTIVITY_IDS.has(mission.activityId) ||
        !Number.isInteger(mission.goal) || mission.goal < 1 || mission.goal > 64 ||
        (mission.distinctTargets !== undefined && typeof mission.distinctTargets !== "boolean") ||
        (mission.targetId !== undefined && !isStableWorldSystemId(mission.targetId)) ||
        (mission.eventId !== undefined && !isStableWorldSystemId(mission.eventId)) ||
        !Number.isInteger(mission.progress) || mission.progress < 0 || mission.progress > mission.goal ||
        typeof mission.completed !== "boolean" || mission.completed !== (mission.progress >= mission.goal) ||
        !Array.isArray(mission.completedActionIds) || mission.completedActionIds.length > 64 ||
        !mission.completedActionIds.every(isStableWorldSystemId) ||
        new Set(mission.completedActionIds).size !== mission.completedActionIds.length ||
        !Array.isArray(mission.countedTargetIds) || mission.countedTargetIds.length > 64 ||
        !mission.countedTargetIds.every(isStableWorldSystemId) ||
        new Set(mission.countedTargetIds).size !== mission.countedTargetIds.length ||
        mission.progress !== mission.completedActionIds.length ||
        (mission.distinctTargets === true && mission.progress !== mission.countedTargetIds.length) ||
        (mission.distinctTargets !== true && mission.countedTargetIds.length !== 0)) return false;
    missionIds.add(mission.id);
  }
  return true;
}
function safeWorldseedDate(value) {
  if (typeof value !== "string" || value.length > 40) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}
const WORLDSEED_STARTER_SPECIES = [
  "lumen-petal", "moon-bloom", "resonance-vine", "stardust-orchid", "glass-daisy"
];
const WORLDSEED_HYBRID_RECIPES = [
  { result: "aurora-bloom", parents: ["lumen-petal", "moon-bloom"] },
  { result: "echo-orchid", parents: ["resonance-vine", "stardust-orchid"] }
];
function isValidWorldseedGarden(value) {
  if (!exactKeys(value, ["schemaVersion", "plots", "unlockedSpecies"]) ||
      value.schemaVersion !== 1 || !isPlainObject(value.plots) ||
      Object.keys(value.plots).length !== WORLDSEED_PLOT_IDS.size ||
      !Array.isArray(value.unlockedSpecies) || value.unlockedSpecies.length > WORLDSEED_SPECIES_IDS.size ||
      !value.unlockedSpecies.every((id) => typeof id === "string" && WORLDSEED_SPECIES_IDS.has(id)) ||
      !WORLDSEED_STARTER_SPECIES.every((id) => value.unlockedSpecies.includes(id)) ||
      new Set(value.unlockedSpecies).size !== value.unlockedSpecies.length ||
      [...WORLDSEED_PLOT_IDS].some((id) => !Object.prototype.hasOwnProperty.call(value.plots, id)) ||
      Object.keys(value.plots).some((id) => !WORLDSEED_PLOT_IDS.has(id))) return false;

  for (const [id, plot] of Object.entries(value.plots)) {
    if (!exactKeys(plot, ["id", "speciesId", "plantedAt", "lastWateredAt", "growthMinutesAccrued"]) &&
        !(isPlainObject(plot) && exactKeys(plot, [
          "id", "speciesId", "plantedAt", "lastWateredAt", "growthMinutesAccrued", "hybridParents"
        ]))) return false;
    if (plot.id !== id ||
        !(plot.speciesId === null || (typeof plot.speciesId === "string" && WORLDSEED_SPECIES_IDS.has(plot.speciesId))) ||
        !(plot.plantedAt === null || safeWorldseedDate(plot.plantedAt)) ||
        !(plot.lastWateredAt === null || safeWorldseedDate(plot.lastWateredAt)) ||
        !Number.isSafeInteger(plot.growthMinutesAccrued) || plot.growthMinutesAccrued < 0 || plot.growthMinutesAccrued > 100_000) return false;

    if (plot.speciesId === null) {
      if (plot.plantedAt !== null || plot.lastWateredAt !== null ||
          plot.growthMinutesAccrued !== 0 || plot.hybridParents !== undefined) return false;
      continue;
    }
    if (!safeWorldseedDate(plot.plantedAt) || !safeWorldseedDate(plot.lastWateredAt) ||
        Date.parse(plot.lastWateredAt) < Date.parse(plot.plantedAt)) return false;

    const hybrid = WORLDSEED_HYBRID_RECIPES.find((recipe) => recipe.result === plot.speciesId);
    if (plot.hybridParents !== undefined) {
      if (!hybrid || !Array.isArray(plot.hybridParents) || plot.hybridParents.length !== 2 ||
          !plot.hybridParents.every((parent) => typeof parent === "string" && WORLDSEED_SPECIES_IDS.has(parent)) ||
          plot.hybridParents[0] === plot.hybridParents[1] ||
          !hybrid.parents.every((parent) => plot.hybridParents.includes(parent))) return false;
    } else if (hybrid) {
      return false;
    }
    if (hybrid && !value.unlockedSpecies.includes(plot.speciesId)) return false;
  }
  return true;
}

function safeCreatorId(value) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9_-]{2,63}$/i.test(value);
}
function safeCreatorDate(value) {
  return typeof value === "string" && value.length <= 64 && Number.isFinite(Date.parse(value));
}
function safeCreatorText(value, max, required = true) {
  return typeof value === "string" && value.length <= max && (!required || value.trim().length > 0);
}
function validVisibility(value) {
  return value === "private" || value === "friends" || value === "public";
}
function isValidNexusCreatorStudio(value) {
  if (!exactKeys(value, ["schemaVersion", "photos", "albums", "clips", "lookbooks"]) ||
      value.schemaVersion !== 1 || !Array.isArray(value.photos) || value.photos.length > 300 ||
      !Array.isArray(value.albums) || value.albums.length > 40 ||
      !Array.isArray(value.clips) || value.clips.length > 30 ||
      !Array.isArray(value.lookbooks) || value.lookbooks.length > 60) return false;
  const photoIds = new Set();
  for (const photo of value.photos) {
    if (!exactKeys(photo, ["id", "worldId", "sceneId", "capturedAt", "poseId", "outfitId", "caption", "visibility"]) ||
        !safeCreatorId(photo.id) || photoIds.has(photo.id) ||
        !safeCreatorId(photo.worldId) || !safeCreatorId(photo.sceneId) ||
        !safeCreatorId(photo.poseId) || !safeCreatorId(photo.outfitId) ||
        !safeCreatorDate(photo.capturedAt) || !safeCreatorText(photo.caption, 240, false) ||
        !validVisibility(photo.visibility)) return false;
    photoIds.add(photo.id);
  }
  const albumIds = new Set();
  for (const album of value.albums) {
    if (!exactKeys(album, ["id", "title", "assetIds", "createdAt", "visibility"]) ||
        !safeCreatorId(album.id) || albumIds.has(album.id) ||
        !safeCreatorText(album.title, 64) || !Array.isArray(album.assetIds) ||
        album.assetIds.length < 1 || album.assetIds.length > 60 ||
        !album.assetIds.every((id) => typeof id === "string" && photoIds.has(id)) ||
        new Set(album.assetIds).size !== album.assetIds.length ||
        !safeCreatorDate(album.createdAt) || !validVisibility(album.visibility)) return false;
    albumIds.add(album.id);
  }
  const clipIds = new Set();
  for (const clip of value.clips) {
    if (!exactKeys(clip, ["id", "title", "templateId", "sceneIds", "soundCueIds", "durationSeconds", "visibility", "createdAt"]) ||
        !safeCreatorId(clip.id) || clipIds.has(clip.id) ||
        !safeCreatorText(clip.title, 64) || !safeCreatorId(clip.templateId) ||
        !Array.isArray(clip.sceneIds) || clip.sceneIds.length < 1 || clip.sceneIds.length > 8 ||
        !clip.sceneIds.every(safeCreatorId) || new Set(clip.sceneIds).size !== clip.sceneIds.length ||
        !Array.isArray(clip.soundCueIds) || clip.soundCueIds.length > 8 ||
        !clip.soundCueIds.every(safeCreatorId) ||
        !Number.isInteger(clip.durationSeconds) || clip.durationSeconds < 5 || clip.durationSeconds > 60 ||
        !validVisibility(clip.visibility) || !safeCreatorDate(clip.createdAt)) return false;
    clipIds.add(clip.id);
  }
  const lookbookIds = new Set();
  for (const book of value.lookbooks) {
    if (!exactKeys(book, ["id", "title", "outfitId", "poseIds", "sceneId", "tags", "createdAt"]) ||
        !safeCreatorId(book.id) || lookbookIds.has(book.id) ||
        !safeCreatorText(book.title, 64) || !safeCreatorId(book.outfitId) || !safeCreatorId(book.sceneId) ||
        !Array.isArray(book.poseIds) || book.poseIds.length < 1 || book.poseIds.length > 12 ||
        !book.poseIds.every(safeCreatorId) || new Set(book.poseIds).size !== book.poseIds.length ||
        !Array.isArray(book.tags) || book.tags.length > 12 ||
        !book.tags.every((tag) => safeCreatorText(tag, 24)) || !safeCreatorDate(book.createdAt)) return false;
    lookbookIds.add(book.id);
  }
  return true;
}
const ASTRIX_MUSEUM_GALLERY_IDS = new Set([
  "starbound-atlas",
  "chronicles-beyond-time",
  "relics-of-the-abyss",
  "echoes-of-eternity",
  "genesis-remnants",
  "heirlooms-of-the-firmament"
]);
function isValidMuseumGalleryLayouts(value) {
  if (!Array.isArray(value) || value.length > 8) return false;
  const accounts = new Set();
  for (const layout of value) {
    if (!exactKeys(layout, [
      "schemaVersion", "source", "accountLinkId", "snapshotId", "updatedAt", "placements"
    ]) ||
        layout.schemaVersion !== 1 ||
        layout.source !== "astrix-bot-museum" ||
        typeof layout.accountLinkId !== "string" || !/^[a-f0-9]{24}$/i.test(layout.accountLinkId) ||
        accounts.has(layout.accountLinkId) ||
        typeof layout.snapshotId !== "string" || layout.snapshotId.length < 8 || layout.snapshotId.length > 128 ||
        !safeCreatorDate(layout.updatedAt) ||
        !Array.isArray(layout.placements) || layout.placements.length > 30) return false;
    accounts.add(layout.accountLinkId);
    const items = new Set();
    const slots = new Set();
    for (const placement of layout.placements) {
      if (!exactKeys(placement, ["canonicalId", "galleryId", "pedestalIndex", "placedAt", "snapshotId"]) ||
          typeof placement.canonicalId !== "string" ||
          !/^ASTRIX:CUR-(?:00[1-9]|0[12][0-9]|030)$/.test(placement.canonicalId) ||
          typeof placement.galleryId !== "string" || !ASTRIX_MUSEUM_GALLERY_IDS.has(placement.galleryId) ||
          !Number.isInteger(placement.pedestalIndex) || placement.pedestalIndex < 0 || placement.pedestalIndex > 4 ||
          !safeCreatorDate(placement.placedAt) ||
          typeof placement.snapshotId !== "string" || placement.snapshotId.length < 1 || placement.snapshotId.length > 128 || placement.snapshotId !== layout.snapshotId) return false;
      const slot = placement.galleryId + ":" + placement.pedestalIndex;
      if (items.has(placement.canonicalId) || slots.has(slot)) return false;
      items.add(placement.canonicalId);
      slots.add(slot);
    }
  }
  return true;
}

function isDailyBoardProgressOrNull(value) {
  return value === null || (
    isValidNexusActivityProgress(value) &&
    value.missions.every((mission) => mission.id.startsWith("daily-" + value.townDate + "-"))
  );
}
function isWorldLifeProgressOrNull(value) {
  return value === null || (
    isValidNexusActivityProgress(value) &&
    value.missions.length === WORLD_LIFE_MISSION_DEFINITIONS.size &&
    value.missions.every((mission) => {
      const expected = WORLD_LIFE_MISSION_DEFINITIONS.get(mission.id);
      return Boolean(expected) &&
        mission.activityId === expected.activityId &&
        mission.goal === expected.goal &&
        mission.distinctTargets === expected.distinctTargets &&
        mission.targetId === undefined &&
        mission.eventId === undefined;
    })
  );
}
function isValidNexusSkillProgress(value) {
  return exactKeys(value, ["schemaVersion", "xp", "awardedActionIds"]) &&
    value.schemaVersion === 1 &&
    exactKeys(value.xp, NEXUS_SKILL_IDS) &&
    NEXUS_SKILL_IDS.every((id) => Number.isSafeInteger(value.xp[id]) &&
      value.xp[id] >= 0 && value.xp[id] <= NEXUS_SKILL_MAX_XP) &&
    Array.isArray(value.awardedActionIds) &&
    value.awardedActionIds.length <= NEXUS_SKILL_ACTION_LEDGER_LIMIT &&
    value.awardedActionIds.every((id) => typeof id === "string" && /^[a-z0-9][a-z0-9:_-]{0,179}$/.test(id)) &&
    new Set(value.awardedActionIds).size === value.awardedActionIds.length;
}

function isValidNexusWorldSystems(value) {
  if (!isPlainObject(value)) return false;
  const isLegacyV1 = value.schemaVersion === NEXUS_WORLD_SYSTEMS_LEGACY_SCHEMA_VERSION &&
    exactKeys(value, ["schemaVersion", "activityProgress", "worldseedGarden", "worldseedJournal", "creatorStudio", "museumGalleryLayouts"]) &&
    (value.activityProgress === null || isValidNexusActivityProgress(value.activityProgress));
  const isLegacyV2 = value.schemaVersion === NEXUS_WORLD_SYSTEMS_PREVIOUS_SCHEMA_VERSION &&
    exactKeys(value, [
      "schemaVersion", "activityProgress", "worldLifeProgress", "legacyActivityProgress",
      "worldseedGarden", "worldseedJournal", "creatorStudio", "museumGalleryLayouts"
    ]) &&
    isDailyBoardProgressOrNull(value.activityProgress) &&
    isWorldLifeProgressOrNull(value.worldLifeProgress) &&
    (value.legacyActivityProgress === null || isValidNexusActivityProgress(value.legacyActivityProgress));
  const isCurrentV3 = value.schemaVersion === NEXUS_WORLD_SYSTEMS_SCHEMA_VERSION &&
    exactKeys(value, [
      "schemaVersion", "activityProgress", "worldLifeProgress", "legacyActivityProgress",
      "worldseedGarden", "worldseedJournal", "creatorStudio", "museumGalleryLayouts", "skillProgress"
    ]) &&
    isDailyBoardProgressOrNull(value.activityProgress) &&
    isWorldLifeProgressOrNull(value.worldLifeProgress) &&
    (value.legacyActivityProgress === null || isValidNexusActivityProgress(value.legacyActivityProgress)) &&
    isValidNexusSkillProgress(value.skillProgress);
  if ((!isLegacyV1 && !isLegacyV2 && !isCurrentV3) ||
      !isValidWorldseedGarden(value.worldseedGarden) ||
      !Array.isArray(value.worldseedJournal) || value.worldseedJournal.length > 128 ||
      !isValidNexusCreatorStudio(value.creatorStudio) ||
      !isValidMuseumGalleryLayouts(value.museumGalleryLayouts)) return false;
  if (!value.worldseedJournal.every((entry) =>
    exactKeys(entry, ["speciesId", "harvestedAt", "count"]) &&
    typeof entry.speciesId === "string" && WORLDSEED_SPECIES_IDS.has(entry.speciesId) &&
    safeWorldseedDate(entry.harvestedAt) && Number.isSafeInteger(entry.count) &&
    entry.count >= 1 && entry.count <= 10_000)) return false;
  let serialized;
  try { serialized = JSON.stringify(value); } catch { return false; }
  return new TextEncoder().encode(serialized).byteLength <= MAX_NEXUS_WORLD_SYSTEMS_BYTES;
}

function getNexusSkillProgress(worldSystems) {
  return worldSystems?.schemaVersion === NEXUS_WORLD_SYSTEMS_SCHEMA_VERSION
    ? worldSystems.skillProgress
    : DEFAULT_NEXUS_SKILL_PROGRESS;
}

function isDefaultNexusSkillProgress(worldSystems) {
  return sameJsonValue(getNexusSkillProgress(worldSystems), DEFAULT_NEXUS_SKILL_PROGRESS);
}

function validateInitialPlayerSaveEconomy(document) {
  if (document.schemaVersion === 8 &&
      !sameJsonValue(document.friendAdventure, DEFAULT_PLAYER_FRIEND_ADVENTURE)) {
    return {
      ok: false,
      code: "PLAYER_SAVE_INITIAL_SOCIAL_MISMATCH",
      message: "A new cloud save must start with server-defined friendship and gift balances. Existing offline social rewards cannot be imported into an online account."
    };
  }
  if (document.schemaVersion === 2) return { ok: true };
  if (document.schemaVersion === 3 &&
      sameJsonValue(document.inventory, DEFAULT_PLAYER_INVENTORY)) {
    return { ok: true };
  }
  if (document.schemaVersion === 4 &&
      sameJsonValue(document.inventory, DEFAULT_PLAYER_INVENTORY) &&
      sameJsonValue(document.estate, DEFAULT_PLAYER_ESTATE)) {
    return { ok: true };
  }
  if ((document.schemaVersion === 5 || document.schemaVersion === 6 || document.schemaVersion === 7 || document.schemaVersion === 8) &&
      sameJsonValue(document.inventory, DEFAULT_PLAYER_INVENTORY) &&
      sameJsonValue(document.estate, DEFAULT_PLAYER_ESTATE) &&
      sameJsonValue(document.farm, DEFAULT_PLAYER_FARM) &&
      (document.schemaVersion !== 8 || isDefaultNexusSkillProgress(document.worldSystems))) {
    return { ok: true };
  }
  return {
    ok: false,
    code: "PLAYER_SAVE_INITIAL_ECONOMY_MISMATCH",
    message: "A new cloud save must start with server-defined inventory and estate defaults. Existing offline resources cannot be minted into a new online account."
  };
}

function sameServerManagedFriendRewardState(currentDocument, nextDocument) {
  const current = currentDocument?.friendAdventure;
  const next = nextDocument?.friendAdventure;
  if (!isValidFriendAdventureV4(current) || !isValidFriendAdventureV4(next)) return false;
  return ["seeds", "activeQuest", "completedQuestIds", "repliesUsed", "giftsGiven", "dailyInteractions"]
    .every((key) => sameJsonValue(current[key], next[key]));
}

function validatePlayerSaveEconomyTransition(currentDocument, nextDocument) {
  const currentVersion = currentDocument?.schemaVersion;
  const nextVersion = nextDocument?.schemaVersion;
  if (!Number.isInteger(currentVersion) || !Number.isInteger(nextVersion)) {
    return { ok: false, code: "INVALID_PLAYER_SAVE_VERSION" };
  }
  if (nextVersion < currentVersion) {
    return {
      ok: false,
      code: "PLAYER_SAVE_SCHEMA_DOWNGRADE_FORBIDDEN",
      message: "A cloud Player Save cannot be downgraded because it would discard newer player progress."
    };
  }

  if (currentVersion === 5 || currentVersion === 6 || currentVersion === 7 || currentVersion === 8) {
    const allowedNextVersions = currentVersion === 5 ? [5, 6, 7, 8] :
      currentVersion === 6 ? [6, 7, 8] : currentVersion === 7 ? [7, 8] : [8];
    if (!allowedNextVersions.includes(nextVersion) ||
        !sameJsonValue(currentDocument.estate, nextDocument.estate) ||
        !sameJsonValue(currentDocument.inventory, nextDocument.inventory) ||
        !sameJsonValue(currentDocument.farm, nextDocument.farm) ||
        !sameJsonValue(getNexusSkillProgress(currentDocument.worldSystems), getNexusSkillProgress(nextDocument.worldSystems)) ||
        (currentVersion === 8 && nextVersion === 8 &&
          !sameServerManagedFriendRewardState(currentDocument, nextDocument)) ||
        ((currentVersion === 6 && nextVersion >= 7) || (currentVersion >= 7 && nextVersion >= 8)) &&
          !(sameJsonValue(currentDocument.worldClock, nextDocument.worldClock) || isWorldClockV1ToV2Migration(currentDocument.worldClock, nextDocument.worldClock))) {
      return {
        ok: false,
        code: "PLAYER_SAVE_ECONOMY_SERVER_MANAGED",
        message: "Online inventory, estate, farm and skill mastery changes must use the server-authored game transaction endpoint. The server copy was not changed."
      };
    }
    return { ok: true };
  }

  if (currentVersion === 4) {
    if (nextVersion === 4 &&
        sameJsonValue(currentDocument.estate, nextDocument.estate) &&
        sameJsonValue(currentDocument.inventory, nextDocument.inventory)) {
      return { ok: true };
    }
    if (nextVersion === 5 || nextVersion === 6 || nextVersion === 7 || nextVersion === 8) {
      const migration = migrateLegacyFarmState(currentDocument.inventory);
      if (!sameJsonValue(currentDocument.estate, nextDocument.estate) ||
          !sameJsonValue(migration.inventory, nextDocument.inventory) ||
          !sameJsonValue(migration.farm, nextDocument.farm)) {
        return {
          ok: false,
          code: "PLAYER_SAVE_MIGRATION_ECONOMY_MISMATCH",
          message: "A v4 migration may only move existing planter markers from harvest history into Farm v1 and add the WorldClock section. It cannot change inventory or estate rewards."
        };
      }
      return { ok: true };
    }
    return {
      ok: false,
      code: "PLAYER_SAVE_ECONOMY_SERVER_MANAGED",
      message: "Online estate and inventory changes must use the game transaction endpoints. The server copy was not changed."
    };
  }

  if (currentVersion === 3) {
    // v3 already has inventory. v4 adds the default estate; v5 adds Farm v1;
    // v6 adds only the clock. Inventory must be preserved byte-for-byte.
    if (!sameJsonValue(currentDocument.inventory, nextDocument.inventory) ||
        (nextVersion >= 4 && !sameJsonValue(nextDocument.estate, DEFAULT_PLAYER_ESTATE)) ||
        (nextVersion >= 5 && !sameJsonValue(nextDocument.farm, DEFAULT_PLAYER_FARM))) {
      return {
        ok: false,
        code: "PLAYER_SAVE_MIGRATION_ECONOMY_MISMATCH",
        message: "A v3 migration may preserve inventory and add only default estate and farm sections. Economy changes require a verified game transaction."
      };
    }
    return { ok: true };
  }

  if (currentVersion === 2) {
    // v2 predates inventory. Only server-defined inventory, estate and farm defaults may be added; v6 adds its validated clock.
    if ((nextVersion >= 3 && !sameJsonValue(nextDocument.inventory, DEFAULT_PLAYER_INVENTORY)) ||
        (nextVersion >= 4 && !sameJsonValue(nextDocument.estate, DEFAULT_PLAYER_ESTATE)) ||
        (nextVersion >= 5 && !sameJsonValue(nextDocument.farm, DEFAULT_PLAYER_FARM))) {
      return {
        ok: false,
        code: "PLAYER_SAVE_MIGRATION_ECONOMY_MISMATCH",
        message: "A v2 migration may add only the server-defined default inventory, estate and farm. Existing online economy values cannot be imported from a client."
      };
    }
  }
  return { ok: true };
}

const FRIEND_ADVENTURE_REPLY_IDS = new Set(["listen", "cheer", "joke"]);
export const FRIEND_QUEST_DEFINITIONS = Object.freeze({
  npc_mira: { questId: "quest-npc_mira", target: "tree", goal: 2, reward: 5 },
  npc_pip: { questId: "quest-npc_pip", target: "flower", goal: 3, reward: 6 },
  npc_mochi: { questId: "quest-npc_mochi", target: "friend", goal: 2, reward: 7 },
  npc_fern: { questId: "quest-npc_fern", target: "house", goal: 1, reward: 9 },
  npc_bram: { questId: "quest-npc_bram", target: "flower", goal: 1, reward: 5 },
  npc_nori: { questId: "quest-npc_nori", target: "tree", goal: 3, reward: 6 },
  npc_kiko: { questId: "quest-npc_kiko", target: "friend", goal: 1, reward: 8 },
  npc_puddle: { questId: "quest-npc_puddle", target: "house", goal: 2, reward: 9 },
  npc_sunny: { questId: "quest-npc_sunny", target: "tree", goal: 1, reward: 6 },
  npc_biscuit: { questId: "quest-npc_biscuit", target: "walk", goal: 4, reward: 7 },
  npc_clover: { questId: "quest-npc_clover", target: "flower", goal: 4, reward: 5 },
  npc_miso: { questId: "quest-npc_miso", target: "tree", goal: 2, reward: 6 },
  npc_button: { questId: "quest-npc_button", target: "walk", goal: 10, reward: 7 },
  npc_sprout: { questId: "quest-npc_sprout", target: "house", goal: 1, reward: 8 },
  npc_rusty: { questId: "quest-npc_rusty", target: "flower", goal: 2, reward: 8 },
  npc_poppy: { questId: "quest-npc_poppy", target: "flower", goal: 3, reward: 9 },
  npc_momo: { questId: "quest-npc_momo", target: "friend", goal: 4, reward: 8 },
  npc_peep: { questId: "quest-npc_peep", target: "tree", goal: 3, reward: 9 },
  npc_rocket: { questId: "quest-npc_rocket", target: "house", goal: 4, reward: 9 },
  npc_mint: { questId: "quest-npc_mint", target: "house", goal: 2, reward: 5 },
  npc_aster: { questId: "quest-npc_aster", target: "hangout", goal: 2, reward: 9 },
  npc_velvet: { questId: "quest-npc_velvet", target: "hangout", goal: 3, reward: 5 },
  npc_saffron: { questId: "quest-npc_saffron", target: "hangout", goal: 2, reward: 6 },
  npc_quill: { questId: "quest-npc_quill", target: "hangout", goal: 3, reward: 7 }
});
const MAX_FRIEND_SEEDS = 10000;
const MAX_FRIEND_BOND = 20;
const DEFAULT_PLAYER_FRIEND_ADVENTURE = Object.freeze({
  schemaVersion: 4,
  seeds: 8,
  activeQuest: null,
  completedQuestIds: [],
  friendship: {},
  repliesUsed: {},
  giftsGiven: 0,
  dailyInteractions: { townDate: null, repliesUsed: {}, giftedFriendIds: [] }
});
const SOCIAL_RESIDENT_IDS = Object.freeze([
  "npc_mira", "npc_pip", "npc_mochi", "npc_lumi", "npc_fern", "npc_bram", "npc_nori", "npc_tofu",
  "npc_kiko", "npc_puddle", "npc_wisp", "npc_sunny", "npc_biscuit", "npc_pebble", "npc_berry", "npc_clover",
  "npc_miso", "npc_button", "npc_sprout", "npc_bubbles", "npc_comet", "npc_maple", "npc_cocoa", "npc_daisy",
  "npc_socks", "npc_marsh", "npc_tinsel", "npc_ginger", "npc_peko", "npc_soda", "npc_lilac", "npc_oreo",
  "npc_moonie", "npc_rusty", "npc_poppy", "npc_sprinkles", "npc_kiwi", "npc_snowdrop", "npc_taffy", "npc_rocket",
  "npc_mint", "npc_doodle", "npc_pancake", "npc_ripple", "npc_fable", "npc_coral", "npc_waffle", "npc_finch",
  "npc_ember", "npc_mallow", "npc_sushi", "npc_tulip", "npc_zuzu", "npc_bean", "npc_captain", "npc_locket",
  "npc_fizz", "npc_sable", "npc_momo", "npc_peep", "npc_acorn", "npc_moth", "npc_bloop", "npc_kumo",
  "npc_aster", "npc_velvet", "npc_saffron", "npc_quill", "npc_iris", "npc_orbit", "npc_marina", "npc_thistle",
  "npc_cinder", "npc_postmark", "npc_echo", "npc_fennel", "npc_sol", "npc_mistral", "npc_peri", "npc_emberly"
]);
const SOCIAL_GIFTS = Object.freeze([
  { id: "pressed-flower", label: "Pressed-flower bookmark", cost: 2 },
  { id: "berry-tart", label: "Cloudberry tart", cost: 2 },
  { id: "polished-stone", label: "Polished lucky stone", cost: 2 },
  { id: "star-charm", label: "Tiny star charm", cost: 2 },
  { id: "clockwork-toy", label: "Wind-up toy", cost: 2 },
  { id: "warm-tea", label: "Warm mint tea", cost: 2 },
  { id: "sea-shell", label: "Shimmering seashell", cost: 2 },
  { id: "soft-plush", label: "Cloud-soft plush", cost: 2 }
]);
const SOCIAL_REPLY_COPY = Object.freeze({
  listen: "You gave them time to finish their story. They seem glad you listened.",
  cheer: "You shared a little encouragement. Their shoulders look lighter already.",
  joke: "You shared a small joke. The two of you end up laughing together."
});
const SOCIAL_HANGOUT_KINDS = new Set(["picnic", "stargazing", "photo", "stroll", "tea-date", "dance"]);
const SOCIAL_HANGOUT_LANGUAGES = new Set(["en", "vi", "ja", "zh-CN", "hi", "ko"]);
const SOCIAL_HANGOUT_COPY = Object.freeze({
  en: {
    labels: { picnic: "picnic", stargazing: "stargazing", photo: "photo walk", stroll: "neighbourhood stroll", "tea-date": "tea circle", dance: "group dance" },
    player: (label) => "We shared a " + label + " with the neighbourhood group today.",
    npc: (label) => "That " + label + " was lovely. I hope we can do it again.",
    summary: "Group hangout memories saved for your residents."
  },
  vi: {
    labels: { picnic: "buổi picnic", stargazing: "buổi ngắm sao", photo: "chuyến dạo chụp ảnh", stroll: "buổi dạo phố", "tea-date": "buổi trà", dance: "buổi nhảy nhóm" },
    player: (label) => "Hôm nay chúng ta đã cùng nhóm cư dân " + label + ".",
    npc: (label) => "Buổi " + label + " hôm nay thật vui. Mong sớm được gặp lại mọi người.",
    summary: "Đã lưu kỷ niệm buổi gặp nhóm cho các cư dân."
  },
  ja: {
    labels: { picnic: "ピクニック", stargazing: "星空観察", photo: "写真散歩", stroll: "街歩き", "tea-date": "お茶会", dance: "グループダンス" },
    player: (label) => "今日はみんなで" + label + "を楽しみました。",
    npc: (label) => "今日の" + label + "はとても楽しかったです。また集まりましょう。",
    summary: "住民たちのグループの思い出を保存しました。"
  },
  "zh-CN": {
    labels: { picnic: "野餐", stargazing: "观星", photo: "摄影漫步", stroll: "街区散步", "tea-date": "茶会", dance: "集体舞会" },
    player: (label) => "今天我们和街坊一起参加了" + label + "。",
    npc: (label) => "今天的" + label + "真开心，希望很快再聚。",
    summary: "已为居民保存这次团体活动的回忆。"
  },
  hi: {
    labels: { picnic: "पिकनिक", stargazing: "तारों को देखना", photo: "फ़ोटो सैर", stroll: "पड़ोस की सैर", "tea-date": "चाय बैठक", dance: "समूह नृत्य" },
    player: (label) => "आज हमने पड़ोस के समूह के साथ " + label + " किया।",
    npc: (label) => "आज का " + label + " बहुत अच्छा था। फिर जल्द मिलते हैं।",
    summary: "निवासियों की सामूहिक यादें सहेज दी गईं।"
  },
  ko: {
    labels: { picnic: "피크닉", stargazing: "별 관측", photo: "사진 산책", stroll: "동네 산책", "tea-date": "차 모임", dance: "단체 춤" },
    player: (label) => "오늘 동네 친구들과 함께 " + label + "을(를) 즐겼어요.",
    npc: (label) => "오늘 " + label + "이(가) 정말 즐거웠어요. 또 함께해요.",
    summary: "주민들의 단체 추억을 저장했어요."
  }
});
const FRIEND_ADVENTURE_MAX_RESIDENTS = 128;

function isCanonicalFriendTownDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isFriendResidentId(value) {
  return typeof value === "string" && /^npc_[a-z0-9_-]{1,64}$/.test(value);
}

function isValidFriendReplyMap(value) {
  if (!isPlainObject(value)) return false;
  const entries = Object.entries(value);
  return entries.length <= FRIEND_ADVENTURE_MAX_RESIDENTS &&
    entries.every(([residentId, replies]) =>
      isFriendResidentId(residentId) && Array.isArray(replies) && replies.length <= 3 &&
      replies.every((reply) => FRIEND_ADVENTURE_REPLY_IDS.has(reply)) &&
      new Set(replies).size === replies.length
    );
}

function isValidFriendAdventureV4(value) {
  if (!exactKeys(value, [
    "schemaVersion", "seeds", "activeQuest", "completedQuestIds",
    "friendship", "repliesUsed", "giftsGiven", "dailyInteractions"
  ]) || value.schemaVersion !== 4 ||
      !Number.isSafeInteger(value.seeds) || value.seeds < 0 || value.seeds > 10_000 ||
      !Number.isSafeInteger(value.giftsGiven) || value.giftsGiven < 0 || value.giftsGiven > 10_000 ||
      !Array.isArray(value.completedQuestIds) || value.completedQuestIds.length > 512 ||
      !value.completedQuestIds.every((id) => typeof id === "string" && /^quest-[a-z0-9_-]{1,120}$/.test(id)) ||
      new Set(value.completedQuestIds).size !== value.completedQuestIds.length ||
      !isPlainObject(value.friendship) || Object.keys(value.friendship).length > FRIEND_ADVENTURE_MAX_RESIDENTS ||
      !Object.entries(value.friendship).every(([id, bond]) =>
        isFriendResidentId(id) && Number.isSafeInteger(bond) && bond >= 0 && bond <= 20
      ) ||
      !isValidFriendReplyMap(value.repliesUsed) ||
      !exactKeys(value.dailyInteractions, ["townDate", "repliesUsed", "giftedFriendIds"]) ||
      !(value.dailyInteractions.townDate === null || isCanonicalFriendTownDate(value.dailyInteractions.townDate)) ||
      !isValidFriendReplyMap(value.dailyInteractions.repliesUsed) ||
      !Array.isArray(value.dailyInteractions.giftedFriendIds) ||
      value.dailyInteractions.giftedFriendIds.length > FRIEND_ADVENTURE_MAX_RESIDENTS ||
      !value.dailyInteractions.giftedFriendIds.every(isFriendResidentId) ||
      new Set(value.dailyInteractions.giftedFriendIds).size !== value.dailyInteractions.giftedFriendIds.length) {
    return false;
  }

  if (value.activeQuest === null) return true;
  const quest = value.activeQuest;
  return exactKeys(quest, ["questId", "friendId", "progress", "visitedTargetIds"]) &&
    typeof quest.questId === "string" && /^quest-[a-z0-9_-]{1,120}$/.test(quest.questId) &&
    isFriendResidentId(quest.friendId) &&
    Number.isSafeInteger(quest.progress) && quest.progress >= 0 && quest.progress <= 100 &&
    Array.isArray(quest.visitedTargetIds) && quest.visitedTargetIds.length <= 100 &&
    quest.visitedTargetIds.every((id) => typeof id === "string" && id.length >= 1 && id.length <= 180) &&
    new Set(quest.visitedTargetIds).size === quest.visitedTargetIds.length;
}

export function validatePlayerSaveDocument(value) {
  if (!isPlainObject(value)) return { ok: false, message: "Player save must be a JSON object." };
  if (value.schemaVersion !== 2 && value.schemaVersion !== 3 && value.schemaVersion !== 4 && value.schemaVersion !== 5 && value.schemaVersion !== 6 && value.schemaVersion !== 7 && value.schemaVersion !== 8) {
    return { ok: false, message: "Player save schema version is not supported." };
  }
  if (typeof value.updatedAt !== "string" || !Number.isFinite(Date.parse(value.updatedAt))) {
    return { ok: false, message: "Player save timestamp is invalid." };
  }
  for (const field of ["profile", "friendAdventure", "storybook", "npcChat"]) {
    if (!isPlainObject(value[field])) {
      return { ok: false, message: "Player save is missing a valid " + field + " section." };
    }
  }

  if (value.schemaVersion >= 3) {
    const inventory = value.inventory;
    if (!isPlainObject(inventory) || inventory.schemaVersion !== 1 ||
        !isPlainObject(inventory.items) || !Array.isArray(inventory.harvestedNodes) ||
        inventory.harvestedNodes.length > MAX_PLAYER_SAVE_HARVESTS) {
      return { ok: false, message: "Player inventory is invalid." };
    }
    const entries = Object.entries(inventory.items);
    if (entries.length > INVENTORY_ITEM_IDS.size ||
        !entries.every(([itemId, quantity]) =>
          INVENTORY_ITEM_IDS.has(itemId) && Number.isInteger(quantity) &&
          quantity >= 1 && quantity <= MAX_PLAYER_SAVE_INVENTORY_SLOTS * MAX_PLAYER_SAVE_STACK)) {
      return { ok: false, message: "Player inventory items are invalid." };
    }
    const usedSlots = entries.reduce((total, [, quantity]) =>
      total + Math.ceil(quantity / MAX_PLAYER_SAVE_STACK), 0);
    if (usedSlots > MAX_PLAYER_SAVE_INVENTORY_SLOTS) {
      return { ok: false, message: "Player inventory exceeds its 24 stack slots." };
    }
    const harvestedNodes = inventory.harvestedNodes;
    if (!harvestedNodes.every((node) =>
      typeof node === "string" && node.length >= 1 && node.length <= 180) ||
      new Set(harvestedNodes).size !== harvestedNodes.length) {
      return { ok: false, message: "Player inventory harvest history is invalid." };
    }
  }

  if (value.schemaVersion === 4 || value.schemaVersion === 5 || value.schemaVersion === 6 || value.schemaVersion === 7 || value.schemaVersion === 8) {
    const estate = value.estate;
    const validPlotIds = new Set(["lot-northwest", "lot-northeast", "lot-southwest", "lot-southeast"]);
    const validHouseStyles = new Set(["cottage", "townhouse", "observatory", "forest-cabin", "garden-house"]);
    if (!isPlainObject(estate) || estate.schemaVersion !== 1 ||
        !Number.isSafeInteger(estate.coins) || estate.coins < 0 || estate.coins > 2_000_000_000 ||
        !Array.isArray(estate.ownedPlots) || estate.ownedPlots.length > validPlotIds.size ||
        !estate.ownedPlots.every((id) => typeof id === "string" && validPlotIds.has(id)) ||
        new Set(estate.ownedPlots).size !== estate.ownedPlots.length ||
        !Array.isArray(estate.buildings) || estate.buildings.length > validPlotIds.size) {
      return { ok: false, message: "Player estate is invalid." };
    }
    const builtPlots = new Set();
    for (const building of estate.buildings) {
      if (!isPlainObject(building) || typeof building.plotId !== "string" ||
          !estate.ownedPlots.includes(building.plotId) || builtPlots.has(building.plotId) ||
          !validHouseStyles.has(building.style) ||
          typeof building.builtAt !== "string" || !Number.isFinite(Date.parse(building.builtAt))) {
        return { ok: false, message: "Player estate buildings are invalid." };
      }
      builtPlots.add(building.plotId);
    }
  }

  if ((value.schemaVersion === 5 || value.schemaVersion === 6 || value.schemaVersion === 7 || value.schemaVersion === 8) && !isValidFarmState(value.farm)) {
    return { ok: false, message: "Player farm state is invalid." };
  }

  if ((value.schemaVersion === 6 || value.schemaVersion === 7 || value.schemaVersion === 8) && !isValidWorldClockState(value.worldClock)) {
    return { ok: false, message: "Player WorldClock state is invalid." };
  }

  if (value.schemaVersion >= 7 &&
      !isValidPlayerCharacterCollection(value.playerCharacters, value.activePlayerCharacterId)) {
    return { ok: false, message: "Player-owned character collection or active character is invalid." };
  }

  if (value.schemaVersion === 8 && !isValidFriendAdventureV4(value.friendAdventure)) {
    return { ok: false, message: "Friend Adventure v4 progress is invalid." };
  }

  if (value.schemaVersion === 8 && !isValidNexusWorldSystems(value.worldSystems)) {
    return { ok: false, message: "Nexus world systems save is invalid." };
  }

  let serialized;
  try { serialized = JSON.stringify(value); }
  catch { return { ok: false, message: "Player save is not valid JSON." }; }
  if (typeof serialized !== "string" ||
      new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_SAVE_BYTES) {
    return { ok: false, message: "Player save exceeds the 512 KiB limit." };
  }
  return { ok: true, serialized };
}

async function readBoundedJson(request) {
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return { error: "Content-Type must be application/json.", status: 415, code: "UNSUPPORTED_MEDIA_TYPE" };
  }
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isSafeInteger(length) || length < 0) {
      return { error: "Content-Length is invalid.", status: 400, code: "INVALID_CONTENT_LENGTH" };
    }
    if (length > MAX_PLAYER_SAVE_REQUEST_BYTES) {
      return { error: "Player save request exceeds the size limit.", status: 413, code: "SAVE_TOO_LARGE" };
    }
  }
  if (!request.body) {
    return { error: "A player save request body is required.", status: 400, code: "INVALID_JSON" };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PLAYER_SAVE_REQUEST_BYTES) {
        try { await reader.cancel(); } catch { /* The request stream may already be closed. */ }
        return { error: "Player save request exceeds the size limit.", status: 413, code: "SAVE_TOO_LARGE" };
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch { /* The request stream may already be closed. */ }
    return { error: "Player save request could not be read.", status: 400, code: "INVALID_JSON" };
  } finally {
    try { reader.releaseLock(); } catch { /* The request stream may already be closed. */ }
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { body: JSON.parse(text) };
  } catch {
    return { error: "Player save request contains invalid UTF-8 or JSON.", status: 400, code: "INVALID_JSON" };
  }
}

function saveVersion(row) {
  return {
    version: Number(row.version),
    updatedAt: row.updated_at
  };
}

export const ESTATE_PLOT_PRICES = Object.freeze({
  "lot-northwest": 450,
  "lot-northeast": 450,
  "lot-southwest": 450,
  "lot-southeast": 450
});
const ESTATE_MATERIALS = Object.freeze({
  wood: { price: 8, pack: 10 },
  leaf: { price: 3, pack: 10 },
  petal: { price: 4, pack: 10 },
  seed: { price: 2, pack: 10 },
  thread: { price: 12, pack: 5 },
  glass_bead: { price: 16, pack: 5 }
});
const ESTATE_HOUSE_STYLES = new Set([
  "cottage", "townhouse", "observatory", "forest-cabin", "garden-house"
]);
const ESTATE_BUILD_REQUIREMENTS = Object.freeze({
  wood: 40,
  leaf: 10,
  thread: 5,
  glass_bead: 5
});

// Nexus City services are deliberately server-authored. The client sends only
// a stable station/offer ID; it cannot choose rewards, prices or daily keys.
const CITY_GATHER_DROPS = Object.freeze({
  "city-building-greenhouse-02": Object.freeze({
    seedling: [{ itemId: "leaf", amount: 1 }, { itemId: "petal", amount: 1 }],
    watering: [{ itemId: "leaf", amount: 1 }],
    "seed-box": [{ itemId: "seed", amount: 2 }]
  }),
  "city-building-garden-house-19": Object.freeze({
    potting: [{ itemId: "seed", amount: 2 }],
    sunroom: [{ itemId: "petal", amount: 2 }],
    watering: [{ itemId: "leaf", amount: 1 }]
  }),
  "city-building-forest-cabin-17": Object.freeze({
    herbs: [{ itemId: "leaf", amount: 2 }]
  }),
  "city-building-forest-cabin-18": Object.freeze({
    "drying-rack": [{ itemId: "leaf", amount: 2 }],
    "herbal-shelf": [{ itemId: "petal", amount: 1 }, { itemId: "leaf", amount: 1 }],
    mortar: [{ itemId: "leaf", amount: 1 }]
  }),
  "city-building-market-workshop-06": Object.freeze({
    parts: [{ itemId: "wood", amount: 2 }, { itemId: "glass_bead", amount: 1 }]
  }),
  "city-building-riverside-inn-15": Object.freeze({
    "rope-rack": [{ itemId: "thread", amount: 1 }, { itemId: "wood", amount: 1 }]
  }),
  "city-building-cottage-20": Object.freeze({
    keepsake: [{ itemId: "glass_bead", amount: 1 }]
  })
});
const CITY_ORDERS = Object.freeze({
  "bakery-morning-batch": {
    buildingId: "city-building-market-workshop-07", interactionId: "oven",
    requirements: { leaf: 4, petal: 2 }, reward: 42
  },
  "guildhall-supply-delivery": {
    buildingId: "city-building-artisan-guild-08", interactionId: "guild-board",
    requirements: { wood: 8, thread: 2 }, reward: 90
  },
  "clocktower-gear-repair": {
    buildingId: "city-building-observatory-10", interactionId: "gear-wall",
    requirements: { wood: 5, glass_bead: 2 }, reward: 65
  },
  "willowbank-evening-supper": {
    buildingId: "city-building-riverside-inn-13", interactionId: "dining",
    requirements: { leaf: 3, petal: 2 }, reward: 38
  }
});
const CITY_CRAFT_GOODS = Object.freeze({
  petal_bookmark: { resalePrice: 2 },
  woven_lantern: { resalePrice: 6 },
  garden_stool: { resalePrice: 4 },
  starwind_chime: { resalePrice: 8 }
});
const CITY_CRAFT_STATION = Object.freeze({
  buildingId: "city-building-artisan-guild-08",
  interactionId: "craft-table"
});
const CITY_CRAFT_RECIPES = Object.freeze({
  "petal-bookmark": {
    minCraftingLevel: 0, requirements: { petal: 2, thread: 1 },
    outputItemId: "petal_bookmark", xp: 20
  },
  "woven-lantern": {
    minCraftingLevel: 2, requirements: { wood: 2, thread: 2, glass_bead: 1 },
    outputItemId: "woven_lantern", xp: 30
  },
  "garden-stool": {
    minCraftingLevel: 4, requirements: { wood: 4, leaf: 2, thread: 1 },
    outputItemId: "garden_stool", xp: 40
  },
  "starwind-chime": {
    minCraftingLevel: 6, requirements: { glass_bead: 2, thread: 2, petal: 1 },
    outputItemId: "starwind_chime", xp: 50
  }
});
const CITY_FESTIVALS = Object.freeze({
  bloomlight: {
    month: 3, day: 20,
    stations: [
      { buildingId: "city-building-greenhouse-02", interactionId: "seed-box", startHour: 10, endHour: 18, legacyClaim: true, drops: [{ itemId: "petal", amount: 2 }, { itemId: "seed", amount: 1 }] },
      { buildingId: "city-building-greenhouse-02", interactionId: "seedling", startHour: 10, endHour: 18, drops: [{ itemId: "petal", amount: 2 }] },
      { buildingId: "city-building-greenhouse-02", interactionId: "watering", startHour: 10, endHour: 18, drops: [{ itemId: "leaf", amount: 2 }] }
    ]
  },
  starfall: {
    month: 6, day: 21,
    stations: [
      { buildingId: "city-building-observatory-09", interactionId: "star-chart", startHour: 18, endHour: 23, drops: [{ itemId: "glass_bead", amount: 1 }, { itemId: "seed", amount: 1 }] },
      { buildingId: "city-building-observatory-09", interactionId: "orrery", startHour: 18, endHour: 23, drops: [{ itemId: "thread", amount: 2 }] },
      { buildingId: "city-building-observatory-09", interactionId: "telescope", startHour: 18, endHour: 23, legacyClaim: true, drops: [{ itemId: "glass_bead", amount: 2 }] }
    ]
  },
  harvest: {
    month: 9, day: 22,
    stations: [
      { buildingId: "city-building-market-workshop-05", interactionId: "counter", startHour: 10, endHour: 18, legacyClaim: true, drops: [{ itemId: "seed", amount: 2 }, { itemId: "leaf", amount: 2 }] },
      { buildingId: "city-building-market-workshop-07", interactionId: "dough-table", startHour: 10, endHour: 18, drops: [{ itemId: "petal", amount: 2 }, { itemId: "thread", amount: 1 }] },
      { buildingId: "city-building-market-workshop-05", interactionId: "shelf", startHour: 10, endHour: 18, drops: [{ itemId: "wood", amount: 2 }] }
    ]
  },
  snowglow: {
    month: 12, day: 20,
    stations: [
      { buildingId: "city-building-artisan-guild-08", interactionId: "craft-table", startHour: 17, endHour: 22, drops: [{ itemId: "thread", amount: 2 }, { itemId: "glass_bead", amount: 1 }] },
      { buildingId: "city-building-riverside-inn-13", interactionId: "hearth", startHour: 17, endHour: 22, legacyClaim: true, drops: [{ itemId: "petal", amount: 1 }, { itemId: "glass_bead", amount: 1 }] },
      { buildingId: "city-building-forest-cabin-17", interactionId: "hearth", startHour: 17, endHour: 22, drops: [{ itemId: "leaf", amount: 1 }, { itemId: "seed", amount: 1 }] }
    ]
  }
});
// One Garden House planter; growth is counted in watered town days.
const CITY_PLANTER = Object.freeze({
  buildingId: "city-building-garden-house-19",
  interactionId: "potting",
  waterDays: 2,
  harvest: [{ itemId: "petal", amount: 3 }, { itemId: "leaf", amount: 2 }, { itemId: "seed", amount: 1 }]
});
const CITY_MARKET_STATION = "city-building-market-workshop-05";
const CITY_COIN_LIMIT = 2_000_000_000;
const CITY_UTC_OFFSET_MINUTES = 420;

function cityDayKey(now) {
  return new Date(now.getTime() + CITY_UTC_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

function cityDailyKey(kind, now, buildingId, interactionId) {
  return "nexus-city:" + kind + ":" + cityDayKey(now) + ":" + buildingId + ":" + interactionId;
}

function upgradeNexusWorldSystemsForSkills(value) {
  if (value.schemaVersion === NEXUS_WORLD_SYSTEMS_SCHEMA_VERSION) return value;
  if (value.schemaVersion === NEXUS_WORLD_SYSTEMS_PREVIOUS_SCHEMA_VERSION) {
    return { ...value, schemaVersion: NEXUS_WORLD_SYSTEMS_SCHEMA_VERSION, skillProgress: structuredClone(DEFAULT_NEXUS_SKILL_PROGRESS) };
  }
  const legacy = value.activityProgress;
  let activityProgress = null;
  let worldLifeProgress = null;
  let legacyActivityProgress = null;
  if (legacy) {
    if (isWorldLifeProgressOrNull(legacy)) worldLifeProgress = legacy;
    else if (legacy.missions.every((mission) => mission.id.startsWith("daily-" + legacy.townDate + "-"))) activityProgress = legacy;
    else legacyActivityProgress = legacy;
  }
  return {
    schemaVersion: NEXUS_WORLD_SYSTEMS_SCHEMA_VERSION,
    activityProgress,
    worldLifeProgress,
    legacyActivityProgress,
    worldseedGarden: value.worldseedGarden,
    worldseedJournal: value.worldseedJournal,
    creatorStudio: value.creatorStudio,
    museumGalleryLayouts: value.museumGalleryLayouts,
    skillProgress: structuredClone(DEFAULT_NEXUS_SKILL_PROGRESS)
  };
}

function getNexusSkillAward(action, townNow, previousPlantedDay) {
  const day = cityDayKey(townNow);
  if (action.action === "city-gather" && typeof action.buildingId === "string" && typeof action.interactionId === "string") {
    return { skillId: "foraging", xp: 20, actionId: "foraging:gather:" + day + ":" + action.buildingId + ":" + action.interactionId };
  }
  if (action.action === "city-crop" && action.buildingId === CITY_PLANTER.buildingId &&
      action.interactionId === CITY_PLANTER.interactionId && ["plant", "water", "harvest"].includes(action.step)) {
    const eventDate = action.step === "harvest" && isCanonicalFarmDay(previousPlantedDay) ? previousPlantedDay : day;
    return {
      skillId: "gardening",
      xp: action.step === "plant" ? 5 : action.step === "water" ? 8 : 35,
      actionId: "gardening:" + action.step + ":" + eventDate + ":" + action.buildingId + ":" + action.interactionId
    };
  }
  if (action.action === "city-order" && typeof action.orderId === "string") {
    return { skillId: "crafting", xp: 30, actionId: "crafting:order:" + day + ":" + action.orderId };
  }
  if (action.action === "build-house" && typeof action.plotId === "string") {
    return { skillId: "crafting", xp: 60, actionId: "crafting:house:" + action.plotId };
  }
  if (action.action === "city-craft" &&
      action.buildingId === CITY_CRAFT_STATION.buildingId &&
      action.interactionId === CITY_CRAFT_STATION.interactionId &&
      typeof action.recipeId === "string" &&
      Object.prototype.hasOwnProperty.call(CITY_CRAFT_RECIPES, action.recipeId)) {
    const recipe = CITY_CRAFT_RECIPES[action.recipeId];
    return {
      skillId: "crafting",
      xp: recipe.xp,
      actionId: "crafting:recipe:" + day + ":" + action.recipeId
    };
  }
  if (action.action === "city-festival" && typeof action.festivalId === "string" &&
      typeof action.buildingId === "string" && typeof action.interactionId === "string") {
    const festival = CITY_FESTIVALS[action.festivalId];
    const station = festival?.stations?.find((entry) =>
      entry.buildingId === action.buildingId && entry.interactionId === action.interactionId
    );
    if (!station) return null;
    // Preserve the legacy award marker for each original station while giving
    // newly added stations their own bounded, once-per-day community XP marker.
    const stationSuffix = station.legacyClaim ? "" : ":" + action.buildingId + ":" + action.interactionId;
    return {
      skillId: "community",
      xp: 35,
      actionId: "community:festival:" + day + ":" + action.festivalId + stationSuffix
    };
  }
  return null;
}

function recordNexusSkillAward(worldSystems, award) {
  const upgraded = upgradeNexusWorldSystemsForSkills(worldSystems);
  const current = upgraded.skillProgress;
  if (current.awardedActionIds.includes(award.actionId)) return upgraded;
  const xp = { ...current.xp };
  xp[award.skillId] = Math.min(NEXUS_SKILL_MAX_XP, xp[award.skillId] + award.xp);
  return {
    ...upgraded,
    skillProgress: {
      schemaVersion: 1,
      xp,
      awardedActionIds: [...current.awardedActionIds, award.actionId].slice(-NEXUS_SKILL_ACTION_LEDGER_LIMIT)
    }
  };
}

function cityInventorySlots(items) {
  return Object.values(items).reduce((total, amount) =>
    total + Math.ceil(amount / MAX_PLAYER_SAVE_STACK), 0);
}

function addCityInventoryItem(items, itemId, amount) {
  if (!INVENTORY_ITEM_IDS.has(itemId) || !Number.isInteger(amount) || amount < 1) return false;
  const current = items[itemId] ?? 0;
  const quantity = current + amount;
  if (!Number.isSafeInteger(quantity) || quantity > MAX_PLAYER_SAVE_INVENTORY_SLOTS * MAX_PLAYER_SAVE_STACK) return false;
  const next = { ...items, [itemId]: quantity };
  if (cityInventorySlots(next) > MAX_PLAYER_SAVE_INVENTORY_SLOTS) return false;
  items[itemId] = quantity;
  return true;
}

function getRetainedNexusDailyLedgerMarkers(inventory, now) {
  const cutoff = new Date(Date.parse(cityDayKey(now) + "T00:00:00.000Z") - 30 * 86_400_000)
    .toISOString().slice(0, 10);
  const recent = inventory.harvestedNodes.filter((item) => {
    const match = item.match(/^nexus-(?:daily-(?:action|reward)|social-hangout):(\d{4}-\d{2}-\d{2}):/);
    return match && match[1] >= cutoff;
  });
  // One-time reward and rapport markers outrank progress details.
  const rewards = [...new Set(recent.filter((item) =>
    item.startsWith("nexus-daily-reward:") || item.startsWith("nexus-social-hangout:")))]
    .slice(-MAX_PLAYER_SAVE_HARVESTS);
  const actionCapacity = Math.max(0, MAX_PLAYER_SAVE_HARVESTS - rewards.length);
  const actions = [...new Set(recent.filter((item) => item.startsWith("nexus-daily-action:")))];
  return [...(actionCapacity > 0 ? actions.slice(-actionCapacity) : []), ...rewards];
}

function appendNexusDailyLedgerMarker(inventory, marker, now) {
  const protectedMarkers = getRetainedNexusDailyLedgerMarkers(inventory, now);
  const retainedMarkers = [...new Set([...protectedMarkers, marker])].slice(-MAX_PLAYER_SAVE_HARVESTS);
  const markerSet = new Set(retainedMarkers);
  const ordinary = inventory.harvestedNodes.filter((item) =>
    !item.startsWith("nexus-daily-action:") &&
    !item.startsWith("nexus-daily-reward:") &&
    !item.startsWith("nexus-social-hangout:") &&
    item !== marker
  );
  const ordinaryCapacity = Math.max(0, MAX_PLAYER_SAVE_HARVESTS - retainedMarkers.length);
  inventory.harvestedNodes = [
    ...(ordinaryCapacity > 0 ? ordinary.slice(-ordinaryCapacity) : []),
    ...retainedMarkers
  ];
  return markerSet.has(marker);
}

function getNexusDailyActionDefinition(progressKind, activityId) {
  if (progressKind === "daily-board") {
    const definition = DAILY_BOARD_ACTIVITY_GOALS[activityId];
    return definition ? { activityId, ...definition } : null;
  }
  if (progressKind === "world-life") {
    const missionId = WORLD_LIFE_REWARD_BY_ACTIVITY[activityId];
    const definition = missionId && WORLD_LIFE_MISSION_DEFINITIONS.get(missionId);
    return definition ? { activityId, goal: definition.goal, distinctTargets: Boolean(definition.distinctTargets), missionId } : null;
  }
  return null;
}

function isValidNexusDailyActionTarget(activityId, targetId) {
  if (typeof targetId !== "string" || !isStableWorldSystemId(targetId) || targetId.length > 96) return false;
  if (activityId === "greet-resident") return /^npc_[a-z0-9_-]{2,64}$/i.test(targetId);
  if (activityId === "visit-districts") return NEXUS_CITY_DISTRICT_IDS.has(targetId);
  if (activityId === "visit-homes") return targetId.startsWith("city-building-") ||
    targetId.startsWith("meadow-townhouse-row-") || targetId.startsWith("riverside-inn-row-") ||
    targetId.startsWith("forest-cabin-row-") ||
    /^estate-house-(cottage|townhouse|observatory|forest-cabin|garden-house)-lot-(northwest|northeast|southwest|southeast)$/.test(targetId);
  if (activityId === "browse-shops") return targetId.startsWith("city-building-") ||
    targetId.startsWith("market-shopfront-row-") || targetId.startsWith("market-workshop-row-") ||
    targetId.startsWith("atrium-arcade-");
  if (activityId === "hidden-object-hunt") return targetId.length <= 128;
  return false;
}

/** Record one bounded activity action in the protected server-side inventory ledger. */
export function addNexusDailyActivityAction(
  document,
  progressKind,
  activityId,
  actionId,
  targetId,
  expectedTownDate,
  now = new Date()
) {
  const validated = validatePlayerSaveDocument(document);
  if (!validated.ok || document.schemaVersion !== 8) {
    return { ok: false, status: 409, code: "PLAYER_SAVE_UPGRADE_REQUIRED", message: "Upgrade your Player Save to v8 before recording daily activities." };
  }
  const definition = getNexusDailyActionDefinition(progressKind, activityId);
  // Discovery progress is awarded only by the server-owned city-gather transaction below.
  // A browser event or direct daily-activity API call cannot mint this protected marker.
  if (progressKind === "world-life" && activityId === "hidden-object-hunt") {
    return {
      ok: false, status: 403, code: "SERVER_VERIFIED_ACTION_REQUIRED",
      message: "Collect from a valid town gathering spot to record a discovery."
    };
  }
  if (!definition || typeof actionId !== "string" || !isStableWorldSystemId(actionId) ||
      actionId.length > 80 ||
      (definition.distinctTargets
        ? !isValidNexusDailyActionTarget(activityId, targetId)
        : targetId !== undefined && targetId !== null)) {
    return { ok: false, status: 400, code: "INVALID_DAILY_ACTIVITY_ACTION", message: "This activity action is not supported." };
  }
  const next = JSON.parse(validated.serialized);
  const clock = migrateWorldClockForServer(next.worldClock);
  if (!clock || clock.schemaVersion !== WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION ||
      clock.paused || clock.serverSyncAt === null) {
    return { ok: false, status: 409, code: "WORLD_CLOCK_SYNC_REQUIRED", message: "Resume and synchronize the town clock before recording daily activity." };
  }
  const syncedClock = advanceServerWorldClock(clock, now);
  const townDate = cityDayKey(new Date(syncedClock.worldTimeMs));
  if (typeof expectedTownDate !== "string" || expectedTownDate !== townDate) {
    return { ok: false, status: 409, code: "TOWN_DATE_CONFLICT", message: "The account town date changed. Refresh the town clock and retry this action." };
  }
  const identity = definition.distinctTargets ? targetId : actionId;
  const prefix = "nexus-daily-action:" + townDate + ":" + progressKind + ":" + activityId + ":";
  const marker = prefix + identity;
  const recorded = next.inventory.harvestedNodes.filter((item) => item.startsWith(prefix));
  if (recorded.includes(marker) || recorded.length >= definition.goal) {
    return {
      ok: true,
      alreadyRecorded: true,
      document: next,
      townDate,
      progress: Math.min(definition.goal, recorded.length),
      goal: definition.goal
    };
  }
  appendNexusDailyLedgerMarker(next.inventory, marker, now);
  next.worldClock = syncedClock;
  next.updatedAt = now.toISOString();
  const normalized = validatePlayerSaveDocument(next);
  if (!normalized.ok) return { ok: false, status: 500, code: "INVALID_PLAYER_SAVE", message: normalized.message };
  const newCount = next.inventory.harvestedNodes.filter((item) => item.startsWith(prefix)).length;
  return {
    ok: true,
    document: JSON.parse(normalized.serialized),
    townDate,
    progress: Math.min(definition.goal, newCount),
    goal: definition.goal
  };
}

export function addNexusDailyRewardClaim(document, progressKind, missionId, now = new Date()) {
  const validated = validatePlayerSaveDocument(document);
  if (!validated.ok || document.schemaVersion !== 8) {
    return { ok: false, status: 409, code: "PLAYER_SAVE_UPGRADE_REQUIRED", message: "Upgrade your Player Save to v8 before claiming daily rewards." };
  }
  const next = JSON.parse(validated.serialized);
  const clock = migrateWorldClockForServer(next.worldClock);
  if (!clock || clock.schemaVersion !== WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION ||
      clock.paused || clock.serverSyncAt === null) {
    return { ok: false, status: 409, code: "WORLD_CLOCK_SYNC_REQUIRED", message: "Resume and synchronize the town clock before claiming a daily reward." };
  }
  const syncedClock = advanceServerWorldClock(clock, now);
  const townDate = cityDayKey(new Date(syncedClock.worldTimeMs));
  const rewards = progressKind === "daily-board" ? NEXUS_DAILY_BOARD_REWARDS
    : progressKind === "world-life" ? NEXUS_WORLD_LIFE_REWARDS : null;
  if (!rewards || typeof missionId !== "string" || missionId.length > 128 ||
      !Object.prototype.hasOwnProperty.call(rewards, progressKind === "daily-board"
        ? missionId.startsWith("daily-" + townDate + "-") ? missionId.slice(("daily-" + townDate + "-").length) : ""
        : missionId)) {
    return { ok: false, status: 400, code: "INVALID_DAILY_REWARD_CLAIM", message: "This daily reward is not available." };
  }

  const rewardKey = progressKind === "daily-board"
    ? missionId.slice(("daily-" + townDate + "-").length)
    : missionId;
  const definition = progressKind === "daily-board"
    ? DAILY_BOARD_ACTIVITY_GOALS[rewardKey]
    : (() => {
        const worldLife = WORLD_LIFE_MISSION_DEFINITIONS.get(rewardKey);
        return worldLife ? { goal: worldLife.goal } : null;
      })();
  const activityId = progressKind === "daily-board"
    ? rewardKey
    : WORLD_LIFE_MISSION_DEFINITIONS.get(rewardKey)?.activityId;
  const actionPrefix = "nexus-daily-action:" + townDate + ":" + progressKind + ":" + activityId + ":";
  const verifiedActions = next.inventory.harvestedNodes.filter((item) => item.startsWith(actionPrefix));
  if (!definition || !activityId || verifiedActions.length < definition.goal) {
    return { ok: false, status: 409, code: "DAILY_MISSION_NOT_COMPLETED", message: "Complete the required verified daily actions before claiming this reward." };
  }

  const marker = "nexus-daily-reward:" + townDate + ":" + progressKind + ":" + rewardKey;
  const previousClaims = next.inventory.harvestedNodes.filter((item) =>
    item.startsWith("nexus-daily-reward:" + townDate + ":" + progressKind + ":"));
  if (next.inventory.harvestedNodes.includes(marker)) {
    return { ok: false, status: 409, code: "DAILY_REWARD_ALREADY_CLAIMED", message: "You have already claimed this daily activity reward." };
  }
  const claimLimit = progressKind === "daily-board" ? MAX_DAILY_BOARD_REWARD_CLAIMS : MAX_WORLD_LIFE_REWARD_CLAIMS;
  if (previousClaims.length >= claimLimit) {
    return { ok: false, status: 409, code: "DAILY_REWARD_LIMIT_REACHED", message: "You have claimed the available rewards for this daily activity set." };
  }

  const reward = rewards[rewardKey];
  const items = { ...next.inventory.items };
  if (!addCityInventoryItem(items, reward.itemId, reward.amount)) {
    return { ok: false, status: 409, code: "INVENTORY_FULL", message: "Make room in your Pocket Inventory before claiming this reward." };
  }
  next.inventory.items = items;
  // Daily action and claim markers share a protected, bounded 30-day ledger.
  appendNexusDailyLedgerMarker(next.inventory, marker, now);
  next.worldClock = syncedClock;
  next.updatedAt = now.toISOString();
  const nextValidation = validatePlayerSaveDocument(next);
  if (!nextValidation.ok) return { ok: false, status: 500, code: "INVALID_PLAYER_SAVE", message: nextValidation.message };
  return {
    ok: true,
    document: JSON.parse(nextValidation.serialized),
    townDate,
    reward: { ...reward },
    message: "Daily activity reward claimed."
  };
}

function removeCityInventoryItem(items, itemId, amount) {
  if (!INVENTORY_ITEM_IDS.has(itemId) || !Number.isInteger(amount) || amount < 1 ||
      (items[itemId] ?? 0) < amount) return false;
  const remaining = items[itemId] - amount;
  if (remaining === 0) delete items[itemId];
  else items[itemId] = remaining;
  return true;
}

function appendCityDailyKey(inventory, key) {
  if (key.startsWith("nexus-daily-action:") || key.startsWith("nexus-daily-reward:") || key.startsWith("nexus-social-hangout:")) {
    appendNexusDailyLedgerMarker(inventory, key, new Date());
    return;
  }
  const protectedMarkers = getRetainedNexusDailyLedgerMarkers(inventory, new Date())
    .slice(-(MAX_PLAYER_SAVE_HARVESTS - 1));
  const ordinary = inventory.harvestedNodes.filter((item) =>
    !item.startsWith("nexus-daily-action:") &&
    !item.startsWith("nexus-daily-reward:") &&
    !item.startsWith("nexus-social-hangout:") && item !== key);
  const capacity = Math.max(0, MAX_PLAYER_SAVE_HARVESTS - protectedMarkers.length - 1);
  inventory.harvestedNodes = [
    ...(capacity > 0 ? ordinary.slice(-capacity) : []),
    ...protectedMarkers,
    key
  ];
}

/** Mutates the server-loaded draft farm/inventory only after a valid step. */
function applyCityPlanterStep(farm, inventory, step, now) {
  const planter = farm.planters[CITY_GARDEN_PLANTER_ID];
  const planted = Boolean(planter);
  const ready = planted && planter.wateredDays.length >= CITY_PLANTER.waterDays;
  const today = cityDayKey(now);
  const items = { ...inventory.items };

  if (step === "plant") {
    if (planted) return estateFailure("CITY_PLANTER_OCCUPIED", "Something is already growing in this planter.");
    if (!removeCityInventoryItem(items, "seed", 1)) {
      return estateFailure("NOT_ENOUGH_MATERIALS", "You need one seed to plant.");
    }
    inventory.items = items;
    farm.planters[CITY_GARDEN_PLANTER_ID] = {
      cropId: CITY_GARDEN_CROP_ID,
      plantedDay: today,
      wateredDays: []
    };
    return null;
  }

  if (!planter) return estateFailure("CITY_PLANTER_EMPTY", "Nothing is planted here yet.");
  if (step === "water") {
    if (ready) return estateFailure("CITY_CROP_READY", "The crop is ready to harvest.");
    if (planter.wateredDays.includes(today)) {
      return estateFailure("CITY_CROP_ALREADY_WATERED", "You have already watered this planter today.");
    }
    farm.planters[CITY_GARDEN_PLANTER_ID] = {
      ...planter,
      wateredDays: [...planter.wateredDays, today].sort()
    };
    return null;
  }

  if (!ready) return estateFailure("CITY_CROP_NOT_READY", "This crop is still growing.");
  for (const drop of CITY_PLANTER.harvest) {
    if (!addCityInventoryItem(items, drop.itemId, drop.amount)) {
      return estateFailure("INVENTORY_FULL", "Make room in your bag before harvesting.");
    }
  }
  inventory.items = items;
  delete farm.planters[CITY_GARDEN_PLANTER_ID];
  return null;
}

function estateFailure(code, message, status = 409) {
  return { ok: false, code, message, status };
}

/**
 * Apply a player-owned estate/city transaction to a server-loaded Player Save v5.
 * The browser never supplies balances, farm progress, yields, or resulting inventory.
 */
export function applyPlayerEstateAction(document, action, now = new Date()) {
  const validated = validatePlayerSaveDocument(document);
  if (!validated.ok || (document.schemaVersion !== 5 && document.schemaVersion !== 6 && document.schemaVersion !== 7 && document.schemaVersion !== 8)) {
    return estateFailure("PLAYER_SAVE_UPGRADE_REQUIRED", "Upgrade your Player Save to v5 or later before using online city and estate actions.", 409);
  }
  if (!isPlainObject(action) || typeof action.action !== "string") {
    return estateFailure("INVALID_ESTATE_ACTION", "Choose a valid estate action.", 400);
  }

  const next = JSON.parse(validated.serialized);
  const estate = next.estate;
  const items = next.inventory.items;
  const previousPlantedDay = next.farm?.planters?.[CITY_GARDEN_PLANTER_ID]?.plantedDay ?? null;
  const clockDependentActions = new Set(["city-gather", "city-order", "city-festival", "city-crop", "city-craft"]);
  if (clockDependentActions.has(action.action)) {
    if (!next.worldClock || next.worldClock.schemaVersion !== WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION ||
        next.worldClock.paused || next.worldClock.serverSyncAt === null) {
      return estateFailure("WORLD_CLOCK_SYNC_REQUIRED", "Resume and synchronize the town clock before this activity.", 409);
    }
    next.worldClock = advanceServerWorldClock(next.worldClock, now);
  }
  const townNow = next.schemaVersion === 8 && isValidWorldClockState(next.worldClock)
    ? new Date(next.worldClock.worldTimeMs)
    : now;

  if (action.action === "buy-plot") {
    if (typeof action.plotId !== "string" ||
        !Object.prototype.hasOwnProperty.call(ESTATE_PLOT_PRICES, action.plotId)) {
      return estateFailure("PLOT_NOT_FOUND", "This land plot is not available.", 400);
    }
    if (estate.ownedPlots.includes(action.plotId)) {
      return estateFailure("PLOT_ALREADY_OWNED", "You already own this plot.");
    }
    const price = ESTATE_PLOT_PRICES[action.plotId];
    if (estate.coins < price) {
      return estateFailure("NOT_ENOUGH_COINS", "You need more coins to buy this land.");
    }
    estate.coins -= price;
    estate.ownedPlots.push(action.plotId);
    estate.ownedPlots.sort();
  } else if (action.action === "buy-material") {
    const material = typeof action.materialId === "string" &&
      Object.prototype.hasOwnProperty.call(ESTATE_MATERIALS, action.materialId)
      ? ESTATE_MATERIALS[action.materialId]
      : undefined;
    const packs = action.packs ?? 1;
    if (!material || !Number.isInteger(packs) || packs < 1 || packs > 20) {
      return estateFailure("INVALID_MATERIAL_ORDER", "Choose a valid material and pack quantity.", 400);
    }
    if (typeof action.plotId !== "string" ||
        !Object.prototype.hasOwnProperty.call(ESTATE_PLOT_PRICES, action.plotId) ||
        !estate.ownedPlots.includes(action.plotId)) {
      return estateFailure("LAND_NOT_OWNED", "Buy this land before purchasing building materials.");
    }
    const cost = material.price * packs;
    if (estate.coins < cost) {
      return estateFailure("NOT_ENOUGH_COINS", "You need more coins for these materials.");
    }
    const quantity = (items[action.materialId] ?? 0) + material.pack * packs;
    if (!Number.isInteger(quantity) || quantity > MAX_PLAYER_SAVE_INVENTORY_SLOTS * MAX_PLAYER_SAVE_STACK) {
      return estateFailure("INVENTORY_FULL", "Make room in your bag before buying more materials.");
    }
    const usedSlots = Object.entries({ ...items, [action.materialId]: quantity })
      .reduce((total, [, amount]) => total + Math.ceil(amount / MAX_PLAYER_SAVE_STACK), 0);
    if (usedSlots > MAX_PLAYER_SAVE_INVENTORY_SLOTS) {
      return estateFailure("INVENTORY_FULL", "Make room in your bag before buying more materials.");
    }
    estate.coins -= cost;
    items[action.materialId] = quantity;
  } else if (action.action === "build-house") {
    const { plotId, style } = action;
    if (typeof plotId !== "string" || !Object.prototype.hasOwnProperty.call(ESTATE_PLOT_PRICES, plotId)) {
      return estateFailure("PLOT_NOT_FOUND", "This land plot is not available.", 400);
    }
    if (!ESTATE_HOUSE_STYLES.has(style)) {
      return estateFailure("INVALID_HOUSE_STYLE", "Choose a valid house design.", 400);
    }
    if (!estate.ownedPlots.includes(plotId)) {
      return estateFailure("LAND_NOT_OWNED", "Buy this land before building on it.");
    }
    if (estate.buildings.some((building) => building.plotId === plotId)) {
      return estateFailure("PLOT_ALREADY_BUILT", "This plot already has a house.");
    }
    for (const [itemId, amount] of Object.entries(ESTATE_BUILD_REQUIREMENTS)) {
      if ((items[itemId] ?? 0) < amount) {
        return estateFailure("MISSING_BUILDING_MATERIALS", "Buy 40 wood, 10 leaves, 5 thread and 5 glass beads before building.");
      }
    }
    for (const [itemId, amount] of Object.entries(ESTATE_BUILD_REQUIREMENTS)) {
      const remaining = items[itemId] - amount;
      if (remaining === 0) delete items[itemId];
      else items[itemId] = remaining;
    }
    estate.buildings.push({
      plotId,
      style,
      builtAt: now.toISOString()
    });
  } else if (action.action === "city-gather") {
    const buildingId = action.buildingId;
    const interactionId = action.interactionId;
    const drops = typeof buildingId === "string" && typeof interactionId === "string" &&
      Object.prototype.hasOwnProperty.call(CITY_GATHER_DROPS, buildingId)
      ? CITY_GATHER_DROPS[buildingId][interactionId]
      : undefined;
    if (!drops) {
      return estateFailure("CITY_GATHER_NOT_FOUND", "This gathering spot is not available.", 400);
    }
    const key = cityDailyKey("gather", townNow, buildingId, interactionId);
    if (next.inventory.harvestedNodes.includes(key)) {
      return estateFailure("CITY_GATHER_ALREADY_COLLECTED", "You have already gathered from this spot today.");
    }
    const candidateItems = { ...items };
    for (const drop of drops) {
      if (!addCityInventoryItem(candidateItems, drop.itemId, drop.amount)) {
        return estateFailure("INVENTORY_FULL", "Your bag is full. Make room before gathering here.");
      }
    }
    next.inventory.items = candidateItems;
    appendCityDailyKey(next.inventory, key);

    // This is the only online source for World Life discoveries: a validated,
    // unique gather transaction with server-priced drops and inventory capacity.
    // The protected marker shares the existing Player Save v8 daily ledger.
    const discoveryTownDate = cityDayKey(townNow);
    const discoveryTarget = buildingId + ":" + interactionId;
    const discoveryPrefix = "nexus-daily-action:" + discoveryTownDate + ":world-life:hidden-object-hunt:";
    const discoveryCount = next.inventory.harvestedNodes.filter((item) =>
      item.startsWith(discoveryPrefix)
    ).length;
    const discoveryGoal = WORLD_LIFE_MISSION_DEFINITIONS.get("daily-discoveries")?.goal ?? 3;
    if (discoveryCount < discoveryGoal) {
      appendNexusDailyLedgerMarker(
        next.inventory, discoveryPrefix + discoveryTarget, now
      );
    }
  } else if (action.action === "city-buy-stock") {
    if (action.buildingId !== CITY_MARKET_STATION || action.interactionId !== "counter" ||
        typeof action.materialId !== "string" ||
        !Object.prototype.hasOwnProperty.call(ESTATE_MATERIALS, action.materialId)) {
      return estateFailure("INVALID_CITY_PURCHASE", "Choose a valid market item and pack quantity.", 400);
    }
    const material = ESTATE_MATERIALS[action.materialId];
    const packs = action.packs ?? 1;
    if (!Number.isInteger(packs) || packs < 1 || packs > 20) {
      return estateFailure("INVALID_CITY_PURCHASE", "Choose a valid market item and pack quantity.", 400);
    }
    const cost = material.price * packs;
    if (estate.coins < cost) {
      return estateFailure("NOT_ENOUGH_COINS", "You need more coins for this market order.");
    }
    const candidateItems = { ...items };
    if (!addCityInventoryItem(candidateItems, action.materialId, material.pack * packs)) {
      return estateFailure("INVENTORY_FULL", "Make room in your bag before buying more materials.");
    }
    estate.coins -= cost;
    next.inventory.items = candidateItems;
  } else if (action.action === "city-sell-crafted") {
    if (action.buildingId !== CITY_MARKET_STATION || action.interactionId !== "ledger" ||
        typeof action.itemId !== "string" || !Object.prototype.hasOwnProperty.call(CITY_CRAFT_GOODS, action.itemId)) {
      return estateFailure("INVALID_CRAFTED_SALE", "Choose a valid crafted item at the Market Hall ledger.", 400);
    }
    const good = CITY_CRAFT_GOODS[action.itemId];
    if (estate.coins > CITY_COIN_LIMIT - good.resalePrice) {
      return estateFailure("COIN_LIMIT_REACHED", "Your coin balance is at its limit.");
    }
    const candidateItems = { ...items };
    if (!removeCityInventoryItem(candidateItems, action.itemId, 1)) {
      return estateFailure("NOT_ENOUGH_CRAFTED_GOODS", "You do not have this crafted item.");
    }
    estate.coins += good.resalePrice;
    next.inventory.items = candidateItems;
  } else if (action.action === "city-sell-stock") {
    if (action.buildingId !== CITY_MARKET_STATION || action.interactionId !== "ledger" ||
        typeof action.materialId !== "string" ||
        !Object.prototype.hasOwnProperty.call(ESTATE_MATERIALS, action.materialId)) {
      return estateFailure("INVALID_CITY_SALE", "Choose a valid market item to sell.", 400);
    }
    const material = ESTATE_MATERIALS[action.materialId];
    const proceeds = Math.floor(material.price / 2);
    if (estate.coins > CITY_COIN_LIMIT - proceeds) {
      return estateFailure("COIN_LIMIT_REACHED", "Your coin balance is at its limit.");
    }
    const candidateItems = { ...items };
    if (!removeCityInventoryItem(candidateItems, action.materialId, material.pack)) {
      return estateFailure("NOT_ENOUGH_MATERIALS", "You do not have a full pack to sell.");
    }
    estate.coins += proceeds;
    next.inventory.items = candidateItems;
  } else if (action.action === "city-order") {
    const order = typeof action.orderId === "string" &&
      Object.prototype.hasOwnProperty.call(CITY_ORDERS, action.orderId)
      ? CITY_ORDERS[action.orderId]
      : undefined;
    if (!order || order.buildingId !== action.buildingId || order.interactionId !== action.interactionId) {
      return estateFailure("CITY_ORDER_NOT_FOUND", "This town order is not available here.", 400);
    }
    const key = "nexus-city:order:" + cityDayKey(townNow) + ":" + action.orderId;
    if (next.inventory.harvestedNodes.includes(key)) {
      return estateFailure("CITY_ORDER_ALREADY_COMPLETE", "This order is already complete for today.");
    }
    const candidateItems = { ...items };
    for (const [itemId, amount] of Object.entries(order.requirements)) {
      if (!removeCityInventoryItem(candidateItems, itemId, amount)) {
        return estateFailure("NOT_ENOUGH_MATERIALS", "You do not have all the materials for this order.");
      }
    }
    if (estate.coins > CITY_COIN_LIMIT - order.reward) {
      return estateFailure("COIN_LIMIT_REACHED", "Your coin balance is at its limit.");
    }
    estate.coins += order.reward;
    next.inventory.items = candidateItems;
    appendCityDailyKey(next.inventory, key);
  } else if (action.action === "city-craft") {
    const recipe = typeof action.recipeId === "string" &&
      Object.prototype.hasOwnProperty.call(CITY_CRAFT_RECIPES, action.recipeId)
      ? CITY_CRAFT_RECIPES[action.recipeId]
      : undefined;
    if (action.buildingId !== CITY_CRAFT_STATION.buildingId ||
        action.interactionId !== CITY_CRAFT_STATION.interactionId || !recipe) {
      return estateFailure("CITY_CRAFT_RECIPE_NOT_FOUND", "That recipe is not available at this crafting table.", 400);
    }
    const skillProgress = getNexusSkillProgress(next.worldSystems);
    const craftingLevel = getNexusSkillLevel(skillProgress.xp.crafting);
    if (craftingLevel < recipe.minCraftingLevel) {
      return estateFailure("CRAFTING_LEVEL_REQUIRED",
        "You need Crafting level " + recipe.minCraftingLevel + " to use this recipe.");
    }
    const candidateItems = { ...items };
    for (const [itemId, amount] of Object.entries(recipe.requirements)) {
      if (!removeCityInventoryItem(candidateItems, itemId, amount)) {
        return estateFailure("NOT_ENOUGH_MATERIALS", "You do not have all the materials for this recipe.");
      }
    }
    if (!addCityInventoryItem(candidateItems, recipe.outputItemId, 1)) {
      return estateFailure("INVENTORY_FULL", "Make room in your bag before crafting this item.");
    }
    next.inventory.items = candidateItems;
  } else if (action.action === "city-festival") {
    const festivalId = typeof action.festivalId === "string" &&
      Object.prototype.hasOwnProperty.call(CITY_FESTIVALS, action.festivalId)
      ? action.festivalId
      : undefined;
    const festival = festivalId ? CITY_FESTIVALS[festivalId] : undefined;
    const station = festival?.stations?.find((entry) =>
      entry.buildingId === action.buildingId && entry.interactionId === action.interactionId
    );
    if (!festival || !station) {
      return estateFailure("CITY_FESTIVAL_NOT_FOUND", "This seasonal festival service is not available here.", 400);
    }
    const cityTime = new Date(townNow.getTime() + CITY_UTC_OFFSET_MINUTES * 60_000);
    const month = cityTime.getUTCMonth() + 1;
    const day = cityTime.getUTCDate();
    const hour = cityTime.getUTCHours() + cityTime.getUTCMinutes() / 60;
    if (month !== festival.month || day !== festival.day ||
        hour < station.startHour || hour >= station.endHour) {
      return estateFailure("CITY_FESTIVAL_CLOSED", "This festival activity is not open right now.");
    }
    const dayKey = cityDayKey(townNow);
    const key = "nexus-city:festival:" + dayKey + ":" + festivalId + ":" +
      action.buildingId + ":" + action.interactionId;
    const legacyKey = "nexus-city:festival:" + dayKey + ":" + festivalId;
    // Old Player Save v8 documents may contain the original festival-wide
    // marker. Treat it as a claim for the original station only; the two
    // additional stations remain separately claimable on that town day.
    if (next.inventory.harvestedNodes.includes(key) ||
        (station.legacyClaim && next.inventory.harvestedNodes.includes(legacyKey))) {
      return estateFailure("CITY_FESTIVAL_ALREADY_CLAIMED", "Today’s festival gift has already been claimed.");
    }
    const candidateItems = { ...items };
    for (const drop of station.drops) {
      if (!addCityInventoryItem(candidateItems, drop.itemId, drop.amount)) {
        return estateFailure("INVENTORY_FULL", "Make room in your bag before claiming the festival gift.");
      }
    }
    next.inventory.items = candidateItems;
    appendCityDailyKey(next.inventory, key);
  } else if (action.action === "city-crop") {
    if (action.buildingId !== CITY_PLANTER.buildingId || action.interactionId !== CITY_PLANTER.interactionId ||
        !["plant", "water", "harvest"].includes(action.step)) {
      return estateFailure("CITY_PLANTER_NOT_FOUND", "This planter is not available.", 400);
    }
    const failure = applyCityPlanterStep(next.farm, next.inventory, action.step, townNow);
    if (failure) return failure;
  } else {
    return estateFailure("INVALID_ESTATE_ACTION", "Choose a valid estate action.", 400);
  }

  const skillAward = getNexusSkillAward(action, townNow, previousPlantedDay);
  // Skill progression lives in Player Save v8+. Older supported economy saves
  // remain transaction-compatible but are not silently upgraded by this action.
  if (skillAward && next.schemaVersion === 8 && next.worldSystems) {
    next.worldSystems = recordNexusSkillAward(next.worldSystems, skillAward);
  }
  next.updatedAt = now.toISOString();
  const nextValidation = validatePlayerSaveDocument(next);
  if (!nextValidation.ok) {
    return estateFailure("INVALID_PLAYER_SAVE", "The estate transaction produced an invalid Player Save.", 500);
  }
  return {
    ok: true,
    document: JSON.parse(nextValidation.serialized),
    message: ({
      "buy-plot": "Land purchased. This plot is now yours.",
      "buy-material": "Materials purchased and added to your bag.",
      "build-house": "Your house is built. Welcome home!",
      "city-gather": "Gathering complete. Your materials are in your Pocket Inventory.",
      "city-buy-stock": "Market purchase complete. Your materials are in your Pocket Inventory.",
      "city-sell-stock": "Market sale complete. Coins were added to your wallet.",
      "city-order": "Town order fulfilled. Your reward was added to your wallet.",
      "city-craft": "Craft complete. Your item is in your Pocket Inventory.",
      "city-sell-crafted": "Crafted item sold. Coins were added to your wallet.",
      "city-festival": "Festival gift collected. Enjoy the town celebration.",
      "city-crop": ({
        plant: "Seed planted. Water it on two town days.",
        water: "Planter watered.",
        harvest: "Harvest complete. The planter is free again."
      })[action.step]
    })[action.action]
  };
}

function reconcilePlayerRelationshipBonds(document) {
  if (document?.schemaVersion !== 8 || !isPlainObject(document.friendAdventure) ||
      !isPlainObject(document.friendAdventure.friendship) || !isPlainObject(document.npcChat) ||
      !isPlainObject(document.npcChat.conversations)) return document;
  const friendship = { ...document.friendAdventure.friendship };
  const conversations = { ...document.npcChat.conversations };
  const residentIds = new Set([
    ...Object.keys(friendship),
    ...Object.keys(conversations).filter((id) => SOCIAL_RESIDENT_IDS.includes(id))
  ]);
  for (const residentId of residentIds) {
    const memory = conversations[residentId];
    const savedFriendship = friendship[residentId];
    const savedRapport = isPlainObject(memory) ? memory.rapport : undefined;
    const friendBond = Number.isSafeInteger(savedFriendship) && savedFriendship >= 0 && savedFriendship <= 20 ? savedFriendship : 0;
    const chatBond = Number.isSafeInteger(savedRapport) && savedRapport >= 0 && savedRapport <= 20 ? savedRapport : 0;
    const canonicalBond = Math.max(friendBond, chatBond);
    if (Object.prototype.hasOwnProperty.call(friendship, residentId) || canonicalBond > 0) friendship[residentId] = canonicalBond;
    if (isPlainObject(memory) && memory.rapport !== canonicalBond) conversations[residentId] = { ...memory, rapport: canonicalBond };
  }
  return { ...document, friendAdventure: { ...document.friendAdventure, friendship }, npcChat: { ...document.npcChat, conversations } };
}

function preserveServerManagedSocialProgress(currentDocument, nextDocument) {
  if (currentDocument?.schemaVersion !== 8 || nextDocument?.schemaVersion !== 8 ||
      !isValidFriendAdventureV4(currentDocument.friendAdventure) ||
      !isValidFriendAdventureV4(nextDocument.friendAdventure)) return nextDocument;

  const currentSocial = currentDocument.friendAdventure;
  const next = structuredClone(nextDocument);
  next.friendAdventure = {
    ...next.friendAdventure,
    seeds: currentSocial.seeds,
    activeQuest: currentSocial.activeQuest,
    completedQuestIds: [...currentSocial.completedQuestIds],
    friendship: { ...currentSocial.friendship },
    repliesUsed: structuredClone(currentSocial.repliesUsed),
    giftsGiven: currentSocial.giftsGiven,
    dailyInteractions: structuredClone(currentSocial.dailyInteractions)
  };

  const residentIds = new Set([
    ...Object.keys(currentSocial.friendship),
    ...Object.keys(currentDocument.npcChat?.conversations ?? {}),
    ...Object.keys(next.npcChat?.conversations ?? {})
  ]);
  for (const residentId of residentIds) {
    const currentBond = currentSocial.friendship[residentId] ?? 0;
    const currentRapport = currentDocument.npcChat?.conversations?.[residentId]?.rapport ?? 0;
    const canonicalBond = Math.min(20, Math.max(currentBond, currentRapport));
    if (Object.prototype.hasOwnProperty.call(next.friendAdventure.friendship, residentId) || canonicalBond > 0) {
      next.friendAdventure.friendship[residentId] = canonicalBond;
    }
    const conversation = next.npcChat?.conversations?.[residentId];
    if (conversation) conversation.rapport = canonicalBond;
  }
  return next;
}

function getNexusResidentDisplayName(residentId) {
  return residentId.replace(/^npc_/, "").split(/[_-]+/)
    .map((part) => part ? part[0].toUpperCase() + part.slice(1) : "")
    .join(" ");
}

function createNexusResidentHangoutMemory(partnerId, kind, language, townDate) {
  const names = {
    picnic: { en: "a picnic", vi: "buổi picnic", ja: "ピクニック", "zh-CN": "野餐", hi: "पिकनिक", ko: "피크닉" },
    stargazing: { en: "stargazing", vi: "buổi ngắm sao", ja: "星空観察", "zh-CN": "观星", hi: "तारों को देखना", ko: "별 관측" },
    photo: { en: "a photo walk", vi: "chuyến dạo chụp ảnh", ja: "写真散歩", "zh-CN": "摄影漫步", hi: "फ़ोटो सैर", ko: "사진 산책" },
    stroll: { en: "a neighbourhood stroll", vi: "buổi dạo phố", ja: "街歩き", "zh-CN": "街区散步", hi: "पड़ोस की सैर", ko: "동네 산책" },
    "tea-date": { en: "a tea circle", vi: "buổi trà", ja: "お茶会", "zh-CN": "茶会", hi: "चाय बैठक", ko: "차 모임" },
    dance: { en: "a group dance", vi: "buổi nhảy nhóm", ja: "グループダンス", "zh-CN": "集体舞会", hi: "समूह नृत्य", ko: "단체 춤" }
  };
  const activity = names[kind][language];
  const partnerName = getNexusResidentDisplayName(partnerId);
  const summaries = {
    en: "Shared " + activity + " with " + partnerName + ".",
    vi: "Đã cùng " + partnerName + " tham gia " + activity + ".",
    ja: partnerName + "と" + activity + "を楽しみました。",
    "zh-CN": "和" + partnerName + "一起参加了" + activity + "。",
    hi: partnerName + " के साथ " + activity + " किया।",
    ko: partnerName + "와(과) " + activity + "을(를) 함께했어요."
  };
  return { townDate, partnerId, partnerName, summary: summaries[language] };
}

function applyPlayerSocialAction(document, action, now = new Date()) {
  const validated = validatePlayerSaveDocument(document);
  if (!validated.ok || document.schemaVersion !== 8) {
    return { ok: false, status: 409, code: "PLAYER_SAVE_UPGRADE_REQUIRED", message: "Upgrade your Player Save to v8 before online resident interactions." };
  }
  if (!isValidPlayerSocialAction(action)) {
    return { ok: false, status: 400, code: "INVALID_SOCIAL_ACTION", message: "Choose a valid resident interaction." };
  }

  const next = JSON.parse(validated.serialized);
  const clock = migrateWorldClockForServer(next.worldClock);
  if (!clock || clock.schemaVersion !== WORLD_CLOCK_SERVER_SYNC_SCHEMA_VERSION ||
      clock.paused || clock.serverSyncAt === null) {
    return { ok: false, status: 409, code: "WORLD_CLOCK_SYNC_REQUIRED", message: "Resume and synchronize the town clock before visiting residents online." };
  }
  const socialNow = advanceServerWorldClock(clock, now);
  const townDate = cityDayKey(new Date(socialNow.worldTimeMs));
  next.worldClock = socialNow;
  const state = next.friendAdventure;
  const currentDaily = state.dailyInteractions.townDate === townDate
    ? state.dailyInteractions
    : { townDate, repliesUsed: {}, giftedFriendIds: [] };
  const friendship = { ...state.friendship };
  const existingConversation = next.npcChat.conversations[action.residentId];
  const priorCanonicalBond = Math.min(20, Math.max(
    friendship[action.residentId] ?? 0,
    existingConversation?.rapport ?? 0
  ));
  if (Object.prototype.hasOwnProperty.call(friendship, action.residentId) || priorCanonicalBond > 0) {
    friendship[action.residentId] = priorCanonicalBond;
  }
  const dailyReplies = { ...currentDaily.repliesUsed };
  let seeds = state.seeds;
  let giftsGiven = state.giftsGiven;
  let message = "Resident interaction saved.";
  let bondGain = 0;

  if (action.type === "group-hangout" || action.type === "hangout") {
    const copy = SOCIAL_HANGOUT_COPY[action.language];
    const label = copy.labels[action.kind];
    const residentIds = action.type === "group-hangout" ? action.residentIds : [action.residentId];
    const conversations = { ...next.npcChat.conversations };
    for (const residentId of residentIds) {
      const conversation = conversations[residentId] ?? {
        messageCount: 0,
        rapport: 0,
        lastIntent: null,
        recentIntents: [],
        playerLikes: [],
        recentMessages: [],
        sharedMoments: []
      };
      const marker = "nexus-social-hangout:" + townDate + ":" + action.kind + ":" + residentId;
      const repeated = next.inventory.harvestedNodes.includes(marker);
      const previousBond = Math.min(20, Math.max(
        friendship[residentId] ?? 0,
        conversation.rapport ?? 0
      ));
      if (repeated) {
        friendship[residentId] = previousBond;
        continue;
      }
      appendNexusDailyLedgerMarker(next.inventory, marker, now);
      const rapport = Math.min(20, previousBond + 2);
      bondGain = Math.max(bondGain, 2);
      const hangouts = conversation.dailyHangouts?.townDate === townDate
        ? conversation.dailyHangouts
        : { townDate, kinds: [] };
      const kinds = hangouts.kinds.includes(action.kind)
        ? hangouts.kinds
        : [...hangouts.kinds, action.kind].slice(-6);
      const partnerIds = residentIds.filter((partnerId) => partnerId !== residentId);
      const newResidentMemories = partnerIds.map((partnerId) =>
        createNexusResidentHangoutMemory(partnerId, action.kind, action.language, townDate)
      );
      const residentMemories = [
        ...(conversation.residentMemories ?? []).filter((memory) =>
          !newResidentMemories.some((nextMemory) =>
            nextMemory.townDate === memory.townDate && nextMemory.partnerId === memory.partnerId
          )),
        ...newResidentMemories
      ].slice(-6);
      conversations[residentId] = {
        ...conversation,
        messageCount: Math.min(100000, conversation.messageCount + 1),
        rapport,
        dailyHangouts: { townDate, kinds },
        sharedMoments: [...new Set([...(conversation.sharedMoments ?? []), action.kind])].slice(-12),
        residentMemories,
        recentMessages: [
          ...conversation.recentMessages.slice(-10),
          { role: "player", text: copy.player(label) },
          { role: "npc", text: copy.npc(label) }
        ].slice(-12)
      };
      friendship[residentId] = rapport;
    }
    next.friendAdventure = { ...state, friendship, dailyInteractions: currentDaily };
    next.npcChat = { ...next.npcChat, conversations };
    message = action.type === "group-hangout" ? copy.summary : "Resident hangout memory saved.";
  } else if (action.type === "gift") {
    const gift = typeof action.giftId === "string"
      ? SOCIAL_GIFTS.find((item) => item.id === action.giftId)
      : undefined;
    if (!gift || Object.keys(action).some((key) => !["type", "residentId", "giftId"].includes(key))) {
      return { ok: false, status: 400, code: "INVALID_FRIEND_GIFT", message: "Choose a valid friend and gift." };
    }
    if (currentDaily.giftedFriendIds.includes(action.residentId)) {
      return { ok: false, status: 409, code: "FRIEND_GIFT_ALREADY_GIVEN", message: "You have already given this resident a gift today." };
    }
    if (seeds < gift.cost) {
      return { ok: false, status: 409, code: "NOT_ENOUGH_STAR_SEEDS", message: "You need 2 Star Seeds to give this gift." };
    }
    const residentIndex = SOCIAL_RESIDENT_IDS.indexOf(action.residentId);
    const favoriteGift = SOCIAL_GIFTS[residentIndex % SOCIAL_GIFTS.length];
    const dislikedGift = SOCIAL_GIFTS[(residentIndex + 4) % SOCIAL_GIFTS.length];
    bondGain = gift.id === favoriteGift.id ? 2 : gift.id === dislikedGift.id ? 0 : 1;
    const nextBond = Math.min(20, priorCanonicalBond + bondGain);
    if (Object.prototype.hasOwnProperty.call(friendship, action.residentId) || nextBond > 0) {
      friendship[action.residentId] = nextBond;
    }
    seeds -= gift.cost;
    giftsGiven = Math.min(10_000, giftsGiven + 1);
    message = bondGain === 0
      ? "Gift given. This resident appreciates the thought."
      : bondGain === 2 ? "Gift given. This was one of their favorite gifts!"
        : "Gift given. This resident liked the gift.";
    next.friendAdventure = {
      ...state, seeds, giftsGiven, friendship,
      dailyInteractions: { ...currentDaily, giftedFriendIds: [...currentDaily.giftedFriendIds, action.residentId] }
    };
  } else {
    const reply = typeof action.replyId === "string" ? action.replyId : "";
    if (!FRIEND_ADVENTURE_REPLY_IDS.has(reply) ||
        Object.keys(action).some((key) => !["type", "residentId", "replyId"].includes(key))) {
      return { ok: false, status: 400, code: "INVALID_FRIEND_REPLY", message: "Choose a valid reply." };
    }
    const usedToday = currentDaily.repliesUsed[action.residentId] ?? [];
    if (usedToday.includes(reply)) {
      return { ok: false, status: 409, code: "FRIEND_REPLY_ALREADY_USED", message: "You have already shared that kind of reply today." };
    }
    bondGain = 1;
    const nextBond = Math.min(20, (friendship[action.residentId] ?? 0) + bondGain);
    if (Object.prototype.hasOwnProperty.call(friendship, action.residentId) || nextBond > 0) {
      friendship[action.residentId] = nextBond;
    }
    const lifetime = { ...state.repliesUsed };
    const lifetimeReplies = lifetime[action.residentId] ?? [];
    if (!lifetimeReplies.includes(reply)) lifetime[action.residentId] = [...lifetimeReplies, reply];
    dailyReplies[action.residentId] = [...usedToday, reply];
    next.friendAdventure = {
      ...state,
      friendship,
      repliesUsed: lifetime,
      dailyInteractions: { ...currentDaily, repliesUsed: dailyReplies }
    };
    message = SOCIAL_REPLY_COPY[reply];
  }

  // Friend Adventure is canonical; NPC Chat's rapport is a compatibility projection.
  const conversation = next.npcChat.conversations[action.residentId];
  const canonicalBond = next.friendAdventure.friendship[action.residentId] ?? 0;
  if (conversation) {
    next.npcChat = {
      ...next.npcChat,
      conversations: {
        ...next.npcChat.conversations,
        [action.residentId]: { ...conversation, rapport: canonicalBond }
      }
    };
  }
  next.updatedAt = now.toISOString();
  const nextValidation = validatePlayerSaveDocument(next);
  if (!nextValidation.ok) return { ok: false, status: 500, code: "INVALID_PLAYER_SAVE", message: nextValidation.message };
  return {
    ok: true,
    document: JSON.parse(nextValidation.serialized),
    message,
    townDate,
    bondGain
  };
}

function isValidPlayerSocialAction(action) {
  if (!isPlainObject(action)) return false;
  if (action.type === "group-hangout") {
    return exactKeys(action, ["type", "residentIds", "kind", "language"]) &&
      Array.isArray(action.residentIds) &&
      action.residentIds.length >= 2 && action.residentIds.length <= 5 &&
      action.residentIds.every((id) => typeof id === "string" && SOCIAL_RESIDENT_IDS.includes(id)) &&
      new Set(action.residentIds).size === action.residentIds.length &&
      SOCIAL_HANGOUT_KINDS.has(action.kind) &&
      SOCIAL_HANGOUT_LANGUAGES.has(action.language);
  }
  if (action.type === "hangout") {
    return exactKeys(action, ["type", "residentId", "kind", "language"]) &&
      typeof action.residentId === "string" && SOCIAL_RESIDENT_IDS.includes(action.residentId) &&
      SOCIAL_HANGOUT_KINDS.has(action.kind) &&
      SOCIAL_HANGOUT_LANGUAGES.has(action.language);
  }
  if (!SOCIAL_RESIDENT_IDS.includes(action.residentId)) return false;
  if (action.type === "gift") {
    return exactKeys(action, ["type", "residentId", "giftId"]) &&
      SOCIAL_GIFTS.some((gift) => gift.id === action.giftId);
  }
  if (action.type === "reply") {
    return exactKeys(action, ["type", "residentId", "replyId"]) &&
      FRIEND_ADVENTURE_REPLY_IDS.has(action.replyId);
  }
  return false;
}

function isValidFriendQuestTarget(quest, friendId, targetId) {
  if (quest.target === "walk") return targetId === undefined || targetId === null;
  if (typeof targetId !== "string" || targetId.length < 3 || targetId.length > 160) return false;
  if (quest.target === "friend" || quest.target === "hangout") {
    return SOCIAL_RESIDENT_IDS.includes(targetId) && targetId !== friendId;
  }
  const match = targetId.match(/^astrix-multiverse-lobby:([a-z0-9][a-z0-9:_-]{1,139})$/i);
  if (!match) return false;
  const objectId = match[1];
  if (quest.target === "tree") return /tree/i.test(objectId);
  if (quest.target === "flower") return /(flower|clover|blossom|petal)/i.test(objectId);
  if (quest.target === "house") {
    return /^(city-building-|estate-house-|meadow-townhouse-row-|market-shopfront-row-|market-workshop-row-|riverside-inn-row-|forest-cabin-row-|atrium-arcade-)/i.test(objectId);
  }
  return false;
}

/**
 * Friend quests are a separate versioned transaction. Generic Player Save
 * PUTs cannot change the quest, completed IDs, seeds or bond.
 */
export function applyPlayerFriendQuestAction(document, operation, friendId, actionId, action, targetId, now = new Date()) {
  const validated = validatePlayerSaveDocument(document);
  if (!validated.ok || document.schemaVersion !== 8) {
    return { ok: false, status: 409, code: "PLAYER_SAVE_UPGRADE_REQUIRED", message: "Upgrade your Player Save to v8 before using Friend Adventure quests." };
  }
  const definition = FRIEND_QUEST_DEFINITIONS[friendId];
  if (!definition) {
    return { ok: false, status: 400, code: "INVALID_FRIEND_QUEST_GIVER", message: "This resident does not offer a Friend Adventure request." };
  }
  const next = JSON.parse(validated.serialized);
  const adventure = next.friendAdventure;
  if (!adventure || !Number.isSafeInteger(adventure.seeds) ||
      !Array.isArray(adventure.completedQuestIds) || !Number.isSafeInteger(adventure.giftsGiven) || adventure.giftsGiven < 0 ||
      !isPlainObject(adventure.repliesUsed) || !isPlainObject(adventure.friendship) ||
      !isPlainObject(adventure.dailyInteractions)) {
    return { ok: false, status: 409, code: "FRIEND_ADVENTURE_UPGRADE_REQUIRED", message: "Update your Friend Adventure save before starting this request." };
  }
  let message = "";
  let rewardSeeds = 0;
  let bondGain = 0;
  let alreadyApplied = false;

  if (operation === "start") {
    if (actionId !== undefined || action !== undefined || targetId !== undefined) {
      return { ok: false, status: 400, code: "INVALID_FRIEND_QUEST_REQUEST", message: "Starting a request does not accept progress fields." };
    }
    if (adventure.completedQuestIds.includes(definition.questId)) {
      return { ok: false, status: 409, code: "FRIEND_QUEST_ALREADY_COMPLETED", message: "You have already completed this resident's request." };
    }
    if (adventure.activeQuest?.questId === definition.questId && adventure.activeQuest?.friendId === friendId) {
      alreadyApplied = true;
      message = "This resident request is already active.";
      return {
        ok: true, alreadyApplied: true, document: next, message,
        progress: adventure.activeQuest.progress, goal: definition.goal,
        rewardSeeds: 0, bondGain: 0
      };
    }
    if (adventure.activeQuest !== null) {
      return { ok: false, status: 409, code: "FRIEND_QUEST_ALREADY_ACTIVE", message: "Finish or abandon your current request before starting another." };
    }
    adventure.activeQuest = {
      questId: definition.questId,
      friendId,
      progress: 0,
      visitedTargetIds: []
    };
    message = "Friend Adventure request started.";
  } else if (operation === "progress") {
    const active = adventure.activeQuest;
    if (!active || active.friendId !== friendId || active.questId !== definition.questId) {
      return { ok: false, status: 409, code: "FRIEND_QUEST_NOT_ACTIVE", message: "This resident does not own your active request." };
    }
    if (action !== definition.target || typeof actionId !== "string" ||
        !/^[a-zA-Z0-9][a-zA-Z0-9:_-]{2,127}$/.test(actionId) ||
        !isValidFriendQuestTarget(definition, friendId, targetId)) {
      return { ok: false, status: 400, code: "INVALID_FRIEND_QUEST_PROGRESS", message: "This action does not match the active resident request." };
    }
    const identity = definition.target === "walk" ? "walk-action:" + actionId : targetId;
    if (active.visitedTargetIds.includes(identity)) {
      alreadyApplied = true;
      message = "This request action was already recorded.";
    } else if (active.progress >= definition.goal) {
      alreadyApplied = true;
      message = "This request is already ready to turn in.";
    } else {
      adventure.activeQuest = {
        ...active,
        progress: Math.min(definition.goal, active.progress + 1),
        visitedTargetIds: definition.target === "walk"
          ? active.visitedTargetIds
          : [...active.visitedTargetIds, identity]
      };
      if (definition.target === "walk") {
        // Walk action IDs are recorded in the server-owned active quest ledger.
        adventure.activeQuest = {
          ...adventure.activeQuest,
          visitedTargetIds: [...active.visitedTargetIds, identity]
        };
      }
      message = adventure.activeQuest.progress >= definition.goal
        ? "Request complete. Return to the resident to collect your reward."
        : "Friend Adventure request progress recorded.";
    }
  } else if (operation === "turn-in") {
    if (actionId !== undefined || action !== undefined || targetId !== undefined) {
      return { ok: false, status: 400, code: "INVALID_FRIEND_QUEST_REQUEST", message: "Turning in a request does not accept progress fields." };
    }
    const active = adventure.activeQuest;
    if (!active && adventure.completedQuestIds.includes(definition.questId)) {
      return {
        ok: true, alreadyApplied: true, document: next,
        message: "This resident request has already been turned in.",
        progress: definition.goal, goal: definition.goal, rewardSeeds: 0, bondGain: 0
      };
    }
    if (!active || active.friendId !== friendId || active.questId !== definition.questId) {
      return { ok: false, status: 409, code: "FRIEND_QUEST_NOT_ACTIVE", message: "This resident does not own your active request." };
    }
    if (active.progress < definition.goal) {
      return { ok: false, status: 409, code: "FRIEND_QUEST_INCOMPLETE", message: "Finish the resident's request before turning it in." };
    }
    const previousSeeds = adventure.seeds;
    rewardSeeds = Math.max(0, Math.min(definition.reward, MAX_FRIEND_SEEDS - previousSeeds));
    adventure.seeds = previousSeeds + rewardSeeds;
    adventure.activeQuest = null;
    adventure.completedQuestIds = [...new Set([...adventure.completedQuestIds, definition.questId])];
    adventure.friendship = {
      ...adventure.friendship,
      [friendId]: Math.min(MAX_FRIEND_BOND, (adventure.friendship[friendId] ?? 0) + 2)
    };
    bondGain = 2;
    message = "Friend Adventure request turned in.";
  } else {
    return { ok: false, status: 400, code: "INVALID_FRIEND_QUEST_OPERATION", message: "Choose start, progress or turn-in." };
  }

  if (alreadyApplied) {
    return {
      ok: true,
      alreadyApplied: true,
      document: next,
      message,
      progress: adventure.activeQuest?.progress ?? 0,
      goal: definition.goal,
      rewardSeeds: 0,
      bondGain: 0
    };
  }
  next.friendAdventure = adventure;
  next.updatedAt = now.toISOString();
  const normalized = validatePlayerSaveDocument(next);
  if (!normalized.ok) return { ok: false, status: 500, code: "INVALID_PLAYER_SAVE", message: normalized.message };
  return {
    ok: true,
    alreadyApplied: false,
    document: JSON.parse(normalized.serialized),
    message,
    progress: adventure.activeQuest?.progress ?? definition.goal,
    goal: definition.goal,
    rewardSeeds,
    bondGain
  };
}

async function handlePlayerFriendQuestAction(request, sql, ownerId, dependencies = {}) {
  if (request.method.toUpperCase() !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "POST" }
    });
  }
  const parsed = await readBoundedJson(request);
  if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
  const body = parsed.body;
  const allowedKeys = ["expectedVersion", "operation", "friendId", "actionId", "action", "targetId"];
  if (!isPlainObject(body) || Object.keys(body).some((key) => !allowedKeys.includes(key)) ||
      !["expectedVersion", "operation", "friendId"].every((key) => Object.prototype.hasOwnProperty.call(body, key)) ||
      !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1 ||
      body.expectedVersion > 2_147_483_646 ||
      typeof body.operation !== "string" || typeof body.friendId !== "string" ||
      (body.actionId !== undefined && typeof body.actionId !== "string") ||
      (body.action !== undefined && typeof body.action !== "string") ||
      (body.targetId !== undefined && typeof body.targetId !== "string")) {
    return json({ error: "A valid versioned Friend Adventure action is required.", code: "INVALID_FRIEND_QUEST_REQUEST" }, 400);
  }

  const rows = await run(sql,
    "SELECT document, version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
    [ownerId]);
  if (!rows[0]) return json({ error: "Create or upload your Player Save before using online Friend Adventure quests.", code: "PLAYER_SAVE_NOT_FOUND", currentVersion: 0 }, 409);
  const currentVersion = Number(rows[0].version);
  if (currentVersion !== body.expectedVersion) return json({
    error: "A newer Player Save already exists. Sync it before continuing this request.",
    code: "VERSION_CONFLICT",
    currentVersion
  }, 409);

  const applied = applyPlayerFriendQuestAction(
    rows[0].document, body.operation, body.friendId, body.actionId, body.action, body.targetId,
    dependencies.now?.() ?? new Date()
  );
  if (!applied.ok) return json({ error: applied.message, code: applied.code, currentVersion }, applied.status);
  if (applied.alreadyApplied) {
    return json({
      ok: true, alreadyApplied: true, save: applied.document, version: currentVersion,
      message: applied.message, progress: applied.progress, goal: applied.goal,
      rewardSeeds: 0, bondGain: 0
    });
  }
  const updated = await run(sql,
    "UPDATE pocket_player_saves SET document = ?::jsonb, " +
    "version = version + 1, " +
    "updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') " +
    "WHERE owner_id = ? AND version = ? " +
    "RETURNING version, updated_at",
    [JSON.stringify(applied.document), ownerId, body.expectedVersion]);
  if (!updated[0]) {
    const current = await run(sql,
      "SELECT version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [ownerId]);
    return json({ error: "Another device changed your Friend Adventure. Sync and retry.", code: "VERSION_CONFLICT",
      currentVersion: current[0] ? Number(current[0].version) : 0 }, 409);
  }
  return json({
    ok: true, alreadyApplied: false, save: applied.document,
    version: Number(updated[0].version), updatedAt: updated[0].updated_at,
    message: applied.message, progress: applied.progress, goal: applied.goal,
    rewardSeeds: applied.rewardSeeds, bondGain: applied.bondGain
  });
}

async function handlePlayerDailyActivityAction(request, sql, ownerId, dependencies = {}) {
  if (request.method.toUpperCase() !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "POST" }
    });
  }
  const parsed = await readBoundedJson(request);
  if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
  const body = parsed.body;
  const allowedKeys = ["expectedVersion", "progressKind", "activityId", "actionId", "townDate", "targetId"];
  if (!isPlainObject(body) || Object.keys(body).some((key) => !allowedKeys.includes(key)) ||
      !["expectedVersion", "progressKind", "activityId", "actionId", "townDate"].every((key) => Object.prototype.hasOwnProperty.call(body, key)) ||
      !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1 ||
      body.expectedVersion > 2_147_483_646 ||
      typeof body.progressKind !== "string" ||
      typeof body.activityId !== "string" ||
      typeof body.actionId !== "string" ||
      typeof body.townDate !== "string" || !isCanonicalFarmDay(body.townDate) ||
      (body.targetId !== undefined && typeof body.targetId !== "string")) {
    return json({ error: "A valid versioned daily activity action is required.", code: "INVALID_DAILY_ACTIVITY_REQUEST" }, 400);
  }

  // Reject unsupported actions before opening the database. This keeps
  // malformed or forged activity IDs from becoming a database-dependent
  // response and guarantees the endpoint's validation contract.
  const definition = getNexusDailyActionDefinition(body.progressKind, body.activityId);
  if (!definition || !isStableWorldSystemId(body.actionId) || body.actionId.length > 80 ||
      (definition.distinctTargets
        ? !isValidNexusDailyActionTarget(body.activityId, body.targetId)
        : body.targetId !== undefined && body.targetId !== null)) {
    return json({ error: "This activity action is not supported.", code: "INVALID_DAILY_ACTIVITY_ACTION" }, 400);
  }

  const rows = await run(sql,
    "SELECT document, version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
    [ownerId]);
  if (!rows[0]) return json({
    error: "Create or upload your Player Save before recording online daily activities.",
    code: "PLAYER_SAVE_NOT_FOUND",
    currentVersion: 0
  }, 409);
  const currentVersion = Number(rows[0].version);
  if (currentVersion !== body.expectedVersion) return json({
    error: "A newer Player Save already exists. Sync it before recording this action.",
    code: "VERSION_CONFLICT",
    currentVersion
  }, 409);

  const applied = addNexusDailyActivityAction(
    rows[0].document,
    body.progressKind,
    body.activityId,
    body.actionId,
    body.targetId,
    body.townDate,
    dependencies.now?.() ?? new Date()
  );
  if (!applied.ok) return json({ error: applied.message, code: applied.code, currentVersion }, applied.status);
  if (applied.alreadyRecorded) {
    return json({
      ok: true,
      alreadyRecorded: true,
      save: rows[0].document,
      version: currentVersion,
      townDate: applied.townDate,
      progress: applied.progress,
      goal: applied.goal,
      message: "Daily activity action was already recorded."
    });
  }

  const updated = await run(sql,
    "UPDATE pocket_player_saves SET document = ?::jsonb, " +
    "version = version + 1, " +
    "updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') " +
    "WHERE owner_id = ? AND version = ? " +
    "RETURNING version, updated_at",
    [JSON.stringify(applied.document), ownerId, body.expectedVersion]);
  if (!updated[0]) {
    const current = await run(sql,
      "SELECT version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [ownerId]);
    return json({
      error: "Another device changed your Player Save. Sync it before recording this action.",
      code: "VERSION_CONFLICT",
      currentVersion: current[0] ? Number(current[0].version) : 0
    }, 409);
  }
  return json({
    ok: true,
    alreadyRecorded: false,
    save: applied.document,
    version: Number(updated[0].version),
    updatedAt: updated[0].updated_at,
    townDate: applied.townDate,
    progress: applied.progress,
    goal: applied.goal,
    message: "Daily activity action recorded."
  });
}

async function handlePlayerDailyRewardClaim(request, sql, ownerId, dependencies = {}) {
  if (request.method.toUpperCase() !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "POST" }
    });
  }
  const parsed = await readBoundedJson(request);
  if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
  const body = parsed.body;
  if (!exactKeys(body, ["expectedVersion", "progressKind", "missionId"]) ||
      !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1 ||
      body.expectedVersion > 2_147_483_646 ||
      !["daily-board", "world-life"].includes(body.progressKind) ||
      typeof body.missionId !== "string" || body.missionId.length < 1 || body.missionId.length > 128) {
    return json({ error: "A valid versioned daily reward claim is required.", code: "INVALID_DAILY_REWARD_REQUEST" }, 400);
  }

  const rows = await run(sql,
    "SELECT document, version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
    [ownerId]);
  if (!rows[0]) return json({
    error: "Create or upload your Player Save before claiming online daily rewards.",
    code: "PLAYER_SAVE_NOT_FOUND",
    currentVersion: 0
  }, 409);
  const currentVersion = Number(rows[0].version);
  if (currentVersion !== body.expectedVersion) return json({
    error: "A newer Player Save already exists. Sync it before claiming this reward.",
    code: "VERSION_CONFLICT",
    currentVersion
  }, 409);

  const applied = addNexusDailyRewardClaim(
    rows[0].document, body.progressKind, body.missionId, dependencies.now?.() ?? new Date()
  );
  if (!applied.ok) return json({ error: applied.message, code: applied.code, currentVersion }, applied.status);
  const updated = await run(sql,
    "UPDATE pocket_player_saves SET document = ?::jsonb, " +
    "version = version + 1, " +
    "updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') " +
    "WHERE owner_id = ? AND version = ? " +
    "RETURNING version, updated_at",
    [JSON.stringify(applied.document), ownerId, body.expectedVersion]);
  if (!updated[0]) {
    const current = await run(sql,
      "SELECT version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [ownerId]);
    return json({
      error: "Another device changed your Player Save. Sync it before claiming this reward.",
      code: "VERSION_CONFLICT",
      currentVersion: current[0] ? Number(current[0].version) : 0
    }, 409);
  }
  return json({
    ok: true,
    save: applied.document,
    version: Number(updated[0].version),
    updatedAt: updated[0].updated_at,
    townDate: applied.townDate,
    reward: applied.reward,
    message: applied.message
  });
}

async function handlePlayerSocialAction(request, sql, ownerId, dependencies = {}) {
  if (request.method.toUpperCase() !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "POST" }
    });
  }
  const parsed = await readBoundedJson(request);
  if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
  const body = parsed.body;
  if (!exactKeys(body, ["expectedVersion", "action"]) ||
      !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1 ||
      body.expectedVersion > 2_147_483_646 || !isValidPlayerSocialAction(body.action)) {
    return json({ error: "A valid versioned resident action is required.", code: "INVALID_SOCIAL_REQUEST" }, 400);
  }

  const rows = await run(sql,
    "SELECT document, version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
    [ownerId]);
  if (!rows[0]) return json({
    error: "Create or upload your Player Save before interacting with residents online.",
    code: "PLAYER_SAVE_NOT_FOUND",
    currentVersion: 0
  }, 409);
  const currentVersion = Number(rows[0].version);
  if (currentVersion !== body.expectedVersion) return json({
    error: "A newer Player Save already exists. Sync it before interacting with residents.",
    code: "VERSION_CONFLICT",
    currentVersion
  }, 409);

  const applied = applyPlayerSocialAction(rows[0].document, body.action, dependencies.now?.() ?? new Date());
  if (!applied.ok) return json({ error: applied.message, code: applied.code, currentVersion }, applied.status);
  const validated = validatePlayerSaveDocument(applied.document);
  if (!validated.ok) return json({ error: validated.message, code: "INVALID_PLAYER_SAVE" }, 500);

  const updated = await run(sql,
    "UPDATE pocket_player_saves SET document = ?::jsonb, " +
    "version = version + 1, " +
    "updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') " +
    "WHERE owner_id = ? AND version = ? " +
    "RETURNING version, updated_at",
    [validated.serialized, ownerId, body.expectedVersion]);
  if (!updated[0]) {
    const current = await run(sql,
      "SELECT version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [ownerId]);
    return json({
      error: "Another device changed your Player Save. Sync it before trying again.",
      code: "VERSION_CONFLICT",
      currentVersion: current[0] ? Number(current[0].version) : 0
    }, 409);
  }
  return json({
    ok: true,
    save: applied.document,
    version: Number(updated[0].version),
    updatedAt: updated[0].updated_at,
    message: applied.message,
    townDate: applied.townDate,
    bondGain: applied.bondGain
  });
}

async function handlePlayerWorldClockAction(request, sql, ownerId, dependencies = {}) {
  if (request.method.toUpperCase() !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "POST" }
    });
  }
  const parsed = await readBoundedJson(request);
  if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
  const body = parsed.body;
  const action = body?.action;
  if (!exactKeys(body, ["expectedVersion", "action"]) ||
      !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1 ||
      body.expectedVersion > 2_147_483_646 ||
      !exactKeys(action, ["type"]) ||
      !["resume", "tick", "pause", "sleep"].includes(action.type)) {
    return json({ error: "A valid versioned WorldClock action is required.", code: "INVALID_WORLD_CLOCK_REQUEST" }, 400);
  }

  const rows = await run(sql,
    "SELECT document, version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
    [ownerId]);
  if (!rows[0]) return json({
    error: "Create or upload your Player Save before synchronizing the town clock.",
    code: "PLAYER_SAVE_NOT_FOUND",
    currentVersion: 0
  }, 409);
  const currentVersion = Number(rows[0].version);
  if (currentVersion !== body.expectedVersion) return json({
    error: "A newer Player Save already exists. Sync it before updating the town clock.",
    code: "VERSION_CONFLICT",
    currentVersion
  }, 409);

  const validated = validatePlayerSaveDocument(rows[0].document);
  if (!validated.ok || rows[0].document.schemaVersion !== 8) {
    return json({ error: "Upgrade your Player Save to v8 before synchronizing the town clock.", code: "PLAYER_SAVE_UPGRADE_REQUIRED" }, 409);
  }
  const next = JSON.parse(validated.serialized);
  let clock = migrateWorldClockForServer(next.worldClock);
  if (!clock) return json({ error: "The saved town clock is invalid.", code: "INVALID_WORLD_CLOCK" }, 409);
  const now = dependencies.now?.() ?? new Date();

  if (action.type === "resume") {
    clock = { ...clock, paused: false, serverSyncAt: now.toISOString() };
  } else if (action.type === "tick") {
    if (clock.paused) return json({ error: "The town clock is paused.", code: "WORLD_CLOCK_PAUSED" }, 409);
    clock = advanceServerWorldClock(clock, now);
  } else if (action.type === "pause") {
    clock = advanceServerWorldClock(clock, now);
    clock = { ...clock, paused: true, serverSyncAt: now.toISOString() };
  } else if (action.type === "sleep") {
    if (clock.paused) return json({ error: "Resume the town clock before sleeping.", code: "WORLD_CLOCK_PAUSED" }, 409);
    clock = advanceServerWorldClock(clock, now);
    clock = sleepServerWorldClock(clock, now);
  }

  next.worldClock = clock;
  next.updatedAt = now.toISOString();
  const nextValidation = validatePlayerSaveDocument(next);
  if (!nextValidation.ok) return json({ error: nextValidation.message, code: "INVALID_PLAYER_SAVE" }, 500);

  const updated = await run(sql,
    "UPDATE pocket_player_saves SET document = ?::jsonb, " +
    "version = version + 1, " +
    "updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') " +
    "WHERE owner_id = ? AND version = ? " +
    "RETURNING version, updated_at",
    [nextValidation.serialized, ownerId, body.expectedVersion]);
  if (!updated[0]) {
    const current = await run(sql,
      "SELECT version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [ownerId]);
    return json({
      error: "Another device changed your Player Save. Sync it before trying again.",
      code: "VERSION_CONFLICT",
      currentVersion: current[0] ? Number(current[0].version) : 0
    }, 409);
  }
  return json({
    ok: true,
    save: JSON.parse(nextValidation.serialized),
    version: Number(updated[0].version),
    updatedAt: updated[0].updated_at,
    message: ({
      resume: "Town clock resumed.",
      tick: "Town clock synchronized.",
      pause: "Town clock paused.",
      sleep: "You rested until the next town morning."
    })[action.type]
  });
}

async function handlePlayerEstateAction(request, sql, ownerId, dependencies = {}) {
  if (request.method.toUpperCase() !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "POST" }
    });
  }

  const parsed = await readBoundedJson(request);
  if (parsed.error) return json({ error: parsed.error, code: parsed.code }, parsed.status);
  const body = parsed.body;
  if (!isPlainObject(body) || !Number.isSafeInteger(body.expectedVersion) ||
      body.expectedVersion < 1 || body.expectedVersion > 2_147_483_646 ||
      !isPlainObject(body.action)) {
    return json({ error: "A valid expectedVersion and estate action are required.", code: "INVALID_ESTATE_REQUEST" }, 400);
  }

  const rows = await run(sql,
    "SELECT document, version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
    [ownerId]);
  if (!rows[0]) {
    return json({
      error: "Create or upload your Player Save before making online estate changes.",
      code: "PLAYER_SAVE_NOT_FOUND",
      currentVersion: 0
    }, 409);
  }

  const currentVersion = Number(rows[0].version);
  if (currentVersion !== body.expectedVersion) {
    return json({
      error: "A newer Player Save already exists. Sync it before making another estate change.",
      code: "VERSION_CONFLICT",
      currentVersion
    }, 409);
  }

  const applied = applyPlayerEstateAction(rows[0].document, body.action, dependencies.now?.() ?? new Date());
  if (!applied.ok) {
    return json({ error: applied.message, code: applied.code }, applied.status);
  }
  const validated = validatePlayerSaveDocument(applied.document);
  if (!validated.ok) {
    return json({ error: validated.message, code: "INVALID_PLAYER_SAVE" }, 500);
  }

  // The version predicate is a compare-and-swap guard. Concurrent devices can
  // both read the same version, but only one transaction can commit it.
  const updated = await run(sql,
    "UPDATE pocket_player_saves SET document = ?::jsonb, " +
    "version = version + 1, " +
    "updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') " +
    "WHERE owner_id = ? AND version = ? " +
    "RETURNING version, updated_at",
    [validated.serialized, ownerId, body.expectedVersion]);
  if (!updated[0]) {
    const current = await run(sql,
      "SELECT version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [ownerId]);
    return json({
      error: "Another device changed your Player Save. Sync it before trying again.",
      code: "VERSION_CONFLICT",
      currentVersion: current[0] ? Number(current[0].version) : 0
    }, 409);
  }

  return json({
    ok: true,
    save: applied.document,
    version: Number(updated[0].version),
    updatedAt: updated[0].updated_at,
    message: applied.message
  });
}

export async function handlePlayerSaveApi(request, env, dependencies = {}) {
  if (!env.DATABASE_URL || !env.NEON_AUTH_JWKS_URL ||
      !(env.NEON_AUTH_ISSUER || env.NEON_AUTH_BASE_URL)) {
    return json({ error: "Cloud player saves are not configured.", code: "PLAYER_SAVE_NOT_CONFIGURED" }, 503);
  }

  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return json({ error: "Sign in is required.", code: "AUTH_REQUIRED" }, 401);

  let user;
  try {
    const verifyToken = dependencies.verifyToken ?? verifyManagedAuthToken;
    user = await verifyToken(match[1], env);
  } catch {
    user = null;
  }
  if (!user || typeof user.sub !== "string" || user.sub.length < 1 || user.sub.length > 200) {
    return json({ error: "Your session is invalid or expired. Please sign in again.", code: "INVALID_SESSION" }, 401);
  }

  const url = new URL(request.url);
  if (url.pathname !== "/api/player-save" && url.pathname !== "/api/player-save/estate" && url.pathname !== "/api/player-save/world-clock" && url.pathname !== "/api/player-save/social" && url.pathname !== "/api/player-save/daily-reward" && url.pathname !== "/api/player-save/daily-activity" && url.pathname !== "/api/player-save/friend-quest") {
    return json({ error: "Not found." }, 404);
  }
  const method = request.method.toUpperCase();
  if (url.pathname === "/api/player-save/friend-quest") {
    const createSql = dependencies.createSql ?? neon;
    const rawSql = createSql(env.DATABASE_URL);
    const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
    try {
      return await handlePlayerFriendQuestAction(request, sql, user.sub, dependencies);
    } catch {
      return json({ error: "Could not update Friend Adventure. Your previous Player Save was preserved.", code: "FRIEND_QUEST_API_UNAVAILABLE" }, 503);
    }
  }
  if (url.pathname === "/api/player-save/daily-activity") {
    const createSql = dependencies.createSql ?? neon;
    const rawSql = createSql(env.DATABASE_URL);
    const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
    try {
      return await handlePlayerDailyActivityAction(request, sql, user.sub, dependencies);
    } catch {
      return json({ error: "Could not record this daily activity. Your previous Player Save was preserved.", code: "DAILY_ACTIVITY_API_UNAVAILABLE" }, 503);
    }
  }
  if (url.pathname === "/api/player-save/daily-reward") {
    const createSql = dependencies.createSql ?? neon;
    const rawSql = createSql(env.DATABASE_URL);
    const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
    try {
      return await handlePlayerDailyRewardClaim(request, sql, user.sub, dependencies);
    } catch {
      return json({ error: "Could not claim this daily activity reward. Your previous Player Save was preserved.", code: "DAILY_REWARD_API_UNAVAILABLE" }, 503);
    }
  }
  if (url.pathname === "/api/player-save/social") {
    const createSql = dependencies.createSql ?? neon;
    const rawSql = createSql(env.DATABASE_URL);
    const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
    try {
      return await handlePlayerSocialAction(request, sql, user.sub, dependencies);
    } catch {
      return json({ error: "Could not save this resident interaction. Your previous Player Save was preserved.", code: "SOCIAL_API_UNAVAILABLE" }, 503);
    }
  }
    if (url.pathname === "/api/player-save/world-clock") {
    const createSql = dependencies.createSql ?? neon;
    const rawSql = createSql(env.DATABASE_URL);
    const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
    try {
      return await handlePlayerWorldClockAction(request, sql, user.sub, dependencies);
    } catch {
      return json({ error: "Could not synchronize the online town clock. The previous Player Save was preserved.", code: "WORLD_CLOCK_API_UNAVAILABLE" }, 503);
    }
  }
  if (url.pathname === "/api/player-save/estate") {
    const createSql = dependencies.createSql ?? neon;
    const rawSql = createSql(env.DATABASE_URL);
    const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);
    try {
      return await handlePlayerEstateAction(request, sql, user.sub, dependencies);
    } catch {
      return json({ error: "Could not update the online estate. Your previous Player Save was preserved.", code: "ESTATE_API_UNAVAILABLE" }, 503);
    }
  }

  if (method !== "GET" && method !== "PUT") {
    return new Response(JSON.stringify({ error: "Method not allowed.", code: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { "content-type": "application/json", "cache-control": "no-store", allow: "GET, PUT" }
    });
  }

  const createSql = dependencies.createSql ?? neon;
  const rawSql = createSql(env.DATABASE_URL);
  const sql = dependencies.createSql ? rawSql : withRestrictedRole(rawSql);

  try {
    if (method === "GET") {
      const rows = await run(sql,
        "SELECT document, version, updated_at FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
        [user.sub]);
      if (!rows[0]) return json({ save: null, version: 0, updatedAt: null });
      return json({
        save: rows[0].document,
        ...saveVersion(rows[0])
      });
    }

    const parsed = await readBoundedJson(request);
    if (parsed.error) return json({
      error: parsed.error,
      code: parsed.code
    }, parsed.status);
    const body = parsed.body;
    if (!isPlainObject(body) || !Number.isSafeInteger(body.expectedVersion) ||
        body.expectedVersion < 0 || body.expectedVersion > 2_147_483_646) {
      return json({
        error: "expectedVersion must be a non-negative safe integer.",
        code: "INVALID_VERSION"
      }, 400);
    }
    const inputValidated = validatePlayerSaveDocument(body.document);
    if (!inputValidated.ok) return json({
      error: inputValidated.message,
      code: "INVALID_PLAYER_SAVE"
    }, 400);
    const normalizedDocument = reconcilePlayerRelationshipBonds(body.document);
    const validated = validatePlayerSaveDocument(normalizedDocument);
    if (!validated.ok) return json({
      error: validated.message,
      code: "INVALID_PLAYER_SAVE"
    }, 400);

    let serializedForWrite = validated.serialized;
    if (body.expectedVersion === 0) {
      const initialEconomy = validateInitialPlayerSaveEconomy(normalizedDocument);
      if (!initialEconomy.ok) {
        return json({
          error: initialEconomy.message,
          code: initialEconomy.code
        }, 409);
      }
    }

    if (body.expectedVersion > 0) {
      const currentRows = await run(sql,
        "SELECT document, version FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
        [user.sub]);
      const current = currentRows[0];
      const currentVersion = current ? Number(current.version) : 0;
      if (!current || currentVersion !== body.expectedVersion) {
        return json({
          error: "A newer player save already exists. Load it before saving again.",
          code: "VERSION_CONFLICT",
          currentVersion
        }, 409);
      }

      // Social rewards and resident bonds are only changed by server-authored
      // actions. Generic uploads may keep conversation text, but cannot mint
      // Star Seeds, gifts, replies or friendship; rapport remains a projection.
      const protectedDocument = preserveServerManagedSocialProgress(current.document, normalizedDocument);
      const protectedValidation = validatePlayerSaveDocument(protectedDocument);
      if (!protectedValidation.ok) {
        return json({ error: protectedValidation.message, code: "INVALID_PLAYER_SAVE" }, 400);
      }
      serializedForWrite = protectedValidation.serialized;
      const transition = validatePlayerSaveEconomyTransition(current.document, protectedDocument);
      if (!transition.ok) {
        return json({
          error: transition.message ?? "This Player Save schema transition is not allowed.",
          code: transition.code,
          currentVersion
        }, 409);
      }
    }

    // Serialize writes per verified account and compare the caller's version
    // inside the same transaction. A stale device receives 409 instead of
    // replacing progress written by another device.
    // A first save uses the unique owner key to serialize competing inserts.
    // Later saves update only an existing matching version, so a deleted or
    // stale remote save can never be silently recreated by an older device.
    const rows = body.expectedVersion === 0
      ? await run(sql,
        "INSERT INTO pocket_player_saves (owner_id, document, version) " +
        "VALUES (?, ?::jsonb, 1) " +
        "ON CONFLICT (owner_id) DO NOTHING " +
        "RETURNING version, updated_at",
        [user.sub, serializedForWrite])
      : await run(sql,
        "UPDATE pocket_player_saves SET document = ?::jsonb, " +
        "version = version + 1, " +
        "updated_at = GREATEST(clock_timestamp(), updated_at + interval '1 microsecond') " +
        "WHERE owner_id = ? AND version = ? " +
        "RETURNING version, updated_at",
        [serializedForWrite, user.sub, body.expectedVersion]);
    if (rows[0]) {
      return json({
        ok: true,
        ...saveVersion(rows[0])
      }, body.expectedVersion === 0 ? 201 : 200);
    }

    const currentRows = await run(sql,
      "SELECT version, updated_at FROM pocket_player_saves WHERE owner_id = ? LIMIT 1",
      [user.sub]);
    return json({
      error: "A newer player save already exists. Load it before saving again.",
      code: "VERSION_CONFLICT",
      currentVersion: currentRows[0] ? Number(currentRows[0].version) : 0
    }, 409);
  } catch {
    return json({
      error: "Could not read or write the cloud player save. Please try again.",
      code: "PLAYER_SAVE_API_UNAVAILABLE"
    }, 503);
  }
}
