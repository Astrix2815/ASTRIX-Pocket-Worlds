import { describe, expect, it } from 'vitest';
import { getWorldCharacterDialogue, WORLD_CHARACTERS } from './world-characters';

describe('world character conversations', () => {
  it('gives every friend a personal greeting and more than one follow-up', () => {
    expect(WORLD_CHARACTERS).toHaveLength(64);
    for (const friend of WORLD_CHARACTERS) {
      const lines = getWorldCharacterDialogue(friend.id);
      expect(lines.length).toBeGreaterThanOrEqual(3);
      expect(new Set(lines).size).toBe(lines.length);
    }
  });

  it('gives the travelling librarian an extended conversation beyond the story menu', () => {
    const lines = getWorldCharacterDialogue('npc_fable');
    expect(lines.length).toBeGreaterThanOrEqual(10);
    expect(lines.join(' ')).toContain('There are no unimportant characters');
    expect(lines.join(' ')).toContain('favorite character');
  });

  it('gives specialist storytellers extra personal conversation topics', () => {
    for (const id of ['npc_lumi', 'npc_wisp', 'npc_maple', 'npc_ember', 'npc_locket', 'npc_tofu', 'npc_bubbles']) {
      expect(getWorldCharacterDialogue(id).length).toBeGreaterThanOrEqual(7);
    }
  });
});
