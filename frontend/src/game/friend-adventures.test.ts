import { describe, expect, it } from 'vitest';
import {
  FRIEND_GIFTS,
  FRIEND_QUESTS,
  chooseFriendReply,
  createDefaultFriendAdventureState,
  giveFriendGift,
  isValidFriendAdventureState,
  parseFriendAdventureState,
  recordQuestProgress,
  serializeFriendAdventureState,
  startFriendQuest,
  turnInFriendQuest
} from './friend-adventures';

describe('friend adventures', () => {
  it('creates a distinct quest for every world friend', () => {
    expect(FRIEND_QUESTS).toHaveLength(64);
    expect(new Set(FRIEND_QUESTS.map((quest) => quest.id)).size).toBe(64);
    expect(new Set(FRIEND_QUESTS.map((quest) => quest.friendId)).size).toBe(64);
    expect(new Set(FRIEND_QUESTS.map((quest) => quest.request)).size).toBe(64);
    expect(new Set(FRIEND_QUESTS.map((quest) => quest.target)).size).toBe(5);
    expect(FRIEND_QUESTS.every((quest) => quest.title.includes(quest.friendName))).toBe(true);
    expect(FRIEND_QUESTS.every((quest) => quest.goal >= 1 && quest.goal <= 10)).toBe(true);
  });

  it('allows one active request and only counts matching exploration actions', () => {
    const initial = createDefaultFriendAdventureState();
    const accepted = startFriendQuest(initial, 'npc_mira');
    expect(accepted.changed).toBe(true);
    expect(accepted.state.activeQuest?.friendId).toBe('npc_mira');

    const wrongAction = recordQuestProgress(accepted.state, 'flower');
    expect(wrongAction.changed).toBe(false);
    const firstTree = recordQuestProgress(accepted.state, 'tree');
    expect(firstTree.state.activeQuest?.progress).toBe(1);
    const secondTree = recordQuestProgress(firstTree.state, 'tree');
    expect(secondTree.readyToTurnIn).toBe(true);
    expect(secondTree.state.activeQuest?.progress).toBe(2);

    const another = startFriendQuest(secondTree.state, 'npc_pip');
    expect(another.changed).toBe(false);
  });

  it('turns in a completed request for seeds and friendship', () => {
    let state = startFriendQuest(createDefaultFriendAdventureState(), 'npc_mira').state;
    state = recordQuestProgress(state, 'tree').state;
    state = recordQuestProgress(state, 'tree').state;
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
