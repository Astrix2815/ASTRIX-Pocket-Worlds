import { describe, expect, it } from 'vitest';
import { getSavedPlayerPosition, withPlayerPosition } from '../core/player-profile';
import { createDefaultNpcChatMemory, withNpcChatMemory } from '../game/npc-chat';
import { createMultiverseLobbyWorld } from '../game/multiverse-lobby';
import { createDefaultPlayerSave, parsePlayerSave, serializePlayerSave } from './player-save';

describe('Nexus City saved progress across city rebuilds', () => {
  it('preserves city coordinates and resident relationships through supported save versions', () => {
    const save = createDefaultPlayerSave(new Date('2026-12-31T12:00:00Z'));
    save.profile = withPlayerPosition(save.profile, 'astrix-multiverse-lobby', { x: 65, y: 65 });
    save.profile = withPlayerPosition(save.profile, 'another-world', { x: 4, y: 7 });
    save.npcChat = withNpcChatMemory(save.npcChat, 'npc_mira', {
      ...createDefaultNpcChatMemory(), messageCount: 3, rapport: 12
    });
    save.friendAdventure.friendship.npc_mira = 12;
    const current = JSON.parse(serializePlayerSave(save)) as Record<string, unknown>;
    for (const version of [2, 3, 4, 5, 6, 7, 8]) {
      const legacy: Record<string, unknown> = { ...current, schemaVersion: version };
      for (const [introduced, fields] of [
        [3, ['inventory']], [4, ['estate']], [5, ['farm']], [6, ['worldClock']],
        [7, ['playerCharacters', 'activePlayerCharacterId']], [8, ['worldSystems']]
      ] as const) {
        if (version < introduced) for (const field of fields) delete legacy[field];
      }
      const restored = parsePlayerSave(JSON.stringify(legacy));
      expect(restored.schemaVersion).toBe(8);
      expect(restored.profile.worldPositions).toEqual(save.profile.worldPositions);
      expect(getSavedPlayerPosition(restored.profile, createMultiverseLobbyWorld())).toEqual({ x: 65, y: 65 });
      expect(restored.npcChat.conversations.npc_mira?.rapport).toBe(12);
      expect(restored.friendAdventure.friendship.npc_mira).toBe(12);
      expect(parsePlayerSave(serializePlayerSave(restored))).toEqual(restored);
    }
  });
});
