import { CROSS_GAME_STORIES } from './storybook';
import { getLocalizedStory, hasLocalizedStory } from './storybook-localization';
import { getWorldAtmosphere } from './world-atmosphere';
import { getNexusWorldAtmosphere } from './nexus-city-life';
import { getWorldCharacter, getWorldCharacterDialogue, WORLD_CHARACTERS } from './world-characters';
import type { AppLanguage } from './language';
import { translate } from './language';

export const NPC_CHAT_STORAGE_KEY = 'astrix-pocket-worlds:npc-chat:v1';
export const NPC_CHAT_SCHEMA_VERSION = 1 as const;
export const NPC_CHAT_MAX_MESSAGE_LENGTH = 240;
const MAX_SAVED_MESSAGES_PER_NPC = 12;
const MAX_SAVED_RESIDENT_MEMORIES_PER_NPC = 6;
// Keep memories for the full authored NPC roster, including the expanded Nexus City residents.
const MAX_SAVED_CONVERSATIONS = WORLD_CHARACTERS.length;
const NPC_CHAT_MAX_REPLY_LENGTH = 700;
const MAX_CHAT_SAVE_CHARS = 180 * 1024;

export type NpcChatRole = 'player' | 'npc';
export type NpcChatLanguage = AppLanguage;
export type NpcChatIntent =
  | 'greeting' | 'identity' | 'mood' | 'likes' | 'story' | 'memory'
  | 'world' | 'weather' | 'feelings' | 'joke' | 'thanks' | 'farewell' | 'followup' | 'correction' | 'curiosity';

export interface NpcChatMessage {
  role: NpcChatRole;
  text: string;
}

export interface NpcResidentMemory {
  townDate: string;
  partnerId: string;
  partnerName: string;
  summary: string;
}

export interface NpcChatMemory {
  messageCount: number;
  rapport: number;
  lastIntent: NpcChatIntent | null;
  recentIntents: NpcChatIntent[];
  playerLikes: string[];
  recentMessages: NpcChatMessage[];
  sharedMoments: string[];
  /** Memories of resident-to-resident conversations, separate from player rapport. */
  residentMemories?: NpcResidentMemory[];
  dailyHangouts?: { townDate: string; kinds: NpcHangoutKind[] };
}

export interface NpcChatSave {
  schemaVersion: typeof NPC_CHAT_SCHEMA_VERSION;
  conversations: Record<string, NpcChatMemory>;
}

export interface NpcChatTurn {
  reply: string;
  intent: NpcChatIntent;
  memory: NpcChatMemory;
  language: NpcChatLanguage;
  rapportLabel: string;
}

const INTENT_KEYWORDS: Record<NpcChatIntent, readonly string[]> = {
  greeting: ['hi', 'hello', 'hey', 'hiya', 'good morning', 'good evening', 'chao', 'xin chao', 'hello ban', 'hey ban', 'こんにちは', 'やあ', 'おはよう', 'こんばんは', '你好', '您好', '嗨', 'नमस्ते', 'नमस्कार', '안녕', '안녕하세요', '반가워'],
  identity: ['who are you', 'your name', 'what is your name', 'tell me about yourself', 'ban la ai', 'ten ban', 'ban ten gi', 'gioi thieu', 'あなたは誰', '名前は', '自己紹介', '你是谁', '你的名字', '介绍一下自己', 'तुम कौन हो', 'तुम्हारा नाम', 'अपना परिचय', '너는 누구', '이름이 뭐', '자기소개'],
  mood: ['how are you', 'how do you feel', 'are you okay', 'ban khoe khong', 'hom nay the nao', 'ban cam thay sao', 'dang lam gi', '元気', '気分は', '調子は', '你好吗', '感觉怎么样', '心情怎么样', 'तुम कैसे हो', 'कैसा महसूस', 'तुम्हारा मन', '어떻게 지내', '기분 어때'],
  likes: ['what do you like', 'favorite', 'favourite', 'what do you enjoy', 'i like', 'i love', 'i prefer', 'i enjoy', 'my favorite', 'minh thich', 'toi thich', 'minh yeu', 'toi yeu', 'so thich', 'ban thich gi', 'ban thich lam gi', 'mon ua thich', '何が好き', '好きなもの', '好きなこと', '你喜欢什么', '喜欢什么', '你的爱好', 'तुम्हें क्या पसंद', 'पसंदीदा', 'तुम्हारा शौक', '뭐 좋아해', '좋아하는 것', '취미가 뭐'],
  story: ['tell me a story', 'story time', 'tell me about', 'ke chuyen', 'ke minh nghe', 'co chuyen gi', 'ke tiep di', 'another story', '物語を聞かせて', 'お話して', '話を聞かせて', '讲个故事', '讲故事', '故事', 'कहानी सुनाओ', 'कोई कहानी सुनाओ', '이야기해 줘', '이야기 들려줘', '동화 들려줘'],
  memory: ['remember me', 'what do you remember', 'do you remember', 'ban co nho', 'ban nho gi', 'nho minh khong', 'minh da noi gi', 'toi da noi gi', '覚えてる', '覚えている', '私を覚えて', '你还记得', '记得我吗', '你记得什么', 'याद है', 'मुझे याद', 'क्या तुम्हें याद', '기억해', '기억나', '나 기억해'],
  feelings: ['i am sad', 'im sad', 'i feel sad', 'i am lonely', 'im lonely', 'i feel lonely', 'i am tired', 'im tired', 'i feel tired', 'i am bored', 'im bored', 'i feel bored', 'i am happy', 'im happy', 'i feel happy', 'i am worried', 'im worried', 'toi buon', 'minh buon', 'toi met', 'minh met', 'toi chan', 'minh chan', 'toi co don', 'minh co don', 'toi vui', 'minh vui', 'lo lang', 'that vong', '悲しい', '寂しい', '疲れた', '退屈', 'うれしい', '嬉しい', '心配', '难过', '孤单', '累了', '无聊', '开心', '担心', 'उदास', 'अकेला', 'थका हुआ', 'बोर', 'खुश', 'चिंतित', '슬퍼', '외로워', '피곤해', '심심해', '행복해', '걱정돼'],
  weather: ['weather', 'forecast', 'what is the weather', 'what about the weather', 'how is the weather', 'what was the weather', 'is it raining', 'is it sunny', 'weather today', 'thoi tiet', 'troi hom nay', 'hom nay troi', 'co mua khong', 'troi dep khong', '天気', '天候', '天气', 'मौसम', '날씨', '雨が降', '晴れて', '今日の天気', '下雨', '晴天', '天气怎么样', 'बारिश', 'धूप', 'मौसम कैसा', '비 와', '맑아', '오늘 날씨'],
  world: ['what should i build', 'what can i do', 'where should we go', 'lets explore', 'build idea', 'y tuong', 'nen lam gi', 'di dau', 'xay gi', 'trang tri', '何を作ろう', 'どこへ行', '探検しよう', '何をしよう', '我们去哪', '做点什么', '探索一下', '去哪里', 'क्या बनाएं', 'कहाँ चलें', 'घूमने चलें', 'क्या करें', '뭐 만들까', '어디 갈까', '탐험하자', '뭐 할까'],
  joke: ['tell me a joke', 'make me laugh', 'say something funny', 'ke chuyen cuoi', 'noi gi vui', 'dua di', 'ke mot cau vui', '冗談', '笑わせて', '面白い話', '讲个笑话', '笑话', '逗我笑', 'चुटकुला', 'हँसाओ', 'मजेदार बात', '농담', '웃긴 이야기', '웃겨 줘'],
  thanks: ['thank you', 'thanks', 'thank', 'cam on', 'da ta', 'thanks a lot', 'ありがとう', '感謝', '谢谢', '多谢', 'धन्यवाद', 'शुक्रिया', '고마워', '감사해'],
  farewell: ['bye', 'goodbye', 'see you', 'gotta go', 'tam biet', 'hen gap lai', 'di day', 'さようなら', 'またね', 'じゃあね', '再见', '回头见', '下次见', 'अलविदा', 'फिर मिलेंगे', '잘 가', '다음에 봐', '안녕히 가세요'],
  followup: ['why', 'how so', 'really', 'tell me more', 'and then', 'what else', 'what about that', 'the other one', 'vi sao', 'sao vay', 'that sao', 'ke nua', 'roi sao', 'that a', 'con cai kia', 'con cai khac', 'どうして', 'なぜ', 'もっと教えて', 'それで', '本当に', '为什么', '然后呢', '还有什么', '真的吗', 'もっと', 'और बताओ', 'क्यों', 'फिर क्या', 'सच में', '왜', '그다음', '더 말해', '정말'],
  correction: ['i meant', 'i mean', 'what i meant was', 'no i meant', 'not that', 'actually', 'y minh la', 'y la', 'khong phai y minh', 'khong phai', 'minh muon noi la'],
  curiosity: ['what do you think', 'do you think', 'can you', 'could you', 'what is', 'why is', 'how do', 'ban nghi sao', 'the nao', 'tai sao', 'co the khong']
};

const PERSONA_LINES: Record<string, { en: string[]; vi: string[] }> = {
  storyteller: {
    en: ['I like questions that leave a little room for wonder.', 'That could become a story. Let me turn it around in my head for a moment.', 'There is usually another side to a tale. I think we have only found the first page.'],
    vi: ['Mình thích những câu hỏi còn chừa một chút chỗ cho điều kỳ diệu.', 'Chuyện đó có thể thành một câu chuyện đấy. Để mình nghĩ thêm một chút nhé.', 'Câu chuyện thường còn một mặt khác nữa. Có lẽ mình mới tìm thấy trang đầu thôi.']
  },
  gentle: {
    en: ['No rush. We can just enjoy this little moment.', 'I like the way you notice small things.', 'That sounds like something worth taking gently, one step at a time.'],
    vi: ['Không cần vội đâu. Mình cứ tận hưởng khoảnh khắc nhỏ này thôi.', 'Mình thích cách bạn để ý đến những điều bé xíu.', 'Chuyện đó đáng để từ từ cảm nhận, từng chút một.']
  },
  curious: {
    en: ['Ooh, now that gives me something to think about!', 'I have three theories already, and one of them involves a very confused pigeon.', 'Can we test that idea? I promise to keep the tiny explosions under control.'],
    vi: ['Ồ, câu đó khiến mình có thêm thứ để suy nghĩ rồi!', 'Mình nghĩ ra ba giả thuyết rồi, một cái có liên quan đến chú chim bồ câu đang hoang mang.', 'Mình thử ý tưởng đó nhé? Mình hứa sẽ kiểm soát mấy vụ nổ tí hon.']
  },
  dreamy: {
    en: ['That thought feels like a little star drifting past the window.', 'I could sit here and wonder about that for ages.', 'Maybe the answer is hiding somewhere between the clouds and the quiet.'],
    vi: ['Ý nghĩ đó giống như một ngôi sao nhỏ vừa lướt qua khung cửa vậy.', 'Mình có thể ngồi đây và mơ màng về nó cả buổi.', 'Có lẽ câu trả lời đang trốn đâu đó giữa những đám mây và sự yên tĩnh.']
  },
  playful: {
    en: ['Ha! You have a talent for making an ordinary day interesting.', 'I was going to be sensible, but your idea sounds much more fun.', 'That gets a tiny gold star from me. A very shiny one.'],
    vi: ['Ha! Bạn có tài biến một ngày bình thường thành thú vị đấy.', 'Mình định trả lời nghiêm túc, nhưng ý tưởng của bạn vui hơn nhiều.', 'Ý tưởng đó được mình tặng một ngôi sao vàng nhé. Loại lấp lánh nhất luôn.']
  },
  warm: {
    en: ['Talking with you makes this place feel a little more like home.', 'That sounds lovely. There is always room for one more friend here.', 'I would save you the warmest seat while we talk about it.'],
    vi: ['Nói chuyện với bạn khiến nơi này giống nhà hơn một chút.', 'Nghe dễ thương đấy. Ở đây lúc nào cũng còn chỗ cho thêm một người bạn.', 'Mình sẽ giữ cho bạn chỗ ngồi ấm nhất trong lúc chúng ta bàn chuyện đó.']
  },
  adventurous: {
    en: ['We could turn that into a little expedition.', 'I know a path that might help us find out. Shall we look?', 'The best discoveries usually begin with a question like that.'],
    vi: ['Mình có thể biến chuyện đó thành một chuyến thám hiểm nho nhỏ.', 'Mình biết một con đường có thể giúp tìm ra câu trả lời. Đi xem thử nhé?', 'Những khám phá hay nhất thường bắt đầu bằng một câu hỏi như thế.']
  },
  calm: {
    en: ['That is worth thinking about before we rush to an answer.', 'I see what you mean. There is more than one way to look at it.', 'I am happy to keep you company while we figure it out.'],
    vi: ['Chuyện đó đáng để suy nghĩ trước khi vội tìm câu trả lời.', 'Mình hiểu ý bạn. Có nhiều cách để nhìn nhận điều đó.', 'Mình sẵn lòng ở đây cùng bạn trong lúc chúng ta tìm hiểu.']
  }
};

const PERSONA_BY_ID: Record<string, keyof typeof PERSONA_LINES> = {
  npc_fable: 'storyteller', npc_maple: 'storyteller', npc_locket: 'storyteller', npc_ember: 'storyteller',
  npc_lumi: 'dreamy', npc_wisp: 'gentle', npc_tofu: 'dreamy', npc_bubbles: 'curious',
  npc_pip: 'curious', npc_rusty: 'curious', npc_fizz: 'curious', npc_doodle: 'curious',
  npc_fern: 'gentle', npc_sunny: 'warm', npc_mint: 'calm', npc_sable: 'calm',
  npc_mochi: 'warm', npc_miso: 'warm', npc_cocoa: 'warm', npc_sushi: 'warm', npc_biscuit: 'warm',
  npc_kiko: 'adventurous', npc_nori: 'adventurous', npc_comet: 'adventurous', npc_rocket: 'adventurous',
  npc_captain: 'adventurous', npc_peko: 'adventurous', npc_finch: 'adventurous',
  npc_zuzu: 'playful', npc_peep: 'playful', npc_socks: 'playful', npc_puddle: 'playful',
  npc_sprinkles: 'playful', npc_taffy: 'playful', npc_waffle: 'playful', npc_berry: 'warm'
};

function isWorldFriend(id: string): boolean {
  return WORLD_CHARACTERS.some((character) => character.id === id);
}

function isCanonicalNpcTownDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value + 'T00:00:00.000Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function createDefaultNpcChatMemory(): NpcChatMemory {
  return { messageCount: 0, rapport: 0, lastIntent: null, recentIntents: [], playerLikes: [], recentMessages: [], sharedMoments: [], dailyHangouts: undefined };
}

export function createDefaultNpcChatSave(): NpcChatSave {
  return { schemaVersion: NPC_CHAT_SCHEMA_VERSION, conversations: {} };
}

function isIntent(value: unknown): value is NpcChatIntent {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(INTENT_KEYWORDS, value);
}

function isNpcResidentMemory(value: unknown): value is NpcResidentMemory {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return isCanonicalNpcTownDate(item.townDate) &&
    typeof item.partnerId === 'string' && isWorldFriend(item.partnerId) &&
    typeof item.partnerName === 'string' && item.partnerName.length > 0 && item.partnerName.length <= 60 &&
    typeof item.summary === 'string' && item.summary.length > 0 && item.summary.length <= 500;
}

function isMemory(value: unknown): value is NpcChatMemory {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const memory = value as Record<string, unknown>;
  return Number.isInteger(memory.messageCount) && (memory.messageCount as number) >= 0 && (memory.messageCount as number) <= 100000 &&
    Number.isInteger(memory.rapport) && (memory.rapport as number) >= 0 && (memory.rapport as number) <= 20 &&
    (memory.lastIntent === null || isIntent(memory.lastIntent)) &&
    Array.isArray(memory.recentIntents) && memory.recentIntents.length <= 12 && memory.recentIntents.every(isIntent) &&
    Array.isArray(memory.playerLikes) && memory.playerLikes.length <= 5 && memory.playerLikes.every((like) => typeof like === 'string' && like.length <= 60) &&
    Array.isArray(memory.recentMessages) && memory.recentMessages.length <= MAX_SAVED_MESSAGES_PER_NPC &&
    memory.recentMessages.every((item) => !!item && typeof item === 'object' && !Array.isArray(item) &&
      ((item as Record<string, unknown>).role === 'npc' || (item as Record<string, unknown>).role === 'player') &&
      typeof (item as Record<string, unknown>).text === 'string' &&
      ((item as Record<string, unknown>).text as string).length <=
        ((item as Record<string, unknown>).role === 'player' ? NPC_CHAT_MAX_MESSAGE_LENGTH : NPC_CHAT_MAX_REPLY_LENGTH)) &&
    (memory.dailyHangouts === undefined || (
      typeof memory.dailyHangouts === 'object' && memory.dailyHangouts !== null && !Array.isArray(memory.dailyHangouts) &&
      isCanonicalNpcTownDate((memory.dailyHangouts as Record<string, unknown>).townDate) &&
      Array.isArray((memory.dailyHangouts as Record<string, unknown>).kinds) &&
      ((memory.dailyHangouts as Record<string, unknown>).kinds as unknown[]).length <= 6 &&
      ((memory.dailyHangouts as Record<string, unknown>).kinds as unknown[]).every((kind) =>
        kind === 'picnic' || kind === 'stargazing' || kind === 'photo' || kind === 'stroll' || kind === 'tea-date' || kind === 'dance') &&
      new Set((memory.dailyHangouts as Record<string, unknown>).kinds as unknown[]).size ===
        ((memory.dailyHangouts as Record<string, unknown>).kinds as unknown[]).length
    )) &&
    (memory.sharedMoments === undefined || (Array.isArray(memory.sharedMoments) &&
      memory.sharedMoments.length <= 12 && memory.sharedMoments.every((moment) =>
        moment === 'picnic' || moment === 'stargazing' || moment === 'photo' ||
        moment === 'stroll' || moment === 'tea-date' || moment === 'dance' || moment === 'special-date'))) &&
    (memory.residentMemories === undefined || (
      Array.isArray(memory.residentMemories) &&
      memory.residentMemories.length <= MAX_SAVED_RESIDENT_MEMORIES_PER_NPC &&
      memory.residentMemories.every(isNpcResidentMemory) &&
      new Set((memory.residentMemories as NpcResidentMemory[]).map((item) => item.townDate + ':' + item.partnerId)).size === memory.residentMemories.length
    ));
}

export function isValidNpcChatSave(value: unknown): value is NpcChatSave {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const save = value as Record<string, unknown>;
  if (save.schemaVersion !== NPC_CHAT_SCHEMA_VERSION || !save.conversations ||
      typeof save.conversations !== 'object' || Array.isArray(save.conversations)) return false;
  const entries = Object.entries(save.conversations as Record<string, unknown>);
  return entries.length <= MAX_SAVED_CONVERSATIONS &&
    entries.every(([id, memory]) => isWorldFriend(id) && isMemory(memory));
}

export function parseNpcChatSave(serialized: string): NpcChatSave {
  if (serialized.length > MAX_CHAT_SAVE_CHARS) throw new RangeError('NPC chat history exceeds the 180 KB safety limit.');
  let parsed: unknown;
  try { parsed = JSON.parse(serialized); }
  catch { throw new Error('NPC chat history contains invalid JSON.'); }
  if (!isValidNpcChatSave(parsed)) throw new Error('NPC chat history is invalid or unsupported.');
  const normalized = { ...parsed, conversations: Object.fromEntries(Object.entries(parsed.conversations).map(([id, memory]) => [id, { ...(memory as NpcChatMemory), sharedMoments: (memory as NpcChatMemory).sharedMoments ?? [] }])) };
  if (!isValidNpcChatSave(normalized)) throw new Error('NPC chat history is invalid or unsupported.');
  return normalized;
}

export function serializeNpcChatSave(save: NpcChatSave): string {
  const normalized: NpcChatSave = {
    schemaVersion: NPC_CHAT_SCHEMA_VERSION,
    conversations: Object.fromEntries(Object.entries(save.conversations).map(([id, memory]) => [
      id,
      {
        ...memory,
        recentIntents: memory.recentIntents.slice(-12),
        playerLikes: memory.playerLikes.slice(-5),
        recentMessages: memory.recentMessages.slice(-MAX_SAVED_MESSAGES_PER_NPC),
        sharedMoments: (memory.sharedMoments ?? []).slice(-12)
      }
    ]))
  };
  if (!isValidNpcChatSave(normalized)) throw new Error('Cannot save invalid NPC chat history.');

  let serialized = JSON.stringify(normalized);
  if (serialized.length <= MAX_CHAT_SAVE_CHARS) return serialized;

  // Conversations are kept in least-recently-active order by withNpcChatMemory.
  // Compact old transcripts first while preserving rapport, preferences,
  // shared moments and at least the latest line for every resident.
  const compacted: NpcChatSave = {
    ...normalized,
    conversations: { ...normalized.conversations }
  };
  for (const friendId of Object.keys(compacted.conversations)) {
    const memory = compacted.conversations[friendId];
    if (!memory) continue;
    let recentMessages = memory.recentMessages;
    while (serialized.length > MAX_CHAT_SAVE_CHARS && recentMessages.length > 1) {
      recentMessages = recentMessages.slice(1);
      compacted.conversations[friendId] = { ...memory, recentMessages };
      serialized = JSON.stringify(compacted);
    }
    if (serialized.length <= MAX_CHAT_SAVE_CHARS) return serialized;
  }

  if (serialized.length > MAX_CHAT_SAVE_CHARS) {
    throw new RangeError('NPC chat history exceeds the 180 KB safety limit.');
  }
  return serialized;
}

function normalizeText(value: string): string {
  let source = value.toLocaleLowerCase().replace(/[đĐ]/g, (letter) => letter === 'Đ' ? 'D' : 'd');
  // NFD is useful for accent-insensitive Vietnamese/Latin search, but it breaks
  // Hangul syllables into Jamo. Keep non-Latin scripts in their original form.
  const hasNonLatinScript = /[\u3000-\u9fff\uac00-\ud7af\u0900-\u097f]/u.test(source);
  if (!hasNonLatinScript) source = source.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let normalized = source
    .replace(/[^\p{L}\p{M}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();
  const aliases: Array<[RegExp, string]> = [
    [/\b(?:ko|kh|k)\b/g, 'khong'],
    [/\b(?:dc|dk|đc)\b/g, 'duoc'],
    [/\bntn\b/g, 'nhu the nao'],
    [/\bbn\b/g, 'ban'],
    [/\b(?:j|z)\b/g, 'gi'],
    [/\bt\b/g, 'toi'],
    [/\b(?:mk|mik|mjk)\b/g, 'minh'],
    [/\bvs\b/g, 'voi'],
    [/\b(?:cx|cug)\b/g, 'cung'],
    [/\br\b/g, 'roi'],
    [/\bnx\b/g, 'nua'],
    [/\bthik\b/g, 'thich'],
    [/\biu\b/g, 'yeu'],
    [/\btks\b/g, 'cam on'],
    [/\bpls?\b/g, 'please'],
    [/\bplz\b/g, 'please'],
    [/\bthx\b/g, 'thanks'],
    [/\bty\b/g, 'thanks'],
    [/\bidk\b/g, 'i do not know'],
    [/\btbh\b/g, 'to be honest'],
    [/\bngl\b/g, 'not gonna lie'],
    [/\bbtw\b/g, 'by the way'],
    [/\bwyd\b/g, 'what are you doing'],
    [/\bwya\b/g, 'where are you'],
    [/\brn\b/g, 'right now'],
    [/\bcuz\b/g, 'because'],
    [/\btho\b/g, 'though']
  ];
  for (const [pattern, replacement] of aliases) normalized = normalized.replace(pattern, replacement);
  return normalized.replace(/\s+/g, ' ').trim();
}

export function detectNpcChatLanguage(value: string, fallback: AppLanguage = 'en'): NpcChatLanguage {
  const source = String(value ?? '').normalize('NFKC');
  if (/[\uac00-\ud7af\u1100-\u11ff]/u.test(source)) return 'ko';
  if (/[\u0900-\u097f]/u.test(source)) return 'hi';
  if (/[\u3040-\u30ff]/u.test(source)) return 'ja';
  if (/[\u4e00-\u9fff]/u.test(source)) return 'zh-CN';
  const normalized = normalizeText(source);
  if (/[ăâđêôơưĂÂĐÊÔƠƯàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/u.test(source)) return 'vi';
  const vietnameseWords = [
    'toi', 'minh', 'ban', 'chao', 'cam', 'on', 'thich', 'khong', 'gi', 'sao',
    'nhe', 'nha', 'roi', 'vay', 'qua', 'mot', 'the', 'nay', 'dau', 'ke',
    'chuyen', 'duoc', 'nhu', 'buon', 'met', 'chan', 'vui', 'co', 'don',
    'dang', 'muon', 'voi', 'cung', 'nguoi', 'lam', 'xay', 'nua', 'biet'
  ];
  const words = new Set(normalized.split(' '));
  const vietnameseHits = vietnameseWords.filter((word) => words.has(word)).length;
  if (vietnameseHits >= 2) return 'vi';
  return fallback;
}

function containsPhrase(normalized: string, phrase: string): boolean {
  const index = normalized.indexOf(phrase);
  if (index < 0) return false;
  // CJK, Hangul and Devanagari do not use Latin-style spaces between every word.
  if (/[\u3000-\u9fff\uac00-\ud7af\u0900-\u097f]/u.test(phrase)) return true;
  const before = index === 0 || normalized[index - 1] === ' ';
  const afterIndex = index + phrase.length;
  const after = afterIndex === normalized.length || normalized[afterIndex] === ' ';
  return before && after;
}

function findIntentFromNormalized(normalized: string): NpcChatIntent {
  const storyMentioned = CROSS_GAME_STORIES.some((story) =>
    containsPhrase(normalized, normalizeText(story.character)) || containsPhrase(normalized, normalizeText(story.game))
  );
  if (storyMentioned) return 'story';

  const ordered: NpcChatIntent[] = ['greeting', 'identity', 'weather', 'mood', 'memory', 'likes', 'story', 'feelings', 'world', 'joke', 'thanks', 'farewell', 'followup', 'curiosity'];
  const matchedIntents = ordered.flatMap((intent) =>
    INTENT_KEYWORDS[intent]
      .filter((keyword) => containsPhrase(normalized, keyword))
      .map(() => intent)
  );
  if (!matchedIntents.length) return 'curiosity';

  // Scripts without spaces can contain short phrases inside longer ones:
  // "你好" occurs inside "你好吗". Prefer the most specific phrase only there.
  // English and Vietnamese retain the established priority for combined messages.
  const usesNoSpaceScript = /[\u3000-\u9fff\uac00-\ud7af\u0900-\u097f]/u.test(normalized);
  if (!usesNoSpaceScript) return matchedIntents[0];

  const matches = ordered.flatMap((intent, priority) =>
    INTENT_KEYWORDS[intent]
      .filter((keyword) => containsPhrase(normalized, keyword))
      .map((keyword) => ({ intent, priority, specificity: Array.from(keyword).length }))
  );
  matches.sort((left, right) =>
    right.specificity - left.specificity || left.priority - right.priority
  );
  return matches[0]?.intent ?? 'curiosity';
}

function findIntent(text: string): NpcChatIntent {
  const normalized = normalizeText(text);
  const correctionMarkers = [
    'what i meant was', 'no i meant', 'i meant', 'i mean', 'not that',
    'khong phai y minh', 'khong phai', 'y minh la', 'y la', 'minh muon noi la',
    'そうじゃなくて', '違う', 'つまり', '不是', '我的意思是', '我想说',
    'मेरा मतलब', 'ऐसा नहीं', 'नहीं मेरा मतलब',
    '내 말은', '그게 아니라', '아니 내 말은',
    'actually'
  ];
  const marker = correctionMarkers.find((candidate) =>
    normalized === candidate || normalized.startsWith(candidate + ' ')
  );
  if (marker) {
    const correctedText = normalized.slice(marker.length).trim();
    if (!correctedText) return 'correction';
    const correctedIntent = findIntentFromNormalized(correctedText);
    return correctedIntent === 'curiosity' ? 'correction' : correctedIntent;
  }
  return findIntentFromNormalized(normalized);
}
function personaFor(friendId: string): keyof typeof PERSONA_LINES {
  if (PERSONA_BY_ID[friendId]) return PERSONA_BY_ID[friendId];
  const role = getWorldCharacter(friendId).role.toLowerCase();
  if (/story|memory|poet|librar/.test(role)) return 'storyteller';
  if (/garden|seed|flower|keeper/.test(role)) return 'gentle';
  if (/baker|chef|cafe|chocolate|food|maker/.test(role)) return 'warm';
  if (/star|sky|moon|cloud|dream|night/.test(role)) return 'dreamy';
  if (/tinker|mechanic|scient|invent|artist|tailor|geolog/.test(role)) return 'curious';
  if (/scout|courier|sailor|explorer|wander|messenger/.test(role)) return 'adventurous';
  if (/cat|pup|fox|rabbit|bird|hedgehog|chick|animal/.test(role)) return 'playful';
  return 'calm';
}

function choose(lines: readonly string[], index: number): string {
  return lines[Math.abs(index) % lines.length];
}

function personaLine(friendId: string, memory: NpcChatMemory, language: 'en' | 'vi'): string {
  const lines = PERSONA_LINES[personaFor(friendId)][language];
  return choose(lines, memory.messageCount);
}

function capturePlayerLike(text: string, language: NpcChatLanguage): string | null {
  const normalized = normalizeText(text);
  // Questions such as "what do I like?" must never overwrite a saved preference.
  if (/[?？]/.test(text)) return null;

  const internationalPatterns: Partial<Record<InternationalLanguage, RegExp>> = {
    ja: /^(?:私は|僕は|俺は)?(.{1,60}?)が好き(?:です|だよ|だ)?$/u,
    'zh-CN': /^(?:我最喜欢|我喜欢|我爱)(.{1,60})$/u,
    hi: /^मुझे\s+(.{1,60}?)\s+पसंद\s+है$/u,
    ko: /^(?:나는|난|저는|전)\s+(.{1,60}?)(?:을|를)?\s+좋아해(?:요)?$/u
  };
  const internationalPattern = language !== 'en' && language !== 'vi'
    ? internationalPatterns[language]
    : undefined;
  const match = internationalPattern
    ? normalized.match(internationalPattern)
    : normalized.match(/(?:i like|i love|my favorite is|toi thich|minh thich|minh yeu|toi yeu)\s+(.{2,60})$/);
  if (!match) return null;
  const captured = match[1].trim().replace(/[。！!,.，]+$/u, '');
  if (!captured || ['you', 'ban', 'it', 'that', 'this', 'the game', 'gi', 'gi khong', 'khong', 'nao'].includes(captured) ||
      /^(?:gi|khong|nao|what|which|why)(?:\s|$)/u.test(captured) || /\s(?:gi|khong|nao)$/u.test(captured)) return null;
  return captured.slice(0, 60);
}

const NPC_DATING_LABELS: Record<NpcChatLanguage, string> = {
  en: 'Dating',
  vi: 'Đang hẹn hò',
  ja: '交際中',
  'zh-CN': '恋爱中',
  hi: 'डेटिंग',
  ko: '연애 중'
};

const SPECIAL_DATE_COPY: Record<NpcChatLanguage, {
  request: string;
  accepted: string;
  locked: string;
  already: string;
}> = {
  en: {
    request: 'I asked if we could go on a special date together.',
    accepted: 'I would love that. Let us make today our first special date.',
    locked: 'I like spending time with you. Let us share a little more together before making it a special date.',
    already: 'I still remember our first special date. I would love to share another day with you.'
  },
  vi: {
    request: 'Mình ngỏ lời muốn chúng ta có một buổi hẹn hò đặc biệt.',
    accepted: 'Mình cũng muốn thế. Hôm nay sẽ là buổi hẹn hò đặc biệt đầu tiên của chúng ta nhé.',
    locked: 'Mình rất thích khoảng thời gian bên bạn. Chúng ta hãy cùng chia sẻ thêm nhiều khoảnh khắc trước nhé.',
    already: 'Mình vẫn nhớ buổi hẹn hò đặc biệt đầu tiên của chúng ta. Mình muốn lại có một ngày thật vui bên bạn.'
  },
  ja: {
    request: '一緒に特別なデートをしないかと誘った。',
    accepted: 'ぜひ行きたいな。今日を私たちの初めての特別なデートにしよう。',
    locked: '一緒に過ごす時間が好きだよ。特別なデートの前に、もう少し思い出を重ねよう。',
    already: '初めての特別なデートを今でも覚えているよ。また一緒に素敵な一日を過ごしたいな。'
  },
  'zh-CN': {
    request: '我邀请你一起度过一次特别的约会。',
    accepted: '我很愿意。就把今天定为我们第一次特别约会吧。',
    locked: '我很喜欢和你相处。让我们再一起创造一些回忆，再安排特别的约会吧。',
    already: '我还记得我们的第一次特别约会。很期待再和你共度美好的一天。'
  },
  hi: {
    request: 'मैंने तुम्हें साथ में एक खास डेट पर चलने के लिए पूछा।',
    accepted: 'मुझे बहुत अच्छा लगेगा। आज को हमारी पहली खास डेट बनाते हैं।',
    locked: 'मुझे तुम्हारे साथ समय बिताना पसंद है। खास डेट से पहले चलो कुछ और प्यारी यादें बनाएँ।',
    already: 'मुझे हमारी पहली खास डेट अब भी याद है। तुम्हारे साथ फिर एक खूबसूरत दिन बिताना चाहूँगा।'
  },
  ko: {
    request: '우리 함께 특별한 데이트를 해 보자고 초대했어요.',
    accepted: '정말 좋아요. 오늘을 우리의 첫 특별한 데이트로 만들어요.',
    locked: '함께 시간을 보내는 게 좋아요. 특별한 데이트 전에 추억을 조금 더 쌓아 봐요.',
    already: '우리의 첫 특별한 데이트를 아직도 기억해요. 다시 함께 멋진 하루를 보내고 싶어요.'
  }
};

export function getNpcRapportLabel(
  rapport: number,
  language: NpcChatLanguage = 'en',
  dating = false
): string {
  if (dating) return NPC_DATING_LABELS[language];
  const key = rapport >= 14 ? 'Close pals'
    : rapport >= 8 ? 'Good friends'
    : rapport >= 4 ? 'Getting comfy'
    : rapport >= 1 ? 'Familiar' : 'New hello';
  return translate(key, language);
}

export function isNpcDating(memory: NpcChatMemory): boolean {
  return (memory.sharedMoments ?? []).includes('special-date');
}

export function canInviteNpcOnSpecialDate(memory: NpcChatMemory): boolean {
  const moments = memory.sharedMoments ?? [];
  return memory.rapport >= 14 && moments.includes('tea-date') && !moments.includes('special-date');
}

/**
 * Starts an optional, player-initiated relationship milestone after a close
 * bond and at least one shared tea date. The milestone is stored as an
 * ordinary shared memory so Player Save v7 needs no new schema or migration.
 */
export function inviteNpcOnSpecialDate(
  save: NpcChatSave,
  friendId: string,
  language: NpcChatLanguage = 'en'
): { save: NpcChatSave; response: string; rapport: number; changed: boolean } {
  if (!isWorldFriend(friendId)) throw new Error('Unknown NPC.');
  const previous = getNpcChatMemory(save, friendId);
  const copy = SPECIAL_DATE_COPY[language];
  const friendName = getWorldCharacter(friendId).name;

  if (isNpcDating(previous)) {
    return { save, response: friendName + ': ' + copy.already, rapport: previous.rapport, changed: false };
  }
  if (!canInviteNpcOnSpecialDate(previous)) {
    return { save, response: friendName + ': ' + copy.locked, rapport: previous.rapport, changed: false };
  }

  const rapport = Math.min(20, previous.rapport + 2);
  const response = friendName + ': ' + copy.accepted;
  const memory: NpcChatMemory = {
    ...previous,
    messageCount: Math.min(100000, previous.messageCount + 1),
    rapport,
    recentMessages: [
      ...previous.recentMessages.slice(-MAX_SAVED_MESSAGES_PER_NPC + 2),
      { role: 'player' as const, text: copy.request },
      { role: 'npc' as const, text: response }
    ].slice(-MAX_SAVED_MESSAGES_PER_NPC),
    sharedMoments: [...(previous.sharedMoments ?? []).filter((moment) => moment !== 'special-date'), 'special-date'].slice(-12)
  };
  return { save: withNpcChatMemory(save, friendId, memory), response, rapport, changed: true };
}

function storyReply(text: string, friendId: string, language: NpcChatLanguage): string {
  const normalized = normalizeText(text);
  const matched = CROSS_GAME_STORIES.find((story) =>
    normalized.includes(normalizeText(story.character)) ||
    normalized.includes(story.game.toLowerCase())
  );
  if (matched) {
    if (hasLocalizedStory(matched.id, language)) {
      const localized = getLocalizedStory(matched, language);
      const introductions: Record<AppLanguage, (character: string, game: string, subtitle: string) => string> = {
        en: (character, game, subtitle) => 'I know a little tale about ' + character + ' from ' + game + ': ' + subtitle + '. Ask me what you are curious about, or open the Storybook for the full retelling.',
        vi: (character, game, subtitle) => 'Mình có biết một câu chuyện nhỏ về ' + character + ' trong ' + game + ': ' + subtitle + '. Bạn có thể hỏi mình về điều bạn tò mò, hoặc mở Storybook để nghe bản kể đầy đủ.',
        ja: (character, game, subtitle) => game + 'の' + character + 'について小さなお話を知っているよ。「' + subtitle + '」だよ。気になることを聞いてね。続きはストーリーブックでも読めるよ。',
        'zh-CN': (character, game, subtitle) => '我知道一个关于' + game + '中' + character + '的小故事：' + subtitle + '。你可以继续问我感兴趣的部分，也可以打开故事书听完整版本。',
        hi: (character, game, subtitle) => game + ' के ' + character + ' की एक छोटी कहानी मुझे पता है: ' + subtitle + '। तुम जो जानना चाहते हो पूछ सकते हो, या पूरी कहानी के लिए Storybook खोल सकते हो。',
        ko: (character, game, subtitle) => game + '의 ' + character + '에 관한 작은 이야기를 알고 있어: ' + subtitle + '。궁금한 점을 물어보거나 스토리북에서 전체 이야기를 읽어 봐。'
      };
      return introductions[language](matched.character, matched.game, localized.subtitle);
    }
    if (language === 'en') {
      return 'I know ' + matched.character + ' has a story in the Storybook. Ask me what you are curious about, or open the Storybook for the full retelling.';
    }
    if (language === 'vi') {
      return 'Mình biết ' + matched.character + ' có câu chuyện trong Storybook. Bạn cứ hỏi điều mình tò mò, hoặc mở Storybook để nghe bản kể đầy đủ nhé.';
    }
    return INTERNATIONAL_CHAT[language].story;
  }
  if (language !== 'en' && language !== 'vi') return INTERNATIONAL_CHAT[language].story;
  if (friendId === 'npc_fable' || friendId === 'npc_maple' || friendId === 'npc_ember' || friendId === 'npc_locket') {
    return language === 'vi'
      ? 'Được chứ. Bạn muốn nghe chuyện phiêu lưu, hài hước, bí ẩn hay một câu chuyện ấm áp về tình bạn?'
      : 'Of course. Would you like an adventure, something silly, a little mystery, or a warm story about friendship?';
  }
  return language === 'vi'
    ? 'Mình thích nghe Fable kể chuyện ở thư viện. Còn bạn, muốn nghe chuyện phiêu lưu hay chuyện đời thường hơn?'
    : 'I like hearing Fable tell stories at the library. Would you rather hear an adventure or a small everyday story?';
}

type InternationalLanguage = Exclude<AppLanguage, 'en' | 'vi'>;

const INTERNATIONAL_CHAT: Record<InternationalLanguage, Record<NpcChatIntent, string>> = {
  ja: {
    greeting: 'こんにちは！また会えてうれしいよ。今日は何をして過ごそうか？',
    identity: 'ぼくは{name}。この村に住んでいる友達の一人だよ。会いに来てくれてありがとう！',
    mood: '元気だよ。ここでゆっくり過ごしているところ。あなたは今日はどんな気分？',
    likes: 'ぼくは小さな発見や、急がずに話せる時間が好きなんだ。あなたの好きなことも聞かせてね。',
    story: 'もちろん！冒険の物語、ちょっと不思議な話、それとも友情のあたたかい物語がいい？',
    memory: '一緒に話したことを少しずつ覚えているよ。好きなものを教えてくれたら、次に会ったときも覚えておくね。',
    world: '湖のそばを散歩したり、小さな庭や星を眺める場所を作ったりするのはどう？',
    weather: 'この世界の空模様は変わりやすいね。雨の日は温かい場所で、夜は星を眺めるのが好きだよ。',
    feelings: '話してくれてありがとう。無理しなくていいよ。ここで少し話してもいいし、静かに一緒に過ごしてもいいからね。',
    joke: '雲が道に迷わないのはどうして？いつも風に道案内してもらうから！',
    thanks: 'どういたしまして！またいつでも話しに来てね。',
    farewell: 'またね！戻ってきたら、ここで待っているよ。',
    followup: 'うん、聞いているよ。どの部分をもう少し話そうか？',
    correction: 'なるほど、言いたいことが分かったよ。教えてくれてありがとう。続けて聞かせてね。',
    curiosity: 'それは面白い質問だね。まだ確かな答えはないけれど、一緒に考えてみよう。'
  },
  'zh-CN': {
    greeting: '你好！很高兴你又来了。今天想一起做些什么？',
    identity: '我叫{name}，是住在这个村庄里的朋友之一。谢谢你来看我！',
    mood: '我很好，正在这里享受一段悠闲时光。你今天感觉怎么样？',
    likes: '我喜欢小小的发现，也喜欢不用着急、慢慢聊天的时光。也告诉我你喜欢什么吧。',
    story: '当然可以！你想听冒险故事、有点神秘的故事，还是关于友情的温暖故事？',
    memory: '我会慢慢记住我们聊过的事情。告诉我你的喜好，下次见面时我们就能接着聊啦。',
    world: '要不要沿着湖边散步，或者一起建一座小花园和观星角？',
    weather: '这个世界的天空每天都有变化。下雨时适合找个温暖的地方，夜晚则适合看星星。',
    feelings: '谢谢你愿意告诉我。别勉强自己，我们可以慢慢聊，也可以安静地待一会儿。',
    joke: '为什么云朵从来不会迷路？因为风总会给它指路！',
    thanks: '不客气！想聊天的时候随时来找我。',
    farewell: '再见啦！下次回来时，我还会在这里等你。',
    followup: '嗯，我在听呢。你想让我再多说说哪一部分？',
    correction: '我明白你的意思了，谢谢你纠正我。继续说吧，我在认真听。',
    curiosity: '这是个有趣的问题。我还没有确定的答案，但我们可以一起想一想。'
  },
  hi: {
    greeting: 'नमस्ते! तुमसे फिर मिलकर अच्छा लगा। आज हम क्या करें?',
    identity: 'मेरा नाम {name} है। मैं इस गाँव में रहने वाला तुम्हारा एक दोस्त हूँ। मिलने आने के लिए धन्यवाद!',
    mood: 'मैं अच्छा हूँ और यहाँ आराम से समय बिता रहा हूँ। तुम्हारा आज का दिन कैसा है?',
    likes: 'मुझे छोटी-छोटी खोजें और बिना जल्दबाज़ी की बातें पसंद हैं। तुम भी बताओ कि तुम्हें क्या पसंद है।',
    story: 'ज़रूर! रोमांच की कहानी सुनोगे, कोई रहस्य, या दोस्ती की प्यारी कहानी?',
    memory: 'हमारी बातचीत की छोटी बातें मैं याद रखता हूँ। अपनी पसंद बताओ, अगली बार वहीं से बात आगे बढ़ाएँगे।',
    world: 'चलो झील के किनारे टहलें या एक छोटा बगीचा और तारों को देखने की जगह बनाएँ।',
    weather: 'इस दुनिया का आसमान बदलता रहता है। बारिश में गर्म जगह पर बैठना और रात में तारे देखना अच्छा लगता है।',
    feelings: 'मुझसे साझा करने के लिए धन्यवाद। कोई जल्दी नहीं है। हम बात कर सकते हैं या बस कुछ देर साथ बैठ सकते हैं।',
    joke: 'बादल रास्ता क्यों नहीं भूलता? क्योंकि हवा उसे रास्ता दिखाती रहती है!',
    thanks: 'कोई बात नहीं! जब चाहो फिर बात करने आ जाना।',
    farewell: 'फिर मिलेंगे! तुम लौटोगे तो मैं यहीं मिलूँगा।',
    followup: 'हाँ, मैं सुन रहा हूँ। किस बात के बारे में और जानना चाहोगे?',
    correction: 'अब समझ गया। मुझे सुधारने के लिए धन्यवाद। बताओ, मैं ध्यान से सुन रहा हूँ।',
    curiosity: 'यह दिलचस्प सवाल है। मेरे पास अभी पक्का जवाब नहीं है, लेकिन हम साथ में सोच सकते हैं।'
  },
  ko: {
    greeting: '안녕! 다시 만나서 반가워. 오늘은 우리 뭐 해볼까?',
    identity: '나는 {name}이야. 이 마을에 사는 친구 중 한 명이지. 찾아와 줘서 고마워!',
    mood: '난 잘 지내고 있어. 여기서 여유롭게 시간을 보내는 중이야. 오늘 기분은 어때?',
    likes: '나는 작은 발견과 서두르지 않는 대화를 좋아해. 네가 좋아하는 것도 들려줘!',
    story: '물론이지! 모험 이야기, 조금 신비로운 이야기, 아니면 따뜻한 우정 이야기 중 뭐가 좋아?',
    memory: '우리 대화의 작은 순간들을 조금씩 기억하고 있어. 네 취향을 알려주면 다음에도 이어서 이야기할게.',
    world: '호숫가를 산책하거나 작은 정원과 별을 보는 공간을 함께 만들어 볼까?',
    weather: '이 세계의 하늘은 매일 달라져. 비 오는 날엔 포근한 곳에서, 밤에는 별을 보는 게 좋아.',
    feelings: '이야기해 줘서 고마워. 서두르지 않아도 돼. 더 이야기해도 좋고, 조용히 함께 있어도 괜찮아.',
    joke: '구름은 왜 길을 잃지 않을까? 바람이 길을 알려주거든!',
    thanks: '천만에! 언제든 다시 이야기하러 와.',
    farewell: '또 만나! 네가 돌아오면 여기서 기다리고 있을게.',
    followup: '응, 듣고 있어. 어떤 부분을 더 이야기해 볼까?',
    correction: '아, 이제 무슨 뜻인지 알겠어. 알려줘서 고마워. 계속 이야기해 줘!',
    curiosity: '재미있는 질문이네. 아직 확실한 답은 없지만 함께 생각해 보자.'
  }
};

function internationalReply(
  friend: ReturnType<typeof getWorldCharacter>,
  intent: NpcChatIntent,
  language: InternationalLanguage,
  memory: NpcChatMemory,
  playerText: string,
  friendId: string
): string {
  if (intent === 'story') return storyReply(playerText, friendId, language);
  if (intent === 'memory') {
    const residentMemory = residentExchangeMemoryReply(friendId, memory, language);
    if (residentMemory) return residentMemory;
    const sharedMoment = sharedMomentMemoryReply(friendId, memory, language);
    if (sharedMoment) return sharedMoment;
  }
  let line = INTERNATIONAL_CHAT[language][intent];
  const knownLike = memory.playerLikes[0];
  if (intent === 'identity') line = line.replace('{name}', friend.name);
  if (intent === 'memory' && knownLike) {
    const memories: Record<InternationalLanguage, string> = {
      ja: '前に' + knownLike + 'が好きだと話してくれたことを覚えているよ。',
      'zh-CN': '我记得你之前说过你喜欢' + knownLike + '。',
      hi: 'मुझे याद है कि तुमने पहले ' + knownLike + ' पसंद होने की बात कही थी।',
      ko: '전에 ' + knownLike + '을(를) 좋아한다고 말한 거 기억하고 있어.'
    };
    line = memories[language];
  }
  return friend.name + ': ' + line;
}


type RapportDialogueTier = 'gettingComfy' | 'goodFriends' | 'closePals';

const RAPPORT_DIALOGUE: Record<AppLanguage, Record<RapportDialogueTier, { greeting: string; farewell: string }>> = {
  en: {
    gettingComfy: { greeting: 'It is nice to see you again. I hoped we would get to talk a little today.', farewell: 'See you soon. I hope the rest of your day treats you kindly.' },
    goodFriends: { greeting: 'There you are! I saved a little time for us. What shall we do today?', farewell: 'Already time to go? Let us pick up our little adventures next time.' },
    closePals: { greeting: 'My day feels brighter now that you are here. I was hoping we would meet again.', farewell: 'I will be looking forward to seeing you again. Take the scenic path home.' }
  },
  vi: {
    gettingComfy: { greeting: 'Gặp lại bạn vui thật đấy. Mình cũng mong hôm nay được trò chuyện với bạn một chút.', farewell: 'Hẹn gặp lại nhé. Mong phần còn lại trong ngày của bạn thật nhẹ nhàng.' },
    goodFriends: { greeting: 'Bạn đến rồi! Mình đã để dành chút thời gian cho chúng ta. Hôm nay cùng làm gì nhỉ?', farewell: 'Đã đến lúc bạn đi rồi sao? Lần sau mình lại tiếp tục những chuyến dạo chơi nhé.' },
    closePals: { greeting: 'Ngày của mình vui hơn hẳn khi có bạn ở đây. Mình đã mong chúng ta lại gặp nhau.', farewell: 'Mình sẽ mong đến ngày gặp lại bạn. Trên đường về nhớ thong thả ngắm cảnh nhé.' }
  },
  ja: {
    gettingComfy: { greeting: 'また会えてうれしいよ。今日は少しお話しできたらいいなと思っていたんだ。', farewell: 'またすぐ会おうね。残りの一日も穏やかに過ごせますように。' },
    goodFriends: { greeting: '来てくれたんだね！一緒に過ごす時間を取っておいたよ。今日は何をしようか？', farewell: 'もう帰る時間なの？また次の小さな冒険を一緒に楽しもうね。' },
    closePals: { greeting: '君が来てくれて、今日はもっと明るい日になったよ。また会えるのを楽しみにしていたんだ。', farewell: 'また会えるのを楽しみにしているよ。帰り道も景色を楽しんでね。' }
  },
  'zh-CN': {
    gettingComfy: { greeting: '又见到你真好。我今天也一直想着能和你聊一会儿。', farewell: '一会儿再见。希望你接下来的时间也过得轻松愉快。' },
    goodFriends: { greeting: '你来啦！我特意为我们留出了一点时间。今天想一起做些什么？', farewell: '已经要走了吗？下次我们继续一起探索生活中的小乐趣吧。' },
    closePals: { greeting: '你来了，我的一天都明亮了起来。我一直期待再次见到你。', farewell: '我很期待再次见到你。回去的路上也慢慢欣赏风景吧。' }
  },
  hi: {
    gettingComfy: { greeting: 'तुमसे फिर मिलकर अच्छा लगा। मैं सोच रहा था कि आज हम थोड़ी देर बातें कर सकें।', farewell: 'जल्द मिलेंगे। उम्मीद है तुम्हारा बाकी दिन भी सुकून से बीतेगा।' },
    goodFriends: { greeting: 'तुम आ गए! मैंने हमारे लिए थोड़ा समय बचाकर रखा है। आज क्या करें?', farewell: 'क्या अब जाने का समय हो गया? अगली बार अपनी छोटी-छोटी सैर जारी रखेंगे।' },
    closePals: { greeting: 'तुम्हारे आने से मेरा दिन और उजला हो गया। मैं फिर मिलने की उम्मीद कर रहा था।', farewell: 'मैं फिर मिलने का इंतज़ार करूँगा। घर लौटते समय रास्ते के नज़ारों का आनंद लेना।' }
  },
  ko: {
    gettingComfy: { greeting: '다시 만나서 반가워. 오늘 조금 이야기할 수 있으면 좋겠다고 생각했어.', farewell: '곧 또 보자. 남은 하루도 편안하게 보내길 바라.' },
    goodFriends: { greeting: '왔구나! 우리 함께 보낼 시간을 남겨 뒀어. 오늘은 뭘 해 볼까?', farewell: '벌써 갈 시간이야? 다음에는 우리 작은 모험을 이어 가자.' },
    closePals: { greeting: '네가 와서 오늘 하루가 더 밝아졌어. 다시 만날 날을 기다리고 있었거든.', farewell: '다시 만날 날을 기다릴게. 돌아가는 길에도 주변 풍경을 천천히 즐겨.' }
  }
};

function rapportDialogue(intent: NpcChatIntent, language: AppLanguage, rapport: number): string | null {
  if (intent !== 'greeting' && intent !== 'farewell') return null;
  const tier: RapportDialogueTier | null = rapport >= 14 ? 'closePals'
    : rapport >= 8 ? 'goodFriends'
    : rapport >= 4 ? 'gettingComfy' : null;
  if (!tier) return null;
  return RAPPORT_DIALOGUE[language][tier][intent];
}

type WeatherDayPart = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';
type WeatherSeason = 'spring' | 'summer' | 'autumn' | 'winter';
type WeatherKind = 'sunny' | 'breezy' | 'cloudy' | 'drizzle' | 'misty';

const WEATHER_REPLY_LABELS: Record<AppLanguage, {
  day: Record<WeatherDayPart, string>;
  weather: Record<WeatherKind, string>;
  season: Record<WeatherSeason, string>;
  activity: { rain: string; night: string; outdoors: string };
}> = {
  en: {
    day: { dawn: 'dawn', morning: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'night' },
    weather: { sunny: 'sunny', breezy: 'breezy', cloudy: 'cloudy', drizzle: 'light rain', misty: 'misty' },
    season: { spring: 'spring', summer: 'summer', autumn: 'autumn', winter: 'winter' },
    activity: { rain: 'find a cozy spot, sip tea and listen to a story', night: 'stargaze and take a slow walk', outdoors: 'wander, take photos or build a little outdoor nook' }
  },
  vi: {
    day: { dawn: 'bình minh', morning: 'buổi sáng', afternoon: 'buổi chiều', evening: 'buổi tối', night: 'đêm' },
    weather: { sunny: 'nắng đẹp', breezy: 'có gió nhẹ', cloudy: 'nhiều mây', drizzle: 'mưa phùn', misty: 'có sương mờ' },
    season: { spring: 'mùa xuân', summer: 'mùa hè', autumn: 'mùa thu', winter: 'mùa đông' },
    activity: { rain: 'tìm một góc ấm áp, uống trà và nghe kể chuyện', night: 'ngắm sao và đi dạo thật chậm', outdoors: 'đi dạo, chụp ảnh hoặc xây một góc nhỏ ngoài trời' }
  },
  ja: {
    day: { dawn: '夜明け', morning: '朝', afternoon: '午後', evening: '夕方', night: '夜' },
    weather: { sunny: '晴れ', breezy: 'そよ風', cloudy: '曇り', drizzle: '小雨', misty: '霧' },
    season: { spring: '春', summer: '夏', autumn: '秋', winter: '冬' },
    activity: { rain: '暖かい場所でお茶を飲みながら物語を聞くこと', night: '星を眺めながらゆっくり散歩すること', outdoors: '散歩や写真撮影、小さな屋外スペース作り' }
  },
  'zh-CN': {
    day: { dawn: '黎明', morning: '早晨', afternoon: '下午', evening: '傍晚', night: '夜晚' },
    weather: { sunny: '晴朗', breezy: '微风', cloudy: '多云', drizzle: '毛毛雨', misty: '有雾' },
    season: { spring: '春季', summer: '夏季', autumn: '秋季', winter: '冬季' },
    activity: { rain: '找个温暖的地方喝茶、听故事', night: '一起看星星，慢慢散步', outdoors: '散步、拍照或布置一个小小的户外角落' }
  },
  hi: {
    day: { dawn: 'भोर', morning: 'सुबह', afternoon: 'दोपहर', evening: 'शाम', night: 'रात' },
    weather: { sunny: 'धूप', breezy: 'हल्की हवा', cloudy: 'बादल', drizzle: 'हल्की बारिश', misty: 'धुंध' },
    season: { spring: 'बसंत', summer: 'गर्मी', autumn: 'पतझड़', winter: 'सर्दी' },
    activity: { rain: 'किसी आरामदायक जगह पर चाय पीना और कहानी सुनना', night: 'तारे देखना और धीरे-धीरे टहलना', outdoors: 'घूमना, तस्वीरें लेना या बाहर एक छोटा कोना सजाना' }
  },
  ko: {
    day: { dawn: '새벽', morning: '아침', afternoon: '오후', evening: '저녁', night: '밤' },
    weather: { sunny: '맑음', breezy: '산들바람', cloudy: '흐림', drizzle: '이슬비', misty: '안개' },
    season: { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' },
    activity: { rain: '따뜻한 곳에서 차를 마시며 이야기를 듣기', night: '별을 보며 천천히 산책하기', outdoors: '산책하거나 사진을 찍고 작은 야외 공간 꾸미기' }
  }
};

function weatherReply(worldId: string, date: Date, language: NpcChatLanguage): string {
  const atmosphere = worldId === 'astrix-multiverse-lobby'
    ? getNexusWorldAtmosphere(date, worldId)
    : getWorldAtmosphere(date, worldId);
  const copy = WEATHER_REPLY_LABELS[language];
  const activity = atmosphere.weather === 'drizzle'
    ? copy.activity.rain
    : atmosphere.dayPart === 'night'
      ? copy.activity.night
      : copy.activity.outdoors;
  if (language === 'en') {
    return 'It is ' + copy.day[atmosphere.dayPart] + ' in this world, the weather is ' +
      copy.weather[atmosphere.weather] + ', and the season is ' + copy.season[atmosphere.season] +
      '. It feels like a good time to ' + activity + '.';
  }
  if (language === 'vi') {
    return 'Ở thế giới này hiện là ' + copy.day[atmosphere.dayPart] + ', trời ' +
      copy.weather[atmosphere.weather] + ' và đang vào ' + copy.season[atmosphere.season] +
      '. Mình thấy thời tiết hôm nay khá hợp để ' + activity + '.';
  }
  if (language === 'ja') {
    return 'この世界はいま' + copy.day[atmosphere.dayPart] + 'で、空模様は' +
      copy.weather[atmosphere.weather] + '、季節は' + copy.season[atmosphere.season] +
      'だよ。' + activity + 'のにぴったりだね。';
  }
  if (language === 'zh-CN') {
    return '这个世界现在是' + copy.day[atmosphere.dayPart] + '，天气' +
      copy.weather[atmosphere.weather] + '，正值' + copy.season[atmosphere.season] +
      '。现在很适合' + activity + '。';
  }
  if (language === 'hi') {
    return 'इस दुनिया में अभी ' + copy.day[atmosphere.dayPart] + ' है, मौसम में ' +
      copy.weather[atmosphere.weather] + ' है और ' + copy.season[atmosphere.season] +
      ' का मौसम है। अभी ' + activity + ' अच्छा रहेगा।';
  }
  return '이 세계는 지금 ' + copy.day[atmosphere.dayPart] + '이고 날씨는 ' +
    copy.weather[atmosphere.weather] + ', 계절은 ' + copy.season[atmosphere.season] +
    '이야. 지금은 ' + activity + ' 좋은 때야.';
}

function responseFor(
  friendId: string,
  text: string,
  intent: NpcChatIntent,
  language: NpcChatLanguage,
  memory: NpcChatMemory,
  worldId: string,
  worldDate: Date
): string {
  const friend = getWorldCharacter(friendId);
  const persona = personaLine(friendId, memory, language === 'vi' ? 'vi' : 'en');
  const normalized = normalizeText(text);
  const next = persona;
  const knownLike = memory.playerLikes[0];
  const relationshipReply = rapportDialogue(intent, language, memory.rapport);
  if (relationshipReply) return friend.name + ': ' + relationshipReply;

  if (intent === 'weather') return weatherReply(worldId, worldDate, language);

  if (language !== 'en' && language !== 'vi') {
    return internationalReply(friend, intent, language, memory, text, friendId);
  }

  switch (intent) {
    case 'greeting':
      return language === 'vi'
        ? choose(['Chào bạn! Mình đang có một ngày khá dễ chịu. Bạn muốn ngồi chơi hay đi khám phá một chút?', 'Ê, bạn quay lại rồi! Hôm nay có chuyện gì vui kể mình nghe không?', 'Chào nha! Mình vừa định nghỉ một lát. Có bạn ở đây vui hơn hẳn.'], memory.messageCount)
        : choose(['Hey, glad you stopped by! Fancy chatting or wandering around for a bit?', 'Oh, you are back! Anything fun happening today?', 'Hi there. I was just taking a little break. It is nicer with company.'], memory.messageCount);
    case 'identity':
      return language === 'vi'
        ? 'Mình là ' + friend.name + ', ' + friend.role.toLowerCase() + '. ' + friend.greeting
        : 'I am ' + friend.name + ', ' + friend.role.toLowerCase() + '. ' + friend.greeting;
    case 'mood':
      return language === 'vi'
        ? choose(['Mình ổn lắm, cảm ơn đã hỏi! Hơi tò mò xem hôm nay bạn sẽ làm gì thôi.', 'Cũng thư thả. Mình đang tận hưởng chút thời gian yên bình ở đây.', 'Vui hơn rồi, vì có người ghé nói chuyện! Còn bạn thế nào?'], memory.messageCount)
        : choose(['Pretty good, thanks for asking! I am mostly curious about what you will do today.', 'Quite relaxed. I am enjoying a quiet little moment here.', 'Better now that someone stopped by for a chat! How are you?'], memory.messageCount);
    case 'likes':
      return language === 'vi'
        ? 'Mình thích ' + friend.role.toLowerCase() + ' và những cuộc trò chuyện không cần vội vàng. Mình cũng thích khi bạn kể về điều bạn quan tâm.'
        : 'I enjoy being ' + friend.role.toLowerCase() + ' and having chats that do not need to rush. I also like hearing about the things you care about.';
    case 'story':
      return storyReply(text, friendId, language);
    case 'memory': {
      const residentMemory = residentExchangeMemoryReply(friendId, memory, language);
      if (residentMemory) return residentMemory;
      const sharedMoment = sharedMomentMemoryReply(friendId, memory, language);
      if (sharedMoment) return sharedMoment;
      return language === 'vi'
        ? (knownLike ? 'Mình nhớ bạn từng nói là thích ' + knownLike + '. Mình đang giữ lại những điều nhỏ nhỏ như vậy để lần sau mình nói chuyện tiếp nhé.' : 'Mình đang nhớ những chủ đề mình đã nói cùng nhau, nhưng bạn chưa kể nhiều về sở thích của mình. Bạn thích điều gì nhất?')
        : (knownLike ? 'I remember you said you like ' + knownLike + '. I keep little details like that so we can pick up our chat next time.' : 'I remember the topics we have chatted about, but you have not told me much about your interests yet. What do you enjoy most?');
    }
    case 'feelings': {
      const sad = /\b(sad|lonely|buon|co don|that vong)\b/.test(normalized);
      const tired = /\b(tired|met|exhausted|chan)\b/.test(normalized);
      const happy = /\b(happy|vui|excited|phấn khoi)\b/.test(normalized);
      const worried = /\b(worried|anxious|nervous|lo lang|ap luc|stress)\b/.test(normalized);
      if (happy) return language === 'vi'
        ? 'Nghe bạn vui là mình cũng vui lây! Có chuyện gì hay ho vừa xảy ra vậy? Kể mình nghe với.'
        : 'I love hearing that you are happy! What happened? Tell me the best part.';
      if (worried) return language === 'vi'
        ? 'Nghe có vẻ bạn đang phải nghĩ về nhiều thứ cùng lúc. Mình ở đây nhé. Chúng ta có thể gỡ từng chuyện một, bắt đầu từ điều làm bạn bận tâm nhất.'
        : 'It sounds like you have a lot on your mind. I am here with you. We can untangle things one at a time, starting with what is weighing on you most.';
      if (tired) return language === 'vi'
        ? 'Vậy mình nghỉ một chút nhé. Bạn không cần phải làm gì cho xong ngay đâu. Muốn ngồi yên nghe mưa hay đi dạo thật chậm?'
        : 'Then let us take a little breather. You do not have to finish everything right now. Would you rather sit quietly or take a very slow walk?';
      if (sad) return language === 'vi'
        ? 'Mình ở đây nghe bạn kể nhé. Không cần phải giả vờ ổn đâu. Bạn muốn nói chuyện thêm, hay mình cùng đi dạo một vòng cho nhẹ đầu?'
        : 'I am here to listen. You do not have to pretend everything is fine. Would you like to talk a little more, or take a gentle walk together?';
      return language === 'vi'
        ? 'Mình nghe đây. Hôm nay bạn đang cảm thấy thế nào?'
        : 'I am listening. What has today been feeling like for you?';
    }
    case 'world':
      return language === 'vi'
        ? choose(['Hay mình cùng trang trí một góc nhỏ thành nơi picnic nhé? Mình thích những chỗ có chỗ ngồi, cây và hoa.', 'Ta có thể đi dạo quanh hồ, tìm một góc đẹp rồi xây thứ gì đó ở đó.', 'Mình vote làm một căn nhà nhỏ có ban công, vườn và một chiếc ghế ngắm trời.'], memory.messageCount)
        : choose(['Maybe we could turn a little corner into a picnic spot? I like places with a seat, a tree and a few flowers.', 'We could wander by the pond, find a pretty corner, and build something there.', 'My vote is a tiny home with a balcony, a garden and a chair for stargazing.'], memory.messageCount);
    case 'joke':
      return language === 'vi'
        ? choose(['Mình định kể một câu đùa về cái cây, nhưng nó hơi... khô khan.', 'Tại sao đám mây không bao giờ đi lạc? Vì nó luôn biết đường... bay về!', 'Mình vừa kể chuyện cười cho hòn đá. Nó không cười, nhưng chắc đang suy ngẫm.'], memory.messageCount)
        : choose(['I had a joke about a tree, but it was a little... dry.', 'Why did the cloud never get lost? It always knew which way to drift home.', 'I told a joke to a rock. It did not laugh, but I think it is still thinking about it.'], memory.messageCount);
    case 'thanks':
      return language === 'vi'
        ? choose(['Có gì đâu! Mình vui vì được giúp bạn.', 'Không có chi. Lần sau mình lại trò chuyện nhé!', 'Bạn khách sáo quá. Bạn bè thì giúp nhau mà.'], memory.messageCount)
        : choose(['Anytime! I am glad I could help.', 'No problem at all. Come chat again whenever you like.', 'You are sweet. Friends help each other out.'], memory.messageCount);
    case 'farewell':
      return language === 'vi'
        ? choose(['Đi cẩn thận nhé! Mình vẫn ở đây khi bạn quay lại.', 'Tạm biệt nha. Nhớ nghỉ ngơi và ngắm cảnh một chút nữa nhé.', 'Hẹn gặp lại! Mình sẽ giữ chỗ này cho lần sau.'], memory.messageCount)
        : choose(['Take care out there! I will be here when you come back.', 'See you soon. Remember to slow down and enjoy the view.', 'Bye for now! I will save this spot for next time.'], memory.messageCount);
    case 'followup': {
      const previousIntent = memory.recentIntents.length > 1 ? memory.recentIntents[memory.recentIntents.length - 2] : null;
      if (previousIntent === 'weather') {
        return language === 'vi'
          ? 'Bạn đang hỏi thêm về thời tiết ở thế giới này đúng không? Mình có thể kể về trời, thời điểm trong ngày hoặc gợi ý hoạt động hợp với thời tiết.'
          : 'Are you asking more about the weather in this world? I can tell you about the sky, the time of day, or activities that suit it.';
      }
      if (previousIntent === 'world') {
        return language === 'vi'
          ? 'Mình vẫn đang nghĩ về ý tưởng xây dựng lúc nãy. Bạn muốn thêm chi tiết, đổi phong cách hay thử một ý tưởng khác?'
          : 'I am still thinking about our building idea. Would you like more details, a different style, or a completely new idea?';
      }
      return language === 'vi'
        ? (previousIntent === 'story' ? 'Để mình kể tiếp nhé. Chuyện hay thường có một khúc ngoặt nho nhỏ.' : 'Ừ, mình đang nghe đây. Bạn muốn mình nói kỹ hơn phần nào?')
        : (previousIntent === 'story' ? 'Let me keep going. Good stories often have a tiny twist.' : 'I am listening. Which part would you like me to say a little more about?');
    }
    case 'correction':
      return language === 'vi'
        ? (knownLike
          ? 'À, mình hiểu ý bạn rồi! Mình sẽ nhớ điều bạn vừa kể về ' + knownLike + '. Cảm ơn bạn đã sửa lại nhé. Bạn muốn nói tiếp phần nào?'
          : 'À, mình hiểu là lúc nãy mình bắt nhầm ý rồi. Bạn diễn đạt lại một chút nhé, mình đang nghe đây.')
        : (knownLike
          ? 'Ah, got it! I will remember what you just shared about ' + knownLike + '. Thanks for correcting me. What part should we explore next?'
          : 'Ah, I took that the wrong way. Could you rephrase the part you meant? I am listening.');
    case 'curiosity':
      if (knownLike && (normalized.includes('favorite') || normalized.includes('thich'))) {
        return language === 'vi' ? 'Mình nhớ bạn thích ' + knownLike + '. Có lẽ mình sẽ thử tìm hiểu thêm về nó.' : 'I remember you like ' + knownLike + '. Maybe I should learn a little more about it.';
      }
      return language === 'vi'
        ? next + ' Mình chưa có câu trả lời chắc chắn cho ý đó, nhưng bạn kể thêm cho mình một chút nhé?'
        : next + ' I do not have a reliable answer for that yet, but tell me a little more and we can think it through together.';
  }
}

export function getNpcChatLanguageFromMemory(memory: NpcChatMemory): NpcChatLanguage {
  const latestPlayerMessage = [...memory.recentMessages].reverse().find((message) => message.role === 'player');
  return latestPlayerMessage ? detectNpcChatLanguage(latestPlayerMessage.text) : 'en';
}

export function buildNpcChatTurn(
  friendId: string,
  playerMessage: string,
  previousMemory: NpcChatMemory = createDefaultNpcChatMemory(),
  worldId = 'little-meadow',
  replyOverride?: string,
  preferredLanguage: NpcChatLanguage = 'en',
  worldDate = new Date()
): NpcChatTurn {
  if (!isWorldFriend(friendId)) throw new Error('Unknown NPC.');
  const message = playerMessage.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, NPC_CHAT_MAX_MESSAGE_LENGTH);
  if (!message) throw new Error('Write a message before sending it.');
  const language = detectNpcChatLanguage(message, preferredLanguage);
  const intent = findIntent(message);
  const capturedLike = capturePlayerLike(message, language);
  const playerLikes = capturedLike
    ? [capturedLike, ...previousMemory.playerLikes.filter((like) => like !== capturedLike)].slice(0, 5)
    : previousMemory.playerLikes;
  const topicAlreadySeen = previousMemory.recentIntents.includes(intent);
  const rapport = Math.min(20, previousMemory.rapport + (topicAlreadySeen ? 0 : (previousMemory.messageCount >= 2 ? 1 : 0)));
  const baseMemory: NpcChatMemory = {
    ...previousMemory,
    messageCount: Math.min(100000, previousMemory.messageCount + 1),
    rapport,
    lastIntent: intent,
    recentIntents: [...previousMemory.recentIntents.filter((item) => item !== intent), intent].slice(-12),
    playerLikes,
    recentMessages: previousMemory.recentMessages.slice(-MAX_SAVED_MESSAGES_PER_NPC + 2),
    sharedMoments: previousMemory.sharedMoments ?? []
  };
  const fallbackReply = responseFor(friendId, message, intent, language, baseMemory, worldId, worldDate);
  const reply = (replyOverride?.trim() || fallbackReply).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 700);
  const memory: NpcChatMemory = {
    ...baseMemory,
    recentMessages: [...baseMemory.recentMessages, { role: 'player' as const, text: message }, { role: 'npc' as const, text: reply }].slice(-MAX_SAVED_MESSAGES_PER_NPC)
  };
  return { reply, intent, memory, language, rapportLabel: getNpcRapportLabel(rapport, language) };
}


export function getNpcLocalizedDialogue(friendId: string, language: NpcChatLanguage): readonly string[] {
  if (!isWorldFriend(friendId)) throw new Error('Unknown NPC.');
  if (language === 'en' || language === 'vi') return getWorldCharacterDialogue(friendId);
  const friend = getWorldCharacter(friendId);
  const lines: Record<InternationalLanguage, readonly string[]> = {
    ja: [
      'こんにちは、' + friend.name + 'だよ！また会えてうれしい。今日はどんな一日にしようか？',
      'ここでは急がなくていいよ。小さな発見も、誰かと過ごす時間も大切にしたいんだ。',
      '気になることがあったら何でも聞いてね。おしゃべりでも、冒険でも、一緒に楽しもう！'
    ],
    'zh-CN': [
      '你好，我是' + friend.name + '！很高兴又见到你。今天想一起度过怎样的一天？',
      '在这里不用着急。小小的发现和与朋友相处的时光，都值得好好珍惜。',
      '有什么好奇的事都可以问我。聊天也好，冒险也好，我们一起享受吧！'
    ],
    hi: [
      'नमस्ते, मैं ' + friend.name + ' हूँ! तुमसे फिर मिलकर अच्छा लगा। आज हम क्या करें?',
      'यहाँ हमें जल्दी करने की ज़रूरत नहीं। छोटी खोजें और दोस्तों के साथ बिताया समय भी खास होता है।',
      'कुछ जानना हो तो मुझसे पूछना। बातें हों या रोमांच, हम साथ में आनंद लेंगे!'
    ],
    ko: [
      '안녕, 나는 ' + friend.name + '이야! 다시 만나서 반가워. 오늘은 어떤 하루를 만들어 볼까?',
      '여기서는 서두르지 않아도 돼. 작은 발견과 친구와 함께하는 시간도 소중하니까.',
      '궁금한 게 있으면 언제든 물어봐. 수다도 모험도 우리 함께 즐기자!'
    ]
  };
  return lines[language];
}

export function getNpcAmbientDialogue(
  friendId: string,
  worldId: string,
  date = new Date(),
  language: NpcChatLanguage = 'en'
): string {
  if (!isWorldFriend(friendId)) throw new Error('Unknown NPC.');
  const atmosphere = worldId === 'astrix-multiverse-lobby'
    ? getNexusWorldAtmosphere(date, worldId)
    : getWorldAtmosphere(date, worldId);
  const persona = personaFor(friendId);
  const friend = getWorldCharacter(friendId);
  if (language !== 'en' && language !== 'vi') {
    const condition = atmosphere.weather === 'drizzle' ? 'rain'
      : atmosphere.weather === 'misty' ? 'mist'
      : atmosphere.dayPart === 'night' ? 'night'
      : atmosphere.dayPart === 'dawn' ? 'dawn'
      : atmosphere.dayPart === 'evening' ? 'evening'
      : atmosphere.season === 'spring' ? 'spring' : 'day';
    const lines: Record<InternationalLanguage, Record<string, string>> = {
      ja: {
        rain: '雨の音を聞くと、温かいお茶を飲みたくなるね。少しゆっくりしよう。',
        mist: '霧で見慣れた道も新しい場所みたい。今日は何を見つけるかな？',
        night: '今夜は星がきれいだね。静かな時間を一緒に楽しもう。',
        dawn: '世界が目を覚ますところに出会えたね。この穏やかな時間が好きなんだ。',
        evening: '一日の終わりは、世界がそっと息をついているようだね。',
        spring: 'すべてがまた始まる季節だね。小さなアイデアも花開くかもしれない。',
        day: '行き先を決めずに散歩するのにぴったりの日だね。'
      },
      'zh-CN': {
        rain: '听着雨声，我想泡一壶热茶。我们找个舒服的地方坐一会儿吧。',
        mist: '雾气让熟悉的小路也像新地方一样。今天会发现什么呢？',
        night: '今晚的星星真漂亮。我们一起享受这段安静时光吧。',
        dawn: '你正好遇见世界苏醒的时刻。我很喜欢这样温柔的清晨。',
        evening: '我喜欢傍晚，仿佛整个世界都轻轻地呼了一口气。',
        spring: '万物仿佛重新开始了。今天，一个小小的想法也能开花。',
        day: '今天很适合随意走走，不必特意决定目的地。'
      },
      hi: {
        rain: 'बारिश सुनकर चाय बनाने का मन करता है। चलो थोड़ी देर किसी आरामदायक जगह बैठें।',
        mist: 'धुंध में जानी-पहचानी राह भी नई लगती है। आज क्या खोजेंगे?',
        night: 'आज रात तारे बहुत सुंदर हैं। चलो इस शांत पल को साथ में महसूस करें।',
        dawn: 'तुम दुनिया के जागने के समय आए हो। मुझे यह शांत सुबह बहुत पसंद है।',
        evening: 'मुझे शाम पसंद है। लगता है जैसे पूरी दुनिया धीरे से साँस ले रही हो।',
        spring: 'सब कुछ फिर से शुरू होता लगता है। आज एक छोटा विचार भी खिल सकता है।',
        day: 'आज बिना किसी खास मंज़िल के टहलने के लिए बहुत अच्छा दिन है।'
      },
      ko: {
        rain: '빗소리를 들으니 따뜻한 차를 끓이고 싶어. 포근한 곳에서 잠깐 쉬자.',
        mist: '안개가 끼니 익숙한 길도 새로운 장소처럼 보여. 오늘은 뭘 발견할까?',
        night: '오늘 밤 별이 참 예쁘네. 이 조용한 시간을 함께 즐기자.',
        dawn: '세상이 막 깨어나는 순간에 왔구나. 난 이 부드러운 아침이 좋아.',
        evening: '하루가 저물면 세상이 조용히 숨을 고르는 것 같아.',
        spring: '모든 것이 다시 시작되는 계절이야. 작은 생각도 오늘 꽃필 수 있어.',
        day: '목적지를 정하지 않고 산책하기에 참 좋은 날이야.'
      }
    };
    return friend.name + ': ' + lines[language][condition];
  }
  const line = (english: string, vietnamese: string): string =>
    friend.name + ': ' + (language === 'vi' ? vietnamese : english);
  if (atmosphere.weather === 'drizzle') {
    if (persona === 'warm' || /baker|chef|cafe|tea/i.test(friend.role)) {
      return line('The rain makes me want to put the kettle on. Shall we stay somewhere cozy for a while?',
        'Trời mưa làm mình muốn đun một ấm trà quá. Hay chúng ta tìm một chỗ ấm áp ngồi chơi nhé?');
    }
    if (persona === 'gentle') {
      return line('Listen to the rain on the leaves. The garden sounds like it is telling us a secret.',
        'Nghe tiếng mưa trên lá kìa. Khu vườn như đang thì thầm một bí mật với chúng ta vậy.');
    }
    return line('A little rain is not so bad. It gives the world a reason to slow down.',
      'Mưa một chút cũng không tệ. Nhờ vậy mà cả thế giới có thể chậm lại một nhịp.');
  }
  if (atmosphere.weather === 'misty') {
    return line('The mist makes familiar paths look like somewhere new. I wonder what we will notice today.',
      'Sương mờ khiến con đường quen thuộc trông như một nơi hoàn toàn mới. Hôm nay chúng ta sẽ khám phá ra điều gì nhỉ?');
  }
  if (atmosphere.dayPart === 'night') {
    if (persona === 'storyteller' || persona === 'dreamy') {
      return line('The night is full of little stories. I think the stars are waiting for someone to ask.',
        'Đêm nay có biết bao câu chuyện nhỏ. Mình nghĩ những vì sao đang chờ ai đó hỏi thăm đấy.');
    }
    return line('It is peaceful out here tonight. We do not have to fill every quiet moment with words.',
      'Tối nay ở đây thật yên bình. Chúng ta không cần phải lấp đầy mọi khoảng lặng bằng lời nói đâu.');
  }
  if (atmosphere.dayPart === 'dawn') {
    return line('You caught the world just as it is waking up. I like this gentle hour.',
      'Bạn gặp thế giới đúng lúc nó vừa thức giấc rồi. Mình thích khoảnh khắc dịu dàng này.');
  }
  if (atmosphere.dayPart === 'morning' && (persona === 'gentle' || /garden|seed|flower/i.test(friend.role))) {
    return line('The morning light is perfect for checking on the little things that are growing.',
      'Ánh nắng ban mai thật hợp để ghé thăm những mầm cây bé xíu đang lớn lên.');
  }
  if (atmosphere.season === 'autumn') {
    return line('The air feels a little different today. I think the leaves are getting ready to tell us something.',
      'Không khí hôm nay hơi khác một chút. Có lẽ những chiếc lá đang chuẩn bị kể chúng ta nghe điều gì đó.');
  }
  if (atmosphere.season === 'spring') {
    return line('Everything feels like it is beginning again. Even a small idea could bloom today.',
      'Mọi thứ như đang bắt đầu lại. Ngay cả một ý tưởng nhỏ hôm nay cũng có thể nở hoa.');
  }
  if (atmosphere.dayPart === 'evening') {
    return line('I like this time of day. It feels as though the world is taking a soft breath.',
      'Mình thích khoảng thời gian này. Cứ như cả thế giới đang khẽ thở ra vậy.');
  }
  return line('It is a lovely day to wander without needing a particular destination.',
    'Hôm nay thật đẹp để đi dạo mà chẳng cần một điểm đến cụ thể nào.');
}

export type NpcEmote = 'wave' | 'heart' | 'dance' | 'cheer';

export function getNpcEmoteResponse(friendId: string, emote: NpcEmote, language: NpcChatLanguage = 'en'): string {
  if (!isWorldFriend(friendId)) throw new Error('Unknown NPC.');
  const friend = getWorldCharacter(friendId);
  const persona = personaFor(friendId);
  const english: Record<NpcEmote, string> = {
    wave: persona === 'gentle' ? 'gives you a small, bashful wave.' : 'waves back with a bright smile.',
    heart: 'puts a hand over their heart and sends a little heart right back.',
    dance: persona === 'calm' || persona === 'gentle' ? 'claps along to your dance, smiling at your energy.' : 'tries to copy your dance and gets one step hilariously wrong.',
    cheer: 'raises both hands and cheers with you. The mood feels brighter already.'
  };
  const vietnamese: Record<NpcEmote, string> = {
    wave: 'vẫy tay chào lại bạn với một nụ cười thật tươi.',
    heart: 'đặt tay lên ngực rồi gửi lại bạn một trái tim nhỏ.',
    dance: persona === 'calm' || persona === 'gentle' ? 'vỗ tay theo điệu nhảy của bạn và mỉm cười.' : 'thử nhảy theo bạn nhưng lại nhầm một nhịp trông rất buồn cười.',
    cheer: 'giơ hai tay lên cổ vũ cùng bạn. Không khí vui hơn hẳn rồi!'
  };
  if (language === 'ja') return friend.name + ' ' + ({ wave: '手を振り返してくれるよ。', heart: '胸に手を当てて、小さなハートを返してくれるよ。', dance: 'あなたのダンスをまねして楽しそうに踊るよ。', cheer: '一緒に元気よく応援してくれるよ。' } as const)[emote];
  if (language === 'zh-CN') return friend.name + ' ' + ({ wave: '开心地向你挥手回应。', heart: '把手放在心口，回送你一颗小小的爱心。', dance: '跟着你的节奏跳起舞来。', cheer: '举起双手，和你一起欢呼。' } as const)[emote];
  if (language === 'hi') return friend.name + ' ' + ({ wave: 'मुस्कुराकर तुम्हें हाथ हिलाता है।', heart: 'दिल पर हाथ रखकर तुम्हें एक छोटा दिल भेजता है।', dance: 'तुम्हारी नकल करते हुए खुशी से नाचता है।', cheer: 'दोनों हाथ उठाकर तुम्हारे साथ उत्साह मनाता है।' } as const)[emote];
  if (language === 'ko') return friend.name + ' ' + ({ wave: '환하게 웃으며 손을 흔들어 줘.', heart: '가슴에 손을 얹고 작은 하트를 돌려줘.', dance: '네 춤을 따라 하며 즐겁게 춤춰.', cheer: '두 팔을 들고 너와 함께 신나게 응원해.' } as const)[emote];
  return language === 'vi'
    ? friend.name + ' ' + vietnamese[emote]
    : friend.name + ' ' + english[emote];
}

export type NpcHangoutKind = 'picnic' | 'stargazing' | 'photo' | 'stroll' | 'tea-date' | 'dance';
type NpcSharedMomentKind = NpcHangoutKind | 'special-date';

const HANGOUT_ACTIVITY_LABELS: Record<AppLanguage, Record<NpcSharedMomentKind, string>> = {
  en: { picnic: 'went on a picnic', stargazing: 'watched the stars together', photo: 'took a photo together', stroll: 'went for a relaxed walk together', 'tea-date': 'shared a cozy tea date', dance: 'danced together', 'special-date': 'went on our first special date together' },
  vi: { picnic: 'đi picnic cùng nhau', stargazing: 'cùng ngắm sao', photo: 'chụp ảnh cùng nhau', stroll: 'đi dạo thong thả cùng nhau', 'tea-date': 'cùng hẹn hò uống trà', dance: 'cùng nhảy với nhau', 'special-date': 'cùng có buổi hẹn hò đặc biệt đầu tiên' },
  ja: { picnic: '一緒にピクニックに行った', stargazing: '一緒に星を眺めた', photo: '一緒に写真を撮った', stroll: '一緒にのんびり散歩した', 'tea-date': '一緒にお茶デートをした', dance: '一緒に踊った', 'special-date': '一緒に初めての特別なデートをした' },
  'zh-CN': { picnic: '一起野餐', stargazing: '一起看星星', photo: '一起拍了照片', stroll: '一起悠闲地散步', 'tea-date': '一起喝茶约会', dance: '一起跳舞', 'special-date': '一起度过了第一次特别约会' },
  hi: { picnic: 'साथ में पिकनिक मनाई', stargazing: 'साथ में तारे देखे', photo: 'साथ में तस्वीर ली', stroll: 'साथ में आराम से टहले', 'tea-date': 'साथ में चाय पर डेट की', dance: 'साथ में नाचे', 'special-date': 'साथ में पहली खास डेट पर गए' },
  ko: { picnic: '함께 소풍을 갔어', stargazing: '함께 별을 봤어', photo: '함께 사진을 찍었어', stroll: '함께 여유롭게 산책했어', 'tea-date': '함께 차 데이트를 했어', dance: '함께 춤췄어', 'special-date': '함께 첫 특별한 데이트를 했어' }
};

const HANGOUT_MEMORY_SENTENCES: Record<AppLanguage, (activity: string) => string> = {
  en: (activity) => 'We ' + activity + '.',
  vi: (activity) => 'Chúng ta đã ' + activity + '.',
  ja: (activity) => 'あのとき、私たちは' + activity + 'ね。',
  'zh-CN': (activity) => '我们' + activity + '了。',
  hi: (activity) => 'हमने ' + activity + '।',
  ko: (activity) => '우리는 ' + activity + '.'
};

function sharedMomentMemoryReply(
  friendId: string,
  memory: NpcChatMemory,
  language: AppLanguage
): string | null {
  const latest = [...(memory.sharedMoments ?? [])].reverse().find((value): value is NpcSharedMomentKind =>
    value === 'picnic' || value === 'stargazing' || value === 'photo' ||
    value === 'stroll' || value === 'tea-date' || value === 'dance' || value === 'special-date'
  );
  if (!latest) return null;
  const friend = getWorldCharacter(friendId);
  const activity = HANGOUT_ACTIVITY_LABELS[language][latest];
  const replies: Record<AppLanguage, (value: string) => string> = {
    en: (value) => 'I remember we ' + value + '. That was a lovely moment to share.',
    vi: (value) => 'Mình nhớ lần đó chúng ta ' + value + '. Có bạn bên cạnh thật vui.',
    ja: (value) => 'あのとき、私たちは' + value + 'ね。楽しい思い出だよ。',
    'zh-CN': (value) => '我还记得我们' + value + '，那段时光很开心。',
    hi: (value) => 'मुझे याद है कि हमने ' + value + '। वह समय बहुत अच्छा था।',
    ko: (value) => '그때 우리가 ' + value + '。 참 즐거운 추억이야.'
  };
  return friend.name + ': ' + replies[language](activity);
}

function residentExchangeMemoryReply(
  friendId: string,
  memory: NpcChatMemory,
  language: AppLanguage
): string | null {
  const latest = memory.residentMemories?.[memory.residentMemories.length - 1];
  if (!latest) return null;
  const prefix: Record<AppLanguage, (name: string) => string> = {
    en: (name) => 'I remember chatting with ' + name + '. ',
    vi: (name) => 'Mình nhớ đã trò chuyện với ' + name + '. ',
    ja: (name) => name + 'と話したことを覚えているよ。 ',
    'zh-CN': (name) => '我记得和' + name + '聊过天。 ',
    hi: (name) => 'मुझे ' + name + ' से हुई बातचीत याद है। ',
    ko: (name) => name + '와 나눴던 대화가 기억나. '
  };
  return getWorldCharacter(friendId).name + ': ' + prefix[language](latest.partnerName) + latest.summary;
}

function hangoutReply(friendId: string, kind: NpcHangoutKind, language: NpcChatLanguage): string {
  const friend = getWorldCharacter(friendId);
  const persona = personaFor(friendId);
  const replies: Record<NpcHangoutKind, { en: string[]; vi: string[] }> = {
    picnic: {
      en: ['That was lovely. I liked having time to sit and talk without rushing anywhere.', 'The snacks somehow taste better when they are shared. Let us do this again.'],
      vi: ['Vui thật đấy. Mình thích được ngồi trò chuyện mà không phải vội đi đâu cả.', 'Đồ ăn dường như ngon hơn khi được chia sẻ. Lần sau mình lại đi nhé.']
    },
    stargazing: {
      en: ['I could watch those stars for hours. Thanks for sharing this quiet moment with me.', 'I spotted a tiny constellation. I think we should give it a name together.'],
      vi: ['Mình có thể ngắm những ngôi sao đó hàng giờ. Cảm ơn bạn đã cùng mình tận hưởng khoảnh khắc yên bình này.', 'Mình thấy một chòm sao nhỏ rồi. Hay chúng ta cùng đặt tên cho nó nhé.']
    },
    photo: {
      en: ['I hope that photo keeps this little moment safe. We look like we belong in this world.', 'Wait, take one more! I blinked in the first one. Well, I think I did.'],
      vi: ['Mong bức ảnh đó sẽ giữ lại khoảnh khắc nhỏ này. Trông chúng ta như thuộc về thế giới này vậy.', 'Khoan, chụp thêm tấm nữa đi! Hình như tấm đầu mình chớp mắt mất rồi.']
    },
    stroll: {
      en: ['I like wandering beside you. We do not need a destination to make a good memory.', 'Let us take the longer path next time. I always notice something new with you.'],
      vi: ['Mình thích đi dạo bên bạn. Chẳng cần điểm đến cụ thể để tạo nên một kỷ niệm đẹp.', 'Lần sau mình đi đường vòng nhé. Đi cùng bạn lúc nào mình cũng thấy điều mới mẻ.']
    },
    'tea-date': {
      en: ['This little tea date is lovely. I could stay here and talk with you for ages.', 'The tea is warm, the seat is cozy, and the company is even better.'],
      vi: ['Buổi hẹn trà nhỏ này thật dễ chịu. Mình có thể ngồi đây trò chuyện với bạn thật lâu.', 'Trà ấm, chỗ ngồi thoải mái, còn người đi cùng thì tuyệt hơn nữa.']
    },
    dance: {
      en: ['That was fun! I may have missed a beat, but I am glad we danced together.', 'One more song? I promise my next dance move will be slightly less surprising.'],
      vi: ['Vui quá! Mình có thể nhảy lệch một nhịp, nhưng rất vui vì được nhảy cùng bạn.', 'Thêm một bài nữa nhé? Mình hứa động tác tiếp theo sẽ bớt bất ngờ hơn một chút.']
    }
  };
  const international: Record<InternationalLanguage, Record<NpcHangoutKind, string>> = {
    ja: {
      picnic: '一緒にゆっくり座って話せてうれしかったよ。また行こうね。',
      stargazing: '一緒に星を見られてよかった。小さな星座に二人で名前をつけよう。',
      photo: 'この写真が今日の思い出を残してくれるといいな。',
      stroll: '一緒に散歩できてうれしかった。行き先を決めない時間もいいね。',
      'tea-date': '一緒にお茶を楽しめてよかった。ここでずっと話していたいな。',
      dance: '一緒に踊れて楽しかった。次はもう少し上手に踊れるかな。'
    },
    'zh-CN': {
      picnic: '今天的野餐真开心。一起分享的点心总是更美味，下次再来吧。',
      stargazing: '和你一起看星星真好。我们给那片小小的星座起个名字吧。',
      photo: '希望这张照片能留住今天这个温暖的小瞬间。',
      stroll: '和你一起散步很开心。不必有目的地，慢慢走也很好。',
      'tea-date': '这次茶约会真舒服。我还想和你在这里聊很久。',
      dance: '一起跳舞真开心。下次我一定能跟上节拍！'
    },
    hi: {
      picnic: 'आज साथ बैठकर बातें करना बहुत अच्छा लगा। अगली बार फिर पिकनिक करेंगे。',
      stargazing: 'तुम्हारे साथ तारों को देखना अच्छा लगा। चलो उस छोटे तारामंडल का नाम साथ रखें。',
      photo: 'उम्मीद है यह तस्वीर आज के प्यारे पल को सँभालकर रखेगी。',
      stroll: 'तुम्हारे साथ टहलना अच्छा लगा। बिना मंज़िल के भी रास्ता खास बन जाता है。',
      'tea-date': 'तुम्हारे साथ चाय पर बैठना बहुत अच्छा लगा। मैं और देर बातें करना चाहूँगा।',
      dance: 'साथ नाचना बहुत मज़ेदार था। अगली बार मैं ताल ज़रूर पकड़ लूँगा!'
    },
    ko: {
      picnic: '서두르지 않고 함께 앉아 이야기해서 정말 좋았어. 다음에도 또 하자.',
      stargazing: '너와 함께 별을 보니 참 좋았어. 작은 별자리에 우리만의 이름을 붙이자.',
      photo: '이 사진이 오늘의 따뜻한 순간을 오래 간직해 줬으면 좋겠어.',
      stroll: '너와 함께 산책해서 좋았어. 목적지 없이 천천히 걷는 것도 참 좋네.',
      'tea-date': '함께 차를 마셔서 정말 좋았어. 여기서 오래 이야기하고 싶어.',
      dance: '함께 춤춰서 즐거웠어. 다음에는 박자를 더 잘 맞춰 볼게!'
    }
  };
  if (language !== 'en' && language !== 'vi') return friend.name + ': ' + international[language][kind];
  const selection = replies[kind][language];
  const flavour = persona === 'playful' ? 1 : 0;
  return friend.name + ': ' + selection[flavour];
}

export function shareNpcHangout(
  save: NpcChatSave,
  friendId: string,
  kind: NpcHangoutKind,
  language: NpcChatLanguage = 'en',
  townDate = '1970-01-01'
): { save: NpcChatSave; response: string; rapport: number; repeated: boolean } {
  if (!isValidNpcChatSave(save)) throw new Error('NPC chat save is invalid.');
  if (!isWorldFriend(friendId)) throw new Error('Unknown NPC.');
  if (!['picnic', 'stargazing', 'photo', 'stroll', 'tea-date', 'dance'].includes(kind)) {
    throw new RangeError('NPC hangout kind is unsupported.');
  }
  if (!['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'].includes(language)) {
    throw new RangeError('NPC hangout language is unsupported.');
  }
  const previous = getNpcChatMemory(save, friendId);
  if (!isCanonicalNpcTownDate(townDate)) {
    throw new Error('Town date must use the canonical YYYY-MM-DD format.');
  }
  const today = previous.dailyHangouts?.townDate === townDate
    ? previous.dailyHangouts
    : { townDate, kinds: [] as NpcHangoutKind[] };
  const repeated = today.kinds.includes(kind);
  const rapport = Math.min(20, previous.rapport + (repeated ? 0 : 2));
  const response = hangoutReply(friendId, kind, language);
  const activityLabel = HANGOUT_ACTIVITY_LABELS[language][kind];
  const memory: NpcChatMemory = {
    ...previous,
    messageCount: Math.min(100000, previous.messageCount + 1),
    rapport,
    dailyHangouts: { townDate, kinds: repeated ? [...today.kinds] : [...today.kinds, kind] },
    recentMessages: [
      ...previous.recentMessages.slice(-MAX_SAVED_MESSAGES_PER_NPC + 2),
      { role: 'player' as const, text: HANGOUT_MEMORY_SENTENCES[language](activityLabel) },
      { role: 'npc' as const, text: response }
    ].slice(-MAX_SAVED_MESSAGES_PER_NPC),
    sharedMoments: [...(previous.sharedMoments ?? []).filter((moment) => moment !== kind), kind].slice(-12)
  };
  return { save: withNpcChatMemory(save, friendId, memory), response, rapport, repeated };
}


export interface NpcGroupHangoutParticipant {
  friendId: string;
  name: string;
  response: string;
  rapport: number;
  rapportGained: number;
  repeated: boolean;
}

export interface NpcGroupHangoutResult {
  save: NpcChatSave;
  kind: NpcHangoutKind;
  townDate: string;
  participants: readonly NpcGroupHangoutParticipant[];
  summary: string;
  repeated: boolean;
}

/**
 * Save one shared activity for a small group of nearby residents.
 * Each resident gets their own memory and daily activity stamp; a repeated
 * group session cannot award rapport twice to any participant on the same
 * simulated town day. Two to five NPCs keeps the social group bounded.
 */
export function shareNpcGroupHangout(
  save: NpcChatSave,
  friendIds: readonly string[],
  kind: NpcHangoutKind,
  language: NpcChatLanguage = 'en',
  townDate = '1970-01-01'
): NpcGroupHangoutResult {
  if (!Array.isArray(friendIds) || friendIds.some((id) => typeof id !== 'string' || !isWorldFriend(id))) {
    throw new Error('Group hangout contains an unknown NPC.');
  }
  if (!isCanonicalNpcTownDate(townDate)) {
    throw new Error('Town date must use the canonical YYYY-MM-DD format.');
  }
  const uniqueIds = [...new Set(friendIds)];
  if (uniqueIds.length < 2 || uniqueIds.length > 5) {
    throw new RangeError('A group hangout needs two to five distinct NPCs.');
  }

  let nextSave = save;
  const participants: NpcGroupHangoutParticipant[] = [];
  for (const friendId of uniqueIds) {
    const before = getNpcChatMemory(nextSave, friendId).rapport;
    const result = shareNpcHangout(nextSave, friendId, kind, language, townDate);
    nextSave = result.save;
    const name = getWorldCharacter(friendId).name;
    participants.push({
      friendId,
      name,
      response: result.response,
      rapport: result.rapport,
      rapportGained: Math.max(0, result.rapport - before),
      repeated: result.repeated
    });
  }

  const names = participants.map((participant) => participant.name).join(', ');
  const activity: Record<NpcChatLanguage, Record<NpcHangoutKind, string>> = {
    en: { picnic:'group picnic', stargazing:'stargazing circle', photo:'photo walk', stroll:'neighbourhood stroll', 'tea-date':'tea circle', dance:'group dance' },
    vi: { picnic:'buổi picnic nhóm', stargazing:'buổi ngắm sao nhóm', photo:'chuyến chụp ảnh nhóm', stroll:'buổi dạo phố nhóm', 'tea-date':'buổi trà nhóm', dance:'điệu nhảy nhóm' },
    ja: { picnic:'みんなでピクニック', stargazing:'みんなで星空観察', photo:'みんなで写真散歩', stroll:'みんなで街歩き', 'tea-date':'みんなでお茶会', dance:'みんなでダンス' },
    'zh-CN': { picnic:'集体野餐', stargazing:'星空小聚', photo:'集体摄影漫步', stroll:'邻里散步小聚', 'tea-date':'茶话小聚', dance:'集体舞会' },
    hi: { picnic:'सामूहिक पिकनिक', stargazing:'साथ में तारों की महफ़िल', photo:'सामूहिक फ़ोटो सैर', stroll:'पड़ोस की सामूहिक सैर', 'tea-date':'चाय की सामूहिक बैठक', dance:'सामूहिक नृत्य' },
    ko: { picnic:'다 함께하는 피크닉', stargazing:'별빛 모임', photo:'함께하는 사진 산책', stroll:'동네 함께 산책', 'tea-date':'다 함께하는 차 모임', dance:'다 함께 춤추기' }
  };
  const summaries: Record<NpcChatLanguage, (activityName: string, names: string) => string> = {
    en: (activityName, groupNames) => 'You shared a ' + activityName + ' with ' + groupNames + '. Everyone has a memory of today.',
    vi: (activityName, groupNames) => 'Bạn đã tham gia ' + activityName + ' cùng ' + groupNames + '. Mỗi người đều lưu lại kỷ niệm hôm nay.',
    ja: (activityName, groupNames) => groupNames + 'と' + activityName + 'を楽しみ、みんなの思い出に残りました。',
    'zh-CN': (activityName, groupNames) => '你和' + groupNames + '参加了' + activityName + '，大家都记住了今天的回忆。',
    hi: (activityName, groupNames) => 'आपने ' + groupNames + ' के साथ ' + activityName + ' का आनंद लिया। सबकी यादों में आज का पल दर्ज हो गया।',
    ko: (activityName, groupNames) => groupNames + '와 함께 ' + activityName + '을(를) 즐겼어요. 모두에게 오늘의 추억이 남았어요.'
  };
  return {
    save: nextSave,
    kind,
    townDate,
    participants,
    summary: summaries[language](activity[language][kind], names),
    repeated: participants.every((participant) => participant.repeated)
  };
}

export interface NpcResidentExchangeResult {
  save: NpcChatSave;
  recorded: boolean;
}

/**
 * Remember one ambient conversation from both residents' perspectives.
 * Each pair is recorded at most once per town date; it never changes player
 * rapport, hangout progress or friendship rewards.
 */
export function recordNpcResidentExchange(
  save: NpcChatSave,
  firstId: string,
  secondId: string,
  firstLine: string,
  secondLine: string,
  townDate: string
): NpcResidentExchangeResult {
  if (!isValidNpcChatSave(save)) throw new Error('NPC chat save is invalid.');
  if (!isWorldFriend(firstId) || !isWorldFriend(secondId) || firstId === secondId) {
    throw new Error('Resident exchange needs two different known NPCs.');
  }
  if (!isCanonicalNpcTownDate(townDate)) throw new Error('Resident exchange date is invalid.');
  const cleanLine = (value: string): string => value
    .split('')
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .trim()
    .slice(0, 190);
  const firstText = cleanLine(firstLine);
  const secondText = cleanLine(secondLine);
  if (!firstText || !secondText) throw new Error('Resident exchange lines cannot be empty.');

  const firstName = getWorldCharacter(firstId).name;
  const secondName = getWorldCharacter(secondId).name;
  let nextSave = save;
  let recorded = false;

  const remember = (residentId: string, partnerId: string, partnerName: string, summary: string): void => {
    const previous = getNpcChatMemory(nextSave, residentId);
    const memories = previous.residentMemories ?? [];
    if (memories.some((item) => item.townDate === townDate && item.partnerId === partnerId)) return;
    const nextMemory: NpcChatMemory = {
      ...previous,
      messageCount: Math.min(100000, previous.messageCount + 1),
      residentMemories: [...memories, { townDate, partnerId, partnerName, summary }].slice(-MAX_SAVED_RESIDENT_MEMORIES_PER_NPC)
    };
    nextSave = withNpcChatMemory(nextSave, residentId, nextMemory);
    recorded = true;
  };

  remember(firstId, secondId, secondName, secondName + ': ' + secondText + ' · ' + firstName + ': ' + firstText);
  remember(secondId, firstId, firstName, firstName + ': ' + firstText + ' · ' + secondName + ': ' + secondText);
  return { save: nextSave, recorded };
}

export function clearNpcChatConversation(save: NpcChatSave, friendId: string): NpcChatSave {
  if (!isWorldFriend(friendId)) throw new Error('Unknown NPC.');
  const previous = getNpcChatMemory(save, friendId);
  // Clearing the visible transcript is not a breakup or a memory reset:
  // keep relationship progress, player preferences and shared activities.
  return withNpcChatMemory(save, friendId, {
    ...previous,
    lastIntent: null,
    recentIntents: [],
    recentMessages: []
  });
}

export function getNpcChatMemory(save: NpcChatSave, friendId: string): NpcChatMemory {
  return save.conversations[friendId] ?? createDefaultNpcChatMemory();
}

export function withNpcChatMemory(save: NpcChatSave, friendId: string, memory: NpcChatMemory): NpcChatSave {
  if (!isWorldFriend(friendId) || !isMemory(memory)) throw new Error('Cannot save invalid NPC conversation.');
  const conversations = { ...save.conversations };
  // Reinsert the touched NPC at the end so overflow handling can distinguish
  // least-recently-active conversations from the one the player just used.
  delete conversations[friendId];
  conversations[friendId] = memory;
  const entries = Object.entries(conversations);
  if (entries.length > MAX_SAVED_CONVERSATIONS) {
    const [oldest] = entries;
    if (oldest) delete conversations[oldest[0]];
  }
  return { schemaVersion: NPC_CHAT_SCHEMA_VERSION, conversations };
}
