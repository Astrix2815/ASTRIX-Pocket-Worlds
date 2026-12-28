import { describe, expect, it } from 'vitest';
import {
  buildNpcLocalAiMessages,
  NPC_LOCAL_AI_MODEL_ID,
  NPC_LOCAL_AI_RUNTIME_VERSION,
  hasUsableNpcLocalAiAdapter
} from './npc-local-ai';
import {
  buildNpcChatTurn,
  createDefaultNpcChatMemory,
  getNpcRapportLabel,
  getNpcChatLanguageFromMemory
} from './npc-chat';

describe('on-device NPC AI context', () => {
  it('builds a character-specific prompt with local world and relationship context', () => {
    const first = buildNpcChatTurn('npc_mochi', 'Mình thích bánh dâu và làm bánh nhé!');
    const messages = buildNpcLocalAiMessages(
      'npc_mochi',
      'Bạn còn nhớ món mình thích không?',
      first.memory,
      'my-private-world',
      'vi'
    );
    const system = messages[0]?.content ?? '';
    expect(system).toContain('Mochi');
    expect(system).toContain('The sweet baker');
    expect(system).toContain('Reply in natural, friendly Vietnamese');
    expect(system).toContain('Player interests they explicitly shared');
    expect(system).toContain('Current topic frame: likes.');
    expect(system).toContain('Recent topics: likes.');
    expect(system).toContain('banh dau');
    expect(messages.at(-1)).toEqual({
      role: 'user',
      content: 'Bạn còn nhớ món mình thích không?'
    });
    expect(messages.some((message) => message.content.includes('Mình thích bánh dâu'))).toBe(true);
  });

  it('uses the shared Nexus City clock instead of device-local time in the local AI prompt', () => {
    const worldDate = new Date('2026-07-16T15:00:00.000Z');
    const messages = buildNpcLocalAiMessages(
      'npc_mira',
      'How is the weather?',
      createDefaultNpcChatMemory(),
      'astrix-multiverse-lobby',
      'en',
      worldDate
    );
    expect(messages[0]?.content).toContain('night');
    expect(messages[0]?.content).toContain('breezy');
    expect(messages[0]?.content).toContain('summer');
  });

  it('keeps only a bounded recent conversation window and caps the current prompt', () => {
    let memory = createDefaultNpcChatMemory();
    for (let index = 0; index < 8; index += 1) {
      memory = buildNpcChatTurn('npc_pip', 'Tell me something about invention number ' + index, memory).memory;
    }
    const messages = buildNpcLocalAiMessages('npc_pip', 'x'.repeat(500), memory, 'test-world', 'en');
    expect(messages).toHaveLength(8);
    expect(messages.slice(1, -1)).toHaveLength(6);
    expect(messages.at(-1)?.content).toHaveLength(240);
  });

  it('uses the lightweight low-VRAM model record without a server API', () => {
    expect(NPC_LOCAL_AI_MODEL_ID).toBe('Qwen2.5-0.5B-Instruct-q4f16_1-MLC');
    expect(NPC_LOCAL_AI_RUNTIME_VERSION).toBe('0.2.89');
    const messages = buildNpcLocalAiMessages('npc_mira', 'hello', createDefaultNpcChatMemory(), 'test-world', 'en');
    expect(messages[0]?.content).toContain('1–2 short sentences');
    expect(messages[0]?.content).toContain('maximum 260 characters');
  });

  it('keeps the same relationship labels in the chat response and the visible UI', () => {
    expect(getNpcRapportLabel(0)).toBe('New hello');
    expect(getNpcRapportLabel(4)).toBe('Getting comfy');
    expect(getNpcRapportLabel(8)).toBe('Good friends');
    expect(getNpcRapportLabel(14)).toBe('Close pals');
  });

  it('recovers the language from the most recent player message for UI and NPC reactions', () => {
    const turn = buildNpcChatTurn('npc_mira', 'bn oi, mik thik di picnic nha');
    expect(getNpcChatLanguageFromMemory(turn.memory)).toBe('vi');
    const english = buildNpcChatTurn('npc_mira', 'Hey, how are you?');
    expect(getNpcChatLanguageFromMemory(english.memory)).toBe('en');
  });
  it('sets a matching system language rule for all six player locales', () => {
    const cases = [
      { language: 'en' as const, expected: 'natural, friendly English' },
      { language: 'vi' as const, expected: 'natural, friendly Vietnamese' },
      { language: 'ja' as const, expected: '自然で親しみやすい日本語' },
      { language: 'zh-CN' as const, expected: '自然、友好、口语化的简体中文' },
      { language: 'hi' as const, expected: 'स्वाभाविक, दोस्ताना हिंदी' },
      { language: 'ko' as const, expected: '자연스럽고 친근한 한국어' }
    ];
    for (const item of cases) {
      const messages = buildNpcLocalAiMessages('npc_mira', 'hello', createDefaultNpcChatMemory(), 'test-world', item.language);
      expect(messages[0]?.content).toContain(item.expected);
    }
  });

});

describe('NPC local AI WebGPU capability detection', () => {
  it('rejects a missing WebGPU adapter provider', async () => {
    await expect(hasUsableNpcLocalAiAdapter(undefined)).resolves.toBe(false);
  });

  it('rejects browsers that expose WebGPU but have no adapter', async () => {
    await expect(hasUsableNpcLocalAiAdapter({ requestAdapter: async () => null })).resolves.toBe(false);
  });

  it('rejects adapter initialization failures without disabling offline NPC chat', async () => {
    await expect(hasUsableNpcLocalAiAdapter({
      requestAdapter: async () => { throw new Error('GPU unavailable'); }
    })).resolves.toBe(false);
  });

  it('accepts a device only after the browser returns an adapter', async () => {
    await expect(hasUsableNpcLocalAiAdapter({
      requestAdapter: async () => ({ name: 'test-adapter' })
    })).resolves.toBe(true);
  });
});
