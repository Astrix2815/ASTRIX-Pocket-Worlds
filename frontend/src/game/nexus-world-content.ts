import { type WorldClockState, type WorldClockSeason } from '../core/world-clock';
import { getWorldAtmosphere } from './world-atmosphere';

export type NexusWorldId =
  | 'nexus-city' | 'astral-garden' | 'urban-anomaly' | 'resonance-wilds'
  | 'industrial-enclave' | 'celestial-archive' | 'dreaming-frontier';

export type NexusWorldActivityCategory =
  | 'social' | 'city' | 'home' | 'creative' | 'nature' | 'play' | 'discovery' | 'craft';

export type NexusWorldActivityId =
  | 'greet-resident' | 'companion-date' | 'coffee-chat' | 'picnic-together'
  | 'stroll-together' | 'dance-together' | 'write-a-letter'
  | 'browse-shops' | 'deliver-parcel' | 'ride-transit' | 'taste-street-food'
  | 'visit-hidden-shop' | 'decorate-home' | 'cook-together' | 'read-together'
  | 'care-for-pet' | 'tea-at-home' | 'photo-walk' | 'short-clip-remix'
  | 'reaction-photo' | 'duet-performance' | 'fashion-lookbook' | 'tend-worldseed'
  | 'crossbreed-worldseed' | 'butterfly-watch' | 'pond-fishing' | 'echo-creature-care'
  | 'stargazing' | 'collect-postcards' | 'museum-donation' | 'hidden-object-hunt'
  | 'arcade-round' | 'karaoke' | 'board-game' | 'baking-contest' | 'craft-furniture'
  | 'workshop-production' | 'community-cleanup' | 'flower-arrangement' | 'cloud-watching';

export type NexusDayPart = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';
export type NexusWeather = 'sunny' | 'breezy' | 'cloudy' | 'drizzle' | 'misty';

export interface NexusWorldActivityDefinition {
  id: NexusWorldActivityId;
  category: NexusWorldActivityCategory;
  titleKey: string;
  descriptionKey: string;
  durationMinutes: number;
  tags: readonly string[];
  districts?: readonly string[];
  seasons?: readonly WorldClockSeason[];
  dayParts?: readonly NexusDayPart[];
  weather?: readonly NexusWeather[];
}

export interface NexusWorldTimeProfile {
  id: string;
  utcOffsetMinutes: number;
  /** 0 keeps the northern-hemisphere month/season mapping; 6 mirrors it. */
  seasonOffsetMonths: number;
}

export interface NexusWorldPack {
  id: NexusWorldId;
  title: string;
  subtitle: string;
  theme: string;
  timeProfile: NexusWorldTimeProfile;
  districts: readonly string[];
  activityIds: readonly NexusWorldActivityId[];
  resourceIds: readonly string[];
  eventIds: readonly string[];
  progressionPillars: readonly string[];
}

const CITY_DISTRICTS = [
  'central-atrium', 'market-street', 'riverside-district',
  'meadow-homes', 'observatory-hill', 'whispering-woods'
] as const;

export const NEXUS_WORLD_TIME_PROFILES: Readonly<Record<NexusWorldId, NexusWorldTimeProfile>> = Object.freeze({
  'nexus-city': { id: 'nexus-city-clock', utcOffsetMinutes: 420, seasonOffsetMonths: 0 },
  'astral-garden': { id: 'astral-garden-clock', utcOffsetMinutes: 0, seasonOffsetMonths: 2 },
  'urban-anomaly': { id: 'urban-anomaly-clock', utcOffsetMinutes: -300, seasonOffsetMonths: 0 },
  'resonance-wilds': { id: 'resonance-wilds-clock', utcOffsetMinutes: 540, seasonOffsetMonths: 6 },
  'industrial-enclave': { id: 'industrial-enclave-clock', utcOffsetMinutes: 60, seasonOffsetMonths: 0 },
  'celestial-archive': { id: 'celestial-archive-clock', utcOffsetMinutes: 0, seasonOffsetMonths: 3 },
  'dreaming-frontier': { id: 'dreaming-frontier-clock', utcOffsetMinutes: 720, seasonOffsetMonths: 6 }
});

export const NEXUS_WORLD_ACTIVITIES: readonly NexusWorldActivityDefinition[] = Object.freeze([
  { id: 'greet-resident', category: 'social', titleKey: 'activity.greet.title', descriptionKey: 'activity.greet.description', durationMinutes: 3, tags: ['npc', 'conversation', 'daily'] },
  { id: 'companion-date', category: 'social', titleKey: 'activity.date.title', descriptionKey: 'activity.date.description', durationMinutes: 45, tags: ['companion', 'relationship', 'date'] },
  { id: 'coffee-chat', category: 'social', titleKey: 'activity.coffee.title', descriptionKey: 'activity.coffee.description', durationMinutes: 15, tags: ['companion', 'cafe', 'conversation'], districts: ['market-street', 'central-atrium'] },
  { id: 'picnic-together', category: 'social', titleKey: 'activity.picnic.title', descriptionKey: 'activity.picnic.description', durationMinutes: 30, tags: ['companion', 'outdoor', 'cozy'], districts: ['meadow-homes', 'riverside-district'] },
  { id: 'stroll-together', category: 'social', titleKey: 'activity.stroll.title', descriptionKey: 'activity.stroll.description', durationMinutes: 20, tags: ['companion', 'walk', 'conversation'] },
  { id: 'dance-together', category: 'social', titleKey: 'activity.dance.title', descriptionKey: 'activity.dance.description', durationMinutes: 5, tags: ['companion', 'dance', 'music'] },
  { id: 'write-a-letter', category: 'social', titleKey: 'activity.letter.title', descriptionKey: 'activity.letter.description', durationMinutes: 8, tags: ['companion', 'memory', 'mail'] },

  { id: 'browse-shops', category: 'city', titleKey: 'activity.shop.title', descriptionKey: 'activity.shop.description', durationMinutes: 10, tags: ['shop', 'collection', 'city'], districts: ['market-street'] },
  { id: 'deliver-parcel', category: 'city', titleKey: 'activity.delivery.title', descriptionKey: 'activity.delivery.description', durationMinutes: 15, tags: ['delivery', 'errand', 'city'] },
  { id: 'ride-transit', category: 'city', titleKey: 'activity.transit.title', descriptionKey: 'activity.transit.description', durationMinutes: 8, tags: ['travel', 'vehicle', 'city'] },
  { id: 'taste-street-food', category: 'city', titleKey: 'activity.food.title', descriptionKey: 'activity.food.description', durationMinutes: 12, tags: ['food', 'market', 'social'], districts: ['market-street'] },
  { id: 'visit-hidden-shop', category: 'city', titleKey: 'activity.hiddenShop.title', descriptionKey: 'activity.hiddenShop.description', durationMinutes: 10, tags: ['shop', 'discovery', 'city'] },

  { id: 'decorate-home', category: 'home', titleKey: 'activity.decorate.title', descriptionKey: 'activity.decorate.description', durationMinutes: 20, tags: ['home', 'decor', 'creative'] },
  { id: 'cook-together', category: 'home', titleKey: 'activity.cook.title', descriptionKey: 'activity.cook.description', durationMinutes: 25, tags: ['home', 'food', 'companion'] },
  { id: 'read-together', category: 'home', titleKey: 'activity.read.title', descriptionKey: 'activity.read.description', durationMinutes: 20, tags: ['home', 'story', 'companion'] },
  { id: 'care-for-pet', category: 'home', titleKey: 'activity.pet.title', descriptionKey: 'activity.pet.description', durationMinutes: 8, tags: ['home', 'pet', 'care'] },
  { id: 'tea-at-home', category: 'home', titleKey: 'activity.tea.title', descriptionKey: 'activity.tea.description', durationMinutes: 15, tags: ['home', 'tea', 'cozy'] },

  { id: 'photo-walk', category: 'creative', titleKey: 'activity.photo.title', descriptionKey: 'activity.photo.description', durationMinutes: 15, tags: ['photo', 'camera', 'scenery'] },
  { id: 'short-clip-remix', category: 'creative', titleKey: 'activity.clip.title', descriptionKey: 'activity.clip.description', durationMinutes: 20, tags: ['video', 'trend', 'creator', 'dance'] },
  { id: 'reaction-photo', category: 'creative', titleKey: 'activity.reaction.title', descriptionKey: 'activity.reaction.description', durationMinutes: 5, tags: ['photo', 'meme', 'expression'] },
  { id: 'duet-performance', category: 'creative', titleKey: 'activity.duet.title', descriptionKey: 'activity.duet.description', durationMinutes: 5, tags: ['music', 'dance', 'companion'] },
  { id: 'fashion-lookbook', category: 'creative', titleKey: 'activity.lookbook.title', descriptionKey: 'activity.lookbook.description', durationMinutes: 20, tags: ['fashion', 'outfit', 'photo'] },

  { id: 'tend-worldseed', category: 'nature', titleKey: 'activity.garden.title', descriptionKey: 'activity.garden.description', durationMinutes: 5, tags: ['worldseed', 'garden', 'care'], districts: ['meadow-homes', 'whispering-woods'] },
  { id: 'crossbreed-worldseed', category: 'nature', titleKey: 'activity.hybrid.title', descriptionKey: 'activity.hybrid.description', durationMinutes: 10, tags: ['worldseed', 'garden', 'discovery'], seasons: ['spring', 'summer'] },
  { id: 'butterfly-watch', category: 'nature', titleKey: 'activity.butterfly.title', descriptionKey: 'activity.butterfly.description', durationMinutes: 12, tags: ['creature', 'nature', 'collection'], seasons: ['spring', 'summer'], dayParts: ['morning', 'afternoon'], weather: ['sunny', 'breezy'] },
  { id: 'pond-fishing', category: 'nature', titleKey: 'activity.fishing.title', descriptionKey: 'activity.fishing.description', durationMinutes: 15, tags: ['fishing', 'collection', 'water'], districts: ['riverside-district'], dayParts: ['dawn', 'morning', 'evening'] },
  { id: 'echo-creature-care', category: 'nature', titleKey: 'activity.echo.title', descriptionKey: 'activity.echo.description', durationMinutes: 8, tags: ['creature', 'sanctuary', 'care'], districts: ['whispering-woods'] },
  { id: 'stargazing', category: 'nature', titleKey: 'activity.stargaze.title', descriptionKey: 'activity.stargaze.description', durationMinutes: 20, tags: ['stars', 'night', 'quiet'], districts: ['observatory-hill'], dayParts: ['night'], weather: ['sunny', 'breezy', 'cloudy'] },

  { id: 'arcade-round', category: 'play', titleKey: 'activity.arcade.title', descriptionKey: 'activity.arcade.description', durationMinutes: 5, tags: ['arcade', 'minigame', 'social'], districts: ['market-street'] },
  { id: 'karaoke', category: 'play', titleKey: 'activity.karaoke.title', descriptionKey: 'activity.karaoke.description', durationMinutes: 4, tags: ['music', 'minigame', 'social'] },
  { id: 'board-game', category: 'play', titleKey: 'activity.boardGame.title', descriptionKey: 'activity.boardGame.description', durationMinutes: 15, tags: ['board-game', 'minigame', 'social'] },
  { id: 'baking-contest', category: 'play', titleKey: 'activity.baking.title', descriptionKey: 'activity.baking.description', durationMinutes: 20, tags: ['baking', 'contest', 'food'] },
  { id: 'hidden-object-hunt', category: 'discovery', titleKey: 'activity.hiddenHunt.title', descriptionKey: 'activity.hiddenHunt.description', durationMinutes: 10, tags: ['scavenger', 'exploration', 'collection'] },
  { id: 'collect-postcards', category: 'discovery', titleKey: 'activity.postcard.title', descriptionKey: 'activity.postcard.description', durationMinutes: 8, tags: ['collection', 'travel', 'memory'] },
  { id: 'museum-donation', category: 'discovery', titleKey: 'activity.museum.title', descriptionKey: 'activity.museum.description', durationMinutes: 5, tags: ['museum', 'collection', 'community'] },
  { id: 'community-cleanup', category: 'discovery', titleKey: 'activity.cleanup.title', descriptionKey: 'activity.cleanup.description', durationMinutes: 12, tags: ['community', 'nature', 'co-op'] },

  { id: 'flower-arrangement', category: 'craft', titleKey: 'activity.flowers.title', descriptionKey: 'activity.flowers.description', durationMinutes: 15, tags: ['garden', 'craft', 'decor'] },
  { id: 'craft-furniture', category: 'craft', titleKey: 'activity.furniture.title', descriptionKey: 'activity.furniture.description', durationMinutes: 25, tags: ['craft', 'home', 'furniture'] },
  { id: 'workshop-production', category: 'craft', titleKey: 'activity.workshop.title', descriptionKey: 'activity.workshop.description', durationMinutes: 20, tags: ['craft', 'production', 'materials'] },
  { id: 'cloud-watching', category: 'nature', titleKey: 'activity.clouds.title', descriptionKey: 'activity.clouds.description', durationMinutes: 10, tags: ['quiet', 'sky', 'relax'], dayParts: ['afternoon', 'evening'], weather: ['cloudy', 'breezy'] }
]);

const ACTIVITY_BY_ID = new Map(NEXUS_WORLD_ACTIVITIES.map((activity) => [activity.id, activity]));

export function getNexusWorldActivity(id: NexusWorldActivityId): NexusWorldActivityDefinition {
  const activity = ACTIVITY_BY_ID.get(id);
  if (!activity) throw new Error('Unknown Nexus activity: ' + id);
  return activity;
}

export interface NexusWorldClockView {
  worldId: NexusWorldId;
  profileId: string;
  townDate: string;
  hour: number;
  minute: number;
  minuteOfDay: number;
  weekday: number;
  dayPart: NexusDayPart;
  season: WorldClockSeason;
  seasonMonth: number;
  worldTimeMs: number;
}

export function getNexusWorldClockView(clock: WorldClockState, worldId: NexusWorldId): NexusWorldClockView {
  const profile = NEXUS_WORLD_TIME_PROFILES[worldId];
  const worldTimeMs = clock.worldTimeMs + profile.utcOffsetMinutes * 60_000;
  const local = new Date(worldTimeMs);
  const seasonMonth = (local.getUTCMonth() + profile.seasonOffsetMonths) % 12;
  const hour = local.getUTCHours();
  const minute = local.getUTCMinutes();
  const minuteOfDay = hour * 60 + minute;
  const dayPart: NexusDayPart = hour >= 5 && hour < 8 ? 'dawn'
    : hour >= 8 && hour < 12 ? 'morning'
    : hour >= 12 && hour < 17 ? 'afternoon'
    : hour >= 17 && hour < 20 ? 'evening' : 'night';
  const season: WorldClockSeason = seasonMonth >= 2 && seasonMonth <= 4 ? 'spring'
    : seasonMonth >= 5 && seasonMonth <= 7 ? 'summer'
    : seasonMonth >= 8 && seasonMonth <= 10 ? 'autumn' : 'winter';

  return {
    worldId,
    profileId: profile.id,
    townDate: local.toISOString().slice(0, 10),
    hour,
    minute,
    minuteOfDay,
    weekday: local.getUTCDay(),
    dayPart,
    season,
    seasonMonth,
    worldTimeMs
  };
}

export const NEXUS_WORLD_PACKS: readonly NexusWorldPack[] = Object.freeze([
  {
    id: 'nexus-city', title: 'Nexus City', subtitle: 'A shared home between worlds',
    theme: 'fantasy social sanctuary', timeProfile: NEXUS_WORLD_TIME_PROFILES['nexus-city'],
    districts: CITY_DISTRICTS,
    activityIds: ['greet-resident', 'companion-date', 'coffee-chat', 'browse-shops', 'deliver-parcel', 'ride-transit', 'photo-walk', 'arcade-round', 'community-cleanup', 'stroll-together'],
    resourceIds: ['lumen-petal', 'memory-thread', 'market-token', 'wood', 'glass-bead'],
    eventIds: ['midweek-market', 'gardeners-circle', 'riverside-open-mic', 'stargazing-circle', 'city-photo-walk', 'arcade-social-night', 'community-cleanup', 'companion-book-club', 'bloomlight', 'starfall', 'harvest', 'snowglow'],
    progressionPillars: ['friendship', 'city-life', 'events', 'creative-studio', 'collection']
  },
  {
    id: 'astral-garden', title: 'Astral Garden', subtitle: 'Floating gardens and star-lit greenhouses',
    theme: 'celestial ecology', timeProfile: NEXUS_WORLD_TIME_PROFILES['astral-garden'],
    districts: ['sky-isles', 'lumen-greenhouse', 'moonpool', 'petal-observatory'],
    activityIds: ['tend-worldseed', 'crossbreed-worldseed', 'flower-arrangement', 'butterfly-watch', 'stargazing', 'cloud-watching', 'photo-walk', 'collect-postcards'],
    resourceIds: ['astral-dew', 'lumen-petal', 'stardust', 'moonwater', 'memory-thread'],
    eventIds: ['bloomlight', 'starfall', 'gardeners-circle'],
    progressionPillars: ['worldseed-garden', 'hybrid-plants', 'creature-care', 'photography']
  },
  {
    id: 'urban-anomaly', title: 'Urban Anomaly', subtitle: 'A city of little errands and strange surprises',
    theme: 'lively modern city', timeProfile: NEXUS_WORLD_TIME_PROFILES['urban-anomaly'],
    districts: ['old-market', 'neon-crossing', 'canal-quarter', 'rooftop-gardens'],
    activityIds: ['browse-shops', 'deliver-parcel', 'ride-transit', 'taste-street-food', 'visit-hidden-shop', 'coffee-chat', 'arcade-round', 'karaoke', 'short-clip-remix', 'reaction-photo'],
    resourceIds: ['market-token', 'street-photo', 'anomaly-glass', 'gear-scrap'],
    eventIds: ['midweek-market', 'arcade-social-night', 'city-photo-walk', 'riverside-open-mic'],
    progressionPillars: ['city-errands', 'shops', 'transport', 'arcade', 'street-culture']
  },
  {
    id: 'resonance-wilds', title: 'Resonance Wilds', subtitle: 'A quiet sanctuary for echoing creatures',
    theme: 'mystic nature reserve', timeProfile: NEXUS_WORLD_TIME_PROFILES['resonance-wilds'],
    districts: ['echo-meadow', 'whisper-lake', 'moss-grotto', 'spirit-grove'],
    activityIds: ['echo-creature-care', 'butterfly-watch', 'pond-fishing', 'tend-worldseed', 'picnic-together', 'hidden-object-hunt', 'collect-postcards'],
    resourceIds: ['resonance-shard', 'dew-thread', 'wild-bloom', 'echo-crystal'],
    eventIds: ['gardeners-circle', 'bloomlight', 'community-cleanup'],
    progressionPillars: ['creature-collection', 'care', 'ecology', 'exploration']
  },
  {
    id: 'industrial-enclave', title: 'Industrial Enclave', subtitle: 'A gentle workshop network powered by discoveries',
    theme: 'fantasy craft and automation', timeProfile: NEXUS_WORLD_TIME_PROFILES['industrial-enclave'],
    districts: ['maker-square', 'crystal-foundry', 'canal-depot', 'windmill-yard'],
    activityIds: ['workshop-production', 'craft-furniture', 'deliver-parcel', 'browse-shops', 'hidden-object-hunt', 'community-cleanup'],
    resourceIds: ['gear-scrap', 'glass-bead', 'lumen-petal', 'resonance-shard', 'wood'],
    eventIds: ['midweek-market', 'harvest', 'community-cleanup'],
    progressionPillars: ['crafting', 'production-lines', 'outposts', 'cross-world-trade']
  },
  {
    id: 'celestial-archive', title: 'Celestial Archive', subtitle: 'A library of memories, puzzles and shared stories',
    theme: 'dreamlike story realm', timeProfile: NEXUS_WORLD_TIME_PROFILES['celestial-archive'],
    districts: ['memory-gallery', 'starlit-reading-room', 'dream-theatre', 'quiet-terrace'],
    activityIds: ['read-together', 'write-a-letter', 'board-game', 'hidden-object-hunt', 'museum-donation', 'collect-postcards', 'stargazing'],
    resourceIds: ['memory-thread', 'memory-glass', 'stardust', 'echo-crystal'],
    eventIds: ['companion-book-club', 'starfall', 'snowglow'],
    progressionPillars: ['storybook', 'memory-collection', 'puzzles', 'relationship-stories']
  },
  {
    id: 'dreaming-frontier', title: 'Dreaming Frontier', subtitle: 'A changing landscape for slow exploration',
    theme: 'wandering seasonal wilderness', timeProfile: NEXUS_WORLD_TIME_PROFILES['dreaming-frontier'],
    districts: ['windstep-coast', 'cloudwood', 'wildflower-trail', 'old-lighthouse'],
    activityIds: ['photo-walk', 'pond-fishing', 'butterfly-watch', 'cloud-watching', 'picnic-together', 'hidden-object-hunt', 'collect-postcards'],
    resourceIds: ['wild-bloom', 'astral-dew', 'moonwater', 'dew-thread'],
    eventIds: ['city-photo-walk', 'gardeners-circle', 'bloomlight', 'starfall'],
    progressionPillars: ['discovery', 'photography', 'fishing', 'nature-collection']
  }
]);

export interface NexusCrossWorldRecipe {
  id: string;
  resultId: string;
  ingredients: Readonly<Record<string, number>>;
  unlockTags: readonly string[];
}

export const NEXUS_CROSS_WORLD_RECIPES: readonly NexusCrossWorldRecipe[] = Object.freeze<NexusCrossWorldRecipe[]>([
  { id: 'recipe-star-lantern', resultId: 'star-lantern', ingredients: { stardust: 2, 'lumen-petal': 2, 'memory-thread': 1 }, unlockTags: ['astral-garden', 'crafting'] },
  { id: 'recipe-resonance-terrarium', resultId: 'resonance-terrarium', ingredients: { 'resonance-shard': 2, 'wild-bloom': 2, 'glass-bead': 1 }, unlockTags: ['resonance-wilds', 'worldseed-garden'] },
  { id: 'recipe-memory-camera-charm', resultId: 'memory-camera-charm', ingredients: { 'memory-glass': 1, 'street-photo': 1, 'gear-scrap': 2 }, unlockTags: ['celestial-archive', 'urban-anomaly'] },
  { id: 'recipe-lumen-greenhouse-kit', resultId: 'lumen-greenhouse-kit', ingredients: { 'lumen-petal': 3, 'astral-dew': 2, wood: 4 }, unlockTags: ['astral-garden', 'industrial-enclave'] }
]);

export function getNexusWorldPack(id: NexusWorldId): NexusWorldPack {
  const pack = NEXUS_WORLD_PACKS.find((item) => item.id === id);
  if (!pack) throw new Error('Unknown Nexus world pack: ' + id);
  return pack;
}

export function isValidNexusWorldPack(value: unknown): value is NexusWorldPack {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const pack = value as Record<string, unknown>;
  const slug = /^[a-z][a-z0-9-]{1,63}$/;
  if (typeof pack.id !== 'string' || !slug.test(pack.id) ||
      typeof pack.title !== 'string' || pack.title.trim().length < 1 || pack.title.length > 80 ||
      typeof pack.subtitle !== 'string' || pack.subtitle.length > 160 ||
      typeof pack.theme !== 'string' || pack.theme.length > 80 ||
      !Array.isArray(pack.districts) || pack.districts.length < 1 || pack.districts.length > 64 ||
      !pack.districts.every((item) => typeof item === 'string' && slug.test(item)) ||
      !Array.isArray(pack.activityIds) || pack.activityIds.length > 64 ||
      !pack.activityIds.every((item) => typeof item === 'string' && ACTIVITY_BY_ID.has(item as NexusWorldActivityId)) ||
      !Array.isArray(pack.resourceIds) || pack.resourceIds.length > 128 ||
      !pack.resourceIds.every((item) => typeof item === 'string' && slug.test(item)) ||
      !Array.isArray(pack.eventIds) || pack.eventIds.length > 64 ||
      !pack.eventIds.every((item) => typeof item === 'string' && slug.test(item)) ||
      !Array.isArray(pack.progressionPillars) || pack.progressionPillars.length > 32 ||
      !pack.progressionPillars.every((item) => typeof item === 'string' && slug.test(item)) ||
      typeof pack.timeProfile !== 'object' || pack.timeProfile === null || Array.isArray(pack.timeProfile)) return false;
  const profile = pack.timeProfile as Record<string, unknown>;
  return typeof profile.id === 'string' && slug.test(profile.id) &&
    Number.isInteger(profile.utcOffsetMinutes) && Math.abs(profile.utcOffsetMinutes as number) <= 14 * 60 &&
    Number.isInteger(profile.seasonOffsetMonths) &&
    (profile.seasonOffsetMonths as number) >= 0 && (profile.seasonOffsetMonths as number) <= 11;
}

export function getNexusDailyActivitySet(
  clock: WorldClockState,
  count = 5,
  worldId: NexusWorldId = 'nexus-city'
): readonly NexusWorldActivityDefinition[] {
  if (!Number.isInteger(count) || count < 1 || count > 8) {
    throw new RangeError('Daily activity count must be between one and eight.');
  }
  const view = getNexusWorldClockView(clock, worldId);
  const atmosphere = getWorldAtmosphere(new Date(view.worldTimeMs), worldId, 'utc');
  const candidates = getNexusWorldPack(worldId).activityIds
    .map((id) => getNexusWorldActivity(id))
    .filter((activity) =>
      (!activity.seasons || activity.seasons.includes(view.season)) &&
      (!activity.weather || activity.weather.includes(atmosphere.weather))
    );

  const categories = [...new Set(candidates.map((item) => item.category))];
  if (categories.length === 0) return [];
  const seed = hash(view.townDate + '|' + worldId);
  const result: NexusWorldActivityDefinition[] = [];
  const categoryOffset = seed % categories.length;
  const orderedCategories = categories.map((_, index) => categories[(index + categoryOffset) % categories.length]!);
  for (const category of orderedCategories) {
    if (result.length >= count) break;
    const group = candidates.filter((item) => item.category === category);
    if (group.length === 0) continue;
    const selected = group[hash(view.townDate + '|' + worldId + '|' + category) % group.length];
    if (selected && !result.some((item) => item.id === selected.id)) result.push(selected);
  }
  return result;
}

/** Checks the current realm instant, including season, weather and day part. */
export function isNexusWorldActivityAvailable(
  clock: WorldClockState,
  activityId: NexusWorldActivityId,
  worldId: NexusWorldId = 'nexus-city',
  districtId?: string
): boolean {
  const activity = getNexusWorldActivity(activityId);
  const view = getNexusWorldClockView(clock, worldId);
  const atmosphere = getWorldAtmosphere(new Date(view.worldTimeMs), worldId, 'utc');
  return (!activity.seasons || activity.seasons.includes(view.season)) &&
    (!activity.dayParts || activity.dayParts.includes(view.dayPart)) &&
    (!activity.weather || activity.weather.includes(atmosphere.weather)) &&
    (!districtId || !activity.districts || activity.districts.includes(districtId));
}

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}
