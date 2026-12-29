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

export interface CompletePlayerCharacterDraft extends PlayerCharacterDraft {
  bio: string;
  appearance: PlayerCharacterAppearance;
  personality: PlayerCharacterPersonality;
  background: string;
  greeting: string;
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

export type PlayerCharacterLanguage = 'en' | 'vi' | 'ja' | 'zh-CN' | 'hi' | 'ko';

function conceptContains(concept: string, words: readonly string[]): boolean {
  return words.some((word) => concept.includes(word));
}
const CONCEPT_WORDS = {
  fox: ['fox', 'kitsune', 'cáo', 'キツネ', '狐', 'लोमड़ी', '여우'],
  cat: ['cat', 'mèo', 'ねこ', '猫', 'बिल्ली', '고양이'],
  rabbit: ['rabbit', 'bunny', 'thỏ', 'うさぎ', '兔', 'खरगोश', '토끼'],
  bird: ['bird', 'chim', '鳥', '鸟', 'पक्षी', '새'],
  cloud: ['cloud', 'mây', '雲', '云', 'बादल', '구름'],
  star: ['star', 'stars', 'sao', 'ngôi sao', '星', '星星', 'सितारे', 'तारे', '별'],
  quiet: ['quiet', 'shy', 'gentle', 'trầm tính', 'ít nói', '静か', 'おとなしい', '安静', 'शांत', '조용'],
  small: ['small', 'tiny', 'little', 'nhỏ', '小さ', '小', 'छोटा', '작은'],
  tall: ['tall', 'cao', '背が高', '高挑', 'ऊँचा', '키가 큰'],
  mint: ['mint', 'bạc hà', 'ミント', '薄荷', 'मिंट', '민트'],
  blue: ['blue', 'xanh dương', '青', '蓝', 'नीला', '파란'],
  pink: ['pink', 'hồng', 'ピンク', '粉', 'गुलाबी', '분홍'],
  purple: ['purple', 'lavender', 'tím', 'tử đinh hương', '紫', 'ラベンダー', '紫色', 'बैंगनी', '보라'],
  green: ['green', 'xanh lá', '緑', '绿色', 'हरा', '초록'],
  gold: ['gold', 'yellow', 'vàng', '金', '黄色', 'सोना', '금색'],
  black: ['black', 'đen', '黒', '黑', 'काला', '검정'],
  white: ['white', 'trắng', '白', '白色', 'सफ़ेद', '흰색'],
  oversized: ['oversized', 'baggy', 'rộng', 'ゆったり', '宽松', 'ढीले', '넉넉'],
  hoodie: ['hoodie', 'áo hoodie', 'パーカー', '连帽衫', 'हुडी', '후드티'],
  dress: ['dress', 'váy', 'ドレス', '连衣裙', 'पोशाक', '원피스'],
  coat: ['coat', 'áo khoác', 'コート', '外套', 'कोट'],
  sketch: ['sketch', 'sketching', 'drawing', 'draw', 'phác họa', 'vẽ', 'スケッチ', '素描', 'स्केच', '스케치'],
  music: ['music', 'nhạc', '音楽', '音乐', 'संगीत', '음악'],
  garden: ['garden', 'gardening', 'làm vườn', 'vườn', '庭', '园艺', 'बागवानी', '정원'],
  stargaze: ['stargazing', 'stargaze', 'ngắm sao', '星空', '观星', 'तारों को देखना', '별 보기'],
  glasses: ['glasses', 'kính', '眼鏡', '眼镜', 'चश्मा', '안경'],
  hat: ['hat', 'mũ', '帽子', 'टोपी', '모자'],
  flower: ['flower', 'hoa', '花', 'फूल', '꽃'],
  curious: ['curious', 'tò mò', '好奇', '好奇心', 'जिज्ञासु', '호기심'],
  brave: ['brave', 'dũng cảm', '勇敢', '勇敢', 'बहादुर', '용감'],
  cheerful: ['cheerful', 'vui vẻ', '明るい', '开朗', 'खुशमिज़ाज', '명랑']
} as const;

const CONCEPT_COPY: Record<PlayerCharacterLanguage, {
  names: { fox: string; cat: string; rabbit: string; bird: string; companion: string };
  greetings: string;
  traits: { quiet: string; gentle: string; curious: string; brave: string; cheerful: string; creative: string };
  hobbies: { sketch: string; music: string; garden: string; stargaze: string; collecting: string; exploring: string };
  likes: { stars: string; art: string; nature: string; music: string };
  dislikes: { noise: string };
}> = {
  en: {
    names: { fox: 'Cloud Fox', cat: 'Star Cat', rabbit: 'Moon Rabbit', bird: 'Sky Finch', companion: 'Nexus Companion' },
    greetings: 'Hello! I am happy to explore this little world with you.',
    traits: { quiet: 'quiet', gentle: 'gentle', curious: 'curious', brave: 'brave', cheerful: 'cheerful', creative: 'creative' },
    hobbies: { sketch: 'sketching', music: 'music', garden: 'gardening', stargaze: 'stargazing', collecting: 'collecting little treasures', exploring: 'exploring cozy places' },
    likes: { stars: 'little stars', art: 'drawing and art', nature: 'quiet gardens', music: 'soft music' },
    dislikes: { noise: 'very noisy places' }
  },
  vi: {
    names: { fox: 'Cáo Mây', cat: 'Mèo Sao', rabbit: 'Thỏ Trăng', bird: 'Chim Trời', companion: 'Bạn Đồng Hành Nexus' },
    greetings: 'Chào bạn! Mình rất vui được khám phá thế giới nhỏ này cùng bạn.',
    traits: { quiet: 'trầm tính', gentle: 'dịu dàng', curious: 'tò mò', brave: 'dũng cảm', cheerful: 'vui vẻ', creative: 'sáng tạo' },
    hobbies: { sketch: 'phác họa', music: 'nghe nhạc', garden: 'làm vườn', stargaze: 'ngắm sao', collecting: 'sưu tầm món đồ nhỏ', exploring: 'khám phá nơi yên bình' },
    likes: { stars: 'những ngôi sao nhỏ', art: 'vẽ và nghệ thuật', nature: 'khu vườn yên tĩnh', music: 'nhạc nhẹ' },
    dislikes: { noise: 'những nơi quá ồn ào' }
  },
  ja: {
    names: { fox: '雲のキツネ', cat: '星のネコ', rabbit: '月のウサギ', bird: '空の小鳥', companion: 'ネクサスの仲間' },
    greetings: 'こんにちは。一緒に小さな世界を探検できてうれしいです。',
    traits: { quiet: 'おとなしい', gentle: 'やさしい', curious: '好奇心旺盛', brave: '勇敢', cheerful: '明るい', creative: '創造的' },
    hobbies: { sketch: 'スケッチ', music: '音楽', garden: 'ガーデニング', stargaze: '星空観察', collecting: '小さな宝物集め', exploring: '静かな場所の探検' },
    likes: { stars: '小さな星', art: '絵とアート', nature: '静かな庭', music: '穏やかな音楽' },
    dislikes: { noise: 'とても騒がしい場所' }
  },
  'zh-CN': {
    names: { fox: '云狐', cat: '星星猫', rabbit: '月兔', bird: '天空小鸟', companion: 'Nexus伙伴' },
    greetings: '你好！我很高兴能和你一起探索这个小小的世界。',
    traits: { quiet: '安静', gentle: '温柔', curious: '好奇', brave: '勇敢', cheerful: '开朗', creative: '有创造力' },
    hobbies: { sketch: '素描', music: '听音乐', garden: '园艺', stargaze: '观星', collecting: '收集小收藏', exploring: '探索安静的地方' },
    likes: { stars: '小星星', art: '绘画和艺术', nature: '安静的花园', music: '轻柔的音乐' },
    dislikes: { noise: '特别吵闹的地方' }
  },
  hi: {
    names: { fox: 'बादल लोमड़ी', cat: 'तारा बिल्ली', rabbit: 'चाँद खरगोश', bird: 'आकाश चिड़िया', companion: 'नेक्सस साथी' },
    greetings: 'नमस्ते! मुझे तुम्हारे साथ इस छोटी दुनिया को खोजने में खुशी होगी।',
    traits: { quiet: 'शांत', gentle: 'दयालु', curious: 'जिज्ञासु', brave: 'बहादुर', cheerful: 'खुशमिज़ाज', creative: 'रचनात्मक' },
    hobbies: { sketch: 'स्केचिंग', music: 'संगीत', garden: 'बागवानी', stargaze: 'तारों को देखना', collecting: 'छोटी चीज़ें इकट्ठा करना', exploring: 'सुकून भरी जगहें खोजना' },
    likes: { stars: 'छोटे सितारे', art: 'चित्रकारी और कला', nature: 'शांत बगीचे', music: 'मधुर संगीत' },
    dislikes: { noise: 'बहुत शोर वाली जगहें' }
  },
  ko: {
    names: { fox: '구름 여우', cat: '별 고양이', rabbit: '달 토끼', bird: '하늘 새', companion: '넥서스 친구' },
    greetings: '안녕! 너와 함께 이 작은 세계를 탐험하게 되어 기뻐.',
    traits: { quiet: '조용함', gentle: '다정함', curious: '호기심 많음', brave: '용감함', cheerful: '명랑함', creative: '창의적임' },
    hobbies: { sketch: '스케치', music: '음악 감상', garden: '정원 가꾸기', stargaze: '별 보기', collecting: '작은 수집품 모으기', exploring: '아늑한 장소 탐험' },
    likes: { stars: '작은 별', art: '그림과 예술', nature: '조용한 정원', music: '잔잔한 음악' },
    dislikes: { noise: '너무 시끄러운 장소' }
  }
};

/**
 * Create an offline, deterministic first draft from a free-text concept.
 * It only suggests editable fields; it never saves or confirms a character.
 */
export function createPlayerCharacterDraftFromConcept(
  conceptInput: string,
  language: PlayerCharacterLanguage = 'en'
): CompletePlayerCharacterDraft {
  const concept = normalizeText(conceptInput, 1000, true);
  if (concept === null) throw new Error('Enter a safe character concept before creating a draft.');
  const text = concept.toLocaleLowerCase();
  const has = (key: keyof typeof CONCEPT_WORDS) => conceptContains(text, CONCEPT_WORDS[key]);
  const copy = CONCEPT_COPY[language] ?? CONCEPT_COPY.en;
  const animal = has('fox') ? 'fox' : has('cat') ? 'cat' : has('rabbit') ? 'rabbit' : has('bird') ? 'bird' : null;
  const name = animal ? copy.names[animal] : copy.names.companion;
  const style = defaultStyleForId('concept:' + text);
  const palette = { ...DEFAULT_PALETTE };
  let bodyBase: CharacterBodyBase = 'standard';
  if (has('small')) bodyBase = 'petite';
  else if (has('tall')) bodyBase = 'tall';
  if (has('mint')) { palette.outfit = 0x7bc8a4; palette.accent = 0xf3d36f; }
  else if (has('blue')) { palette.outfit = 0x719bcf; palette.accent = 0x9ed7ef; }
  else if (has('pink')) { palette.outfit = 0xd987b7; palette.accent = 0xf5c6d9; }
  else if (has('purple')) { palette.outfit = 0x9b82c9; palette.accent = 0xd4c3f0; }
  else if (has('green')) { palette.outfit = 0x76a987; palette.accent = 0xb9d8a8; }
  if (has('cloud')) palette.hair = 0xbac7d8;
  if (has('black')) palette.hair = 0x302b3a;
  else if (has('white')) palette.hair = 0xe4e4ee;
  if (has('gold')) palette.trim = 0xe7b95c;
  if (has('oversized')) style.outfit = 5;
  else if (has('hoodie')) style.outfit = 3;
  else if (has('dress')) style.outfit = 8;
  else if (has('coat')) style.outfit = 10;
  if (has('glasses')) style.accessory = 2;
  else if (has('hat')) style.accessory = 3;
  else if (has('flower')) style.accessory = 5;
  else if (has('star')) style.accessory = 7;
  if (animal === 'fox') style.head = 3;
  else if (animal === 'cat') style.head = 4;
  else if (animal === 'rabbit') style.head = 5;
  else if (animal === 'bird') style.head = 6;
  if (has('sketch')) style.eye = 2;
  const traits = [
    ...(has('quiet') ? [copy.traits.quiet, copy.traits.gentle] : []),
    ...(has('curious') ? [copy.traits.curious] : []),
    ...(has('brave') ? [copy.traits.brave] : []),
    ...(has('cheerful') ? [copy.traits.cheerful] : []),
    ...(!has('quiet') && !has('curious') && !has('brave') && !has('cheerful') ? [copy.traits.creative] : [])
  ].slice(0, 6);
  const hobbies = [
    ...(has('sketch') ? [copy.hobbies.sketch] : []),
    ...(has('music') ? [copy.hobbies.music] : []),
    ...(has('garden') ? [copy.hobbies.garden] : []),
    ...(has('stargaze') ? [copy.hobbies.stargaze] : []),
    ...(has('star') ? [copy.hobbies.collecting] : []),
    ...(!has('sketch') && !has('music') && !has('garden') && !has('stargaze') && !has('star') ? [copy.hobbies.exploring] : [])
  ].slice(0, 8);
  const likes = [
    ...(has('star') ? [copy.likes.stars] : []),
    ...(has('sketch') ? [copy.likes.art] : []),
    ...(has('garden') || has('cloud') ? [copy.likes.nature] : []),
    ...(has('music') ? [copy.likes.music] : [])
  ].slice(0, 8);
  const dislikes = has('quiet') ? [copy.dislikes.noise] : [];
  const bio = Array.from(concept).slice(0, 240).join('');
  const draft: PlayerCharacterDraft = {
    schemaVersion: PLAYER_CHARACTER_SCHEMA_VERSION,
    name,
    concept,
    bio,
    appearance: { bodyBase, palette, style },
    personality: { traits, hobbies, likes, dislikes },
    background: bio,
    greeting: copy.greetings
  };
  const normalized = parsePlayerCharacterDraft(JSON.stringify(draft));
  const appearance = normalized.appearance;
  const paletteResult = appearance?.palette;
  const styleResult = appearance?.style;
  const personalityResult = normalized.personality;
  if (
    normalized.bio === undefined ||
    !appearance || appearance.bodyBase === undefined ||
    !paletteResult || paletteResult.skin === undefined || paletteResult.hair === undefined ||
    paletteResult.outfit === undefined || paletteResult.trim === undefined || paletteResult.accent === undefined ||
    !styleResult || styleResult.hair === undefined || styleResult.outfit === undefined ||
    styleResult.accessory === undefined || styleResult.eye === undefined || styleResult.head === undefined ||
    !personalityResult || personalityResult.traits === undefined || personalityResult.hobbies === undefined ||
    personalityResult.likes === undefined || personalityResult.dislikes === undefined ||
    normalized.background === undefined || normalized.greeting === undefined
  ) {
    throw new Error('Generated character concept draft is incomplete.');
  }
  return normalized as CompletePlayerCharacterDraft;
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


export function createDefaultPlayerCharacterCollection(): PlayerCharacterCollection {
  return { schemaVersion: PLAYER_CHARACTER_COLLECTION_SCHEMA_VERSION, characters: [] };
}
