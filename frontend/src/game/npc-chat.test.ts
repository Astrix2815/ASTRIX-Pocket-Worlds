import { describe, expect, it } from 'vitest';
import {
  buildNpcChatTurn,
  detectNpcChatLanguage,
  getNpcChatLanguageFromMemory,
  getNpcRapportLabel,
  canInviteNpcOnSpecialDate,
  inviteNpcOnSpecialDate,
  isNpcDating,
  clearNpcChatConversation,
  getNpcEmoteResponse,
  getNpcAmbientDialogue,
  getNpcLocalizedDialogue,
  createDefaultNpcChatMemory,
  createDefaultNpcChatSave,
  getNpcChatMemory,
  isValidNpcChatSave,
  NPC_CHAT_MAX_MESSAGE_LENGTH,
  parseNpcChatSave,
  serializeNpcChatSave,
  shareNpcHangout,
  shareNpcGroupHangout,
  recordNpcResidentExchange,
  withNpcChatMemory
} from './npc-chat';
import { CROSS_GAME_STORIES } from './storybook';
import { getLocalizedStory } from './storybook-localization';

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

  it('retains a conversation memory for every resident in the authored NPC roster', async () => {
    const { WORLD_CHARACTERS } = await import('./world-characters');
    let save = createDefaultNpcChatSave();
    for (const friend of WORLD_CHARACTERS) {
      save = withNpcChatMemory(save, friend.id, {
        ...createDefaultNpcChatMemory(),
        messageCount: 1,
        recentMessages: [
          { role: 'player', text: 'Hello!' },
          { role: 'npc', text: 'It is lovely to see you today.' }
        ]
      });
    }
    const restored = parseNpcChatSave(serializeNpcChatSave(save));
    expect(Object.keys(restored.conversations)).toHaveLength(WORLD_CHARACTERS.length);
  });

  it('persists NPC replies longer than the player input limit without rejecting the conversation', () => {
    const longReply = 'A patient little story about this world and its friends. '.repeat(8).trim();
    expect(longReply.length).toBeGreaterThan(NPC_CHAT_MAX_MESSAGE_LENGTH);
    expect(longReply.length).toBeLessThanOrEqual(700);
    const turn = buildNpcChatTurn(
      'npc_fable', 'Tell me a story.', createDefaultNpcChatMemory(),
      'little-meadow', longReply
    );
    const save = withNpcChatMemory(createDefaultNpcChatSave(), 'npc_fable', turn.memory);
    const restored = parseNpcChatSave(serializeNpcChatSave(save));
    expect(getNpcChatMemory(restored, 'npc_fable').recentMessages.at(-1)?.text).toBe(longReply);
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

  it('uses the simulated UTC+7 town clock for weather replies in all six languages', () => {
    const simulationDate = new Date(Date.UTC(2026, 11, 26, 0, 0));
    const cases = [
      { language: 'en', message: 'What is the weather today?', day: 'dawn' },
      { language: 'vi', message: 'Thời tiết hôm nay thế nào?', day: 'bình minh' },
      { language: 'ja', message: '今日の天気は？', day: '夜明け' },
      { language: 'zh-CN', message: '今天天气怎么样？', day: '黎明' },
      { language: 'hi', message: 'आज मौसम कैसा है?', day: 'भोर' },
      { language: 'ko', message: '오늘 날씨 어때?', day: '새벽' }
    ] as const;
    for (const item of cases) {
      const turn = buildNpcChatTurn(
        'npc_mira', item.message, createDefaultNpcChatMemory(),
        'astrix-multiverse-lobby', undefined, item.language, simulationDate
      );
      expect(turn.intent).toBe('weather');
      expect(turn.language).toBe(item.language);
      expect(turn.reply).toContain(item.day);
    }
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

  it('normalizes accentless Vietnamese, đ, and common ASTRIX-style teencode safely by whole word', () => {
    expect(detectNpcChatLanguage('bn oi, mik thik di picnic nha')).toBe('vi');
    expect(detectNpcChatLanguage('t ko biet nua, minh muon xay nha')).toBe('vi');
    expect(detectNpcChatLanguage('What do you think about the weather?')).toBe('en');
    const turn = buildNpcChatTurn('npc_mira', 'Đúng rồi, t thik di dao vs ban.');
    expect(turn.memory.playerLikes[0]).toContain('di dao');
    expect(getNpcChatLanguageFromMemory(turn.memory)).toBe('vi');
  });

  it('lets a generated local model reply replace the fallback without losing memory updates', () => {
    const initial = buildNpcChatTurn('npc_mochi', 'Mình thích bánh dâu.');
    const generated = buildNpcChatTurn(
      'npc_mochi',
      'Bạn có nhớ mình thích gì không?',
      initial.memory,
      'little-meadow',
      'Mình nhớ bạn thích bánh dâu. Lần sau mình sẽ để dành một chiếc nhé!'
    );
    expect(generated.reply).toContain('bánh dâu');
    expect(generated.memory.playerLikes).toEqual(['banh dau']);
    expect(generated.memory.recentMessages.at(-1)?.text).toBe(generated.reply);
  });

  it('understands corrections, topic switches and short follow-ups without losing the thread', () => {
    const weather = buildNpcChatTurn('npc_mira', 'What is the weather today?');
    const weatherFollowup = buildNpcChatTurn('npc_mira', 'What about that?', weather.memory);
    expect(weatherFollowup.intent).toBe('followup');
    expect(weatherFollowup.reply).toContain('weather in this world');

    const corrected = buildNpcChatTurn('npc_fable', 'No, I meant tell me a story about Furina.');
    expect(corrected.intent).toBe('story');
    expect(corrected.reply).toContain('Furina');

    const vietnameseCorrection = buildNpcChatTurn('npc_fable', 'Không phải, ý mình là kể chuyện về Zhongli.');
    expect(vietnameseCorrection.intent).toBe('story');
    expect(vietnameseCorrection.reply).toContain('Zhongli');

    const unclearCorrection = buildNpcChatTurn('npc_mira', 'I meant the other thing.');
    expect(unclearCorrection.intent).toBe('correction');
    expect(unclearCorrection.reply).toContain('rephrase');
  });

  it('responds gently to worry and pressure, not only sadness or tiredness', () => {
    const worried = buildNpcChatTurn('npc_fern', 'Mình đang lo lắng quá.');
    expect(worried.intent).toBe('feelings');
    expect(worried.reply).toContain('gỡ từng chuyện một');
  });

  it('uses the same relationship thresholds for labels across UI and chat results', () => {
    expect(getNpcRapportLabel(0)).toBe('New hello');
    expect(getNpcRapportLabel(4)).toBe('Getting comfy');
    expect(getNpcRapportLabel(8)).toBe('Good friends');
    expect(getNpcRapportLabel(14)).toBe('Close pals');
    expect(getNpcRapportLabel(14, 'vi')).toBe('Bạn thân thiết');
  });

  it('recognizes cross-game character references and storyteller intent', () => {
    const turn = buildNpcChatTurn('npc_fable', 'What do you think about Zhongli?');
    expect(turn.intent).toBe('story');
    expect(turn.reply).toContain('Zhongli');
    expect(turn.reply).toContain('Genshin Impact');
  });

  it('uses the existing Storybook translation when NPCs answer a cross-game story question in all six languages', () => {
    const story = CROSS_GAME_STORIES.find((item) => item.id === 'genshin-zhongli');
    expect(story).toBeDefined();
    if (!story) return;

    for (const language of ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const localized = getLocalizedStory(story, language);
      const turn = buildNpcChatTurn(
        'npc_fable',
        'Tell me a story about Zhongli.',
        createDefaultNpcChatMemory(),
        'little-meadow',
        undefined,
        language
      );
      expect(turn.language).toBe(language);
      expect(turn.intent).toBe('story');
      expect(turn.reply).toContain('Zhongli');
      expect(turn.reply).toContain(localized.subtitle);
    }
  });

  it('recalls shared hangout moments in all six languages without rewriting the saved memory schema', () => {
    const expected: Record<'en' | 'vi' | 'ja' | 'zh-CN' | 'hi' | 'ko', string> = {
      en: 'watched the stars',
      vi: 'cùng ngắm sao',
      ja: '星を眺めた',
      'zh-CN': '看星星',
      hi: 'तारे देखे',
      ko: '별을 봤어'
    };

    for (const language of ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const hangout = shareNpcHangout(createDefaultNpcChatSave(), 'npc_mochi', 'stargazing', language);
      const memory = getNpcChatMemory(hangout.save, 'npc_mochi');
      const savedActivity = memory.recentMessages[memory.recentMessages.length - 2]?.text ?? '';
      const turn = buildNpcChatTurn(
        'npc_mochi',
        'Do you remember what we did together?',
        memory,
        'little-meadow',
        undefined,
        language
      );

      expect(turn.language).toBe(language);
      expect(turn.intent).toBe('memory');
      expect(savedActivity).toContain(expected[language]);
      expect(turn.reply).toContain(expected[language]);
      expect(turn.reply).toContain('Mochi');
      expect(memory.sharedMoments).toContain('stargazing');
    }
  });

  it('unlocks an optional special date only after a close bond and a shared tea date', () => {
    const tea = shareNpcHangout(createDefaultNpcChatSave(), 'npc_mira', 'tea-date', 'en');
    const afterTea = getNpcChatMemory(tea.save, 'npc_mira');
    expect(afterTea.rapport).toBe(2);
    expect(canInviteNpcOnSpecialDate(afterTea)).toBe(false);

    const locked = inviteNpcOnSpecialDate(tea.save, 'npc_mira', 'en');
    expect(locked.changed).toBe(false);
    expect(locked.save).toBe(tea.save);
    expect(locked.response).toContain('Mira');

    const highBondWithoutTea = withNpcChatMemory(createDefaultNpcChatSave(), 'npc_mira', {
      ...createDefaultNpcChatMemory(),
      rapport: 14
    });
    expect(canInviteNpcOnSpecialDate(getNpcChatMemory(highBondWithoutTea, 'npc_mira'))).toBe(false);
    expect(inviteNpcOnSpecialDate(highBondWithoutTea, 'npc_mira', 'en').changed).toBe(false);

    const readyMemory = { ...afterTea, rapport: 14 };
    const readySave = withNpcChatMemory(tea.save, 'npc_mira', readyMemory);
    expect(canInviteNpcOnSpecialDate(getNpcChatMemory(readySave, 'npc_mira'))).toBe(true);

    const invited = inviteNpcOnSpecialDate(readySave, 'npc_mira', 'vi');
    expect(invited.changed).toBe(true);
    expect(invited.rapport).toBe(16);
    expect(invited.response).toContain('buổi hẹn hò đặc biệt đầu tiên');
    const datingMemory = getNpcChatMemory(invited.save, 'npc_mira');
    expect(isNpcDating(datingMemory)).toBe(true);
    expect(datingMemory.sharedMoments).toEqual(expect.arrayContaining(['tea-date', 'special-date']));
    expect(datingMemory.recentMessages.at(-1)?.text).toContain('buổi hẹn hò đặc biệt đầu tiên');
    expect(canInviteNpcOnSpecialDate(datingMemory)).toBe(false);
    expect(getNpcRapportLabel(datingMemory.rapport, 'vi', true)).toBe('Đang hẹn hò');

    const cleared = clearNpcChatConversation(invited.save, 'npc_mira');
    expect(getNpcChatMemory(cleared, 'npc_mira').recentMessages).toHaveLength(0);
    expect(isNpcDating(getNpcChatMemory(cleared, 'npc_mira'))).toBe(true);

    const restored = parseNpcChatSave(serializeNpcChatSave(invited.save));
    expect(isNpcDating(getNpcChatMemory(restored, 'npc_mira'))).toBe(true);

    const repeated = inviteNpcOnSpecialDate(invited.save, 'npc_mira', 'vi');
    expect(repeated.changed).toBe(false);
    expect(repeated.save).toBe(invited.save);
    expect(repeated.rapport).toBe(16);
  });

  it('localizes accepted special-date invitations in all six supported languages', () => {
    const expected = {
      en: 'first special date',
      vi: 'buổi hẹn hò đặc biệt đầu tiên',
      ja: '初めての特別なデート',
      'zh-CN': '第一次特别约会',
      hi: 'पहली खास डेट',
      ko: '첫 특별한 데이트'
    } as const;
    for (const language of ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const memory = { ...createDefaultNpcChatMemory(), rapport: 14, sharedMoments: ['tea-date'] };
      const save = withNpcChatMemory(createDefaultNpcChatSave(), 'npc_mira', memory);
      const invitation = inviteNpcOnSpecialDate(save, 'npc_mira', language);
      expect(invitation.changed).toBe(true);
      expect(invitation.response).toContain(expected[language]);
      expect(isNpcDating(getNpcChatMemory(invitation.save, 'npc_mira'))).toBe(true);
    }
  });

  it('remembers the first special date in all six supported languages', () => {
    const expected = {
      en: 'first special date together',
      vi: 'buổi hẹn hò đặc biệt đầu tiên',
      ja: '初めての特別なデート',
      'zh-CN': '第一次特别约会',
      hi: 'पहली खास डेट',
      ko: '첫 특별한 데이트'
    } as const;
    for (const language of ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const memory = { ...createDefaultNpcChatMemory(), rapport: 16, sharedMoments: ['tea-date', 'special-date'] };
      const turn = buildNpcChatTurn(
        'npc_mira',
        'Do you remember our first special date?',
        memory,
        'little-meadow',
        undefined,
        language
      );
      expect(turn.intent).toBe('memory');
      expect(turn.reply).toContain(expected[language]);
    }
  });

  it('localizes the dating relationship label in all six supported languages', () => {
    const labels = {
      en: 'Dating',
      vi: 'Đang hẹn hò',
      ja: '交際中',
      'zh-CN': '恋爱中',
      hi: 'डेटिंग',
      ko: '연애 중'
    } as const;
    for (const language of Object.keys(labels) as (keyof typeof labels)[]) {
      expect(getNpcRapportLabel(20, language, true)).toBe(labels[language]);
    }
  });

  it('lets NPC greetings and farewells grow with rapport in all six supported languages', () => {
    const cases = [
      { language: 'en', greeting: 'Hello!', farewell: 'Goodbye!', goodFriend: 'saved a little time', closePal: 'looking forward' },
      { language: 'vi', greeting: 'Chào bạn!', farewell: 'Tạm biệt nhé!', goodFriend: 'để dành chút thời gian', closePal: 'mong đến ngày gặp lại' },
      { language: 'ja', greeting: 'こんにちは', farewell: 'さようなら', goodFriend: '時間を取っておいた', closePal: 'また会えるのを楽しみに' },
      { language: 'zh-CN', greeting: '你好', farewell: '再见', goodFriend: '留出了一点时间', closePal: '期待再次见到你' },
      { language: 'hi', greeting: 'नमस्ते', farewell: 'अलविदा', goodFriend: 'थोड़ा समय बचाकर', closePal: 'फिर मिलने का इंतज़ार' },
      { language: 'ko', greeting: '안녕', farewell: '잘 가', goodFriend: '시간을 남겨 뒀어', closePal: '다시 만날 날을 기다릴게' }
    ] as const;

    for (const item of cases) {
      const goodFriendMemory = { ...createDefaultNpcChatMemory(), messageCount: 2, rapport: 7 };
      const goodFriend = buildNpcChatTurn(
        'npc_mochi', item.greeting, goodFriendMemory, 'little-meadow', undefined, item.language
      );
      expect(goodFriend.language).toBe(item.language);
      expect(goodFriend.intent).toBe('greeting');
      expect(goodFriend.memory.rapport).toBe(8);
      expect(goodFriend.reply).toContain(item.goodFriend);

      const closePalMemory = { ...createDefaultNpcChatMemory(), messageCount: 2, rapport: 13 };
      const closePal = buildNpcChatTurn(
        'npc_mochi', item.farewell, closePalMemory, 'little-meadow', undefined, item.language
      );
      expect(closePal.language).toBe(item.language);
      expect(closePal.intent).toBe('farewell');
      expect(closePal.memory.rapport).toBe(14);
      expect(closePal.reply).toContain(item.closePal);
    }
  });

  it('recognizes common NPC chat intents in Japanese, Chinese, Hindi and Korean', () => {
    const cases = {
      ja: {
        identity: 'あなたは誰？',
        mood: '元気ですか？',
        likes: '何が好き？',
        story: '物語を聞かせて',
        memory: '私を覚えてる？',
        feelings: '寂しい',
        weather: '今日の天気は？',
        world: 'どこへ行こう？',
        joke: '冗談を言って',
        thanks: 'ありがとう',
        farewell: 'さようなら',
        followup: 'どうして？',
        correction: 'そうじゃなくて'
      },
      'zh-CN': {
        identity: '你是谁？',
        mood: '你好吗？',
        likes: '你喜欢什么？',
        story: '讲个故事',
        memory: '你还记得我吗？',
        feelings: '我很难过',
        weather: '今天天气怎么样？',
        world: '我们去哪探索？',
        joke: '讲个笑话',
        thanks: '谢谢',
        farewell: '再见',
        followup: '为什么？',
        correction: '我的意思是'
      },
      hi: {
        identity: 'तुम कौन हो?',
        mood: 'तुम कैसे हो?',
        likes: 'तुम्हें क्या पसंद है?',
        story: 'कहानी सुनाओ',
        memory: 'तुम्हें क्या याद है?',
        feelings: 'मैं उदास हूँ',
        weather: 'आज मौसम कैसा है?',
        world: 'कहाँ चलें?',
        joke: 'चुटकुला सुनाओ',
        thanks: 'धन्यवाद',
        farewell: 'अलविदा',
        followup: 'क्यों?',
        correction: 'मेरा मतलब'
      },
      ko: {
        identity: '너는 누구야?',
        mood: '어떻게 지내?',
        likes: '뭐 좋아해?',
        story: '이야기해 줘',
        memory: '나 기억해?',
        feelings: '나 외로워',
        weather: '오늘 날씨 어때?',
        world: '어디 갈까?',
        joke: '농담해 줘',
        thanks: '고마워',
        farewell: '잘 가',
        followup: '왜?',
        correction: '내 말은'
      }
    } as const;

    for (const [language, messages] of Object.entries(cases)) {
      for (const [intent, message] of Object.entries(messages)) {
        const turn = buildNpcChatTurn(
          'npc_mochi',
          message,
          createDefaultNpcChatMemory(),
          'little-meadow',
          undefined,
          language as 'ja' | 'zh-CN' | 'hi' | 'ko'
        );
        expect(turn.language, language + ': ' + message).toBe(language);
        expect(turn.intent, language + ': ' + message).toBe(intent);
        expect(turn.reply.trim().length).toBeGreaterThan(5);
      }
    }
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

  it('remembers shared hangouts and increases rapport once per activity type per town day', () => {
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
    const stroll = shareNpcHangout(stargazing.save, 'npc_mochi', 'stroll', 'vi');
    expect(stroll.rapport).toBe(6);
    expect(stroll.response).toContain('Mochi');
    const teaDate = shareNpcHangout(stroll.save, 'npc_mochi', 'tea-date', 'en');
    expect(teaDate.rapport).toBe(8);
    expect(teaDate.response).toContain('tea date');
    const dance = shareNpcHangout(teaDate.save, 'npc_mochi', 'dance', 'en');
    expect(dance.rapport).toBe(10);
    expect(dance.response).toContain('danced');
    const repeatedStroll = shareNpcHangout(dance.save, 'npc_mochi', 'stroll', 'en');
    expect(repeatedStroll.rapport).toBe(10);
    expect(repeatedStroll.repeated).toBe(true);
    const restored = parseNpcChatSave(serializeNpcChatSave(repeatedStroll.save));
    expect(getNpcChatMemory(restored, 'npc_mochi').sharedMoments).toEqual([
      'picnic', 'stargazing', 'tea-date', 'dance', 'stroll'
    ]);
    const recalled = buildNpcChatTurn(
      'npc_mochi',
      'Do you remember what we did together?',
      getNpcChatMemory(restored, 'npc_mochi')
    );
    expect(recalled.intent).toBe('memory');
    expect(recalled.reply).toContain('went for a relaxed walk together');
  });

  it('stores reciprocal ambient resident memories once per town day without raising player rapport', () => {
    const initial = createDefaultNpcChatSave();
    const exchange = recordNpcResidentExchange(
      initial,
      'npc_mira',
      'npc_pip',
      'I spotted a lantern beside the old bridge.',
      'I will bring a little map next time.',
      '2027-01-02'
    );
    expect(exchange.recorded).toBe(true);
    const mira = getNpcChatMemory(exchange.save, 'npc_mira');
    const pip = getNpcChatMemory(exchange.save, 'npc_pip');
    expect(mira.rapport).toBe(0);
    expect(pip.rapport).toBe(0);
    expect(mira.residentMemories).toEqual([{
      townDate:'2027-01-02',partnerId:'npc_pip',partnerName:'Pip',
      summary:'Pip: I will bring a little map next time. · Mira: I spotted a lantern beside the old bridge.'
    }]);
    expect(pip.residentMemories?.[0]?.partnerId).toBe('npc_mira');
    expect(pip.residentMemories?.[0]?.summary).toContain('Pip: I will bring a little map next time.');

    const recalled = buildNpcChatTurn(
      'npc_mira',
      'Do you remember who you talked to?',
      mira,
      'astrix-multiverse-lobby',
      undefined,
      'en',
      new Date('2027-01-02T05:00:00.000Z')
    );
    expect(recalled.intent).toBe('memory');
    expect(recalled.reply).toContain('Pip');
    expect(recalled.reply).toContain('lantern beside the old bridge');

    const repeated = recordNpcResidentExchange(
      exchange.save,
      'npc_mira',
      'npc_pip',
      'A different line must not replace a saved memory.',
      'Nor should this repeat.',
      '2027-01-02'
    );
    expect(repeated.recorded).toBe(false);
    expect(repeated.save).toEqual(exchange.save);

    const nextDay = recordNpcResidentExchange(
      repeated.save,
      'npc_mira',
      'npc_pip',
      'The lanterns are glowing again.',
      'I brought the map I promised.',
      '2027-01-03'
    );
    expect(nextDay.recorded).toBe(true);
    expect(getNpcChatMemory(nextDay.save,'npc_mira').residentMemories).toHaveLength(2);
    const restored = parseNpcChatSave(serializeNpcChatSave(nextDay.save));
    expect(getNpcChatMemory(restored,'npc_mira').residentMemories).toHaveLength(2);
    expect(getNpcChatMemory(restored,'npc_mira').rapport).toBe(0);
  });

  it('does not add ambient-memory fields to legacy NPC memories until a resident exchange is recorded', () => {
    const legacy = createDefaultNpcChatMemory();
    expect(Object.prototype.hasOwnProperty.call(legacy, 'residentMemories')).toBe(false);
    const parsed = parseNpcChatSave(JSON.stringify({
      schemaVersion: 1,
      conversations: { npc_mira: legacy }
    }));
    expect(Object.prototype.hasOwnProperty.call(getNpcChatMemory(parsed, 'npc_mira'), 'residentMemories')).toBe(false);
    const serialized = JSON.parse(serializeNpcChatSave(parsed)) as {
      conversations: Record<string, Record<string, unknown>>;
    };
    expect(Object.prototype.hasOwnProperty.call(serialized.conversations.npc_mira, 'residentMemories')).toBe(false);
  });

  it('rejects malformed ambient resident exchanges without mutating the original save', () => {
    const save = createDefaultNpcChatSave();
    expect(() => recordNpcResidentExchange(save,'npc_mira','npc_mira','Hello','Hi','2027-01-02')).toThrow(/two different/);
    expect(() => recordNpcResidentExchange(save,'npc_mira','unknown','Hello','Hi','2027-01-02')).toThrow(/two different/);
    expect(() => recordNpcResidentExchange(save,'npc_mira','npc_pip','Hello','Hi','invalid-date')).toThrow(/date/);
    expect(() => recordNpcResidentExchange(save,'npc_mira','npc_pip','','Hi','2027-01-02')).toThrow(/empty/);
    expect(save.conversations).toEqual({});
  });

  it('rejects invalid save documents, hangout kinds and languages before mutating memory', () => {
    const valid = createDefaultNpcChatSave();
    expect(() => shareNpcHangout({} as never, 'npc_mira', 'picnic')).toThrow(/save is invalid/);
    expect(() => shareNpcHangout(valid, 'npc_mira', 'unknown' as never)).toThrow(/kind is unsupported/);
    expect(() => shareNpcHangout(valid, 'npc_mira', 'picnic', 'xx' as never)).toThrow(/language is unsupported/);
    expect(valid.conversations).toEqual({});
  });

  it('shares one bounded group hangout across two to five NPC memories in all six languages', () => {
    const languages = ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const;
    for (const language of languages) {
      const initial = createDefaultNpcChatSave();
      const group = shareNpcGroupHangout(initial, ['npc_mira', 'npc_pip', 'npc_mochi', 'npc_pip'], 'picnic', language, '2027-01-02');
      expect(group.participants.map((item) => item.friendId)).toEqual(['npc_mira', 'npc_pip', 'npc_mochi']);
      expect(group.participants.every((item) => item.rapport === 2 && item.rapportGained === 2 && !item.repeated)).toBe(true);
      expect(group.summary.length).toBeGreaterThan(20);
      for (const participant of group.participants) {
        const memory = getNpcChatMemory(group.save, participant.friendId);
        expect(memory.dailyHangouts).toEqual({ townDate: '2027-01-02', kinds: ['picnic'] });
        expect(memory.sharedMoments).toContain('picnic');
        expect(memory.recentMessages).toHaveLength(2);
      }
      const repeated = shareNpcGroupHangout(group.save, ['npc_mira', 'npc_pip', 'npc_mochi'], 'picnic', language, '2027-01-02');
      expect(repeated.repeated).toBe(true);
      expect(repeated.participants.every((item) => item.rapportGained === 0 && item.repeated)).toBe(true);
      const nextDay = shareNpcGroupHangout(repeated.save, ['npc_mira', 'npc_pip', 'npc_mochi'], 'picnic', language, '2027-01-03');
      expect(nextDay.participants.every((item) => item.rapportGained === 2 && !item.repeated)).toBe(true);
      const restored = parseNpcChatSave(serializeNpcChatSave(nextDay.save));
      expect(restored.conversations).toHaveProperty('npc_mira');
      expect(restored.conversations).toHaveProperty('npc_pip');
      expect(restored.conversations).toHaveProperty('npc_mochi');
    }
  });

  it('rejects group hangouts with unknown IDs, invalid dates, or out-of-range party sizes', () => {
    const save = createDefaultNpcChatSave();
    expect(() => shareNpcGroupHangout(save, ['npc_mira'], 'picnic', 'en', '2027-01-02')).toThrow(/two to five/);
    expect(() => shareNpcGroupHangout(save, ['npc_mira', 'npc_mira'], 'picnic', 'en', '2027-01-02')).toThrow(/two to five/);
    expect(() => shareNpcGroupHangout(save, ['npc_mira', 'npc_pip', 'npc_mochi', 'npc_fern', 'npc_lumi', 'npc_socks'], 'picnic', 'en', '2027-01-02')).toThrow(/two to five/);
    expect(() => shareNpcGroupHangout(save, ['npc_mira', 'unknown'], 'picnic', 'en', '2027-01-02')).toThrow(/unknown NPC/);
    expect(() => shareNpcGroupHangout(save, ['npc_mira', 'npc_pip'], 'picnic', 'en', 'invalid-date')).toThrow(/canonical/);
    expect(save.conversations).toEqual({});
  });

  it('uses Nexus City UTC+7 for ambient resident dialogue across device time zones', () => {
    // 15:00 UTC is 22:00 in Nexus City; the device-local hour must not choose the line.
    const line = getNpcAmbientDialogue(
      'npc_lumi',
      'astrix-multiverse-lobby',
      new Date('2026-07-16T15:00:00.000Z'),
      'en'
    );
    expect(line.toLowerCase()).toContain('night');
  });

  it('changes ambient dialogue with the hour, season and weather of the personal world', () => {
    const summerNight = getNpcAmbientDialogue('npc_lumi', 'sky-garden', new Date(2026, 6, 14, 22, 0));
    const springMorning = getNpcAmbientDialogue('npc_fern', 'little-meadow', new Date(2026, 3, 14, 9, 0));
    expect(summerNight).toContain('Lumi');
    expect(summerNight.toLowerCase()).toContain('night');
    expect(springMorning).toContain('Fern');
    expect(springMorning.toLowerCase()).toContain('morning');
  });

  it('allows the same hangout to build rapport again on a later simulated town day', () => {
    const first = shareNpcHangout(createDefaultNpcChatSave(), 'npc_mira', 'picnic', 'en', '2026-12-29');
    const sameDay = shareNpcHangout(first.save, 'npc_mira', 'picnic', 'en', '2026-12-29');
    expect(sameDay.repeated).toBe(true);
    expect(sameDay.rapport).toBe(2);
    const nextDay = shareNpcHangout(sameDay.save, 'npc_mira', 'picnic', 'en', '2026-12-30');
    expect(nextDay.repeated).toBe(false);
    expect(nextDay.rapport).toBe(4);
    expect(getNpcChatMemory(nextDay.save, 'npc_mira').dailyHangouts).toEqual({
      townDate: '2026-12-30',
      kinds: ['picnic']
    });
  });

  it('localizes ambient NPC remarks and social reactions to Vietnamese', () => {
    const line = getNpcAmbientDialogue('npc_lumi', 'sky-garden', new Date(2026, 6, 14, 22, 0), 'vi');
    expect(line).toContain('Lumi:');
    expect(line).toContain('Đêm nay');
    expect(getNpcEmoteResponse('npc_mochi', 'heart', 'vi')).toContain('trái tim');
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

  it('clears only the visible transcript while preserving that NPC relationship and other friends’ memories', () => {
    const first = buildNpcChatTurn('npc_mira', 'I like gardens.');
    const second = buildNpcChatTurn('npc_fable', 'Tell me a story about stars.');
    let save = withNpcChatMemory(createDefaultNpcChatSave(), 'npc_mira', first.memory);
    save = withNpcChatMemory(save, 'npc_fable', second.memory);
    const hangout = shareNpcHangout(save, 'npc_mira', 'picnic', 'en');
    const before = getNpcChatMemory(hangout.save, 'npc_mira');
    const cleared = clearNpcChatConversation(hangout.save, 'npc_mira');
    const after = getNpcChatMemory(cleared, 'npc_mira');

    expect(after.recentMessages).toHaveLength(0);
    expect(after.lastIntent).toBeNull();
    expect(after.recentIntents).toEqual([]);
    expect(after.messageCount).toBe(before.messageCount);
    expect(after.rapport).toBe(before.rapport);
    expect(after.playerLikes).toEqual(before.playerLikes);
    expect(after.sharedMoments).toEqual(before.sharedMoments);
    expect(getNpcChatMemory(cleared, 'npc_fable').recentMessages.length).toBeGreaterThan(0);
    expect(() => clearNpcChatConversation(save, 'unknown')).toThrow();
  });

  it('moves the most recently used NPC conversation to the end of the retention order', () => {
    const first = buildNpcChatTurn('npc_mira', 'I like gardens.');
    const second = buildNpcChatTurn('npc_fable', 'Tell me a story about stars.');
    let save = withNpcChatMemory(createDefaultNpcChatSave(), 'npc_mira', first.memory);
    save = withNpcChatMemory(save, 'npc_fable', second.memory);
    save = withNpcChatMemory(save, 'npc_mira', first.memory);
    expect(Object.keys(save.conversations)).toEqual(['npc_fable', 'npc_mira']);
  });

  it('compacts the oldest transcripts instead of dropping residents when the global chat cap is reached', async () => {
    const { WORLD_CHARACTERS } = await import('./world-characters');
    let save = createDefaultNpcChatSave();
    for (const friend of WORLD_CHARACTERS) {
      const memory = {
        ...createDefaultNpcChatMemory(),
        messageCount: 12,
        rapport: 18,
        lastIntent: 'curiosity' as const,
        playerLikes: ['quiet gardens', 'stargazing'],
        sharedMoments: ['picnic', 'stargazing', 'stroll'],
        recentMessages: Array.from({ length: 12 }, (_, index) => ({
          role: index % 2 === 0 ? 'player' as const : 'npc' as const,
          text: (index % 2 === 0 ? 'p' : 'r').repeat(index % 2 === 0 ? 240 : 700)
        }))
      };
      save = withNpcChatMemory(save, friend.id, memory);
    }
    const serialized = serializeNpcChatSave(save);
    const restored = parseNpcChatSave(serialized);
    expect(serialized.length).toBeLessThanOrEqual(180 * 1024);
    expect(Object.keys(restored.conversations)).toHaveLength(WORLD_CHARACTERS.length);
    expect(Object.values(restored.conversations).every((memory) => memory.recentMessages.length >= 1)).toBe(true);
    expect(Object.values(restored.conversations).every((memory) =>
      memory.rapport === 18 &&
      memory.playerLikes.includes('quiet gardens') &&
      memory.sharedMoments.join(',') === 'picnic,stargazing,stroll'
    )).toBe(true);
    expect(getNpcChatMemory(restored, WORLD_CHARACTERS.at(-1)!.id).rapport).toBe(18);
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
  it('detects all six selected chat languages and respects the saved locale for Latin text', () => {
    expect(detectNpcChatLanguage('Hello, how are you?', 'ja')).toBe('ja');
    expect(detectNpcChatLanguage('Mình thích ngắm sao.', 'en')).toBe('vi');
    expect(detectNpcChatLanguage('こんにちは！', 'en')).toBe('ja');
    expect(detectNpcChatLanguage('你好！', 'en')).toBe('zh-CN');
    expect(detectNpcChatLanguage('नमस्ते!', 'en')).toBe('hi');
    expect(detectNpcChatLanguage('안녕!', 'en')).toBe('ko');
  });

  it('remembers player preferences written in all six supported languages', () => {
    const cases = [
      { language: 'en' as const, message: 'I like stargazing', expected: 'stargazing' },
      { language: 'vi' as const, message: 'Mình thích ngắm sao', expected: 'ngam sao' },
      { language: 'ja' as const, message: '私は猫が好きです', expected: '猫' },
      { language: 'zh-CN' as const, message: '我喜欢画画', expected: '画画' },
      { language: 'hi' as const, message: 'मुझे संगीत पसंद है', expected: 'संगीत' },
      { language: 'ko' as const, message: '나는 고양이를 좋아해', expected: '고양이' }
    ];
    for (const item of cases) {
      const turn = buildNpcChatTurn('npc_mira', item.message, createDefaultNpcChatMemory(), 'test-world', undefined, item.language);
      expect(turn.language).toBe(item.language);
      expect(turn.memory.playerLikes[0]).toBe(item.expected);
    }
  });

  it('can answer offline in Japanese, Simplified Chinese, Hindi and Korean', () => {
    const cases = [
      { language: 'ja' as const, message: 'こんにちは', expected: 'こんにちは' },
      { language: 'zh-CN' as const, message: '你好', expected: '你好' },
      { language: 'hi' as const, message: 'नमस्ते', expected: 'नमस्ते' },
      { language: 'ko' as const, message: '안녕', expected: '안녕' }
    ];
    for (const item of cases) {
      const turn = buildNpcChatTurn('npc_mira', item.message, createDefaultNpcChatMemory(), 'test-world', undefined, item.language);
      expect(turn.language).toBe(item.language);
      expect(turn.reply).toContain(item.expected);
    }
  });

  it('keeps each NPC initial dialogue and ambient line in the selected non-Latin locale', () => {
    const cases = [
      { language: 'ja' as const, expected: 'こんにちは' },
      { language: 'zh-CN' as const, expected: '你好' },
      { language: 'hi' as const, expected: 'नमस्ते' },
      { language: 'ko' as const, expected: '안녕' }
    ];
    for (const item of cases) {
      const dialogue = getNpcLocalizedDialogue('npc_mira', item.language);
      expect(dialogue.length).toBeGreaterThanOrEqual(3);
      expect(dialogue[0]).toContain(item.expected);
      expect(getNpcAmbientDialogue('npc_mira', 'locale-test', new Date('2026-12-22T08:00:00Z'), item.language)).toContain('Mira');
    }
  });

});
