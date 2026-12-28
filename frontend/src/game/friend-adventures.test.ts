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
  recordFriendHangoutBond,
  recordQuestProgress,
  serializeFriendAdventureState,
  startFriendQuest,
  turnInFriendQuest
} from './friend-adventures';

describe('friend adventures', () => {
  it('rewards a distinct shared hangout once and respects the friendship cap', () => {
    const initial = createDefaultFriendAdventureState();
    const first = recordFriendHangoutBond(initial, 'npc_mira', false);
    expect(first.changed).toBe(true);
    expect(first.state.friendship.npc_mira).toBe(2);

    const repeated = recordFriendHangoutBond(first.state, 'npc_mira', true);
    expect(repeated.changed).toBe(false);
    expect(repeated.state).toBe(first.state);

    const capped = recordFriendHangoutBond({
      ...first.state,
      friendship: { ...first.state.friendship, npc_mira: 20 }
    }, 'npc_mira', false);
    expect(capped.changed).toBe(false);
    expect(capped.state.friendship.npc_mira).toBe(20);

    const unknown = recordFriendHangoutBond(initial, 'not-a-resident', false);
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
    expect(migrated.schemaVersion).toBe(3);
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
    expect(migrated.schemaVersion).toBe(3);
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

  it('rewards favorite gifts more and prevents gifting without enough seeds', () => {
    const initial = createDefaultFriendAdventureState();
    const gift = FRIEND_GIFTS[0];
    const result = giveFriendGift(initial, 'npc_mira', gift.id);
    expect(result.changed).toBe(true);
    expect(result.state.seeds).toBe(6);
    expect(result.state.friendship.npc_mira).toBe(2);
    const poor = giveFriendGift({ ...result.state, seeds: 0 }, 'npc_mira', gift.id);
    expect(poor.changed).toBe(false);
    expect(poor.state.seeds).toBe(0);
  });

  it('offers three non-repeatable reply styles per friend', () => {
    let state = createDefaultFriendAdventureState();
    state = chooseFriendReply(state, 'npc_pip', 'listen').state;
    state = chooseFriendReply(state, 'npc_pip', 'cheer').state;
    state = chooseFriendReply(state, 'npc_pip', 'joke').state;
    expect(state.friendship.npc_pip).toBe(3);
    const repeated = chooseFriendReply(state, 'npc_pip', 'joke');
    expect(repeated.changed).toBe(false);
    expect(repeated.state.friendship.npc_pip).toBe(3);
  });

  it('round-trips valid progress and rejects corrupted or oversized state', () => {
    const state = createDefaultFriendAdventureState();
    const serialized = serializeFriendAdventureState(state);
    expect(parseFriendAdventureState(serialized)).toEqual(state);
    expect(isValidFriendAdventureState(state)).toBe(true);
    expect(() => parseFriendAdventureState('{bad json')).toThrow();
    expect(() => parseFriendAdventureState('x'.repeat(65537))).toThrow();
    expect(isValidFriendAdventureState({ ...state, seeds: -1 })).toBe(false);
  });
});
