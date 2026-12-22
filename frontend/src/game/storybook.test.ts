import { describe, expect, it } from 'vitest';
import { FRIEND_PROFILES, QUEST_GIVER_IDS } from './friend-adventures';
import {
  canTellStories,
  completeStory,
  createDefaultStorybookProgress,
  CROSS_GAME_STORIES,
  getStoryById,
  getStoriesForGame,
  parseStorybookProgress,
  STORYTELLER_IDS,
  serializeStorybookProgress
} from './storybook';

describe('multiverse storybook', () => {
  it('ships original multi-part stories from multiple game worlds', () => {
    expect(CROSS_GAME_STORIES).toHaveLength(15);
    expect(new Set(CROSS_GAME_STORIES.map((story) => story.game)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(CROSS_GAME_STORIES.map((story) => story.id)).size).toBe(CROSS_GAME_STORIES.length);
    for (const story of CROSS_GAME_STORIES) {
      expect(story.chapters.length).toBeGreaterThanOrEqual(3);
      expect(story.sourceUrl).toMatch(/^https:\/\//);
      expect(story.question.length).toBeGreaterThan(10);
    }
  });

  it('keeps quest givers, storytellers and conversation-only friends as separate groups', () => {
    expect(QUEST_GIVER_IDS).toHaveLength(20);
    expect(STORYTELLER_IDS.size).toBe(8);
    const questGivers = new Set<string>(QUEST_GIVER_IDS);
    expect([...STORYTELLER_IDS].every((id) => !questGivers.has(id))).toBe(true);
    const conversationOnly = FRIEND_PROFILES.filter((friend) => !friend.offersQuest && !STORYTELLER_IDS.has(friend.id));
    expect(conversationOnly).toHaveLength(36);
  });

  it('lets designated storytellers access the shared multiverse archive', () => {
    expect(canTellStories('npc_fable')).toBe(true);
    expect(canTellStories('npc_maple')).toBe(true);
    expect(canTellStories('npc_tofu')).toBe(true);
    expect(canTellStories('npc_bubbles')).toBe(true);
    expect(canTellStories('npc_pip')).toBe(false);
    expect(getStoriesForGame('Genshin Impact').length).toBeGreaterThanOrEqual(2);
    expect(getStoryById('zzz-anby')?.character).toBe('Anby Demara');
    expect(getStoryById('missing-story')).toBeUndefined();
  });

  it('records a completed tale once in the collection while counting each reading', () => {
    const initial = createDefaultStorybookProgress();
    const first = completeStory(initial, 'genshin-zhongli');
    const reread = completeStory(first, 'genshin-zhongli');
    expect(first.completedStoryIds).toEqual(['genshin-zhongli']);
    expect(reread.completedStoryIds).toEqual(['genshin-zhongli']);
    expect(reread.storiesHeard).toBe(2);
  });

  it('round-trips progress and rejects corrupted or unknown story IDs', () => {
    const progress = completeStory(createDefaultStorybookProgress(), 'hsr-march-7th');
    expect(parseStorybookProgress(serializeStorybookProgress(progress))).toEqual(progress);
    expect(() => parseStorybookProgress('{bad json')).toThrow();
    expect(() => parseStorybookProgress(JSON.stringify({ ...progress, completedStoryIds: ['missing'] }))).toThrow();
    expect(() => parseStorybookProgress('x'.repeat(32769))).toThrow();
  });
});
