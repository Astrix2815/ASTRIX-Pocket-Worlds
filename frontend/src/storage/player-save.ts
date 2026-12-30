import {
  createDefaultPlayerProfile,
  parsePlayerProfile,
  serializePlayerProfile,
  type PlayerProfile
} from '../core/player-profile';
import {
  createDefaultFriendAdventureState,
  parseFriendAdventureState,
  serializeFriendAdventureState,
  type FriendAdventureState
} from '../game/friend-adventures';
import {
  createDefaultStorybookProgress,
  parseStorybookProgress,
  serializeStorybookProgress,
  type StorybookProgress
} from '../game/storybook';
import {
  createDefaultNpcChatSave,
  parseNpcChatSave,
  serializeNpcChatSave,
  type NpcChatSave
} from '../game/npc-chat';
import {
  createDefaultInventory,
  parseInventoryState,
  serializeInventoryState,
  type InventoryState
} from '../game/inventory';
import {
  createDefaultEstateState,
  parseEstateState,
  serializeEstateState,
  type EstateState
} from '../game/estate';
import { createDefaultWorldClock, parseWorldClock, serializeWorldClock, type WorldClockState } from '../core/world-clock';
import {
  createDefaultFarmState,
  migrateLegacyFarmState,
  parseFarmState,
  serializeFarmState,
  type FarmState
} from '../game/farm-state';
import {
  createDefaultPlayerCharacterCollection,
  parsePlayerCharacterCollection,
  serializePlayerCharacterCollection,
  type PlayerCharacterCollection
} from '../game/player-character';
import {
  parseLegacyWorldseedGardenSave,
  WORLDSEED_GARDEN_STORAGE_KEY,
  WORLDSEED_STARTER_SPECIES_IDS
} from '../game/nexus-worldseed';
import {
  createDefaultNexusWorldSystemsSave,
  parseNexusWorldSystemsSave,
  serializeNexusWorldSystemsSave,
  type NexusWorldSystemsSave
} from '../game/nexus-world-systems-save';

export const PLAYER_SAVE_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v8';
export const LEGACY_PLAYER_SAVE_V7_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v7';
export const LEGACY_PLAYER_SAVE_V6_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v6';
export const LEGACY_PLAYER_SAVE_V5_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v5';
export const LEGACY_PLAYER_SAVE_V4_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v4';
export const LEGACY_PLAYER_SAVE_V3_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v3';
export const LEGACY_PLAYER_SAVE_V2_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v2';
export const CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY = 'astrix-pocket-worlds:player-save:recovery:v1';
export const LEGACY_PLAYER_SAVE_V1_STORAGE_KEY = 'astrix-pocket-worlds:player-save:v1';
export const LEGACY_PLAYER_PROFILE_STORAGE_KEY = 'astrix-pocket-worlds:player-profile:v1';
export const LEGACY_FRIEND_ADVENTURE_STORAGE_KEY = 'astrix-pocket-worlds:friend-adventures:v1';
export const LEGACY_STORYBOOK_STORAGE_KEY = 'astrix-pocket-worlds:storybook:v1';
export const LEGACY_NPC_CHAT_STORAGE_KEY = 'astrix-pocket-worlds:npc-chat:v1';
export const PLAYER_SAVE_SCHEMA_VERSION = 8 as const;
export const MAX_PLAYER_SAVE_BYTES = 512 * 1024;

export interface PlayerSaveDocument {
  schemaVersion: typeof PLAYER_SAVE_SCHEMA_VERSION;
  updatedAt: string;
  profile: PlayerProfile;
  friendAdventure: FriendAdventureState;
  storybook: StorybookProgress;
  npcChat: NpcChatSave;
  inventory: InventoryState;
  estate: EstateState;
  farm: FarmState;
  worldClock: WorldClockState;
  playerCharacters: PlayerCharacterCollection;
  activePlayerCharacterId: string | null;
  worldSystems: NexusWorldSystemsSave;
}

type PlayerSavePatch = Partial<Pick<PlayerSaveDocument, 'profile' | 'friendAdventure' | 'storybook' | 'npcChat' | 'inventory' | 'estate' | 'farm' | 'worldClock' | 'playerCharacters' | 'activePlayerCharacterId' | 'worldSystems'>>;
type PlayerSaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Reconcile the two historical relationship fields at the Player Save boundary.
 * Friend Adventure's friendship map is the canonical persisted bond; NPC Chat's
 * rapport remains a compatibility projection used by the dialogue engine.
 *
 * The maximum observed value wins so older saves never lose earned progress.
 * This helper deliberately preserves every non-relationship part of each
 * conversation (message history, likes, intent history, hangouts and moments).
 */
function reconcilePlayerRelationshipBonds(
  friendAdventure: FriendAdventureState,
  npcChat: NpcChatSave
): { friendAdventure: FriendAdventureState; npcChat: NpcChatSave } {
  const friendship = { ...friendAdventure.friendship };
  const conversations = { ...npcChat.conversations };
  const residentIds = new Set([...Object.keys(friendship), ...Object.keys(conversations)]);

  for (const residentId of residentIds) {
    const memory = conversations[residentId];
    const friendBond = friendship[residentId] ?? 0;
    const chatBond = memory?.rapport ?? 0;
    const canonicalBond = Math.max(friendBond, chatBond);

    // Do not create empty zero-valued entries for residents with no relationship history.
    if (Object.prototype.hasOwnProperty.call(friendship, residentId) || canonicalBond > 0) {
      friendship[residentId] = canonicalBond;
    }
    if (memory && memory.rapport !== canonicalBond) {
      conversations[residentId] = { ...memory, rapport: canonicalBond };
    }
  }

  return {
    friendAdventure: { ...friendAdventure, friendship },
    npcChat: { ...npcChat, conversations }
  };
}

export function createDefaultPlayerSave(now = new Date()): PlayerSaveDocument {
  return {
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: now.toISOString(),
    profile: createDefaultPlayerProfile(),
    friendAdventure: createDefaultFriendAdventureState(),
    storybook: createDefaultStorybookProgress(),
    npcChat: createDefaultNpcChatSave(),
    inventory: createDefaultInventory(),
    estate: createDefaultEstateState(),
    farm: createDefaultFarmState(),
    worldClock: createDefaultWorldClock(now),
    playerCharacters: createDefaultPlayerCharacterCollection(),
    activePlayerCharacterId: null,
    worldSystems: createDefaultNexusWorldSystemsSave()
  };
}

export function serializePlayerSave(save: PlayerSaveDocument): string {
  if (save.schemaVersion !== PLAYER_SAVE_SCHEMA_VERSION ||
      !Number.isFinite(Date.parse(save.updatedAt))) {
    throw new Error('Cannot save an invalid player save document.');
  }
  const parsedFriendAdventure = parseFriendAdventureState(serializeFriendAdventureState(save.friendAdventure));
  const parsedNpcChat = parseNpcChatSave(serializeNpcChatSave(save.npcChat));
  const social = reconcilePlayerRelationshipBonds(parsedFriendAdventure, parsedNpcChat);
  const normalized = {
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: save.updatedAt,
    profile: parsePlayerProfile(serializePlayerProfile(save.profile)),
    friendAdventure: social.friendAdventure,
    storybook: parseStorybookProgress(serializeStorybookProgress(save.storybook)),
    npcChat: social.npcChat,
    inventory: parseInventoryState(serializeInventoryState(save.inventory)),
    estate: parseEstateState(serializeEstateState(save.estate)),
    farm: parseFarmState(serializeFarmState(save.farm)),
    worldClock: parseWorldClock(serializeWorldClock(save.worldClock)),
    playerCharacters: parsePlayerCharacterCollection(serializePlayerCharacterCollection(save.playerCharacters)),
    activePlayerCharacterId: save.activePlayerCharacterId,
    worldSystems: parseNexusWorldSystemsSave(JSON.parse(serializeNexusWorldSystemsSave(save.worldSystems)))
  };
  if (normalized.activePlayerCharacterId !== null &&
      !normalized.playerCharacters.characters.some((character) => character.id === normalized.activePlayerCharacterId)) {
    throw new Error('Active player character must exist in the saved character collection.');
  }
  const serialized = JSON.stringify(normalized);
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_SAVE_BYTES) {
    throw new RangeError('Player save exceeds the 512 KB safety limit.');
  }
  return serialized;
}

export function parsePlayerSave(serialized: string): PlayerSaveDocument {
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_SAVE_BYTES) {
    throw new RangeError('Player save exceeds the 512 KB safety limit.');
  }
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error('Player save contains invalid JSON.');
  }
  if (typeof value !== 'object' || value === null) {
    throw new Error('Player save document is invalid.');
  }
  const candidate = value as Record<string, unknown>;
  if (![2, 3, 4, 5, 6, 7, PLAYER_SAVE_SCHEMA_VERSION].includes(candidate.schemaVersion as number) ||
      typeof candidate.updatedAt !== 'string' ||
      !Number.isFinite(Date.parse(candidate.updatedAt)) ||
      typeof candidate.profile !== 'object' || candidate.profile === null ||
      typeof candidate.friendAdventure !== 'object' || candidate.friendAdventure === null ||
      typeof candidate.storybook !== 'object' || candidate.storybook === null ||
      typeof candidate.npcChat !== 'object' || candidate.npcChat === null ||
      (((candidate.schemaVersion as number) >= 3) &&
        (typeof candidate.inventory !== 'object' || candidate.inventory === null)) ||
      (((candidate.schemaVersion as number) >= 4) &&
        (typeof candidate.estate !== 'object' || candidate.estate === null)) ||
      (((candidate.schemaVersion as number) >= 5) &&
        (typeof candidate.farm !== 'object' || candidate.farm === null)) ||
      (((candidate.schemaVersion as number) >= 6) &&
        (typeof candidate.worldClock !== 'object' || candidate.worldClock === null)) ||
      ((candidate.schemaVersion as number) >= 7 &&
        (typeof candidate.playerCharacters !== 'object' || candidate.playerCharacters === null ||
         !(candidate.activePlayerCharacterId === null || typeof candidate.activePlayerCharacterId === 'string'))) ||
      ((candidate.schemaVersion as number) >= 8 &&
        (typeof candidate.worldSystems !== 'object' || candidate.worldSystems === null))) {
    throw new Error('Player save document is invalid or unsupported.');
  }

  const profile = parsePlayerProfile(JSON.stringify(candidate.profile));
  const parsedFriendAdventure = parseFriendAdventureState(JSON.stringify(candidate.friendAdventure));
  const storybook = parseStorybookProgress(JSON.stringify(candidate.storybook));
  const parsedNpcChat = parseNpcChatSave(JSON.stringify(candidate.npcChat));
  const social = reconcilePlayerRelationshipBonds(parsedFriendAdventure, parsedNpcChat);
  const friendAdventure = social.friendAdventure;
  const npcChat = social.npcChat;
  const inventory = candidate.schemaVersion === 2
    ? createDefaultInventory()
    : parseInventoryState(JSON.stringify(candidate.inventory));
  const estate = (candidate.schemaVersion as number) >= 4
    ? parseEstateState(JSON.stringify(candidate.estate))
    : createDefaultEstateState();
  const migratedFarm = candidate.schemaVersion === 4
    ? migrateLegacyFarmState(inventory)
    : null;
  const normalizedInventory = migratedFarm?.inventory ?? inventory;
  const farm = (candidate.schemaVersion as number) >= 5
    ? parseFarmState(JSON.stringify(candidate.farm))
    : migratedFarm?.farm ?? createDefaultFarmState();
  const worldClock = (candidate.schemaVersion as number) >= 6
    ? parseWorldClock(JSON.stringify(candidate.worldClock))
    : createDefaultWorldClock(new Date(candidate.updatedAt));
  const playerCharacters = (candidate.schemaVersion as number) >= 7
    ? parsePlayerCharacterCollection(JSON.stringify(candidate.playerCharacters))
    : createDefaultPlayerCharacterCollection();
  const activePlayerCharacterId = (candidate.schemaVersion as number) >= 7
    ? candidate.activePlayerCharacterId as string | null
    : null;
  const worldSystems = (candidate.schemaVersion as number) >= 8
    ? parseNexusWorldSystemsSave(candidate.worldSystems)
    : createDefaultNexusWorldSystemsSave();
  if (activePlayerCharacterId !== null &&
      !playerCharacters.characters.some((character) => character.id === activePlayerCharacterId)) {
    throw new Error('Player save active character does not exist in its collection.');
  }

  return {
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: candidate.updatedAt,
    profile,
    friendAdventure,
    storybook,
    npcChat,
    // v2 predates inventory; v3 predates estate; v4 stores planter markers in
    // bounded harvest history. v4 migration moves those markers into Farm v1.
    // v5 has Farm v1; v6 adds the UTC+7 deterministic simulation clock;
    // v7 adds a bounded player-owned character collection; v8 stores Nexus world-life progress.
    inventory: normalizedInventory,
    estate,
    farm,
    worldClock,
    playerCharacters,
    activePlayerCharacterId,
    worldSystems
  };
}

function preserveMalformedCurrentSave(storage: PlayerSaveStorage): void {
  const current = storage.getItem(PLAYER_SAVE_STORAGE_KEY);
  if (current === null) return;

  try {
    parsePlayerSave(current);
    return;
  } catch {
    // A malformed or unsupported current save must be preserved before replacement.
  }

  const recovery = storage.getItem(CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY);
  if (recovery === current) return;
  if (recovery !== null) {
    throw new Error('A previous player-save recovery snapshot already exists; refusing to overwrite unrecovered data.');
  }
  // If this write fails (for example, quota exhaustion), callers must leave the
  // original current save untouched instead of silently replacing it with defaults.
  storage.setItem(CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY, current);
}

function readLegacyValue<T>(
  storage: PlayerSaveStorage,
  key: string,
  parse: (serialized: string) => T,
  fallback: T
): { value: T; migrated: boolean } {
  try {
    const raw = storage.getItem(key);
    if (!raw) return { value: fallback, migrated: false };
    return { value: parse(raw), migrated: true };
  } catch {
    // Keep malformed legacy data in place for recovery rather than deleting it.
    return { value: fallback, migrated: false };
  }
}

function parseLegacyPlayerSaveV1Profile(serialized: string): PlayerProfile {
  const value: unknown = JSON.parse(serialized);
  if (!value || typeof value !== 'object' || (value as Record<string, unknown>).schemaVersion !== 1) {
    throw new Error('Unsupported legacy player save.');
  }
  return parsePlayerProfile(JSON.stringify((value as Record<string, unknown>).profile));
}

function worldseedGardenHasProgress(save: NexusWorldSystemsSave): boolean {
  return save.worldseedJournal.length > 0 ||
    save.worldseedGarden.unlockedSpecies.length > WORLDSEED_STARTER_SPECIES_IDS.length ||
    Object.values(save.worldseedGarden.plots).some((plot) => plot.speciesId !== null);
}

function hasImportableLegacyWorldseedGarden(
  storage: PlayerSaveStorage,
  save: PlayerSaveDocument
): boolean {
  if (worldseedGardenHasProgress(save.worldSystems)) return false;
  const raw = storage.getItem(WORLDSEED_GARDEN_STORAGE_KEY);
  if (raw === null) return false;
  try {
    parseLegacyWorldseedGardenSave(raw);
    return true;
  } catch {
    return false;
  }
}

function mergeLegacyWorldseedGarden(
  storage: PlayerSaveStorage,
  save: PlayerSaveDocument
): PlayerSaveDocument {
  if (worldseedGardenHasProgress(save.worldSystems)) return save;
  const raw = storage.getItem(WORLDSEED_GARDEN_STORAGE_KEY);
  if (raw === null) return save;
  try {
    const legacy = parseLegacyWorldseedGardenSave(raw);
    return {
      ...save,
      worldSystems: {
        ...save.worldSystems,
        worldseedGarden: legacy.garden,
        worldseedJournal: legacy.journal
      }
    };
  } catch {
    // Keep invalid standalone bytes untouched for manual recovery.
    return save;
  }
}

function removeValidLegacyPlayerKeys(storage: PlayerSaveStorage): void {
  const validators: Array<{ key: string; validate: (serialized: string) => unknown }> = [
    { key: LEGACY_PLAYER_SAVE_V7_STORAGE_KEY, validate: parsePlayerSave },
    { key: LEGACY_PLAYER_SAVE_V6_STORAGE_KEY, validate: parsePlayerSave },
    { key: LEGACY_PLAYER_SAVE_V5_STORAGE_KEY, validate: parsePlayerSave },
    { key: LEGACY_PLAYER_SAVE_V4_STORAGE_KEY, validate: parsePlayerSave },
    { key: LEGACY_PLAYER_SAVE_V3_STORAGE_KEY, validate: parsePlayerSave },
    { key: LEGACY_PLAYER_SAVE_V2_STORAGE_KEY, validate: parsePlayerSave },
    { key: LEGACY_PLAYER_SAVE_V1_STORAGE_KEY, validate: parseLegacyPlayerSaveV1Profile },
    { key: LEGACY_PLAYER_PROFILE_STORAGE_KEY, validate: parsePlayerProfile },
    { key: LEGACY_FRIEND_ADVENTURE_STORAGE_KEY, validate: parseFriendAdventureState },
    { key: LEGACY_STORYBOOK_STORAGE_KEY, validate: parseStorybookProgress },
    { key: LEGACY_NPC_CHAT_STORAGE_KEY, validate: parseNpcChatSave },
  ];
  for (const entry of validators) {
    const raw = storage.getItem(entry.key);
    if (raw === null) continue;
    try {
      entry.validate(raw);
      storage.removeItem(entry.key);
    } catch {
      // Never delete malformed or unsupported legacy bytes during cleanup.
    }
  }
}

/**
 * Load one player-owned save document. Migrate the former profile, NPC bonds,
 * Storybook progress, NPC conversations, inventory, estate, farm, WorldClock and player-owned characters and Nexus world systems together. Legacy
 * keys are removed only after the complete v8 document has been written successfully.
 */
export function readPlayerSave(storage: PlayerSaveStorage): PlayerSaveDocument {
  try {
    const current = storage.getItem(PLAYER_SAVE_STORAGE_KEY);
    if (current !== null) {
      const parsed = parsePlayerSave(current);
      if (!hasImportableLegacyWorldseedGarden(storage, parsed)) return parsed;
      try {
        return writePlayerSave(storage, parsed);
      } catch {
        // Keep returning the last valid v8 document; the untouched legacy Garden key can retry later.
        return parsed;
      }
    }
  } catch {
    // Preserve a malformed current save before any later write replaces it.
  }

  // v7 already contains player-owned characters; v8 adds Nexus world-life progress.
  // Never remove v7 bytes until the complete v8 document has been persisted.
  const legacyV7Raw = storage.getItem(LEGACY_PLAYER_SAVE_V7_STORAGE_KEY);
  if (legacyV7Raw !== null) {
    try {
      const legacyV7 = parsePlayerSave(legacyV7Raw);
      const migratedV7: PlayerSaveDocument = {
        ...legacyV7,
        schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        worldSystems: createDefaultNexusWorldSystemsSave()
      };
      return writePlayerSave(storage, migratedV7);
    } catch {
      // Keep unsupported or malformed v7 bytes untouched for recovery.
    }
  }

  const legacyV6Raw = storage.getItem(LEGACY_PLAYER_SAVE_V6_STORAGE_KEY);
  if (legacyV6Raw !== null) {
    try {
      const legacyV6 = parsePlayerSave(legacyV6Raw);
      const migratedV6: PlayerSaveDocument = {
        ...legacyV6,
        schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        playerCharacters: createDefaultPlayerCharacterCollection(),
        activePlayerCharacterId: null
      };
      return writePlayerSave(storage, migratedV6);
    } catch {
      // Keep unsupported or malformed v6 bytes untouched for recovery.
    }
  }

  // v5 is the latest legacy envelope with durable Farm v1. Initialize the
  // simulation clock from its last saved timestamp once, then preserve that
  // simulated instant instead of performing offline catch-up.
  const legacyV5Raw = storage.getItem(LEGACY_PLAYER_SAVE_V5_STORAGE_KEY);
  if (legacyV5Raw !== null) {
    try {
      const legacyV5 = parsePlayerSave(legacyV5Raw);
      const migratedV5: PlayerSaveDocument = {
        ...legacyV5,
        schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString()
      };
      return writePlayerSave(storage, migratedV5);
    } catch {
      // Keep unsupported or malformed v5 bytes untouched for recovery.
    }
  }

  // v4 is the latest older envelope with estate and the original planter.
  // parsePlayerSave migrates the planter markers into Farm v1 before the old
  // v4 key is removed. The original v4 bytes remain available if writing fails.
  const legacyV4Raw = storage.getItem(LEGACY_PLAYER_SAVE_V4_STORAGE_KEY);
  if (legacyV4Raw !== null) {
    try {
      const legacyV4 = parsePlayerSave(legacyV4Raw);
      const migratedV4: PlayerSaveDocument = {
        ...legacyV4,
        schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString()
      };
      return writePlayerSave(storage, migratedV4);
    } catch {
      // Keep unsupported or malformed v4 bytes untouched for recovery.
    }
  }

  // v3 has inventory but predates estate and farm. Preserve every existing
  // section and add only the new sections' safe defaults.
  const legacyV3Raw = storage.getItem(LEGACY_PLAYER_SAVE_V3_STORAGE_KEY);
  if (legacyV3Raw !== null) {
    try {
      const legacyV3 = parsePlayerSave(legacyV3Raw);
      const migratedV3: PlayerSaveDocument = {
        ...legacyV3,
        schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        farm: createDefaultFarmState()
      };
      return writePlayerSave(storage, migratedV3);
    } catch {
      // Keep unsupported or malformed v3 bytes untouched for recovery.
    }
  }

  // Player save v2 predates inventory. Migrate it before consulting older
  // standalone keys so all player-owned progress survives.
  const legacyV2Raw = storage.getItem(LEGACY_PLAYER_SAVE_V2_STORAGE_KEY);
  if (legacyV2Raw !== null) {
    try {
      const legacyV2 = parsePlayerSave(legacyV2Raw);
      const migratedV2: PlayerSaveDocument = {
        ...legacyV2,
        schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
        inventory: createDefaultInventory(),
        estate: createDefaultEstateState(),
        farm: createDefaultFarmState(),
        updatedAt: new Date().toISOString()
      };
      return writePlayerSave(storage, migratedV2);
    } catch {
      // Keep unsupported or malformed v2 bytes untouched; older valid keys may still recover data.
    }
  }

  let profile = createDefaultPlayerProfile();
  let migratedKeys: string[] = [];

  const legacyV1 = readLegacyValue(
    storage,
    LEGACY_PLAYER_SAVE_V1_STORAGE_KEY,
    parseLegacyPlayerSaveV1Profile,
    createDefaultPlayerProfile()
  );
  if (legacyV1.migrated) {
    profile = legacyV1.value;
    migratedKeys.push(LEGACY_PLAYER_SAVE_V1_STORAGE_KEY);
  }

  const legacyProfile = readLegacyValue(
    storage, LEGACY_PLAYER_PROFILE_STORAGE_KEY, parsePlayerProfile, profile
  );
  if (legacyProfile.migrated) {
    profile = legacyProfile.value;
    migratedKeys.push(LEGACY_PLAYER_PROFILE_STORAGE_KEY);
  }

  const friendAdventure = readLegacyValue(
    storage, LEGACY_FRIEND_ADVENTURE_STORAGE_KEY, parseFriendAdventureState, createDefaultFriendAdventureState()
  );
  const storybook = readLegacyValue(
    storage, LEGACY_STORYBOOK_STORAGE_KEY, parseStorybookProgress, createDefaultStorybookProgress()
  );
  const npcChat = readLegacyValue(
    storage, LEGACY_NPC_CHAT_STORAGE_KEY, parseNpcChatSave, createDefaultNpcChatSave()
  );
  if (friendAdventure.migrated) migratedKeys.push(LEGACY_FRIEND_ADVENTURE_STORAGE_KEY);
  if (storybook.migrated) migratedKeys.push(LEGACY_STORYBOOK_STORAGE_KEY);
  if (npcChat.migrated) migratedKeys.push(LEGACY_NPC_CHAT_STORAGE_KEY);

  const migrated: PlayerSaveDocument = {
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    profile,
    friendAdventure: friendAdventure.value,
    storybook: storybook.value,
    npcChat: npcChat.value,
    inventory: createDefaultInventory(),
    estate: createDefaultEstateState(),
    farm: createDefaultFarmState(),
    worldClock: createDefaultWorldClock(),
    playerCharacters: createDefaultPlayerCharacterCollection(),
    activePlayerCharacterId: null,
    worldSystems: createDefaultNexusWorldSystemsSave()
  };
  try {
    return writePlayerSave(storage, migrated);
  } catch {
    // Storage quota/privacy mode: retain every legacy key for the next load.
    return migrated;
  }
}

export function writePlayerSave(
  storage: PlayerSaveStorage,
  save: PlayerSaveDocument,
  now = new Date()
): PlayerSaveDocument {
  const shouldRemoveLegacyGarden = hasImportableLegacyWorldseedGarden(storage, save);
  const next = mergeLegacyWorldseedGarden(storage, {
    ...save,
    schemaVersion: PLAYER_SAVE_SCHEMA_VERSION,
    updatedAt: now.toISOString()
  });
  // Return the same reconciled document that is committed to storage. This
  // keeps callers from observing stale relationship mirrors after a write.
  const serialized = serializePlayerSave(next);
  const committed = parsePlayerSave(serialized);
  preserveMalformedCurrentSave(storage);
  storage.setItem(PLAYER_SAVE_STORAGE_KEY, serialized);
  removeValidLegacyPlayerKeys(storage);
  if (shouldRemoveLegacyGarden) {
    try { storage.removeItem(WORLDSEED_GARDEN_STORAGE_KEY); }
    catch { /* The committed v8 save already contains the imported Garden. */ }
  }
  return committed;
}

export function updatePlayerSave(
  storage: PlayerSaveStorage,
  patch: PlayerSavePatch,
  now = new Date()
): PlayerSaveDocument {
  const current = readPlayerSave(storage);
  return writePlayerSave(storage, { ...current, ...patch }, now);
}
