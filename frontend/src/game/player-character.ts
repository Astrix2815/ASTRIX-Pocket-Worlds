import type {
  CharacterBodyBase,
  FineVoxelCharacterStyleIndices
} from './fine-voxel-character';

export const PLAYER_CHARACTER_SCHEMA_VERSION = 1 as const;
export const PLAYER_CHARACTER_COLLECTION_SCHEMA_VERSION = 1 as const;
export const MAX_PLAYER_CHARACTERS = 3;
export const MAX_PLAYER_CHARACTER_JSON_BYTES = 32 * 1024;
export const MAX_PLAYER_CHARACTER_DRAFT_JSON_BYTES = 16 * 1024;

export interface PlayerCharacterPalette {
  skin: number;
  hair: number;
  outfit: number;
  trim: number;
  accent: number;
}

export interface PlayerCharacterAppearance {
  bodyBase: CharacterBodyBase;
  palette: PlayerCharacterPalette;
  style: FineVoxelCharacterStyleIndices;
}

export interface PlayerCharacterPersonality {
  traits: string[];
  hobbies: string[];
  likes: string[];
  dislikes: string[];
}

export interface PlayerCharacter {
  schemaVersion: typeof PLAYER_CHARACTER_SCHEMA_VERSION;
  id: string;
  name: string;
  bio: string;
  concept: string;
  appearance: PlayerCharacterAppearance;
  personality: PlayerCharacterPersonality;
  background: string;
  greeting: string;
}

/** Untrusted suggestions from a local model or player prompt. This is not save data. */
export interface PlayerCharacterDraft {
  schemaVersion: typeof PLAYER_CHARACTER_SCHEMA_VERSION;
  name: string;
  bio?: string;
  concept: string;
  appearance?: {
    bodyBase?: CharacterBodyBase;
    palette?: Partial<PlayerCharacterPalette>;
    style?: Partial<FineVoxelCharacterStyleIndices>;
  };
  personality?: Partial<PlayerCharacterPersonality>;
  background?: string;
  greeting?: string;
}

export interface PlayerCharacterCollection {
  schemaVersion: typeof PLAYER_CHARACTER_COLLECTION_SCHEMA_VERSION;
  characters: PlayerCharacter[];
}

const PLAYER_CHARACTER_ID_PATTERN = /^player_character_[0-9a-f]{16}$/;
const BODY_BASES = new Set<CharacterBodyBase>(['standard', 'petite', 'tall']);
const STYLE_LIMITS = {
  hair: 16,
  outfit: 16,
  accessory: 16,
  eye: 4,
  head: 8
} as const;
const DEFAULT_PALETTE: PlayerCharacterPalette = {
  skin: 0xf1c6a5,
  hair: 0x654b43,
  outfit: 0x6a8f7a,
  trim: 0xf3d59a,
  accent: 0x8b79b5
};
const FORBIDDEN_FORMATTING = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const MARKUP_OR_URL = /<\/?[a-z][^>]*>|(?:javascript|data|https?):\s*\/\/|www\./iu;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = []
): boolean {
  const allowed = new Set([...required, ...optional]);
  return required.every((key) => Object.prototype.hasOwnProperty.call(value, key)) &&
    Object.keys(value).every((key) => allowed.has(key));
}

function normalizeText(value: unknown, maxLength: number, required: boolean): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.normalize('NFC').replace(/[ \t\r\n\f\v]+/gu, ' ').trim();
  if ((required && normalized.length === 0) ||
      Array.from(normalized).length > maxLength ||
      FORBIDDEN_FORMATTING.test(normalized) ||
      MARKUP_OR_URL.test(normalized)) {
    return null;
  }
  return normalized;
}

function normalizeStringList(
  value: unknown,
  maxItems: number,
  maxItemLength: number
): string[] | null {
  if (!Array.isArray(value) || value.length > maxItems) return null;
  const normalized: string[] = [];
  for (const item of value) {
    const text = normalizeText(item, maxItemLength, true);
    if (text === null) return null;
    normalized.push(text);
  }
  return normalized;
}

function isRgbColor(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffff;
}

function isValidStyleIndex(key: keyof FineVoxelCharacterStyleIndices, value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) < STYLE_LIMITS[key];
}

export function isValidPlayerCharacterStyle(value: unknown): value is FineVoxelCharacterStyleIndices {
  if (!isRecord(value) ||
      !hasExactKeys(value, ['hair', 'outfit', 'accessory', 'eye', 'head'])) return false;
  return (Object.keys(STYLE_LIMITS) as Array<keyof FineVoxelCharacterStyleIndices>)
    .every((key) => isValidStyleIndex(key, value[key]));
}

function defaultStyleForId(id: string): FineVoxelCharacterStyleIndices {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  hash >>>= 0;
  return {
    hair: hash & 15,
    outfit: (hash >>> 4) & 15,
    accessory: (hash >>> 7) & 15,
    eye: (hash >>> 11) & 3,
    head: (hash >>> 13) & 7
  };
}

/** Generate a namespaced stable ID from eight caller-provided random bytes. */
export function createPlayerCharacterId(randomBytes: Uint8Array): string {
  if (!(randomBytes instanceof Uint8Array) || randomBytes.length !== 8) {
    throw new RangeError('Player character IDs require exactly eight random bytes.');
  }
  const suffix = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return 'player_character_' + suffix;
}

function normalizeDraftObject(value: unknown): PlayerCharacterDraft | null {
  if (!isRecord(value) ||
      !hasExactKeys(value, ['schemaVersion', 'name', 'concept'], [
        'bio', 'appearance', 'personality', 'background', 'greeting'
      ]) ||
      value.schemaVersion !== PLAYER_CHARACTER_SCHEMA_VERSION) return null;

  const name = normalizeText(value.name, 24, true);
  const concept = normalizeText(value.concept, 1000, true);
  const bio = value.bio === undefined ? undefined : normalizeText(value.bio, 240, false);
  const background = value.background === undefined ? undefined : normalizeText(value.background, 240, false);
  const greeting = value.greeting === undefined ? undefined : normalizeText(value.greeting, 160, false);
  if (name === null || concept === null || bio === null || background === null || greeting === null) return null;

  let appearance: PlayerCharacterDraft['appearance'];
  if (value.appearance !== undefined) {
    const appearanceValue = value.appearance;
    if (!isRecord(appearanceValue) ||
        !hasExactKeys(appearanceValue, [], ['bodyBase', 'palette', 'style'])) return null;
    if (appearanceValue.bodyBase !== undefined && !BODY_BASES.has(appearanceValue.bodyBase as CharacterBodyBase)) return null;

    let palette: Partial<PlayerCharacterPalette> | undefined;
    if (appearanceValue.palette !== undefined) {
      const paletteInput = appearanceValue.palette;
      if (!isRecord(paletteInput) ||
          !hasExactKeys(paletteInput, [], ['skin', 'hair', 'outfit', 'trim', 'accent']) ||
          Object.keys(paletteInput).some((key) => !isRgbColor(paletteInput[key]))) return null;
      palette = { ...paletteInput } as Partial<PlayerCharacterPalette>;
    }

    let style: Partial<FineVoxelCharacterStyleIndices> | undefined;
    if (appearanceValue.style !== undefined) {
      const styleInput = appearanceValue.style;
      if (!isRecord(styleInput) ||
          !hasExactKeys(styleInput, [], ['hair', 'outfit', 'accessory', 'eye', 'head']) ||
          Object.entries(styleInput).some(([key, index]) =>
            !(key in STYLE_LIMITS) || !isValidStyleIndex(key as keyof FineVoxelCharacterStyleIndices, index))) return null;
      style = { ...styleInput } as Partial<FineVoxelCharacterStyleIndices>;
    }

    appearance = {
      ...(appearanceValue.bodyBase === undefined ? {} : { bodyBase: appearanceValue.bodyBase as CharacterBodyBase }),
      ...(palette === undefined ? {} : { palette }),
      ...(style === undefined ? {} : { style })
    };
  }

  let personality: PlayerCharacterDraft['personality'];
  if (value.personality !== undefined) {
    if (!isRecord(value.personality) ||
        !hasExactKeys(value.personality, [], ['traits', 'hobbies', 'likes', 'dislikes'])) return null;
    const traits = value.personality.traits === undefined ? undefined : normalizeStringList(value.personality.traits, 6, 40);
    const hobbies = value.personality.hobbies === undefined ? undefined : normalizeStringList(value.personality.hobbies, 8, 40);
    const likes = value.personality.likes === undefined ? undefined : normalizeStringList(value.personality.likes, 8, 40);
    const dislikes = value.personality.dislikes === undefined ? undefined : normalizeStringList(value.personality.dislikes, 8, 40);
    if (traits === null || hobbies === null || likes === null || dislikes === null) return null;
    personality = {
      ...(traits === undefined ? {} : { traits }),
      ...(hobbies === undefined ? {} : { hobbies }),
      ...(likes === undefined ? {} : { likes }),
      ...(dislikes === undefined ? {} : { dislikes })
    };
  }

  return {
    schemaVersion: PLAYER_CHARACTER_SCHEMA_VERSION,
    name,
    concept,
    ...(bio === undefined ? {} : { bio }),
    ...(appearance === undefined ? {} : { appearance }),
    ...(personality === undefined ? {} : { personality }),
    ...(background === undefined ? {} : { background }),
    ...(greeting === undefined ? {} : { greeting })
  };
}

export function isValidPlayerCharacterDraft(value: unknown): value is PlayerCharacterDraft {
  return normalizeDraftObject(value) !== null;
}

/** Parse untrusted AI or player suggestions into a bounded, whitelisted draft. */
export function parsePlayerCharacterDraft(serialized: string): PlayerCharacterDraft {
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_CHARACTER_DRAFT_JSON_BYTES) {
    throw new RangeError('Player character draft exceeds the 16 KB safety limit.');
  }
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error('Player character draft contains invalid JSON.');
  }
  const normalized = normalizeDraftObject(value);
  if (!normalized) throw new Error('Player character draft is invalid or contains unsupported fields.');
  return normalized;
}

function normalizeSavedCharacter(value: unknown): PlayerCharacter | null {
  if (!isRecord(value) ||
      !hasExactKeys(value, [
        'schemaVersion', 'id', 'name', 'bio', 'concept', 'appearance',
        'personality', 'background', 'greeting'
      ]) ||
      value.schemaVersion !== PLAYER_CHARACTER_SCHEMA_VERSION ||
      typeof value.id !== 'string' || !PLAYER_CHARACTER_ID_PATTERN.test(value.id)) return null;

  const draftValue: Record<string, unknown> = {
    schemaVersion: value.schemaVersion,
    name: value.name,
    bio: value.bio,
    concept: value.concept,
    appearance: value.appearance,
    personality: value.personality,
    background: value.background,
    greeting: value.greeting
  };
  const draft = normalizeDraftObject(draftValue);
  if (!draft || !isRecord(value.appearance) || !isRecord(value.personality)) return null;
  const appearanceValue = value.appearance;

  const bodyBase = appearanceValue.bodyBase;
  if (!BODY_BASES.has(bodyBase as CharacterBodyBase)) return null;
  const paletteValue = appearanceValue.palette;
  if (!isRecord(paletteValue) ||
      !hasExactKeys(paletteValue, ['skin', 'hair', 'outfit', 'trim', 'accent']) ||
      !Object.values(paletteValue).every(isRgbColor)) return null;
  const styleValue = appearanceValue.style;
  if (!isValidPlayerCharacterStyle(styleValue)) return null;

  const personalityValue = value.personality;
  if (!hasExactKeys(personalityValue, ['traits', 'hobbies', 'likes', 'dislikes'])) return null;
  const traits = normalizeStringList(personalityValue.traits, 6, 40);
  const hobbies = normalizeStringList(personalityValue.hobbies, 8, 40);
  const likes = normalizeStringList(personalityValue.likes, 8, 40);
  const dislikes = normalizeStringList(personalityValue.dislikes, 8, 40);
  if (!traits || !hobbies || !likes || !dislikes) return null;

  return {
    schemaVersion: PLAYER_CHARACTER_SCHEMA_VERSION,
    id: value.id,
    name: draft.name,
    bio: draft.bio ?? '',
    concept: draft.concept,
    appearance: {
      bodyBase: bodyBase as CharacterBodyBase,
      palette: {
        skin: paletteValue.skin as number,
        hair: paletteValue.hair as number,
        outfit: paletteValue.outfit as number,
        trim: paletteValue.trim as number,
        accent: paletteValue.accent as number
      },
      style: { ...styleValue }
    },
    personality: { traits, hobbies, likes, dislikes },
    background: draft.background ?? '',
    greeting: draft.greeting ?? ''
  };
}

export function isValidPlayerCharacter(value: unknown): value is PlayerCharacter {
  return normalizeSavedCharacter(value) !== null;
}

/** Parse a saved player-owned character without accepting unknown JSON properties. */
export function parsePlayerCharacter(serialized: string): PlayerCharacter {
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_CHARACTER_JSON_BYTES) {
    throw new RangeError('Player character exceeds the 32 KB safety limit.');
  }
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error('Player character contains invalid JSON.');
  }
  const normalized = normalizeSavedCharacter(value);
  if (!normalized) throw new Error('Player character is invalid or unsupported.');
  return normalized;
}

export function serializePlayerCharacter(character: PlayerCharacter): string {
  const normalized = normalizeSavedCharacter(character);
  if (!normalized) throw new Error('Cannot save an invalid player character.');
  const serialized = JSON.stringify(normalized);
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_CHARACTER_JSON_BYTES) {
    throw new RangeError('Player character exceeds the 32 KB safety limit.');
  }
  return serialized;
}

/** A draft becomes saveable only after the player explicitly confirms it with a new stable ID. */
export function confirmPlayerCharacterDraft(
  draft: PlayerCharacterDraft,
  id: string
): PlayerCharacter {
  if (!PLAYER_CHARACTER_ID_PATTERN.test(id)) {
    throw new Error('Player character ID must use the player_character_ namespace.');
  }
  const normalized = normalizeDraftObject(draft);
  if (!normalized) throw new Error('Cannot confirm an invalid character draft.');

  const palette: PlayerCharacterPalette = {
    ...DEFAULT_PALETTE,
    ...(normalized.appearance?.palette ?? {})
  };
  const style = {
    ...defaultStyleForId(id),
    ...(normalized.appearance?.style ?? {})
  };
  if (!isValidPlayerCharacterStyle(style)) throw new Error('Character style indices are invalid.');

  const character: PlayerCharacter = {
    schemaVersion: PLAYER_CHARACTER_SCHEMA_VERSION,
    id,
    name: normalized.name,
    bio: normalized.bio ?? '',
    concept: normalized.concept,
    appearance: {
      bodyBase: normalized.appearance?.bodyBase ?? 'standard',
      palette,
      style
    },
    personality: {
      traits: normalized.personality?.traits ?? [],
      hobbies: normalized.personality?.hobbies ?? [],
      likes: normalized.personality?.likes ?? [],
      dislikes: normalized.personality?.dislikes ?? []
    },
    background: normalized.background ?? '',
    greeting: normalized.greeting ?? ''
  };
  const validated = normalizeSavedCharacter(character);
  if (!validated) throw new Error('Confirmed player character is invalid.');
  return validated;
}

export function isValidPlayerCharacterCollection(value: unknown): value is PlayerCharacterCollection {
  if (!isRecord(value) ||
      !hasExactKeys(value, ['schemaVersion', 'characters']) ||
      value.schemaVersion !== PLAYER_CHARACTER_COLLECTION_SCHEMA_VERSION ||
      !Array.isArray(value.characters) ||
      value.characters.length > MAX_PLAYER_CHARACTERS) return false;
  const normalized = value.characters.map(normalizeSavedCharacter);
  if (normalized.some((character) => character === null)) return false;
  return new Set(normalized.map((character) => character!.id)).size === normalized.length;
}

/** Parse the whole player-owned collection atomically; no invalid entries are discarded. */
export function parsePlayerCharacterCollection(serialized: string): PlayerCharacterCollection {
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_CHARACTER_JSON_BYTES) {
    throw new RangeError('Player character collection exceeds the 32 KB safety limit.');
  }
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error('Player character collection contains invalid JSON.');
  }
  if (!isValidPlayerCharacterCollection(value)) {
    throw new Error('Player character collection is invalid, duplicated or too large.');
  }
  return {
    schemaVersion: PLAYER_CHARACTER_COLLECTION_SCHEMA_VERSION,
    characters: value.characters.map((character) => normalizeSavedCharacter(character)!)
  };
}

export function serializePlayerCharacterCollection(collection: PlayerCharacterCollection): string {
  if (!isValidPlayerCharacterCollection(collection)) {
    throw new Error('Cannot save an invalid player character collection.');
  }
  const normalized: PlayerCharacterCollection = {
    schemaVersion: PLAYER_CHARACTER_COLLECTION_SCHEMA_VERSION,
    characters: collection.characters.map((character) => normalizeSavedCharacter(character)!)
  };
  const serialized = JSON.stringify(normalized);
  if (new TextEncoder().encode(serialized).byteLength > MAX_PLAYER_CHARACTER_JSON_BYTES) {
    throw new RangeError('Player character collection exceeds the 32 KB safety limit.');
  }
  return serialized;
}


/**
 * Build a deterministic texture-cache key from every appearance field.
 * Editing a character keeps its stable ID, but must not reuse the previous
 * interior sprite texture after its palette, body or style has changed.
 */
export function getPlayerCharacterAppearanceCacheKey(
  character: Pick<PlayerCharacter, 'id' | 'appearance'>
): string {
  const { bodyBase, palette, style } = character.appearance;
  return [
    character.id,
    bodyBase,
    palette.skin.toString(16),
    palette.hair.toString(16),
    palette.outfit.toString(16),
    palette.trim.toString(16),
    palette.accent.toString(16),
    style.hair,
    style.outfit,
    style.accessory,
    style.eye,
    style.head
  ].join('-');
}


export function createDefaultPlayerCharacterCollection(): PlayerCharacterCollection {
  return { schemaVersion: PLAYER_CHARACTER_COLLECTION_SCHEMA_VERSION, characters: [] };
}
