import { describe, expect, it } from 'vitest';
import { APP_LANGUAGES } from '../src/game/language';
import { CROSS_GAME_STORIES } from '../src/game/storybook';
import {
  getLocalizedStory,
  hasLocalizedStory,
  STORYBOOK_TRANSLATION_LANGUAGES
} from '../src/game/storybook-localization';

describe('Storybook localization', () => {
  it('provides a localized version for all 15 stories in all six app languages', () => {
    expect(CROSS_GAME_STORIES).toHaveLength(15);
    expect(STORYBOOK_TRANSLATION_LANGUAGES).toEqual(APP_LANGUAGES);

    for (const language of APP_LANGUAGES) {
      for (const original of CROSS_GAME_STORIES) {
        expect(hasLocalizedStory(original.id, language), `${original.id} should be translated to ${language}`).toBe(true);
        const localized = getLocalizedStory(original, language);
        expect(localized.subtitle.trim()).not.toBe('');
        expect(localized.chapters).toHaveLength(original.chapters.length);
        expect(localized.choices).toHaveLength(2);
        expect(localized.question.trim()).not.toBe('');
        for (const chapter of localized.chapters) {
          expect(chapter.title.trim()).not.toBe('');
          expect(chapter.text.trim()).not.toBe('');
        }
        for (const choice of localized.choices) {
          expect(choice.label.trim()).not.toBe('');
          expect(choice.response.trim()).not.toBe('');
        }
      }
    }
  });

  it('returns the untouched canonical English story', () => {
    for (const original of CROSS_GAME_STORIES) {
      expect(getLocalizedStory(original, 'en')).toBe(original);
    }
  });

  it('does not mutate the original story when producing a translation', () => {
    const original = CROSS_GAME_STORIES[0]!;
    const snapshot = JSON.stringify(original);
    for (const language of APP_LANGUAGES) getLocalizedStory(original, language);
    expect(JSON.stringify(original)).toBe(snapshot);
  });
});
