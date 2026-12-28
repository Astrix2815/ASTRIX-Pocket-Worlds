import { describe, expect, it } from 'vitest';
import {
  MAX_PLAYER_CHARACTERS,
  createPlayerCharacterId,
  getPlayerCharacterAppearanceCacheKey,
  confirmPlayerCharacterDraft,
  isValidPlayerCharacter,
  isValidPlayerCharacterCollection,
  parsePlayerCharacter,
  parsePlayerCharacterCollection,
  parsePlayerCharacterDraft,
  serializePlayerCharacter,
  serializePlayerCharacterCollection
} from './player-character';

function sampleDraft() {
  return {
    schemaVersion: 1,
    name: 'Mây',
    bio: 'A quiet cloud fox who loves sketching.',
    concept: 'A gentle cloud fox in oversized mint clothes who collects little stars.',
    appearance: {
      bodyBase: 'petite',
      palette: { skin: 0xf1c6a5, hair: 0x9a80b4, outfit: 0x77b89a, trim: 0xf3d59a, accent: 0x8b79b5 },
      style: { hair: 12, outfit: 5, accessory: 9, eye: 3, head: 7 }
    },
    personality: {
      traits: ['gentle', 'curious'],
      hobbies: ['sketching', 'stargazing'],
      likes: ['mint tea', 'quiet gardens'],
      dislikes: ['loud alarms']
    },
    background: 'A little traveller from a sleepy cloud village.',
    greeting: 'Hello! Shall we watch the stars?'
  };
}

describe('player-owned character domain model', () => {
  it('invalidates interior texture keys when a saved character appearance changes', () => {
    const draft = parsePlayerCharacterDraft(JSON.stringify(sampleDraft()));
    const id = createPlayerCharacterId(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]));
    const character = confirmPlayerCharacterDraft(draft, id);
    const originalKey = getPlayerCharacterAppearanceCacheKey(character);

    expect(getPlayerCharacterAppearanceCacheKey({
      ...character,
      appearance: { ...character.appearance, palette: { ...character.appearance.palette } }
    })).toBe(originalKey);

    expect(getPlayerCharacterAppearanceCacheKey({
      ...character,
      appearance: {
        ...character.appearance,
        palette: { ...character.appearance.palette, hair: character.appearance.palette.hair ^ 0x010101 }
      }
    })).not.toBe(originalKey);

    expect(getPlayerCharacterAppearanceCacheKey({
      ...character,
      appearance: {
        ...character.appearance,
        style: { ...character.appearance.style, outfit: (character.appearance.style.outfit + 1) % 16 }
      }
    })).not.toBe(originalKey);

    expect(getPlayerCharacterAppearanceCacheKey({
      ...character,
      appearance: { ...character.appearance, bodyBase: 'tall' }
    })).not.toBe(originalKey);
  });

  it('creates a stable player-only ID from exactly eight injected bytes', () => {
    expect(createPlayerCharacterId(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7])))
      .toBe('player_character_0001020304050607');
    expect(() => createPlayerCharacterId(new Uint8Array([1, 2, 3]))).toThrow();
  });

  it('parses multilingual drafts then creates a saveable character only on confirmation', () => {
    const draft = parsePlayerCharacterDraft(JSON.stringify(sampleDraft()));
    expect(draft.name).toBe('Mây');
    expect(draft.concept).toContain('cloud fox');

    const id = createPlayerCharacterId(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]));
    const character = confirmPlayerCharacterDraft(draft, id);
    expect(character.id).toBe(id);
    expect(character.appearance.bodyBase).toBe('petite');
    expect(character.appearance.style).toEqual({ hair: 12, outfit: 5, accessory: 9, eye: 3, head: 7 });
    expect(isValidPlayerCharacter(character)).toBe(true);
    expect(parsePlayerCharacter(serializePlayerCharacter(character))).toEqual(character);
  });

  it('preserves Vietnamese, Japanese, Simplified Chinese, Hindi and Korean text', () => {
    for (const [name, concept] of [
      ['Mây', 'Một chú cáo mây thích vẽ tranh và uống trà bạc hà.'],
      ['そら', '星を集める雲のきつね。'],
      ['云朵', '一只喜欢画画、收集星星的云狐。'],
      ['आशा', 'एक छोटा बादल लोमड़ी जिसे चित्र बनाना पसंद है।'],
      ['구름', '별을 모으는 조용한 구름 여우.']
    ]) {
      const draft = parsePlayerCharacterDraft(JSON.stringify({ schemaVersion: 1, name, concept }));
      expect(draft.name).toBe(name);
      expect(draft.concept).toBe(concept);
    }
  });

  it('rejects unknown fields, markup, URLs, bidi controls and overlong text', () => {
    const unknown = { ...sampleDraft(), isAdmin: true };
    expect(() => parsePlayerCharacterDraft(JSON.stringify(unknown))).toThrow();

    const nestedUnknown = sampleDraft();
    (nestedUnknown.appearance as Record<string, unknown>).serverCommand = 'grant coins';
    expect(() => parsePlayerCharacterDraft(JSON.stringify(nestedUnknown))).toThrow();

    for (const concept of [
      '<script>alert(1)</script>',
      'Visit https://example.invalid for details',
      'safe text\u202Espoofed',
      'x'.repeat(1001)
    ]) {
      expect(() => parsePlayerCharacterDraft(JSON.stringify({
        schemaVersion: 1, name: 'Test', concept
      }))).toThrow();
    }
  });

  it('rejects unsupported body bases, invalid colours, and invalid style indices', () => {
    const badBody = sampleDraft();
    (badBody.appearance as Record<string, unknown>).bodyBase = 'godmode';
    expect(() => parsePlayerCharacterDraft(JSON.stringify(badBody))).toThrow();

    const badPalette = sampleDraft();
    (badPalette.appearance.palette as Record<string, unknown>).hair = 0x1000000;
    expect(() => parsePlayerCharacterDraft(JSON.stringify(badPalette))).toThrow();

    const badStyle = sampleDraft();
    (badStyle.appearance.style as Record<string, unknown>).head = 8;
    expect(() => parsePlayerCharacterDraft(JSON.stringify(badStyle))).toThrow();
  });

  it('requires the player character ID namespace before confirmation', () => {
    const draft = parsePlayerCharacterDraft(JSON.stringify(sampleDraft()));
    expect(() => confirmPlayerCharacterDraft(draft, 'npc_mira')).toThrow();
  });

  it('round-trips a bounded collection and rejects duplicate IDs or more than three characters', () => {
    const ids = [0, 1, 2].map((value) =>
      createPlayerCharacterId(new Uint8Array([0, 0, 0, 0, 0, 0, 0, value]))
    );
    const draft = parsePlayerCharacterDraft(JSON.stringify(sampleDraft()));
    const characters = ids.map((id) => confirmPlayerCharacterDraft(draft, id));
    const collection = { schemaVersion: 1 as const, characters };
    expect(MAX_PLAYER_CHARACTERS).toBe(3);
    expect(isValidPlayerCharacterCollection(collection)).toBe(true);
    expect(parsePlayerCharacterCollection(serializePlayerCharacterCollection(collection)))
      .toEqual(collection);

    expect(isValidPlayerCharacterCollection({
      schemaVersion: 1,
      characters: [characters[0], characters[0]]
    })).toBe(false);
    expect(isValidPlayerCharacterCollection({
      schemaVersion: 1,
      characters: [...characters, characters[0]]
    })).toBe(false);
  });
});
