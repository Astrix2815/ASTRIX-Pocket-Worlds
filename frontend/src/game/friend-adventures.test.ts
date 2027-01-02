import { describe, expect, it } from 'vitest';
import {
  FRIEND_GIFTS,
  FRIEND_PROFILES,
  FRIEND_QUESTS,
  QUEST_GIVER_IDS,
  getFriendProfile,
  getFriendQuest,
  chooseFriendReply,
  createDefaultFriendAdventureState,
  giveFriendGift,
  isValidFriendAdventureState,
  parseFriendAdventureState,
  syncFriendshipBond,
  recordQuestProgress,
  serializeFriendAdventureState,
  startFriendQuest,
  turnInFriendQuest
} from './friend-adventures';

describe('friend adventures', () => {
  it('reconciles both legacy relationship counters without downgrading progress', () => {
    const initial = createDefaultFriendAdventureState();
    const chatAhead = syncFriendshipBond(initial, 'npc_mira', 9);
    expect(chatAhead.changed).toBe(true);
    expect(chatAhead.state.friendship.npc_mira).toBe(9);

    const friendshipAhead = syncFriendshipBond(chatAhead.state, 'npc_mira', 5);
    expect(friendshipAhead.changed).toBe(false);
    expect(friendshipAhead.state).toBe(chatAhead.state);

    const capped = syncFriendshipBond(initial, 'npc_mira', 99);
    expect(capped.changed).toBe(true);
    expect(capped.state.friendship.npc_mira).toBe(20);

    const unknown = syncFriendshipBond(initial, 'not-a-resident', 8);
    expect(unknown.changed).toBe(false);
    expect(unknown.state).toBe(initial);
  });
  it('creates one distinct quest per quest-giving friend', () => {
    expect(FRIEND_QUESTS).toHaveLength(24);
    expect(QUEST_GIVER_IDS).toHaveLength(24);
    expect(FRIEND_PROFILES).toHaveLength(80);
    expect(new Set(FRIEND_QUESTS.map((quest) => quest.id)).size).toBe(24);
    expect(new Set(FRIEND_QUESTS.map((quest) => quest.friendId)).size).toBe(24);
    expect(new Set(FRIEND_QUESTS.map((quest) => quest.request)).size).toBe(24);
    expect(new Set(FRIEND_QUESTS.map((quest) => quest.target)).size).toBe(6);
    expect(FRIEND_QUESTS.every((quest) => quest.title.includes(quest.friendName))).toBe(true);
    expect(FRIEND_QUESTS.every((quest) => quest.goal >= 1 && quest.goal <= 10)).toBe(true);
  });

  it('adds hangout requests for four new residents without changing the original quest givers', () => {
    expect(QUEST_GIVER_IDS.slice(-4)).toEqual(['npc_aster', 'npc_velvet', 'npc_saffron', 'npc_quill']);
    for (const friendId of ['npc_aster', 'npc_velvet', 'npc_saffron', 'npc_quill']) {
      expect(getFriendQuest(friendId)).toMatchObject({ friendId, target: 'hangout' });
      expect(getFriendProfile(friendId)).toMatchObject({ id: friendId, offersQuest: true });
    }
    expect(getFriendQuest('npc_fern')).toMatchObject({ target: 'house', goal: 1, reward: 9 });
  });

  it('counts hangouts with distinct friends and rejects repeat or self hangouts', () => {
    const quest = getFriendQuest('npc_aster');
    if (!quest) throw new Error('Aster hangout request is missing.');
    let state = startFriendQuest(createDefaultFriendAdventureState(), 'npc_aster').state;
    const first = recordQuestProgress(state, 'hangout', 'npc_pip');
    expect(first.changed).toBe(true);
    state = first.state;
    expect(recordQuestProgress(state, 'hangout', 'npc_pip').changed).toBe(false);
    expect(recordQuestProgress(state, 'hangout', 'npc_aster').changed).toBe(false);
    const second = recordQuestProgress(state, 'hangout', 'npc_mira');
    expect(second.changed).toBe(true);
    expect(second.readyToTurnIn).toBe(quest.goal === 2);
    expect(second.state.activeQuest?.visitedTargetIds).toEqual(['npc_pip', 'npc_mira']);
  });

  it('keeps storyteller and conversation-only friends free of quests while preserving their profiles', () => {
    expect(getFriendQuest('npc_fable')).toBeUndefined();
    expect(getFriendQuest('npc_maple')).toBeUndefined();
    expect(getFriendProfile('npc_fable')).toMatchObject({ id: 'npc_fable', offersQuest: false });
    expect(getFriendProfile('npc_mira')).toMatchObject({ id: 'npc_mira', offersQuest: true });
  });

  it('allows gifts and relationship replies for a friend who has no quest', () => {
    const profile = getFriendProfile('npc_fable');
    expect(profile).toBeDefined();
    if (!profile) throw new Error('Fable profile missing.');
    const initial = createDefaultFriendAdventureState();
    const gift = giveFriendGift(initial, 'npc_fable', profile.favoriteGiftId);
    expect(gift.changed).toBe(true);
    expect(gift.state.friendship.npc_fable).toBe(2);
    const reply = chooseFriendReply(gift.state, 'npc_fable', 'listen');
    expect(reply.changed).toBe(true);
    expect(reply.state.friendship.npc_fable).toBe(3);
    expect(reply.state.activeQuest).toBeNull();
  });

  it('migrates the old 64-quest save without discarding non-quest friendship data', () => {
    const legacy = {
      schemaVersion: 1,
      seeds: 6,
      activeQuest: { questId: 'quest-npc_fable', friendId: 'npc_fable', progress: 1 },
      completedQuestIds: ['quest-npc_fable', 'quest-npc_mira'],
      friendship: { npc_fable: 4, npc_mira: 2 },
      repliesUsed: { npc_fable: ['listen'] },
      giftsGiven: 3
    };
    const migrated = parseFriendAdventureState(JSON.stringify(legacy));
    expect(migrated.schemaVersion).toBe(4);
    expect(migrated.activeQuest).toBeNull();
    expect(migrated.completedQuestIds).toEqual(['quest-npc_mira']);
    expect(migrated.friendship).toMatchObject({ npc_fable: 4, npc_mira: 2 });
    expect(migrated.repliesUsed).toMatchObject({ npc_fable: ['listen'] });
    expect(migrated.seeds).toBe(6);
    expect(migrated.giftsGiven).toBe(3);
  });

  it('keeps the original quest objective and reward for active quest givers during migration', () => {
    const legacy = {
      schemaVersion: 1,
      seeds: 8,
      activeQuest: { questId: 'quest-npc_fern', friendId: 'npc_fern', progress: 0 },
      completedQuestIds: [],
      friendship: {},
      repliesUsed: {},
      giftsGiven: 0
    };
    const migrated = parseFriendAdventureState(JSON.stringify(legacy));
    expect(migrated.activeQuest).toEqual({
      questId: 'quest-npc_fern',
      friendId: 'npc_fern',
      progress: 0,
      visitedTargetIds: []
    });
    expect(getFriendQuest('npc_fern')).toMatchObject({
      target: 'house',
      goal: 1,
      reward: 9
    });
  });

  it('migrates v2 active progress without discarding friendship or rewards', () => {
    const legacy = {
      schemaVersion: 2,
      seeds: 7,
      activeQuest: { questId: 'quest-npc_mira', friendId: 'npc_mira', progress: 1 },
      completedQuestIds: ['quest-npc_pip'],
      friendship: { npc_mira: 5, npc_pip: 3 },
      repliesUsed: { npc_mira: ['listen'] },
      giftsGiven: 4
    };
    const migrated = parseFriendAdventureState(JSON.stringify(legacy));
    expect(migrated.schemaVersion).toBe(4);
    expect(migrated.activeQuest).toEqual({
      questId: 'quest-npc_mira',
      friendId: 'npc_mira',
      progress: 1,
      visitedTargetIds: []
    });
    expect(migrated.seeds).toBe(7);
    expect(migrated.completedQuestIds).toEqual(['quest-npc_pip']);
    expect(migrated.friendship).toMatchObject({ npc_mira: 5, npc_pip: 3 });
    expect(migrated.repliesUsed).toMatchObject({ npc_mira: ['listen'] });
    expect(migrated.giftsGiven).toBe(4);
  });

  it('migrates v3 social progress without resetting friendship, reply history or gifts', () => {
    const previous = createDefaultFriendAdventureState();
    const legacy = {
      ...previous,
      schemaVersion: 3,
      activeQuest: { questId: 'quest-npc_mira', friendId: 'npc_mira', progress: 1, visitedTargetIds: ['tree-west'] },
      friendship: { npc_mira: 12 },
      repliesUsed: { npc_mira: ['listen', 'cheer'] },
      giftsGiven: 9
    };
    delete (legacy as Record<string, unknown>).dailyInteractions;
    const migrated = parseFriendAdventureState(JSON.stringify(legacy));
    expect(migrated.schemaVersion).toBe(4);
    expect(migrated.activeQuest).toEqual(legacy.activeQuest);
    expect(migrated.friendship).toEqual({ npc_mira: 12 });
    expect(migrated.repliesUsed).toEqual({ npc_mira: ['listen', 'cheer'] });
    expect(migrated.giftsGiven).toBe(9);
    expect(migrated.dailyInteractions).toEqual({ townDate: null, repliesUsed: {}, giftedFriendIds: [] });
  });

  it('counts distinct residents rather than repeated conversations', () => {
    const quest = FRIEND_QUESTS.find((entry) => entry.target === 'friend' && entry.goal >= 2);
    if (!quest) throw new Error('A multi-friend quest is required.');
    const visitors = FRIEND_PROFILES.map((profile) => profile.id).filter((id) => id !== quest.friendId);
    const first = visitors[0];
    const second = visitors[1];
    let state = startFriendQuest(createDefaultFriendAdventureState(), quest.friendId).state;
    const firstVisit = recordQuestProgress(state, 'friend', first);
    expect(firstVisit.changed).toBe(true);
    state = firstVisit.state;
    const repeatVisit = recordQuestProgress(state, 'friend', first);
    expect(repeatVisit.changed).toBe(false);
    expect(repeatVisit.state.activeQuest?.progress).toBe(1);
    const secondVisit = recordQuestProgress(state, 'friend', second);
    expect(secondVisit.changed).toBe(true);
    expect(secondVisit.state.activeQuest?.progress).toBe(2);
  });

  it('rejects unsafe or duplicated target IDs in an active quest', () => {
    const active = startFriendQuest(createDefaultFriendAdventureState(), 'npc_mira').state.activeQuest;
    if (!active) throw new Error('Active tree quest missing.');
    const blank = createDefaultFriendAdventureState();
    expect(isValidFriendAdventureState({
      ...blank,
      activeQuest: { ...active, progress: 2, visitedTargetIds: ['same-tree', 'same-tree'] }
    })).toBe(false);
    expect(isValidFriendAdventureState({
      ...blank,
      activeQuest: { ...active, progress: 1, visitedTargetIds: [''] }
    })).toBe(false);
  });

  it('allows one active request and only counts matching exploration actions', () => {
    const initial = createDefaultFriendAdventureState();
    const accepted = startFriendQuest(initial, 'npc_mira');
    expect(accepted.changed).toBe(true);
    expect(accepted.state.activeQuest?.friendId).toBe('npc_mira');

    const wrongAction = recordQuestProgress(accepted.state, 'flower');
    expect(wrongAction.changed).toBe(false);
    const firstTree = recordQuestProgress(accepted.state, 'tree', 'city-tree-west');
    expect(firstTree.state.activeQuest?.progress).toBe(1);
    const repeatedTree = recordQuestProgress(firstTree.state, 'tree', 'city-tree-west');
    expect(repeatedTree.changed).toBe(false);
    expect(repeatedTree.state.activeQuest?.progress).toBe(1);
    const secondTree = recordQuestProgress(firstTree.state, 'tree', 'city-tree-east');
    expect(secondTree.readyToTurnIn).toBe(true);
    expect(secondTree.state.activeQuest?.progress).toBe(2);

    const another = startFriendQuest(secondTree.state, 'npc_pip');
    expect(another.changed).toBe(false);
  });

  it('counts each completed movement event and validates its idempotency marker', () => {
    const quest = getFriendQuest('npc_biscuit');
    if (!quest) throw new Error('Biscuit walking request is missing.');
    expect(quest).toMatchObject({ target: 'walk', goal: 4 });
    let state = startFriendQuest(createDefaultFriendAdventureState(), 'npc_biscuit').state;
    const first = recordQuestProgress(state, 'walk');
    expect(first.state.activeQuest?.progress).toBe(1);
    expect(first.state.activeQuest?.visitedTargetIds).toEqual(['walk-action:step-1']);
    expect(isValidFriendAdventureState(first.state)).toBe(true);
    state = first.state;
    const second = recordQuestProgress(state, 'walk');
    expect(second.state.activeQuest?.progress).toBe(2);
    state = second.state;
    const third = recordQuestProgress(state, 'walk');
    expect(third.state.activeQuest?.progress).toBe(3);
    state = third.state;
    const fourth = recordQuestProgress(state, 'walk');
    expect(fourth.readyToTurnIn).toBe(true);
    expect(fourth.state.activeQuest?.progress).toBe(4);
    expect(fourth.state.activeQuest?.visitedTargetIds).toEqual([
      'walk-action:step-1', 'walk-action:step-2', 'walk-action:step-3', 'walk-action:step-4'
    ]);
    expect(isValidFriendAdventureState(fourth.state)).toBe(true);
    expect(recordQuestProgress(fourth.state, 'walk').changed).toBe(false);
  });

  it('accepts server-authored walk action IDs when restoring a cloud save', () => {
    const initial = createDefaultFriendAdventureState();
    const state = startFriendQuest(initial, 'npc_biscuit').state;
    const serverSave = {
      ...state,
      activeQuest: {
        ...state.activeQuest!,
        progress: 2,
        visitedTargetIds: [
          'walk-action:quest-action-quest-npc_biscuit-1',
          'walk-action:quest-action-quest-npc_biscuit-2'
        ]
      }
    };

    expect(isValidFriendAdventureState(serverSave)).toBe(true);
    const restored = parseFriendAdventureState(JSON.stringify(serverSave));
    expect(restored.activeQuest?.progress).toBe(2);
    expect(restored.activeQuest?.visitedTargetIds).toEqual([
      'walk-action:quest-action-quest-npc_biscuit-1',
      'walk-action:quest-action-quest-npc_biscuit-2'
    ]);
    expect(isValidFriendAdventureState(restored)).toBe(true);
  });

  it('turns in a completed request for seeds and friendship', () => {
    let state = startFriendQuest(createDefaultFriendAdventureState(), 'npc_mira').state;
    state = recordQuestProgress(state, 'tree', 'tree-a').state;
    state = recordQuestProgress(state, 'tree', 'tree-b').state;
    const result = turnInFriendQuest(state, 'npc_mira');
    expect(result.changed).toBe(true);
    expect(result.state.activeQuest).toBeNull();
    expect(result.state.seeds).toBeGreaterThan(8);
    expect(result.state.friendship.npc_mira).toBe(2);
    expect(result.state.completedQuestIds).toContain('quest-npc_mira');
  });

  it('rewards favorite gifts, caps gifts per resident by town day, and resets next day', () => {
    const initial = createDefaultFriendAdventureState();
    const gift = FRIEND_GIFTS[0];
    const result = giveFriendGift(initial, 'npc_mira', gift.id, '2026-12-29');
    expect(result.changed).toBe(true);
    expect(result.state.seeds).toBe(6);
    expect(result.state.friendship.npc_mira).toBe(2);
    const sameDay = giveFriendGift(result.state, 'npc_mira', gift.id, '2026-12-29');
    expect(sameDay.changed).toBe(false);
    expect(sameDay.state.seeds).toBe(6);
    expect(sameDay.message).toContain('today');
    const nextDay = giveFriendGift(result.state, 'npc_mira', gift.id, '2026-12-30');
    expect(nextDay.changed).toBe(true);
    expect(nextDay.state.seeds).toBe(4);
    const poor = giveFriendGift({ ...nextDay.state, seeds: 0 }, 'npc_pip', gift.id, '2026-12-30');
    expect(poor.changed).toBe(false);
    expect(poor.state.seeds).toBe(0);
  });

  it('distinguishes favorite, neutral and disliked gifts without penalizing the player', () => {
    const profile = getFriendProfile('npc_mira');
    if (!profile) throw new Error('Mira profile missing.');
    expect(profile.dislikedGiftId).not.toBe(profile.favoriteGiftId);
    const disliked = giveFriendGift(createDefaultFriendAdventureState(), 'npc_mira', profile.dislikedGiftId, '2026-12-29');
    expect(disliked.changed).toBe(true);
    expect(disliked.state.seeds).toBe(6);
    expect(disliked.state.friendship.npc_mira ?? 0).toBe(0);
    expect(disliked.message).toContain('not really their thing');
    const neutralGift = FRIEND_GIFTS.find((gift) => gift.id !== profile.favoriteGiftId && gift.id !== profile.dislikedGiftId);
    if (!neutralGift) throw new Error('Neutral gift missing.');
    const neutral = giveFriendGift(createDefaultFriendAdventureState(), 'npc_mira', neutralGift.id, '2026-12-29');
    expect(neutral.state.friendship.npc_mira).toBe(1);
  });

  it('allows each reply style once per resident per town day, then resets next day', () => {
    let state = createDefaultFriendAdventureState();
    state = chooseFriendReply(state, 'npc_pip', 'listen', '2026-12-29').state;
    state = chooseFriendReply(state, 'npc_pip', 'cheer', '2026-12-29').state;
    state = chooseFriendReply(state, 'npc_pip', 'joke', '2026-12-29').state;
    expect(state.friendship.npc_pip).toBe(3);
    const repeated = chooseFriendReply(state, 'npc_pip', 'joke', '2026-12-29');
    expect(repeated.changed).toBe(false);
    expect(repeated.state.friendship.npc_pip).toBe(3);
    const nextDay = chooseFriendReply(state, 'npc_pip', 'joke', '2026-12-30');
    expect(nextDay.changed).toBe(true);
    expect(nextDay.state.friendship.npc_pip).toBe(4);
    expect(nextDay.state.repliesUsed.npc_pip).toEqual(['listen', 'cheer', 'joke']);
  });

  it('round-trips valid progress and rejects corrupted or oversized state', () => {
    const state = createDefaultFriendAdventureState();
    const serialized = serializeFriendAdventureState(state);
    expect(parseFriendAdventureState(serialized)).toEqual(state);
    expect(isValidFriendAdventureState(state)).toBe(true);
    expect(() => parseFriendAdventureState('{bad json')).toThrow();
    expect(() => parseFriendAdventureState('x'.repeat(65537))).toThrow();
    expect(isValidFriendAdventureState({ ...state, seeds: -1 })).toBe(false);
    expect(isValidFriendAdventureState({
      ...state,
      dailyInteractions: { townDate: '2026-02-30', repliesUsed: {}, giftedFriendIds: [] }
    })).toBe(false);
    expect(isValidFriendAdventureState({
      ...state,
      dailyInteractions: { townDate: '2026-12-29', repliesUsed: {}, giftedFriendIds: ['npc_mira', 'npc_mira'] }
    })).toBe(false);
  });
});
