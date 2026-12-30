import { describe, expect, it } from 'vitest';
import {
  LEGACY_FRIEND_ADVENTURE_STORAGE_KEY,
  LEGACY_NPC_CHAT_STORAGE_KEY,
  LEGACY_PLAYER_PROFILE_STORAGE_KEY,
  LEGACY_PLAYER_SAVE_V1_STORAGE_KEY,
  LEGACY_PLAYER_SAVE_V2_STORAGE_KEY,
  LEGACY_PLAYER_SAVE_V3_STORAGE_KEY,
  LEGACY_PLAYER_SAVE_V4_STORAGE_KEY,
  LEGACY_PLAYER_SAVE_V5_STORAGE_KEY,
  LEGACY_PLAYER_SAVE_V7_STORAGE_KEY,
  LEGACY_PLAYER_SAVE_V6_STORAGE_KEY,
  LEGACY_STORYBOOK_STORAGE_KEY,
  CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY,
  PLAYER_SAVE_STORAGE_KEY,
  parsePlayerSave,
  readPlayerSave,
  serializePlayerSave,
  updatePlayerSave,
  writePlayerSave
} from '../src/storage/player-save';
import {
  createDefaultPlayerProfile,
  withPlayerDisplayName,
  withPlayerPosition
} from '../src/core/player-profile';
import { createDefaultFriendAdventureState } from '../src/game/friend-adventures';
import { createDefaultStorybookProgress } from '../src/game/storybook';
import { createDefaultNpcChatMemory, createDefaultNpcChatSave, type NpcChatMemory } from '../src/game/npc-chat';
import { addInventoryItem, createDefaultInventory } from '../src/game/inventory';
import { createDefaultEstateState } from '../src/game/estate';
import { createDefaultFarmState } from '../src/game/farm-state';
import { createDefaultWorldClock } from '../src/core/world-clock';
import { createDefaultPlayerCharacterCollection, confirmPlayerCharacterDraft, createPlayerCharacterId, parsePlayerCharacterDraft } from '../src/game/player-character';
import { createDefaultNexusWorldSystemsSave } from '../src/game/nexus-world-systems-save';
import { createNexusActivityProgress, recordNexusActivityAction } from '../src/game/nexus-activity-progress';
import {
  WORLDSEED_GARDEN_STORAGE_KEY,
  WORLDSEED_PLOT_IDS,
  createWorldseedGarden,
  plantWorldseed
} from '../src/game/nexus-worldseed';

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    values
  };
}

describe('versioned player save document', () => {
  it('round-trips profile, friend bonds, Storybook progress and NPC memory together', () => {
    const profile = withPlayerPosition(
      withPlayerDisplayName(createDefaultPlayerProfile(), 'Mira'),
      'meadow',
      { x: 4, y: 7 }
    );
    const friendAdventure = { ...createDefaultFriendAdventureState(), seeds: 19 };
    const storybook = { ...createDefaultStorybookProgress(), storiesHeard: 3 };
    const npcChat = createDefaultNpcChatSave();
    const inventory = addInventoryItem(createDefaultInventory(), 'wood', 7).inventory;
    const serialized = serializePlayerSave({
      schemaVersion: 8,
      updatedAt: '2026-12-22T00:00:00.000Z',
      profile,
      friendAdventure,
      storybook,
      npcChat,
      inventory,
      estate: createDefaultEstateState(),
      farm: createDefaultFarmState(),
      worldClock: createDefaultWorldClock(new Date('2026-12-22T00:00:00.000Z')),
      playerCharacters: createDefaultPlayerCharacterCollection(),
      activePlayerCharacterId: null,
      worldSystems: createDefaultNexusWorldSystemsSave()
    });
    const parsed = parsePlayerSave(serialized);
    expect(parsed.profile).toEqual(profile);
    expect(parsed.friendAdventure).toEqual(friendAdventure);
    expect(parsed.storybook).toEqual(storybook);
    expect(parsed.npcChat).toEqual(npcChat);
    expect(parsed.inventory).toEqual(inventory);
  });


  it('migrates Player Save v7 to v8 without losing characters and adds bounded world systems', () => {
    const characterCollection = createDefaultPlayerCharacterCollection();
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'V7 World Builder');
    const v7 = {
      schemaVersion: 7,
      updatedAt: '2026-12-28T12:00:00.000Z',
      profile,
      friendAdventure: { ...createDefaultFriendAdventureState(), seeds: 29 },
      storybook: { ...createDefaultStorybookProgress(), storiesHeard: 9 },
      npcChat: createDefaultNpcChatSave(),
      inventory: addInventoryItem(createDefaultInventory(), 'wood', 17).inventory,
      estate: { ...createDefaultEstateState(), coins: 1370 },
      farm: createDefaultFarmState(),
      worldClock: createDefaultWorldClock(new Date('2026-12-28T12:00:00.000Z')),
      playerCharacters: characterCollection,
      activePlayerCharacterId: null
    };
    const storage = memoryStorage({
      [LEGACY_PLAYER_SAVE_V7_STORAGE_KEY]: JSON.stringify(v7)
    });

    const migrated = readPlayerSave(storage);

    expect(migrated.schemaVersion).toBe(8);
    expect(migrated.profile).toEqual(profile);
    expect(migrated.friendAdventure.seeds).toBe(29);
    expect(migrated.storybook.storiesHeard).toBe(9);
    expect(migrated.inventory).toEqual(v7.inventory);
    expect(migrated.estate.coins).toBe(1370);
    expect(migrated.farm).toEqual(v7.farm);
    expect(migrated.worldClock).toEqual(v7.worldClock);
    expect(migrated.playerCharacters).toEqual(characterCollection);
    expect(migrated.worldSystems).toEqual(createDefaultNexusWorldSystemsSave());
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V7_STORAGE_KEY)).toBeNull();
    expect(parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '').worldSystems)
      .toEqual(createDefaultNexusWorldSystemsSave());
  });

  it('migrates an old v7 save with Friend Adventure v3 into v8 Friend Adventure v4', () => {
    const previous = createDefaultFriendAdventureState();
    const legacyFriendAdventure: Record<string, unknown> = {
      ...previous,
      schemaVersion: 3,
      seeds: 41,
      friendship: { npc_mira: 11 },
      repliesUsed: { npc_mira: ['listen', 'cheer'] },
      giftsGiven: 8
    };
    delete legacyFriendAdventure.dailyInteractions;
    const v7 = {
      schemaVersion: 7,
      updatedAt: '2026-12-28T12:00:00.000Z',
      profile: createDefaultPlayerProfile(),
      friendAdventure: legacyFriendAdventure,
      storybook: createDefaultStorybookProgress(),
      npcChat: createDefaultNpcChatSave(),
      inventory: createDefaultInventory(),
      estate: createDefaultEstateState(),
      farm: createDefaultFarmState(),
      worldClock: createDefaultWorldClock(new Date('2026-12-28T12:00:00.000Z')),
      playerCharacters: createDefaultPlayerCharacterCollection(),
      activePlayerCharacterId: null
    };
    const storage = memoryStorage({ [LEGACY_PLAYER_SAVE_V7_STORAGE_KEY]: JSON.stringify(v7) });

    const migrated = readPlayerSave(storage);

    expect(migrated.schemaVersion).toBe(8);
    expect(migrated.friendAdventure.schemaVersion).toBe(4);
    expect(migrated.friendAdventure.seeds).toBe(41);
    expect(migrated.friendAdventure.friendship).toEqual({ npc_mira: 11 });
    expect(migrated.friendAdventure.repliesUsed).toEqual({ npc_mira: ['listen', 'cheer'] });
    expect(migrated.friendAdventure.giftsGiven).toBe(8);
    expect(migrated.friendAdventure.dailyInteractions).toEqual({
      townDate: null, repliesUsed: {}, giftedFriendIds: []
    });
  });

  it('reconciles legacy relationship counters to one bond without discarding NPC memories', () => {
    const initial = readPlayerSave(memoryStorage());
    const miraMemory: NpcChatMemory = {
      ...createDefaultNpcChatMemory(),
      messageCount: 6,
      rapport: 12,
      recentIntents: ['greeting', 'mood'],
      playerLikes: ['mint tea'],
      recentMessages: [
        { role: 'player' as const, text: 'I like mint tea.' },
        { role: 'npc' as const, text: 'I will remember that.' }
      ],
      sharedMoments: ['tea-date', 'picnic'],
      dailyHangouts: { townDate: '2026-12-29', kinds: ['tea-date'] }
    };
    const pipMemory: NpcChatMemory = {
      ...createDefaultNpcChatMemory(),
      messageCount: 3,
      rapport: 4,
      recentMessages: [{ role: 'npc' as const, text: 'Welcome back.' }],
      sharedMoments: ['stargazing']
    };
    const conflicting = {
      ...initial,
      friendAdventure: {
        ...initial.friendAdventure,
        friendship: { npc_mira: 7, npc_pip: 13 }
      },
      npcChat: {
        ...initial.npcChat,
        conversations: { npc_mira: miraMemory, npc_pip: pipMemory }
      }
    };

    const parsed = parsePlayerSave(JSON.stringify(conflicting));

    // The higher historical bond wins regardless of which legacy subsystem held it.
    expect(parsed.friendAdventure.friendship).toMatchObject({ npc_mira: 12, npc_pip: 13 });
    expect(parsed.npcChat.conversations.npc_mira?.rapport).toBe(12);
    expect(parsed.npcChat.conversations.npc_pip?.rapport).toBe(13);
    // Reconciliation changes only the compatibility bond field, not social history.
    expect(parsed.npcChat.conversations.npc_mira).toMatchObject({
      messageCount: 6,
      recentIntents: ['greeting', 'mood'],
      playerLikes: ['mint tea'],
      recentMessages: miraMemory.recentMessages,
      sharedMoments: ['tea-date', 'picnic'],
      dailyHangouts: { townDate: '2026-12-29', kinds: ['tea-date'] }
    });
    expect(parsed.npcChat.conversations.npc_pip?.sharedMoments).toEqual(['stargazing']);
    expect(parsed.friendAdventure.seeds).toBe(initial.friendAdventure.seeds);
    expect(parsed.friendAdventure.completedQuestIds).toEqual(initial.friendAdventure.completedQuestIds);
  });

  it('keeps the canonical relationship bond aligned after Friend Adventure-only and NPC Chat-only writes', () => {
    const storage = memoryStorage();
    const initial = readPlayerSave(storage);
    const firstMemory = {
      ...createDefaultNpcChatMemory(),
      rapport: 9,
      sharedMoments: ['picnic']
    };
    const written = writePlayerSave(storage, {
      ...initial,
      friendAdventure: { ...initial.friendAdventure, friendship: { npc_mira: 4 } },
      npcChat: { ...initial.npcChat, conversations: { npc_mira: firstMemory } }
    });

    expect(written.friendAdventure.friendship.npc_mira).toBe(9);
    expect(written.npcChat.conversations.npc_mira?.rapport).toBe(9);
    const friendAdventureUpdate = updatePlayerSave(storage, {
      friendAdventure: {
        ...written.friendAdventure,
        friendship: { ...written.friendAdventure.friendship, npc_mira: 14 }
      }
    });
    expect(friendAdventureUpdate.friendAdventure.friendship.npc_mira).toBe(14);
    expect(friendAdventureUpdate.npcChat.conversations.npc_mira?.rapport).toBe(14);

    const chatOnlyUpdate = updatePlayerSave(storage, {
      npcChat: {
        ...friendAdventureUpdate.npcChat,
        conversations: {
          ...friendAdventureUpdate.npcChat.conversations,
          npc_mira: {
            ...friendAdventureUpdate.npcChat.conversations.npc_mira!,
            rapport: 16,
            sharedMoments: ['picnic', 'stroll']
          }
        }
      }
    });
    expect(chatOnlyUpdate.friendAdventure.friendship.npc_mira).toBe(16);
    expect(chatOnlyUpdate.npcChat.conversations.npc_mira?.rapport).toBe(16);
    expect(parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '')
      .friendAdventure.friendship.npc_mira).toBe(16);
  });

  it('serializes one canonical resident bond without mutating either legacy relationship store', () => {
    const initial = readPlayerSave(memoryStorage());
    const memory: NpcChatMemory = {
      ...createDefaultNpcChatMemory(),
      rapport: 11,
      messageCount: 4,
      playerLikes: ['warm mint tea'],
      sharedMoments: ['tea-date']
    };
    const save = {
      ...initial,
      friendAdventure: {
        ...initial.friendAdventure,
        friendship: { npc_mira: 3 }
      },
      npcChat: {
        ...initial.npcChat,
        conversations: { npc_mira: memory }
      }
    };
    const original = JSON.stringify(save);

    const serialized = serializePlayerSave(save);
    const parsed = JSON.parse(serialized) as {
      friendAdventure: { friendship: Record<string, number> };
      npcChat: { conversations: Record<string, { rapport: number; messageCount: number; playerLikes: string[]; sharedMoments: string[] }> };
    };

    expect(parsed.friendAdventure.friendship.npc_mira).toBe(11);
    expect(parsed.npcChat.conversations.npc_mira).toMatchObject({
      rapport: 11,
      messageCount: 4,
      playerLikes: ['warm mint tea'],
      sharedMoments: ['tea-date']
    });
    // Serializing reconciles a copy; the caller's object stays untouched.
    expect(save.friendAdventure.friendship.npc_mira).toBe(3);
    expect(save.npcChat.conversations.npc_mira?.rapport).toBe(11);
    expect(JSON.stringify(save)).toBe(original);
  });

  it('round-trips daily gift and reply limits inside the unified v8 Player Save', () => {
    const storage = memoryStorage();
    const initial = readPlayerSave(storage);
    const social: typeof initial.friendAdventure = {
      ...initial.friendAdventure,
      dailyInteractions: {
        townDate: '2026-12-29',
        repliesUsed: { npc_mira: ['listen', 'cheer'] },
        giftedFriendIds: ['npc_mira']
      }
    };
    const updated = updatePlayerSave(storage, { friendAdventure: social });
    const restored = parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '');

    expect(updated.friendAdventure.dailyInteractions).toEqual(social.dailyInteractions);
    expect(restored.friendAdventure.dailyInteractions).toEqual(social.dailyInteractions);
  });

  it('preserves a planted legacy Worldseed Garden while migrating v7 and restoring cloud v8 saves', () => {
    let garden = createWorldseedGarden(WORLDSEED_PLOT_IDS);
    garden = plantWorldseed(
      garden, 'worldseed-bed-01', 'lumen-petal', '2026-12-29T03:00:00.000Z', 'spring'
    );
    const legacyGarden = {
      schemaVersion: 1,
      garden,
      journal: [{ speciesId: 'moon-bloom', harvestedAt: '2026-12-28T03:00:00.000Z', count: 2 }]
    };
    const v7 = {
      schemaVersion: 7,
      updatedAt: '2026-12-28T12:00:00.000Z',
      profile: createDefaultPlayerProfile(),
      friendAdventure: createDefaultFriendAdventureState(),
      storybook: createDefaultStorybookProgress(),
      npcChat: createDefaultNpcChatSave(),
      inventory: createDefaultInventory(),
      estate: createDefaultEstateState(),
      farm: createDefaultFarmState(),
      worldClock: createDefaultWorldClock(new Date('2026-12-28T12:00:00.000Z')),
      playerCharacters: createDefaultPlayerCharacterCollection(),
      activePlayerCharacterId: null
    };
    const migrationStorage = memoryStorage({
      [LEGACY_PLAYER_SAVE_V7_STORAGE_KEY]: JSON.stringify(v7),
      [WORLDSEED_GARDEN_STORAGE_KEY]: JSON.stringify(legacyGarden)
    });

    const migrated = readPlayerSave(migrationStorage);
    expect(migrated.worldSystems.worldseedGarden.plots['worldseed-bed-01']?.speciesId).toBe('lumen-petal');
    expect(migrated.worldSystems.worldseedJournal).toEqual(legacyGarden.journal);
    expect(migrationStorage.getItem(LEGACY_PLAYER_SAVE_V7_STORAGE_KEY)).toBeNull();
    expect(migrationStorage.getItem(WORLDSEED_GARDEN_STORAGE_KEY)).toBeNull();

    // A valid, but empty remote v8 save must not erase a still-local legacy garden.
    const cloudStorage = memoryStorage({
      [WORLDSEED_GARDEN_STORAGE_KEY]: JSON.stringify(legacyGarden)
    });
    const emptyCloudSave = readPlayerSave(memoryStorage());
    const restored = writePlayerSave(cloudStorage, emptyCloudSave);
    expect(restored.worldSystems.worldseedGarden.plots['worldseed-bed-01']?.speciesId).toBe('lumen-petal');
    expect(restored.worldSystems.worldseedJournal).toEqual(legacyGarden.journal);
    expect(cloudStorage.getItem(WORLDSEED_GARDEN_STORAGE_KEY)).toBeNull();
  });

  it('retains standalone Garden bytes when a cloud v8 Garden already has distinct progress', () => {
    const garden = createWorldseedGarden(WORLDSEED_PLOT_IDS);
    const legacyGarden = {
      schemaVersion: 1,
      garden: plantWorldseed(garden, 'worldseed-bed-01', 'lumen-petal',
        '2026-12-29T03:00:00.000Z', 'spring'),
      journal: []
    };
    const current = readPlayerSave(memoryStorage());
    const cloudSave = {
      ...current,
      worldSystems: {
        ...current.worldSystems,
        worldseedGarden: {
          ...current.worldSystems.worldseedGarden,
          unlockedSpecies: [...current.worldSystems.worldseedGarden.unlockedSpecies, 'aurora-bloom']
        }
      }
    };
    const storage = memoryStorage({
      [WORLDSEED_GARDEN_STORAGE_KEY]: JSON.stringify(legacyGarden)
    });

    const written = writePlayerSave(storage, cloudSave);

    expect(written.worldSystems.worldseedGarden.unlockedSpecies).toContain('aurora-bloom');
    expect(written.worldSystems.worldseedGarden.plots['worldseed-bed-01']?.speciesId).toBeNull();
    expect(storage.getItem(WORLDSEED_GARDEN_STORAGE_KEY)).not.toBeNull();
  });

  it('keeps a valid v8 save readable when a legacy Garden import cannot be persisted', () => {
    const current = readPlayerSave(memoryStorage());
    const garden = createWorldseedGarden(WORLDSEED_PLOT_IDS);
    const legacy = {
      schemaVersion: 1,
      garden: plantWorldseed(garden, 'worldseed-bed-01', 'lumen-petal',
        '2026-12-29T03:00:00.000Z', 'spring'),
      journal: []
    };
    const storage = memoryStorage({
      [PLAYER_SAVE_STORAGE_KEY]: serializePlayerSave(current),
      [WORLDSEED_GARDEN_STORAGE_KEY]: JSON.stringify(legacy)
    });
    const originalSetItem = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === PLAYER_SAVE_STORAGE_KEY) throw new Error('QuotaExceededError');
      originalSetItem(key, value);
    };

    const loaded = readPlayerSave(storage);

    expect(loaded.schemaVersion).toBe(8);
    expect(loaded.worldSystems.worldseedGarden.plots['worldseed-bed-01']?.speciesId).toBeNull();
    expect(storage.getItem(WORLDSEED_GARDEN_STORAGE_KEY)).not.toBeNull();
    expect(parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '').worldSystems)
      .toEqual(current.worldSystems);
  });

  it('migrates an existing v5 Farm save to v8 without offline clock catch-up', () => {
    const updatedAt = '2026-12-27T14:00:00.000Z';
    const farm = {
      ...createDefaultFarmState(),
      planters: {
        'garden-planter': {
          cropId: 'sunroom-petal',
          plantedDay: '2026-12-27',
          wateredDays: ['2026-12-27']
        }
      }
    };
    const v5 = {
      schemaVersion: 5,
      updatedAt,
      profile: withPlayerDisplayName(createDefaultPlayerProfile(), 'Clock Gardener'),
      friendAdventure: { ...createDefaultFriendAdventureState(), seeds: 17 },
      storybook: { ...createDefaultStorybookProgress(), storiesHeard: 4 },
      npcChat: createDefaultNpcChatSave(),
      inventory: addInventoryItem(createDefaultInventory(), 'wood', 12).inventory,
      estate: { ...createDefaultEstateState(), coins: 1450 },
      farm
    };
    const storage = memoryStorage({
      [LEGACY_PLAYER_SAVE_V5_STORAGE_KEY]: JSON.stringify(v5)
    });

    const migrated = readPlayerSave(storage);

    expect(migrated.schemaVersion).toBe(8);
    expect(migrated.updatedAt).not.toBe(updatedAt);
    expect(migrated.worldClock.worldTimeMs).toBe(Date.parse(updatedAt));
    expect(migrated.worldClock.realMsRemainder).toBe(0);
    expect(migrated.farm).toEqual(farm);
    expect(migrated.inventory).toEqual(v5.inventory);
    expect(migrated.estate.coins).toBe(1450);
    expect(migrated.friendAdventure.seeds).toBe(17);
    expect(migrated.storybook.storiesHeard).toBe(4);
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V5_STORAGE_KEY)).toBeNull();
    expect(parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '').worldClock)
      .toEqual(migrated.worldClock);
  });


  it('migrates Player Save v6 to v8 without losing the clock, farm or other progress', () => {
    const updatedAt = '2026-12-27T14:00:00.000Z';
    const worldClock = createDefaultWorldClock(new Date(updatedAt));
    const farm = {
      ...createDefaultFarmState(),
      planters: {
        'garden-planter': {
          cropId: 'sunroom-petal' as const,
          plantedDay: '2026-12-27',
          wateredDays: ['2026-12-27']
        }
      }
    };
    const friendAdventure = {
      ...createDefaultFriendAdventureState(),
      seeds: 23,
      activeQuest: {
        questId: 'quest-npc_aster',
        friendId: 'npc_aster',
        progress: 1,
        visitedTargetIds: ['npc_pip']
      }
    };
    const npcChat = {
      ...createDefaultNpcChatSave(),
      conversations: {
        npc_pip: {
          messageCount: 3,
          rapport: 4,
          lastIntent: 'mood' as const,
          recentIntents: ['greeting', 'mood'] as const,
          playerLikes: ['mint tea'],
          recentMessages: [
            { role: 'player' as const, text: 'I love mint tea.' },
            { role: 'npc' as const, text: 'I will remember that.' }
          ],
          sharedMoments: ['picnic', 'stargazing'] as const
        }
      }
    };
    const v6 = {
      schemaVersion: 6,
      updatedAt,
      profile: withPlayerDisplayName(createDefaultPlayerProfile(), 'Saved Explorer'),
      friendAdventure,
      storybook: { ...createDefaultStorybookProgress(), storiesHeard: 7 },
      npcChat,
      inventory: addInventoryItem(createDefaultInventory(), 'wood', 21).inventory,
      estate: { ...createDefaultEstateState(), coins: 1730 },
      farm,
      worldClock
    };
    const storage = memoryStorage({ [LEGACY_PLAYER_SAVE_V6_STORAGE_KEY]: JSON.stringify(v6) });
    const migrated = readPlayerSave(storage);

    expect(migrated.schemaVersion).toBe(8);
    expect(migrated.profile.displayName).toBe('Saved Explorer');
    // Player Save reconciliation promotes the existing NPC Chat rapport into
    // the canonical Friend Adventure bond without discarding the other v6 data.
    expect(migrated.friendAdventure).toEqual({
      ...friendAdventure,
      friendship: { npc_pip: 4 }
    });
    expect(migrated.friendAdventure.activeQuest).toEqual({
      questId: 'quest-npc_aster',
      friendId: 'npc_aster',
      progress: 1,
      visitedTargetIds: ['npc_pip']
    });
    expect(migrated.npcChat).toEqual(npcChat);
    expect(migrated.npcChat.conversations.npc_pip.sharedMoments).toEqual(['picnic', 'stargazing']);
    expect(migrated.storybook.storiesHeard).toBe(7);
    expect(migrated.inventory.items.wood).toBe(21);
    expect(migrated.estate.coins).toBe(1730);
    expect(migrated.farm).toEqual(farm);
    expect(migrated.worldClock).toEqual(worldClock);
    expect(migrated.playerCharacters).toEqual(createDefaultPlayerCharacterCollection());
    expect(migrated.activePlayerCharacterId).toBeNull();
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V6_STORAGE_KEY)).toBeNull();
  });

  it('round-trips player-owned character data and rejects a dangling active ID', () => {
    const draft = parsePlayerCharacterDraft(JSON.stringify({
      schemaVersion: 1,
      name: 'Mây',
      concept: 'A gentle cloud fox who likes tea.',
      appearance: {
        bodyBase: 'petite',
        palette: { skin: 0xf1c6a5, hair: 0x9a80b4, outfit: 0x77b89a, trim: 0xf3d59a, accent: 0x8b79b5 },
        style: { hair: 12, outfit: 5, accessory: 9, eye: 3, head: 7 }
      },
      personality: { traits: ['gentle'], hobbies: ['tea'], likes: ['gardens'], dislikes: [] }
    }));
    const id = createPlayerCharacterId(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]));
    const character = confirmPlayerCharacterDraft(draft, id);
    const initial = readPlayerSave(memoryStorage());
    const saved = {
      ...initial,
      playerCharacters: { schemaVersion: 1 as const, characters: [character] },
      activePlayerCharacterId: id
    };
    const parsed = parsePlayerSave(serializePlayerSave(saved));
    expect(parsed.playerCharacters.characters[0]).toEqual(character);
    expect(parsed.activePlayerCharacterId).toBe(id);
    expect(() => serializePlayerSave({
      ...saved,
      activePlayerCharacterId: 'player_character_ffffffffffffffff'
    })).toThrow(/Active player character/);
  });

  it('migrates all legacy player-owned stores into one save and only then removes old keys', () => {
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'Legacy Mira');
    const friendAdventure = { ...createDefaultFriendAdventureState(), seeds: 6 };
    const storybook = { ...createDefaultStorybookProgress(), storiesHeard: 5 };
    const npcChat = createDefaultNpcChatSave();
    const storage = memoryStorage({
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(profile),
      [LEGACY_FRIEND_ADVENTURE_STORAGE_KEY]: JSON.stringify(friendAdventure),
      [LEGACY_STORYBOOK_STORAGE_KEY]: JSON.stringify(storybook),
      [LEGACY_NPC_CHAT_STORAGE_KEY]: JSON.stringify(npcChat)
    });

    const save = readPlayerSave(storage);
    expect(save.profile.displayName).toBe('Legacy Mira');
    expect(save.friendAdventure.seeds).toBe(6);
    expect(save.storybook.storiesHeard).toBe(5);
    expect(storage.getItem(PLAYER_SAVE_STORAGE_KEY)).not.toBeNull();
    expect(storage.getItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(LEGACY_FRIEND_ADVENTURE_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(LEGACY_STORYBOOK_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(LEGACY_NPC_CHAT_STORAGE_KEY)).toBeNull();
  });

  it('moves active v4 planter progress into Farm v1 and frees harvest-history capacity', () => {
    const legacyInventory = {
      ...addInventoryItem(createDefaultInventory(), 'seed', 2).inventory,
      harvestedNodes: [
        'nexus-city:gather:2027-01-10:city-building-greenhouse-02:seedling',
        'nexus-city:crop:planted:garden-planter',
        'nexus-city:crop:watered:2027-01-10:garden-planter',
        'nexus-city:gather:2027-01-11:city-building-forest-cabin-17:herbs',
        'nexus-city:crop:watered:2027-01-11:garden-planter'
      ]
    };
    const legacy = {
      schemaVersion: 4,
      updatedAt: '2027-01-11T18:00:00.000Z',
      profile: withPlayerDisplayName(createDefaultPlayerProfile(), 'V4 Gardener'),
      friendAdventure: { ...createDefaultFriendAdventureState(), seeds: 14 },
      storybook: { ...createDefaultStorybookProgress(), storiesHeard: 9 },
      npcChat: createDefaultNpcChatSave(),
      inventory: legacyInventory,
      estate: { ...createDefaultEstateState(), coins: 1990 }
    };
    const storage = memoryStorage({
      [LEGACY_PLAYER_SAVE_V4_STORAGE_KEY]: JSON.stringify(legacy)
    });

    const migrated = readPlayerSave(storage);
    expect(migrated.schemaVersion).toBe(8);
    expect(migrated.profile.displayName).toBe('V4 Gardener');
    expect(migrated.friendAdventure.seeds).toBe(14);
    expect(migrated.storybook.storiesHeard).toBe(9);
    expect(migrated.estate.coins).toBe(1990);
    expect(migrated.inventory.items).toEqual({ seed: 2 });
    expect(migrated.inventory.harvestedNodes).toEqual([
      'nexus-city:gather:2027-01-10:city-building-greenhouse-02:seedling',
      'nexus-city:gather:2027-01-11:city-building-forest-cabin-17:herbs'
    ]);
    expect(migrated.farm.planters['garden-planter']).toEqual({
      cropId: 'sunroom-petal',
      plantedDay: '2027-01-10',
      wateredDays: ['2027-01-10', '2027-01-11']
    });
    expect(storage.getItem(PLAYER_SAVE_STORAGE_KEY)).not.toBeNull();
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V4_STORAGE_KEY)).toBeNull();
  });

  it('migrates v3 inventory and progress into v8 without resetting existing items', () => {
    const inventory = addInventoryItem(createDefaultInventory(), 'wood', 27).inventory;
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'V3 Builder');
    const v3 = {
      schemaVersion: 3,
      updatedAt: '2026-12-23T00:00:00.000Z',
      profile,
      friendAdventure: { ...createDefaultFriendAdventureState(), seeds: 31 },
      storybook: { ...createDefaultStorybookProgress(), storiesHeard: 7 },
      npcChat: createDefaultNpcChatSave(),
      inventory
    };
    const storage = memoryStorage({ [LEGACY_PLAYER_SAVE_V3_STORAGE_KEY]: JSON.stringify(v3) });
    const migrated = readPlayerSave(storage);
    expect(migrated.schemaVersion).toBe(8);
    expect(migrated.profile.displayName).toBe('V3 Builder');
    expect(migrated.friendAdventure.seeds).toBe(31);
    expect(migrated.storybook.storiesHeard).toBe(7);
    expect(migrated.inventory).toEqual(inventory);
    expect(migrated.estate.ownedPlots).toEqual([]);
    expect(storage.getItem(PLAYER_SAVE_STORAGE_KEY)).not.toBeNull();
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V3_STORAGE_KEY)).toBeNull();
  });

  it('migrates the complete v2 player save into v8 without losing progress', () => {
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'V2 Mira');
    const friendAdventure = { ...createDefaultFriendAdventureState(), seeds: 23 };
    const storybook = { ...createDefaultStorybookProgress(), storiesHeard: 4 };
    const npcChat = createDefaultNpcChatSave();
    const storage = memoryStorage({
      [LEGACY_PLAYER_SAVE_V2_STORAGE_KEY]: JSON.stringify({
        schemaVersion: 2,
        updatedAt: '2026-12-22T00:00:00.000Z',
        profile,
        friendAdventure,
        storybook,
        npcChat
      })
    });

    const migrated = readPlayerSave(storage);

    expect(migrated.schemaVersion).toBe(8);
    expect(migrated.profile.displayName).toBe('V2 Mira');
    expect(migrated.friendAdventure.seeds).toBe(23);
    expect(migrated.storybook.storiesHeard).toBe(4);
    expect(migrated.npcChat).toEqual(npcChat);
    expect(migrated.inventory.items).toEqual({});
    expect(storage.getItem(PLAYER_SAVE_STORAGE_KEY)).not.toBeNull();
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V2_STORAGE_KEY)).toBeNull();
  });

  it('keeps malformed legacy v2 bytes untouched while recovering from another valid legacy key', () => {
    const malformedV2 = '{unsupported-or-damaged-v2-save';
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'Recovered from profile');
    const storage = memoryStorage({
      [LEGACY_PLAYER_SAVE_V2_STORAGE_KEY]: malformedV2,
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(profile)
    });

    const migrated = readPlayerSave(storage);
    expect(migrated.profile.displayName).toBe('Recovered from profile');
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V2_STORAGE_KEY)).toBe(malformedV2);

    updatePlayerSave(storage, { storybook: { ...migrated.storybook, storiesHeard: 1 } });
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V2_STORAGE_KEY)).toBe(malformedV2);
  });

  it('migrates a previous player-save v1 document while preserving its profile', () => {
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'V1 Mira');
    const storage = memoryStorage({
      [LEGACY_PLAYER_SAVE_V1_STORAGE_KEY]: JSON.stringify({ schemaVersion: 1, updatedAt: '2026-12-21T00:00:00.000Z', profile })
    });
    const save = readPlayerSave(storage);
    expect(save.profile.displayName).toBe('V1 Mira');
    expect(save.friendAdventure.seeds).toBe(8);
    expect(storage.getItem(LEGACY_PLAYER_SAVE_V1_STORAGE_KEY)).toBeNull();
  });

  it('recovers from a malformed current save using valid legacy data', () => {
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'Recovered');
    const storage = memoryStorage({
      [PLAYER_SAVE_STORAGE_KEY]: '{broken',
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(profile)
    });
    expect(readPlayerSave(storage).profile.displayName).toBe('Recovered');
    expect(parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '').profile.displayName).toBe('Recovered');
  });

  it('preserves a malformed current save in a recovery key before writing defaults', () => {
    const malformed = '{broken-current-save';
    const storage = memoryStorage({ [PLAYER_SAVE_STORAGE_KEY]: malformed });

    const save = readPlayerSave(storage);

    expect(save.schemaVersion).toBe(8);
    expect(storage.getItem(CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY)).toBe(malformed);
    expect(() => parsePlayerSave(storage.getItem(PLAYER_SAVE_STORAGE_KEY) ?? '')).not.toThrow();
  });

  it('does not overwrite a malformed current save when its recovery backup cannot be written', () => {
    const malformed = '{must-not-be-lost';
    const storage = memoryStorage({ [PLAYER_SAVE_STORAGE_KEY]: malformed });
    const originalSetItem = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY) throw new Error('QuotaExceededError');
      originalSetItem(key, value);
    };

    readPlayerSave(storage);

    expect(storage.getItem(PLAYER_SAVE_STORAGE_KEY)).toBe(malformed);
    expect(storage.getItem(CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY)).toBeNull();
  });

  it('refuses to replace a second malformed save when an older recovery snapshot already exists', () => {
    const malformed = '{new-corrupt-save';
    const storage = memoryStorage({
      [PLAYER_SAVE_STORAGE_KEY]: malformed,
      [CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY]: '{older-recovery-snapshot'
    });

    readPlayerSave(storage);

    expect(storage.getItem(PLAYER_SAVE_STORAGE_KEY)).toBe(malformed);
    expect(storage.getItem(CORRUPT_PLAYER_SAVE_RECOVERY_STORAGE_KEY)).toBe('{older-recovery-snapshot');
  });

  it('does not discard legacy values when storage quota prevents migration', () => {
    const profile = withPlayerDisplayName(createDefaultPlayerProfile(), 'Keep Me');
    const storage = memoryStorage({
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(profile),
      [LEGACY_STORYBOOK_STORAGE_KEY]: JSON.stringify(createDefaultStorybookProgress())
    });
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    expect(readPlayerSave(storage).profile.displayName).toBe('Keep Me');
    expect(storage.getItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY)).not.toBeNull();
    expect(storage.getItem(LEGACY_STORYBOOK_STORAGE_KEY)).not.toBeNull();
  });

  it('preserves both activity ledgers and Curio placements during unrelated Player Save updates', () => {
    const storage = memoryStorage();
    const initial = readPlayerSave(storage);
    let dailyBoardProgress = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-2026-12-29-photo', activityId: 'photo', goal: 1 }
    ]);
    dailyBoardProgress = recordNexusActivityAction(dailyBoardProgress, {
      actionId: 'photo:2026-12-29:001',
      townDate: '2026-12-29',
      activityId: 'photo'
    });
    let worldLifeProgress = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-residents', activityId: 'greet-resident', goal: 3, distinctTargets: true },
      { id: 'daily-stroll', activityId: 'stroll-together', goal: 10 },
      { id: 'daily-shops', activityId: 'browse-shops', goal: 2, distinctTargets: true },
      { id: 'daily-discoveries', activityId: 'hidden-object-hunt', goal: 3, distinctTargets: true }
    ]);
    worldLifeProgress = recordNexusActivityAction(worldLifeProgress, {
      actionId: 'greet:2026-12-29:npc-mira',
      townDate: '2026-12-29',
      activityId: 'greet-resident',
      targetId: 'npc-mira'
    });
    const layout = {
      schemaVersion: 1 as const,
      source: 'astrix-bot-museum' as const,
      accountLinkId: 'abcdef0123456789abcdef01',
      snapshotId: 'snapshot-player-save-v8-0001',
      updatedAt: '2026-12-29T03:00:00.000Z',
      placements: [{
        canonicalId: 'ASTRIX:CUR-001',
        galleryId: 'starbound-atlas',
        pedestalIndex: 0,
        placedAt: '2026-12-29T03:00:00.000Z',
        snapshotId: 'snapshot-player-save-v8-0001'
      }]
    };
    writePlayerSave(storage, {
      ...initial,
      worldSystems: {
        ...initial.worldSystems,
        activityProgress: dailyBoardProgress,
        worldLifeProgress,
        museumGalleryLayouts: [layout]
      }
    });
    updatePlayerSave(storage, {
      profile: withPlayerDisplayName(readPlayerSave(storage).profile, 'Mira')
    });
    const restored = readPlayerSave(storage);
    expect(restored.profile.displayName).toBe('Mira');
    expect(restored.worldSystems.activityProgress?.missions[0]?.progress).toBe(1);
    expect(restored.worldSystems.worldLifeProgress?.missions[0]?.progress).toBe(1);
    expect(restored.worldSystems.activityProgress?.missions[0]?.completedActionIds)
      .toEqual(['photo:2026-12-29:001']);
    expect(restored.worldSystems.worldLifeProgress?.missions[0]?.completedActionIds)
      .toEqual(['greet:2026-12-29:npc-mira']);
    expect(restored.worldSystems.museumGalleryLayouts[0]?.placements[0]?.canonicalId)
      .toBe('ASTRIX:CUR-001');
    expect(parsePlayerSave(serializePlayerSave(restored)).worldSystems).toEqual(restored.worldSystems);
  });

  it('updates one section without overwriting other player progress', () => {
    const storage = memoryStorage();
    const initial = readPlayerSave(storage);
    writePlayerSave(storage, {
      ...initial,
      profile: withPlayerDisplayName(initial.profile, 'Mira'),
      friendAdventure: { ...initial.friendAdventure, seeds: 17 }
    });
    const next = updatePlayerSave(storage, {
      storybook: { ...initial.storybook, storiesHeard: 2 }
    });
    expect(next.profile.displayName).toBe('Mira');
    expect(next.friendAdventure.seeds).toBe(17);
    expect(next.storybook.storiesHeard).toBe(2);
  });

  it('rejects unsupported versions, invalid nested data and oversized documents', () => {
    const valid = readPlayerSave(memoryStorage());
    expect(() => parsePlayerSave(JSON.stringify({ ...valid, schemaVersion: 9 }))).toThrow(/invalid or unsupported/);
    expect(() => parsePlayerSave(JSON.stringify({ ...valid, friendAdventure: { schemaVersion: 2, seeds: -1 } }))).toThrow();
    expect(() => parsePlayerSave('x'.repeat(512 * 1024 + 1))).toThrow(/512 KB/);
  });

  it('removes stale legacy keys only after a new full save has been written', () => {
    const storage = memoryStorage({
      [LEGACY_PLAYER_PROFILE_STORAGE_KEY]: JSON.stringify(createDefaultPlayerProfile()),
      [LEGACY_STORYBOOK_STORAGE_KEY]: JSON.stringify(createDefaultStorybookProgress())
    });
    const save = readPlayerSave(storage);
    expect(storage.getItem(PLAYER_SAVE_STORAGE_KEY)).not.toBeNull();
    expect(save.storybook.storiesHeard).toBe(0);
    expect(storage.getItem(LEGACY_PLAYER_PROFILE_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(LEGACY_STORYBOOK_STORAGE_KEY)).toBeNull();
  });
});
