import { isWorldCharacterId, WORLD_CHARACTERS, type WorldCharacterId } from './world-characters';

export const FRIEND_ADVENTURE_STORAGE_KEY = 'astrix-pocket-worlds:friend-adventures:v1';
export const FRIEND_ADVENTURE_SCHEMA_VERSION = 4 as const;
export const MAX_FRIEND_SEEDS = 10000;
export const MAX_FRIEND_BOND = 20;

export const FRIEND_GIFTS = [
  { id: 'pressed-flower', label: 'Pressed-flower bookmark', cost: 2 },
  { id: 'berry-tart', label: 'Cloudberry tart', cost: 2 },
  { id: 'polished-stone', label: 'Polished lucky stone', cost: 2 },
  { id: 'star-charm', label: 'Tiny star charm', cost: 2 },
  { id: 'clockwork-toy', label: 'Wind-up toy', cost: 2 },
  { id: 'warm-tea', label: 'Warm mint tea', cost: 2 },
  { id: 'sea-shell', label: 'Shimmering seashell', cost: 2 },
  { id: 'soft-plush', label: 'Cloud-soft plush', cost: 2 }
] as const;

export type FriendGiftId = (typeof FRIEND_GIFTS)[number]['id'];

export const QUEST_GIVER_IDS = [
  'npc_mira', 'npc_pip', 'npc_mochi', 'npc_fern', 'npc_bram',
  'npc_nori', 'npc_kiko', 'npc_puddle', 'npc_sunny', 'npc_biscuit',
  'npc_clover', 'npc_miso', 'npc_button', 'npc_sprout', 'npc_rusty',
  'npc_poppy', 'npc_momo', 'npc_peep', 'npc_rocket', 'npc_mint',
  'npc_aster', 'npc_velvet', 'npc_saffron', 'npc_quill'
] as const satisfies readonly WorldCharacterId[];

export interface FriendProfile {
  id: WorldCharacterId;
  name: string;
  favoriteGiftId: FriendGiftId;
  dislikedGiftId: FriendGiftId;
  offersQuest: boolean;
}

export const FRIEND_PROFILES: readonly FriendProfile[] = WORLD_CHARACTERS.map((friend, index) => ({
  id: friend.id,
  name: friend.name,
  favoriteGiftId: FRIEND_GIFTS[index % FRIEND_GIFTS.length].id,
  dislikedGiftId: FRIEND_GIFTS[(index + 4) % FRIEND_GIFTS.length].id,
  offersQuest: QUEST_GIVER_IDS.includes(friend.id as (typeof QUEST_GIVER_IDS)[number])
}));

const profileByFriend = new Map(FRIEND_PROFILES.map((profile) => [profile.id, profile]));

export function getFriendProfile(friendId: string): FriendProfile | undefined {
  return profileByFriend.get(friendId as WorldCharacterId);
}
export type FriendReplyId = 'listen' | 'cheer' | 'joke';
export type QuestAction = 'tree' | 'flower' | 'house' | 'walk' | 'friend' | 'hangout';

export interface FriendQuest {
  id: string;
  friendId: WorldCharacterId;
  friendName: string;
  title: string;
  request: string;
  target: QuestAction;
  goal: number;
  objectiveLabel: string;
  reward: number;
  favoriteGiftId: FriendGiftId;
}

export interface ActiveFriendQuest {
  questId: string;
  friendId: WorldCharacterId;
  progress: number;
  /** Stable world object / resident IDs already counted for this request. */
  visitedTargetIds: string[];
}

export interface DailyFriendInteractions {
  townDate: string | null;
  repliesUsed: Record<string, FriendReplyId[]>;
  giftedFriendIds: string[];
}

export interface FriendAdventureState {
  schemaVersion: typeof FRIEND_ADVENTURE_SCHEMA_VERSION;
  seeds: number;
  activeQuest: ActiveFriendQuest | null;
  completedQuestIds: string[];
  friendship: Record<string, number>;
  repliesUsed: Record<string, FriendReplyId[]>;
  giftsGiven: number;
  dailyInteractions: DailyFriendInteractions;
}

interface QuestPattern {
  title: string;
  request: string;
  target: QuestAction;
  goal: number;
  objectiveLabel: string;
}

const QUEST_PATTERNS: readonly QuestPattern[] = [
  { title: 'Leaf-whisper survey', request: 'Could you visit {goal} trees and listen for the leaf-whispers? I want to know what the wind is saying.', target: 'tree', goal: 2, objectiveLabel: 'interact with 2 trees' },
  { title: 'A little flower census', request: 'Please check {goal} flowers along the paths. Every bloom has a different shade of courage.', target: 'flower', goal: 3, objectiveLabel: 'interact with 3 flowers' },
  { title: 'Friendly introductions', request: 'Would you say hello to {goal} other friends? New names make a world feel bigger.', target: 'friend', goal: 2, objectiveLabel: 'meet 2 other friends' },
  { title: 'The long way home', request: 'Take {goal} little steps around this place. I want to hear which corners feel happiest.', target: 'walk', goal: 6, objectiveLabel: 'walk 6 tiles' },
  { title: 'A door with a story', request: 'Visit {goal} little homes and imagine who might live there.', target: 'house', goal: 1, objectiveLabel: 'visit 1 home' },
  { title: 'A single bright bloom', request: 'Find one flower that makes you smile, then come tell me its color.', target: 'flower', goal: 1, objectiveLabel: 'visit 1 flower' },
  { title: 'Old tree memories', request: 'Please check {goal} trees. I wonder which one has watched the most seasons pass.', target: 'tree', goal: 3, objectiveLabel: 'visit 3 trees' },
  { title: 'Cloud-shaped footsteps', request: 'Wander for {goal} steps. Try not to follow the same thought twice.', target: 'walk', goal: 8, objectiveLabel: 'walk 8 tiles' },
  { title: 'A new face', request: 'Could you meet {goal} other friend? I would love to hear a story from someone new.', target: 'friend', goal: 1, objectiveLabel: 'meet 1 other friend' },
  { title: 'The welcome mat', request: 'Take a look around {goal} homes. A good neighborhood begins with curiosity.', target: 'house', goal: 2, objectiveLabel: 'visit 2 homes' },
  { title: 'Petal colors', request: 'Find {goal} flowers and remember one detail about each. Little things deserve attention.', target: 'flower', goal: 2, objectiveLabel: 'visit 2 flowers' },
  { title: 'One patient old tree', request: 'Visit one tree and stay close long enough to notice its shape.', target: 'tree', goal: 1, objectiveLabel: 'visit 1 tree' },
  { title: 'A tiny expedition', request: 'Walk {goal} tiles and see whether the world feels different from another angle.', target: 'walk', goal: 4, objectiveLabel: 'walk 4 tiles' },
  { title: 'The neighborhood chorus', request: 'Talk with {goal} other friends. Maybe you can collect a chorus of greetings.', target: 'friend', goal: 3, objectiveLabel: 'meet 3 other friends' },
  { title: 'Three warm windows', request: 'Visit {goal} homes and picture the cozy things happening inside.', target: 'house', goal: 3, objectiveLabel: 'visit 3 homes' },
  { title: 'A pocketful of petals', request: 'Please visit {goal} flowers. I am gathering inspiration for a little garden design.', target: 'flower', goal: 4, objectiveLabel: 'visit 4 flowers' },
  { title: 'Root and branch', request: 'Check {goal} trees and look for a safe place where a tiny bird could rest.', target: 'tree', goal: 2, objectiveLabel: 'visit 2 trees' },
  { title: 'Beyond the usual path', request: 'Take {goal} steps somewhere you do not usually go. Curiosity is a compass.', target: 'walk', goal: 10, objectiveLabel: 'walk 10 tiles' },
  { title: 'A home for every story', request: 'Visit {goal} home and imagine one small improvement that would make it welcoming.', target: 'house', goal: 1, objectiveLabel: 'visit 1 home' },
  { title: 'Kindness travels', request: 'Meet {goal} other friends. A kind hello can travel farther than a letter.', target: 'friend', goal: 2, objectiveLabel: 'meet 2 other friends' },
  { title: 'The flower path', request: 'Find {goal} flowers. I want to remember this place as a garden, not just a path.', target: 'flower', goal: 2, objectiveLabel: 'visit 2 flowers' },
  { title: 'Forest watch', request: 'Visit {goal} trees and make sure the little paths around them are clear.', target: 'tree', goal: 4, objectiveLabel: 'visit 4 trees' },
  { title: 'Five-minute ramble', request: 'Walk {goal} tiles at your own pace. There is no prize for rushing.', target: 'walk', goal: 5, objectiveLabel: 'walk 5 tiles' },
  { title: 'A circle of new friends', request: 'Say hello to {goal} other friends and bring back one cheerful thought.', target: 'friend', goal: 4, objectiveLabel: 'meet 4 other friends' }
,
  { title: 'The tallest shade', request: 'Please find {goal} tall trees. I want to sketch their crowns against the sky.', target: 'tree', goal: 3, objectiveLabel: 'visit 3 trees' },
  { title: 'A shelter for birds', request: 'Check {goal} trees and imagine which branch would make the safest nest.', target: 'tree', goal: 2, objectiveLabel: 'visit 2 trees' },
  { title: 'Whispering woodland', request: 'Visit {goal} trees and listen for the quietest sound in their leaves.', target: 'tree', goal: 4, objectiveLabel: 'visit 4 trees' },
  { title: 'A tree with character', request: 'Find one tree with an interesting shape. Every trunk has its own personality.', target: 'tree', goal: 1, objectiveLabel: 'visit 1 tree' },
  { title: 'The green guardians', request: 'Please check {goal} trees. I promised to make sure our green guardians are not forgotten.', target: 'tree', goal: 3, objectiveLabel: 'visit 3 trees' },
  { title: 'A branch of hope', request: 'Visit {goal} trees and choose the one that looks most ready for a new season.', target: 'tree', goal: 2, objectiveLabel: 'visit 2 trees' },
  { title: 'Petals after rain', request: 'Find {goal} flowers. The raindrops make every petal look like a tiny lantern.', target: 'flower', goal: 3, objectiveLabel: 'visit 3 flowers' },
  { title: 'The color collector', request: 'Visit {goal} flowers and remember their colors. I am making a rainbow journal.', target: 'flower', goal: 4, objectiveLabel: 'visit 4 flowers' },
  { title: 'A flower for a friend', request: 'Find one flower that reminds you of someone kind. Tell me who came to mind.', target: 'flower', goal: 1, objectiveLabel: 'visit 1 flower' },
  { title: 'The quiet garden', request: 'Please visit {goal} flowers and notice which one feels the most peaceful.', target: 'flower', goal: 2, objectiveLabel: 'visit 2 flowers' },
  { title: 'Bloom by bloom', request: 'Check {goal} flowers. A garden is a collection of little brave beginnings.', target: 'flower', goal: 3, objectiveLabel: 'visit 3 flowers' },
  { title: 'A scent of spring', request: 'Find {goal} flowers and imagine what their imaginary perfume might smell like.', target: 'flower', goal: 4, objectiveLabel: 'visit 4 flowers' },
  { title: 'Windows in the village', request: 'Visit {goal} homes and guess which window gets the morning sun.', target: 'house', goal: 2, objectiveLabel: 'visit 2 homes' },
  { title: 'A roof for every season', request: 'Look around {goal} homes. Which roof would keep out the noisiest storm?', target: 'house', goal: 3, objectiveLabel: 'visit 3 homes' },
  { title: 'The coziest corner', request: 'Visit one home and imagine a cozy corner where a tired traveler could rest.', target: 'house', goal: 1, objectiveLabel: 'visit 1 home' },
  { title: 'A street of stories', request: 'Explore {goal} homes. Every doorway might hide a completely different story.', target: 'house', goal: 4, objectiveLabel: 'visit 4 homes' },
  { title: 'Little lights at dusk', request: 'Visit {goal} homes and picture the lights turning on as evening arrives.', target: 'house', goal: 2, objectiveLabel: 'visit 2 homes' },
  { title: 'The friendly doorstep', request: 'Take a look at {goal} homes and find the one that feels most welcoming.', target: 'house', goal: 3, objectiveLabel: 'visit 3 homes' },
  { title: 'The wandering postcard', request: 'Walk {goal} tiles and imagine sending a postcard from the most surprising spot.', target: 'walk', goal: 7, objectiveLabel: 'walk 7 tiles' },
  { title: 'A path of your own', request: 'Take {goal} steps without rushing. The best route is sometimes the one you make up.', target: 'walk', goal: 9, objectiveLabel: 'walk 9 tiles' },
  { title: 'The little loop', request: 'Wander for {goal} tiles and see whether you notice a detail you missed before.', target: 'walk', goal: 6, objectiveLabel: 'walk 6 tiles' },
  { title: 'Where the breeze goes', request: 'Walk {goal} tiles as though you are following a gentle breeze through the world.', target: 'walk', goal: 8, objectiveLabel: 'walk 8 tiles' },
  { title: 'A map made of footsteps', request: 'Take {goal} steps. You do not need a map when you are curious enough.', target: 'walk', goal: 10, objectiveLabel: 'walk 10 tiles' },
  { title: 'The sunny detour', request: 'Walk {goal} tiles and choose a different direction whenever you feel like it.', target: 'walk', goal: 5, objectiveLabel: 'walk 5 tiles' },
  { title: 'Meet the makers', request: 'Introduce yourself to {goal} other friends. Everyone has something they are making.', target: 'friend', goal: 3, objectiveLabel: 'meet 3 other friends' },
  { title: 'A borrowed smile', request: 'Say hello to {goal} other friends and bring back a smile to share.', target: 'friend', goal: 2, objectiveLabel: 'meet 2 other friends' },
  { title: 'Stories from strangers', request: 'Meet {goal} other friends and collect one new idea from each conversation.', target: 'friend', goal: 4, objectiveLabel: 'meet 4 other friends' },
  { title: 'The hello challenge', request: 'Find {goal} other friends you have not greeted during this little adventure.', target: 'friend', goal: 1, objectiveLabel: 'meet 1 other friend' },
  { title: 'A table of new faces', request: 'Talk to {goal} other friends. A world feels warmer when names are familiar.', target: 'friend', goal: 3, objectiveLabel: 'meet 3 other friends' },
  { title: 'Pass the kindness on', request: 'Meet {goal} other friends and pass along one kind thought from me.', target: 'friend', goal: 2, objectiveLabel: 'meet 2 other friends' },
  { title: 'The shade-and-sun tour', request: 'Visit {goal} trees and compare the cool shade beneath them. Notice how different each corner feels.', target: 'tree', goal: 2, objectiveLabel: 'visit 2 trees' },
  { title: 'A gardener’s checklist', request: 'Find {goal} flowers and make sure the path still feels lovely to walk along.', target: 'flower', goal: 3, objectiveLabel: 'visit 3 flowers' },
  { title: 'The village visitor', request: 'Stop by {goal} homes and imagine what a perfect welcome would sound like.', target: 'house', goal: 2, objectiveLabel: 'visit 2 homes' },
  { title: 'A breath between places', request: 'Walk {goal} tiles, pause in your thoughts, and let the next idea arrive on its own.', target: 'walk', goal: 7, objectiveLabel: 'walk 7 tiles' },
  { title: 'The name-rememberer', request: 'Meet {goal} other friends and try to remember one small detail about each of them.', target: 'friend', goal: 4, objectiveLabel: 'meet 4 other friends' },
  { title: 'A forest’s front porch', request: 'Visit {goal} trees and choose which one would make a lovely front porch for a tiny woodland home.', target: 'tree', goal: 3, objectiveLabel: 'visit 3 trees' },
  { title: 'The petal parade', request: 'Visit {goal} flowers. I want to imagine a parade where every bloom carries a different flag.', target: 'flower', goal: 4, objectiveLabel: 'visit 4 flowers' },
  { title: 'A home for a daydream', request: 'Explore {goal} homes and choose the one where you would spend a rainy afternoon.', target: 'house', goal: 3, objectiveLabel: 'visit 3 homes' },
  { title: 'The far side of the meadow', request: 'Walk {goal} tiles toward a place you rarely visit. You might find a new favorite corner.', target: 'walk', goal: 9, objectiveLabel: 'walk 9 tiles' },
  { title: 'A friendship constellation', request: 'Meet {goal} other friends. Imagine each new friend as a star in a growing constellation.', target: 'friend', goal: 3, objectiveLabel: 'meet 3 other friends' },
  // Slots 64–67 match the four newly enabled residents' stable roster indices.
  { title: 'A walk with a new friend', request: 'Share a relaxed hangout with {goal} different friends. A little company can make any path brighter.', target: 'hangout', goal: 2, objectiveLabel: 'hang out with 2 different friends' },
  { title: 'Tea for two, then two more', request: 'Invite {goal} different friends to share a cozy activity. Everyone has a story worth hearing.', target: 'hangout', goal: 3, objectiveLabel: 'share a hangout with 3 different friends' },
  { title: 'A little time together', request: 'Spend a little time with {goal} different friends. Choose a stroll, a picnic, tea or stargazing.', target: 'hangout', goal: 2, objectiveLabel: 'share a hangout with 2 different friends' },
  { title: 'A constellation of company', request: 'Share a quiet activity with {goal} different friends and bring back a happy memory.', target: 'hangout', goal: 3, objectiveLabel: 'hang out with 3 different friends' }
];

export const FRIEND_QUESTS: readonly FriendQuest[] = WORLD_CHARACTERS.flatMap((friend, originalIndex) => {
  if (!QUEST_GIVER_IDS.includes(friend.id as (typeof QUEST_GIVER_IDS)[number])) return [];
  // Keep the original 64-character index stable so existing active quests retain their objective and reward after migration.
  const pattern = QUEST_PATTERNS[originalIndex % QUEST_PATTERNS.length];
  const favoriteGiftId = getFriendProfile(friend.id)?.favoriteGiftId ?? FRIEND_GIFTS[0].id;
  return [{
    id: 'quest-' + friend.id,
    friendId: friend.id,
    friendName: friend.name,
    title: friend.name + '’s ' + pattern.title,
    request: pattern.request.replace(/\{goal\}/g, String(pattern.goal)),
    target: pattern.target,
    goal: pattern.goal,
    objectiveLabel: pattern.objectiveLabel,
    reward: 5 + (originalIndex % 5),
    favoriteGiftId
  }];
});

const questByFriend = new Map(FRIEND_QUESTS.map((quest) => [quest.friendId, quest]));
const questById = new Map(FRIEND_QUESTS.map((quest) => [quest.id, quest]));
const giftById = new Map(FRIEND_GIFTS.map((gift) => [gift.id, gift]));
const replyCopy: Record<FriendReplyId, string> = {
  listen: 'You gave them time to finish their story. They seem glad you listened.',
  cheer: 'You shared a little encouragement. Their shoulders look lighter already.',
  joke: 'You shared a small joke. The two of you end up laughing together.'
};

export function getFriendQuest(friendId: string): FriendQuest | undefined {
  return questByFriend.get(friendId as WorldCharacterId);
}

export function createDefaultFriendAdventureState(): FriendAdventureState {
  return {
    schemaVersion: FRIEND_ADVENTURE_SCHEMA_VERSION,
    seeds: 8,
    activeQuest: null,
    completedQuestIds: [],
    friendship: {},
    repliesUsed: {},
    giftsGiven: 0,
    dailyInteractions: { townDate: null, repliesUsed: {}, giftedFriendIds: [] }
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafeQuestTargetId(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= 180 &&
    value.trim() === value &&
    !Array.from(value).some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    });
}

function isCanonicalTownDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidDailyFriendInteractions(value: unknown): value is DailyFriendInteractions {
  if (!isRecord(value) || !(value.townDate === null || isCanonicalTownDate(value.townDate)) ||
      !isRecord(value.repliesUsed) || !Array.isArray(value.giftedFriendIds)) return false;
  const replyEntries = Object.entries(value.repliesUsed);
  const allowedReplies = new Set<FriendReplyId>(['listen', 'cheer', 'joke']);
  if (replyEntries.length > WORLD_CHARACTERS.length ||
      !replyEntries.every(([id, replies]) => isWorldCharacterId(id) && Array.isArray(replies) &&
        replies.length <= 3 && replies.every((reply) => typeof reply === 'string' && allowedReplies.has(reply as FriendReplyId)) &&
        new Set(replies).size === replies.length)) return false;
  return value.giftedFriendIds.length <= WORLD_CHARACTERS.length &&
    value.giftedFriendIds.every((id) => isWorldCharacterId(id)) &&
    new Set(value.giftedFriendIds).size === value.giftedFriendIds.length;
}

export function isValidFriendAdventureState(value: unknown): value is FriendAdventureState {
  if (!isRecord(value) || value.schemaVersion !== FRIEND_ADVENTURE_SCHEMA_VERSION || !isValidDailyFriendInteractions(value.dailyInteractions)) return false;
  if (!Number.isInteger(value.seeds) || (value.seeds as number) < 0 || (value.seeds as number) > MAX_FRIEND_SEEDS) return false;
  if (!Number.isInteger(value.giftsGiven) || (value.giftsGiven as number) < 0 || (value.giftsGiven as number) > 10000) return false;
  if (!Array.isArray(value.completedQuestIds) || value.completedQuestIds.length > FRIEND_QUESTS.length) return false;

  const completed = value.completedQuestIds as unknown[];
  if (!completed.every((id) => typeof id === 'string' && questById.has(id))) return false;
  if (new Set(completed).size !== completed.length) return false;

  if (value.activeQuest !== null) {
    if (!isRecord(value.activeQuest) || typeof value.activeQuest.friendId !== 'string' ||
        !isWorldCharacterId(value.activeQuest.friendId) || typeof value.activeQuest.questId !== 'string') return false;
    const quest = questById.get(value.activeQuest.questId);
    const visited = value.activeQuest.visitedTargetIds;
    if (!quest || quest.friendId !== value.activeQuest.friendId ||
        !Number.isInteger(value.activeQuest.progress) || (value.activeQuest.progress as number) < 0 ||
        (value.activeQuest.progress as number) > quest.goal || completed.includes(quest.id) ||
        !Array.isArray(visited) || visited.length > quest.goal ||
        !visited.every(isSafeQuestTargetId) || new Set(visited).size !== visited.length ||
        (value.activeQuest.progress as number) < visited.length) return false;
    if (quest.target === 'walk' && visited.length !== 0) return false;
    if ((quest.target === 'friend' || quest.target === 'hangout') &&
        visited.some((id) => !isWorldCharacterId(id) || id === quest.friendId)) return false;
  }

  if (!isRecord(value.friendship)) return false;
  const friendshipEntries = Object.entries(value.friendship);
  if (friendshipEntries.length > WORLD_CHARACTERS.length ||
      !friendshipEntries.every(([id, bond]) => isWorldCharacterId(id) && Number.isInteger(bond) &&
        (bond as number) >= 0 && (bond as number) <= MAX_FRIEND_BOND)) return false;

  if (!isRecord(value.repliesUsed)) return false;
  const replyEntries = Object.entries(value.repliesUsed);
  const allowedReplies = new Set<FriendReplyId>(['listen', 'cheer', 'joke']);
  if (replyEntries.length > WORLD_CHARACTERS.length ||
      !replyEntries.every(([id, replies]) => isWorldCharacterId(id) && Array.isArray(replies) &&
        replies.length <= 3 && replies.every((reply) => typeof reply === 'string' && allowedReplies.has(reply as FriendReplyId)) &&
        new Set(replies).size === replies.length)) return false;
  return true;
}

export function parseFriendAdventureState(serialized: string): FriendAdventureState {
  if (serialized.length > 64 * 1024) throw new RangeError('Friend progress exceeds the 64 KB safety limit.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error('Friend progress contains invalid JSON.');
  }
  if (!isRecord(parsed)) throw new Error('Friend progress is invalid or unsupported.');

  if (parsed.schemaVersion === 3) {
    const migrated = {
      ...parsed,
      schemaVersion: FRIEND_ADVENTURE_SCHEMA_VERSION,
      dailyInteractions: { townDate: null, repliesUsed: {}, giftedFriendIds: [] }
    };
    if (!isValidFriendAdventureState(migrated)) throw new Error('Version 3 friend progress is invalid.');
    return {
      ...migrated,
      activeQuest: migrated.activeQuest ? { ...migrated.activeQuest, visitedTargetIds: [...migrated.activeQuest.visitedTargetIds] } : null,
      completedQuestIds: [...migrated.completedQuestIds],
      friendship: { ...migrated.friendship },
      repliesUsed: Object.fromEntries(Object.entries(migrated.repliesUsed).map(([id, replies]) => [id, [...replies]])),
      dailyInteractions: { townDate: null, repliesUsed: {}, giftedFriendIds: [] }
    };
  }

  if (parsed.schemaVersion === 1 || parsed.schemaVersion === 2) {
    const legacyVersion = parsed.schemaVersion;
    if (!Number.isInteger(parsed.seeds) || (parsed.seeds as number) < 0 || (parsed.seeds as number) > MAX_FRIEND_SEEDS ||
        !Number.isInteger(parsed.giftsGiven) || (parsed.giftsGiven as number) < 0 || (parsed.giftsGiven as number) > 10000 ||
        !Array.isArray(parsed.completedQuestIds) || !isRecord(parsed.friendship) || !isRecord(parsed.repliesUsed)) {
      throw new Error('Legacy friend progress is invalid.');
    }
    const friendshipEntries = Object.entries(parsed.friendship);
    if (friendshipEntries.length > WORLD_CHARACTERS.length ||
        !friendshipEntries.every(([id, bond]) => isWorldCharacterId(id) && Number.isInteger(bond) &&
          (bond as number) >= 0 && (bond as number) <= MAX_FRIEND_BOND)) {
      throw new Error('Legacy friendship data is invalid.');
    }
    const allowedReplies = new Set<FriendReplyId>(['listen', 'cheer', 'joke']);
    const replyEntries = Object.entries(parsed.repliesUsed);
    if (replyEntries.length > WORLD_CHARACTERS.length ||
        !replyEntries.every(([id, replies]) => isWorldCharacterId(id) && Array.isArray(replies) &&
          replies.length <= 3 && replies.every((reply) => typeof reply === 'string' && allowedReplies.has(reply as FriendReplyId)) &&
          new Set(replies).size === replies.length)) {
      throw new Error('Legacy reply data is invalid.');
    }
    const legacyCompleted = parsed.completedQuestIds as unknown[];
    if (legacyVersion === 2 &&
        (!legacyCompleted.every((id) => typeof id === 'string' && questById.has(id)) ||
         new Set(legacyCompleted).size !== legacyCompleted.length)) {
      throw new Error('Version 2 completed friend quests are invalid.');
    }
    // v1 historically filtered entries unknown to the installed quest catalog.
    const completedQuestIds = legacyVersion === 1
      ? [...new Set(legacyCompleted.filter((id): id is string => typeof id === 'string' && questById.has(id)))]
      : [...legacyCompleted as string[]];

    let activeQuest: ActiveFriendQuest | null = null;
    if (parsed.activeQuest !== null) {
      if (isRecord(parsed.activeQuest) && typeof parsed.activeQuest.questId === 'string' &&
          typeof parsed.activeQuest.friendId === 'string' && Number.isInteger(parsed.activeQuest.progress)) {
        const oldQuest = questById.get(parsed.activeQuest.questId);
        if (oldQuest && oldQuest.friendId === parsed.activeQuest.friendId &&
            (parsed.activeQuest.progress as number) >= 0 && (parsed.activeQuest.progress as number) <= oldQuest.goal &&
            !completedQuestIds.includes(oldQuest.id)) {
          activeQuest = {
            questId: oldQuest.id,
            friendId: oldQuest.friendId,
            progress: parsed.activeQuest.progress as number,
            // Old versions did not record IDs. Preserve existing progress and
            // deduplicate all objectives completed after this migration.
            visitedTargetIds: []
          };
        } else if (legacyVersion === 2) {
          throw new Error('Version 2 active friend quest is invalid.');
        }
      } else if (legacyVersion === 2) {
        throw new Error('Version 2 active friend quest is invalid.');
      }
    }

    const migrated: FriendAdventureState = {
      schemaVersion: FRIEND_ADVENTURE_SCHEMA_VERSION,
      seeds: parsed.seeds as number,
      activeQuest,
      completedQuestIds,
      friendship: { ...(parsed.friendship as Record<string, number>) },
      repliesUsed: Object.fromEntries(replyEntries.map(([id, replies]) => [id, [...(replies as FriendReplyId[])]])),
      giftsGiven: parsed.giftsGiven as number,
      dailyInteractions: { townDate: null, repliesUsed: {}, giftedFriendIds: [] }
    };
    if (!isValidFriendAdventureState(migrated)) throw new Error('Migrated friend progress is invalid.');
    return migrated;
  }

  // Older v4 clients recorded synthetic walk-action IDs even though the
  // canonical walk quest contract stores progress only. Recover that exact
  // legacy shape without discarding the player's already-earned progress.
  const activeQuestDefinition = parsed.activeQuest
    ? questById.get(parsed.activeQuest.questId)
    : undefined;
  const legacyWalkIds = parsed.activeQuest?.visitedTargetIds;
  const hasLegacyWalkProgress = activeQuestDefinition?.target === 'walk' &&
    Array.isArray(legacyWalkIds) &&
    legacyWalkIds.length === parsed.activeQuest?.progress &&
    legacyWalkIds.every((id, index) => id === 'walk-action:step-' + (index + 1));
  const normalized = hasLegacyWalkProgress && parsed.activeQuest
    ? { ...parsed, activeQuest: { ...parsed.activeQuest, visitedTargetIds: [] } }
    : parsed;

  if (!isValidFriendAdventureState(normalized)) throw new Error('Friend progress is invalid or unsupported.');
  return {
    ...normalized,
    activeQuest: normalized.activeQuest
      ? { ...normalized.activeQuest, visitedTargetIds: [...normalized.activeQuest.visitedTargetIds] }
      : null,
    completedQuestIds: [...normalized.completedQuestIds],
    friendship: { ...parsed.friendship },
    repliesUsed: Object.fromEntries(Object.entries(parsed.repliesUsed).map(([id, replies]) => [id, [...replies]])),
    dailyInteractions: {
      townDate: parsed.dailyInteractions.townDate,
      repliesUsed: Object.fromEntries(Object.entries(parsed.dailyInteractions.repliesUsed).map(([id, replies]) => [id, [...replies]])),
      giftedFriendIds: [...parsed.dailyInteractions.giftedFriendIds]
    }
  };
}

export function serializeFriendAdventureState(state: FriendAdventureState): string {
  if (!isValidFriendAdventureState(state)) throw new Error('Cannot save invalid friend progress.');
  return JSON.stringify(state);
}

function dailyStateForDate(state: FriendAdventureState, townDate: string): DailyFriendInteractions {
  if (!isCanonicalTownDate(townDate)) throw new Error('Town date must use the canonical YYYY-MM-DD format.');
  return state.dailyInteractions.townDate === townDate
    ? state.dailyInteractions
    : { townDate, repliesUsed: {}, giftedFriendIds: [] };
}

function withBond(state: FriendAdventureState, friendId: string, amount: number): Record<string, number> {
  return { ...state.friendship, [friendId]: Math.min(MAX_FRIEND_BOND, (state.friendship[friendId] ?? 0) + amount) };
}

/**
 * Reconcile the legacy Friend Adventure and NPC chat counters without losing
 * progress. Callers pass the higher observed score; this helper is monotonic
 * and clamps the shared relationship level to the existing 0..20 range.
 */
export function syncFriendshipBond(
  state: FriendAdventureState,
  friendId: string,
  observedBond: number
): { state: FriendAdventureState; changed: boolean } {
  if (!getFriendProfile(friendId) || !Number.isFinite(observedBond)) {
    return { state, changed: false };
  }
  const currentBond = state.friendship[friendId] ?? 0;
  const nextBond = Math.max(currentBond, Math.min(MAX_FRIEND_BOND, Math.max(0, Math.floor(observedBond))));
  if (nextBond === currentBond) return { state, changed: false };
  return {
    state: { ...state, friendship: { ...state.friendship, [friendId]: nextBond } },
    changed: true
  };
}

export function startFriendQuest(
  state: FriendAdventureState,
  friendId: string
): { state: FriendAdventureState; changed: boolean; message: string } {
  const quest = getFriendQuest(friendId);
  if (!quest) return { state, changed: false, message: 'This friend has no available request.' };
  if (state.completedQuestIds.includes(quest.id)) return { state, changed: false, message: 'You have already completed this friend’s request.' };
  if (state.activeQuest) return { state, changed: false, message: 'Finish your current request before accepting another.' };
  return {
    state: { ...state, activeQuest: { questId: quest.id, friendId: quest.friendId, progress: 0, visitedTargetIds: [] } },
    changed: true,
    message: quest.friendName + ' shared a request: ' + quest.objectiveLabel + '.'
  };
}

export function recordQuestProgress(
  state: FriendAdventureState,
  action: QuestAction,
  targetId?: string
): { state: FriendAdventureState; changed: boolean; readyToTurnIn: boolean; message: string } {
  const active = state.activeQuest;
  const quest = active ? questById.get(active.questId) : undefined;
  if (!active || !quest || quest.target !== action || active.progress >= quest.goal) {
    return { state, changed: false, readyToTurnIn: Boolean(active && quest && active.progress >= quest.goal), message: '' };
  }
  if (action !== 'walk') {
    if (!isSafeQuestTargetId(targetId)) {
      return { state, changed: false, readyToTurnIn: false, message: '' };
    }
    if ((action === 'friend' || action === 'hangout') &&
        (!isWorldCharacterId(targetId) || targetId === quest.friendId)) {
      return { state, changed: false, readyToTurnIn: false, message: '' };
    }
    if (active.visitedTargetIds.includes(targetId)) {
      return { state, changed: false, readyToTurnIn: false, message: '' };
    }
  }
  const progress = Math.min(quest.goal, active.progress + 1);
  // Walk quests count completed movement events; they do not have a
  // target identity to persist. Keeping synthetic IDs here made the v4
  // state fail its own validator and could break local save restoration.
  const visitedTargetIds = action === 'walk'
    ? []
    : [...active.visitedTargetIds, targetId as string];
  const next = { ...state, activeQuest: { ...active, progress, visitedTargetIds } };
  const readyToTurnIn = progress >= quest.goal;
  return {
    state: next,
    changed: true,
    readyToTurnIn,
    message: readyToTurnIn
      ? quest.friendName + '’s request is ready. Go back and talk to them to collect your reward!'
      : quest.friendName + '’s request: ' + progress + ' / ' + quest.goal + ' (' + quest.objectiveLabel + ').'
  };
}

export function turnInFriendQuest(
  state: FriendAdventureState,
  friendId: string
): { state: FriendAdventureState; changed: boolean; message: string } {
  const active = state.activeQuest;
  const quest = active ? questById.get(active.questId) : undefined;
  if (!active || !quest || active.friendId !== friendId) {
    return { state, changed: false, message: 'This is not the friend who gave you the active request.' };
  }
  if (active.progress < quest.goal) {
    return { state, changed: false, message: 'The request is not finished yet: ' + active.progress + ' / ' + quest.goal + '.' };
  }
  const next: FriendAdventureState = {
    ...state,
    seeds: Math.min(MAX_FRIEND_SEEDS, state.seeds + quest.reward),
    activeQuest: null,
    completedQuestIds: [...state.completedQuestIds, quest.id],
    friendship: withBond(state, friendId, 2)
  };
  return {
    state: next,
    changed: true,
    message: quest.friendName + ' is delighted! You earned ' + quest.reward + ' Star Seeds and 2 friendship points.'
  };
}

export function giveFriendGift(
  state: FriendAdventureState,
  friendId: string,
  giftId: string,
  townDate = '1970-01-01'
): { state: FriendAdventureState; changed: boolean; message: string } {
  const gift = giftById.get(giftId as FriendGiftId);
  const profile = getFriendProfile(friendId);
  if (!profile || !gift) return { state, changed: false, message: 'Choose a valid friend and gift.' };
  let daily: DailyFriendInteractions;
  try { daily = dailyStateForDate(state, townDate); }
  catch { return { state, changed: false, message: 'The town calendar is unavailable. Please try again.' }; }
  if (daily.giftedFriendIds.includes(friendId)) {
    return { state, changed: false, message: 'You have already given a gift to ' + profile.name + ' today.' };
  }
  if (state.seeds < gift.cost) return { state, changed: false, message: 'You need ' + gift.cost + ' Star Seeds to give this gift.' };
  const favorite = profile.favoriteGiftId === gift.id;
  const disliked = profile.dislikedGiftId === gift.id;
  const bondGain = favorite ? 2 : disliked ? 0 : 1;
  const next: FriendAdventureState = {
    ...state,
    seeds: state.seeds - gift.cost,
    giftsGiven: Math.min(10000, state.giftsGiven + 1),
    friendship: withBond(state, friendId, bondGain),
    dailyInteractions: { ...daily, giftedFriendIds: [...daily.giftedFriendIds, friendId] }
  };
  return {
    state: next,
    changed: true,
    message: disliked
      ? profile.name + ' appreciates the thought, but ' + gift.label + ' is not really their thing. +0 friendship.'
      : profile.name + ' loved the ' + gift.label + (favorite ? ' — it is one of their favorites! +' : '. +') + bondGain + ' friendship.'
  };
}

export function chooseFriendReply(
  state: FriendAdventureState,
  friendId: string,
  reply: FriendReplyId,
  townDate = '1970-01-01'
): { state: FriendAdventureState; changed: boolean; message: string } {
  const profile = getFriendProfile(friendId);
  if (!profile || !(['listen', 'cheer', 'joke'] as const).includes(reply)) {
    return { state, changed: false, message: 'Choose a valid reply.' };
  }
  let daily: DailyFriendInteractions;
  try { daily = dailyStateForDate(state, townDate); }
  catch { return { state, changed: false, message: 'The town calendar is unavailable. Please try again.' }; }
  const usedToday = daily.repliesUsed[friendId] ?? [];
  if (usedToday.includes(reply)) {
    return { state, changed: false, message: 'You have already shared that kind of reply with ' + profile.name + '.' };
  }
  const used = state.repliesUsed[friendId] ?? [];
  const next: FriendAdventureState = {
    ...state,
    friendship: withBond(state, friendId, 1),
    repliesUsed: { ...state.repliesUsed, [friendId]: used.includes(reply) ? used : [...used, reply] },
    dailyInteractions: {
      ...daily,
      repliesUsed: { ...daily.repliesUsed, [friendId]: [...usedToday, reply] }
    }
  };
  return { state: next, changed: true, message: profile.name + ': ' + replyCopy[reply] };
}
