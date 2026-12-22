import { describe, expect, it } from 'vitest';
import {
  buildNpcChatTurn,
  clearNpcChatConversation,
  getNpcEmoteResponse,
  getNpcAmbientDialogue,
  createDefaultNpcChatMemory,
  createDefaultNpcChatSave,
  getNpcChatMemory,
  isValidNpcChatSave,
  NPC_CHAT_MAX_MESSAGE_LENGTH,
  parseNpcChatSave,
  serializeNpcChatSave,
  shareNpcHangout,
  withNpcChatMemory
} from './npc-chat';

describe('offline NPC conversation', () => {
  it('lets every named friend reply without requiring an API or an external service', async () => {
    const { WORLD_CHARACTERS } = await import('./world-characters');
    for (const friend of WORLD_CHARACTERS) {
      const turn = buildNpcChatTurn(friend.id, 'Hello! How are you today?');
      expect(turn.reply.length).toBeGreaterThan(12);
      expect(turn.memory.messageCount).toBe(1);
      expect(turn.memory.recentMessages).toHaveLength(2);
    }
  });

  it('responds in Vietnamese and remembers a simple preference locally', () => {
    const first = buildNpcChatTurn('npc_mochi', 'Chào bạn, mình thích bánh dâu nhé!');
    expect(first.language).toBe('vi');
    expect(first.reply.length).toBeGreaterThan(12);
    expect(first.memory.playerLikes[0]).toContain('banh dau');

    const followup = buildNpcChatTurn('npc_mochi', 'Bạn có nhớ mình thích gì không?', first.memory);
    expect(followup.language).toBe('vi');
    expect(followup.reply).toContain('banh dau');
  });

  it('answers weather questions using the selected personal world without a network request', () => {
    const worldId = 'my-private-meadow';
    const turn = buildNpcChatTurn('npc_mira', 'What is the weather today?', createDefaultNpcChatMemory(), worldId);
    expect(turn.intent).toBe('weather');
    expect(turn.reply).toContain('in this world');
    expect(turn.reply).toMatch(/weather is (sunny|breezy|cloudy|light rain|misty)/i);
  });

  it('does not confuse Vietnamese words containing the letters “hi” with an English greeting', () => {
    const first = buildNpcChatTurn('npc_mochi', 'Chào bạn, mình thích bánh dâu nhé!');
    const followup = buildNpcChatTurn('npc_mochi', 'Bạn có nhớ mình thích gì không?', first.memory);
    expect(first.intent).toBe('greeting');
    expect(followup.intent).toBe('memory');
    expect(followup.reply).toContain('banh dau');
  });

  it('understands common no-diacritic Vietnamese teencode and responds naturally', () => {
    const turn = buildNpcChatTurn('npc_mochi', 'bn oi, t buon qua, ko biet lam j');
    expect(turn.language).toBe('vi');
    expect(turn.intent).toBe('feelings');
    expect(turn.reply).toContain('Mình ở đây nghe bạn kể');
    const buildIdea = buildNpcChatTurn('npc_pip', 't thich xay nha va lam vuon');
    expect(buildIdea.language).toBe('vi');
    expect(buildIdea.memory.playerLikes[0]).toContain('xay nha');
  });

  it('recognizes cross-game character references and storyteller intent', () => {
    const turn = buildNpcChatTurn('npc_fable', 'What do you think about Zhongli?');
    expect(turn.intent).toBe('story');
    expect(turn.reply).toContain('Zhongli');
    expect(turn.reply).toContain('Genshin Impact');
  });

  it('keeps context for short follow-up messages instead of restarting the conversation', () => {
    const first = buildNpcChatTurn('npc_fable', 'Tell me a story about a lost star.');
    const followup = buildNpcChatTurn('npc_fable', 'Tell me more.', first.memory);
    expect(followup.intent).toBe('followup');
    expect(followup.reply).toContain('Good stories');
  });

  it('varies responses and keeps a lightweight per-character relationship memory', () => {
    const first = buildNpcChatTurn('npc_pip', 'Hi!');
    const second = buildNpcChatTurn('npc_pip', 'How are you?', first.memory);
    const third = buildNpcChatTurn('npc_pip', 'What do you like doing?', second.memory);
    expect(new Set([first.reply, second.reply, third.reply]).size).toBeGreaterThan(1);
    expect(third.memory.rapport).toBeGreaterThan(0);
    expect(third.rapportLabel).not.toBe('New hello');
  });

  it('remembers shared hangouts and increases rapport once per activity type', () => {
    const initial = createDefaultNpcChatSave();
    const picnic = shareNpcHangout(initial, 'npc_mochi', 'picnic', 'en');
    expect(picnic.response).toContain('Mochi');
    expect(picnic.rapport).toBe(2);
    expect(picnic.repeated).toBe(false);
    const repeated = shareNpcHangout(picnic.save, 'npc_mochi', 'picnic', 'en');
    expect(repeated.rapport).toBe(2);
    expect(repeated.repeated).toBe(true);
    const stargazing = shareNpcHangout(repeated.save, 'npc_mochi', 'stargazing', 'vi');
    expect(stargazing.rapport).toBe(4);
    expect(stargazing.response).toContain('Mochi');
    const restored = parseNpcChatSave(serializeNpcChatSave(stargazing.save));
    expect(getNpcChatMemory(restored, 'npc_mochi').sharedMoments).toEqual(['picnic', 'stargazing']);
  });

  it('changes ambient dialogue with the hour, season and weather of the personal world', () => {
    const summerNight = getNpcAmbientDialogue('npc_lumi', 'sky-garden', new Date(2026, 6, 14, 22, 0));
    const springMorning = getNpcAmbientDialogue('npc_fern', 'little-meadow', new Date(2026, 3, 14, 9, 0));
    expect(summerNight).toContain('Lumi');
    expect(summerNight.toLowerCase()).toContain('night');
    expect(springMorning).toContain('Fern');
    expect(springMorning.toLowerCase()).toContain('morning');
  });

  it('gives nearby friends distinct, personality-aware reactions to social emotes', () => {
    const wave = getNpcEmoteResponse('npc_fable', 'wave');
    const dance = getNpcEmoteResponse('npc_pip', 'dance');
    const heart = getNpcEmoteResponse('npc_mochi', 'heart', 'vi');
    expect(wave).toContain('Fable');
    expect(dance).toContain('Pip');
    expect(heart).toContain('Mochi');
    expect(heart).toContain('trái tim');
    expect(() => getNpcEmoteResponse('not-a-friend', 'wave')).toThrow();
  });

  it('clears one NPC conversation without erasing other friends’ memories', () => {
    const first = buildNpcChatTurn('npc_mira', 'I like gardens.');
    const second = buildNpcChatTurn('npc_fable', 'Tell me a story about stars.');
    let save = withNpcChatMemory(createDefaultNpcChatSave(), 'npc_mira', first.memory);
    save = withNpcChatMemory(save, 'npc_fable', second.memory);
    const cleared = clearNpcChatConversation(save, 'npc_mira');
    expect(getNpcChatMemory(cleared, 'npc_mira').recentMessages).toHaveLength(0);
    expect(getNpcChatMemory(cleared, 'npc_fable').recentMessages.length).toBeGreaterThan(0);
    expect(() => clearNpcChatConversation(save, 'unknown')).toThrow();
  });

  it('persists recent conversation history with bounded, validated local data', () => {
    const save = createDefaultNpcChatSave();
    const first = buildNpcChatTurn('npc_lumi', 'Do you like the stars?');
    const next = withNpcChatMemory(save, 'npc_lumi', first.memory);
    expect(isValidNpcChatSave(next)).toBe(true);
    const serialized = serializeNpcChatSave(next);
    expect(parseNpcChatSave(serialized)).toEqual(next);
    expect(getNpcChatMemory(parseNpcChatSave(serialized), 'npc_lumi').recentMessages[0]?.role).toBe('player');
    expect(() => parseNpcChatSave('{bad json')).toThrow();
    expect(() => buildNpcChatTurn('npc_mira', 'x'.repeat(NPC_CHAT_MAX_MESSAGE_LENGTH + 10))).not.toThrow();
    expect(() => parseNpcChatSave('x'.repeat(180 * 1024 + 1))).toThrow();
  });

  it('rejects attempts to address an unknown NPC and blank input', () => {
    expect(() => buildNpcChatTurn('npc_does_not_exist', 'Hello')).toThrow();
    expect(() => buildNpcChatTurn('npc_mira', '   ')).toThrow();
    expect(isValidNpcChatSave({ schemaVersion: 1, conversations: { stranger: createDefaultNpcChatMemory() } })).toBe(false);
  });
});
