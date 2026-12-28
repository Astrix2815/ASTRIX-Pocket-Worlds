import { describe, expect, it } from 'vitest';
import { getFriendQuest } from './friend-adventures';
import {
  getFriendAdventureButtonCopy,
  getLocalizedFriendQuest,
  localizeFriendAdventureMessage
} from './friend-adventure-localization';

describe('six-language friend adventures', () => {
  it('keeps English source copy intact and localizes quest titles, requests and objectives', () => {
    const quest = getFriendQuest('npc_mira');
    expect(quest).toBeDefined();
    if (!quest) return;
    expect(getLocalizedFriendQuest(quest, 'en')).toEqual({
      title: quest.title,
      request: quest.request,
      objectiveLabel: quest.objectiveLabel
    });
    for (const language of ['vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const localized = getLocalizedFriendQuest(quest, language);
      expect(localized.title).not.toBe(quest.title);
      expect(localized.request).not.toBe(quest.request);
      expect(localized.objectiveLabel).not.toBe(quest.objectiveLabel);
    }
  });

  it('localizes social hangout requests in all six supported languages', () => {
    const quest = getFriendQuest('npc_aster');
    expect(quest).toMatchObject({ target: 'hangout', goal: 2 });
    if (!quest) return;
    for (const language of ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const localized = getLocalizedFriendQuest(quest, language);
      expect(localized.title.length).toBeGreaterThan(5);
      expect(localized.request.length).toBeGreaterThan(20);
      expect(localized.objectiveLabel.length).toBeGreaterThan(5);
      expect(localized.objectiveLabel).toContain('2');
    }
  });

  it('localizes progress, completion and reward feedback with dynamic values', () => {
    const cases = [
      { language: 'vi' as const, expected: 'Lời nhờ của Mira: 1 / 2' },
      { language: 'ja' as const, expected: 'Miraからのお願い：1 / 2' },
      { language: 'zh-CN' as const, expected: 'Mira的请求：1 / 2' },
      { language: 'hi' as const, expected: 'Mira का अनुरोध: 1 / 2' },
      { language: 'ko' as const, expected: 'Mira의 부탁: 1 / 2' }
    ];
    for (const item of cases) {
      expect(localizeFriendAdventureMessage('Mira’s request: 1 / 2 (visit 2 trees).', item.language))
        .toContain(item.expected);
      expect(localizeFriendAdventureMessage('Mira is delighted! You earned 5 Star Seeds and 2 friendship points.', item.language))
        .toContain('5');
    }
  });

  it('localizes action button and bond labels in all five additional languages', () => {
    for (const language of ['vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const copy = getFriendAdventureButtonCopy(language);
      expect(copy.accept).not.toBe('Accept optional request');
      expect(copy.completed).not.toBe('Request completed');
      expect(copy.inProgress).not.toBe('Request in progress');
      expect(copy.turnIn(5)).toContain('5');
      expect(copy.bond(3, 8)).toContain('3');
      expect(copy.bond(3, 8)).toContain('8');
    }
  });

  it('provides completed-status and active-request copy in every supported language', () => {
    for (const language of ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const copy = getFriendAdventureButtonCopy(language);
      expect(copy.activeElsewhere('Mira').length).toBeGreaterThan(0);
      expect(copy.completedStatus('Mira', 'A small promise').length).toBeGreaterThan(0);
    }
  });

  it('localizes disliked gift reactions in all five additional languages', () => {
    const message = 'Mira appreciates the thought, but Polished lucky stone is not really their thing. +0 friendship.';
    for (const language of ['vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const localized = localizeFriendAdventureMessage(message, language);
      expect(localized).not.toBe(message);
      expect(localized.length).toBeGreaterThan(20);
    }
  });

  it('localizes disliked gift reactions in all five additional languages', () => {
    const message = 'Mira appreciates the thought, but Polished lucky stone is not really their thing. +0 friendship.';
    for (const language of ['vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const localized = localizeFriendAdventureMessage(message, language);
      expect(localized).not.toBe(message);
      expect(localized.length).toBeGreaterThan(20);
    }
  });

  it('localizes daily gift, reply and calendar limit messages in all five additional languages', () => {
    const messages = [
      'You have already given a gift to Mira today.',
      'You have already shared that kind of reply with Mira.',
      'The town calendar is unavailable. Please try again.'
    ];
    for (const language of ['vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      for (const message of messages) {
        const localized = localizeFriendAdventureMessage(message, language);
        expect(localized).not.toBe(message);
        expect(localized.length).toBeGreaterThan(8);
      }
    }
  });

  it('preserves unknown backend messages as a safe English fallback', () => {
    expect(localizeFriendAdventureMessage('A new server message', 'ko')).toBe('A new server message');
  });
});
