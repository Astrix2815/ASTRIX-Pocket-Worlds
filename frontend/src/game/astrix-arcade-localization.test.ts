import { describe, expect, it } from 'vitest';
import { getArcadeCopy } from './astrix-arcade-localization';
import type { AppLanguage } from './language';

const LANGUAGES: AppLanguage[] = ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'];

describe('ASTRIX Arcade fallback localization', () => {
  it('provides localized controls, result metrics and launcher label in every production locale', () => {
    for (const language of LANGUAGES) {
      const copy = getArcadeCopy(language);
      for (const value of [copy.continueText, copy.choose, copy.correct, copy.incorrect, copy.attempts, copy.score, copy.openButton]) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
