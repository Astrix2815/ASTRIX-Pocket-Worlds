import { describe, expect, it } from 'vitest';
import { APP_LANGUAGES, LANGUAGE_OPTIONS, isAppLanguage, translate } from './language';

describe('six-language Pocket Worlds localization', () => {
  it('keeps the six requested ASTRIX language codes and native names', () => {
    expect(APP_LANGUAGES).toEqual(['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko']);
    expect(LANGUAGE_OPTIONS.map((item) => item.value)).toEqual([...APP_LANGUAGES]);
    expect(LANGUAGE_OPTIONS.every((item) => item.label.length > 0 && item.flag.length > 0)).toBe(true);
  });

  it('rejects unsupported language values instead of silently accepting malformed codes', () => {
    expect(isAppLanguage('zh-CN')).toBe(true);
    expect(isAppLanguage('zh-TW')).toBe(false);
    expect(isAppLanguage('es')).toBe(false);
    expect(isAppLanguage(null)).toBe(false);
  });

  it('translates the same core controls in all five non-English languages', () => {
    for (const language of APP_LANGUAGES.filter((item) => item !== 'en')) {
      expect(translate('Save world', language)).not.toBe('Save world');
      expect(translate('Voice chat', language)).not.toBe('Voice chat');
      expect(translate('Multiverse Lobby', language)).not.toBe('Multiverse Lobby');
      expect(translate('Voice Plaza', language)).not.toBe('Voice Plaza');
      expect(translate('Voice room code', language)).not.toBe('Voice room code');
      expect(translate('Audio is peer-to-peer; this service only connects the calls.', language)).not.toBe('Audio is peer-to-peer; this service only connects the calls.');
      expect(translate('Central Lobby', language)).not.toBe('Central Lobby');
      expect(translate('Players in this lobby', language)).not.toBe('Players in this lobby');
      expect(translate('Shared lobby connected.', language)).not.toBe('Shared lobby connected.');
      expect(translate('Online lobby is not configured yet.', language)).not.toBe('Online lobby is not configured yet.');
    }
  });

  it('preserves interpolated room identifiers in translated voice statuses', () => {
    for (const language of APP_LANGUAGES.filter((item) => item !== 'en')) {
      const message = translate('Connected to voice room {roomId}.', language, { roomId: 'central-atrium' });
      expect(message).toContain('central-atrium');
      expect(message).not.toContain('{roomId}');
    }
  });

  it('localizes gift, Storybook and shared-lobby controls in every non-English locale', () => {
    for (const language of APP_LANGUAGES.filter((item) => item !== 'en')) {
      expect(translate('Choose a gift', language)).not.toBe('Choose a gift');
      expect(translate('Pressed-flower bookmark', language)).not.toBe('Pressed-flower bookmark');
      expect(translate('No tales heard yet', language)).not.toBe('No tales heard yet');
      expect(translate('Finish this tale', language)).not.toBe('Finish this tale');
      expect(translate('Story chapters and choices are currently available in English. NPC conversations follow your selected language.', language))
        .not.toBe('Story chapters and choices are currently available in English. NPC conversations follow your selected language.');
      const storyCount = translate('{completed} / {total} tales collected · {readings} readings', language, {
        completed: 2,
        total: 15,
        readings: 4
      });
      expect(storyCount).toContain('2');
      expect(storyCount).toContain('15');
      expect(storyCount).toContain('4');
      expect(storyCount).not.toContain('{completed}');
    }
  });

  it('translates player profile and atmosphere labels in every supported locale', () => {
    const labels = [
      'Dawn', 'Morning', 'Afternoon', 'Evening', 'Night',
      'Sunny', 'Breezy', 'Cloudy', 'Light rain', 'Misty',
      'Spring', 'Summer', 'Autumn', 'Winter'
    ];
    for (const language of APP_LANGUAGES.filter((item) => item !== 'en')) {
      expect(translate('Player: {name}', language, { name: 'Wanderer' })).not.toBe('Player: Wanderer');
      expect(translate('Playing as {name}', language, { name: 'Wanderer' })).not.toBe('Playing as Wanderer');
      for (const label of labels) expect(translate(label, language)).not.toBe(label);
    }
  });

  it('localizes individual voice participant mute controls in all five non-English locales', () => {
    for (const language of APP_LANGUAGES.filter((item) => item !== 'en')) {
      expect(translate('Mute this player', language)).not.toBe('Mute this player');
      expect(translate('Unmute this player', language)).not.toBe('Unmute this player');
      expect(translate('No other players are in this voice room yet.', language))
        .not.toBe('No other players are in this voice room yet.');
    }
  });

  it('localizes cloud Character Library upload and cleanup states in all app languages', () => {
    const labels = [
      'Upload in progress',
      'Upload pending · safe to delete',
      'Deletion pending'
    ];
    for (const language of APP_LANGUAGES.filter((item) => item !== 'en')) {
      for (const label of labels) {
        expect(translate(label, language)).not.toBe(label);
      }
    }
    expect(translate('Upload in progress', 'en')).toBe('Upload in progress');
  });

  it('uses English as a safe fallback for canonical data and unknown text', () => {
    expect(translate('Genshin Impact', 'ja')).toBe('Genshin Impact');
    expect(translate('A newly added NPC sentence', 'ko')).toBe('A newly added NPC sentence');
  });

  it('interpolates dynamic display names without altering the selected language', () => {
    expect(translate('Player: {name}', 'vi', { name: 'Wanderer' })).toBe('Người chơi: Wanderer');
  });
});
