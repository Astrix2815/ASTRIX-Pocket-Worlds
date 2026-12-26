import { describe, expect, it } from 'vitest';
import { WORLD_CHARACTERS } from './world-characters';
import {
  getFineVoxelCharacterCreatureTrait,
  getFineVoxelCharacterStyleIndices
} from './fine-voxel-character';

describe('Nexus native reference-guided pixel character designs', () => {
  it('keeps every reference-guided style profile within the shared authored shape tables', () => {
    const referenceIds = [
      'npc_mira','npc_pip','npc_mochi','npc_lumi','npc_fern',
      'npc_bram','npc_nori','npc_tofu','npc_kiko','npc_puddle',
      'npc_wisp','npc_sunny','npc_biscuit','npc_pebble','npc_berry',
      'npc_clover','npc_miso','npc_button','npc_sprout','npc_bubbles'
    ];
    expect(new Set(referenceIds).size).toBe(20);
    for (const id of referenceIds) {
      expect(WORLD_CHARACTERS.some(character => character.id === id)).toBe(true);
      const style = getFineVoxelCharacterStyleIndices(id);
      expect(style.hair).toBeGreaterThanOrEqual(0);
      expect(style.hair).toBeLessThan(16);
      expect(style.outfit).toBeGreaterThanOrEqual(0);
      expect(style.outfit).toBeLessThan(16);
      expect(style.accessory).toBeGreaterThanOrEqual(0);
      expect(style.accessory).toBeLessThan(16);
      expect(style.eye).toBeGreaterThanOrEqual(0);
      expect(style.eye).toBeLessThan(4);
      expect(style.head).toBeGreaterThanOrEqual(0);
      expect(style.head).toBeLessThan(8);
    }
  });

  it('uses explicit creature silhouettes for animal and spirit residents', () => {
    expect(getFineVoxelCharacterCreatureTrait('npc_kiko')).toBe('fox');
    expect(getFineVoxelCharacterCreatureTrait('npc_puddle')).toBe('frog');
    expect(getFineVoxelCharacterCreatureTrait('npc_wisp')).toBe('ghost');
    expect(getFineVoxelCharacterCreatureTrait('npc_biscuit')).toBe('puppy');
    expect(getFineVoxelCharacterCreatureTrait('npc_socks')).toBe('cat');
    expect(getFineVoxelCharacterCreatureTrait('npc_moonie')).toBe('rabbit');
    expect(getFineVoxelCharacterCreatureTrait('npc_peep')).toBe('chick');
    expect(getFineVoxelCharacterCreatureTrait('npc_acorn')).toBe('hedgehog');
    expect(getFineVoxelCharacterCreatureTrait('npc_moth')).toBe('moth');
    expect(getFineVoxelCharacterCreatureTrait('npc_bloop')).toBe('axolotl');
    expect(getFineVoxelCharacterCreatureTrait('npc_kumo')).toBe('tanuki');
    expect(getFineVoxelCharacterCreatureTrait('npc_zuzu')).toBe('wind-spirit');
    expect(getFineVoxelCharacterCreatureTrait('npc_mira')).toBeUndefined();
  });

  it('keeps deterministic, identity-specific native designs for the entire canonical roster', () => {
    for (const character of WORLD_CHARACTERS) {
      expect(getFineVoxelCharacterStyleIndices(character.id))
        .toEqual(getFineVoxelCharacterStyleIndices(character.id));
    }
    expect(new Set(WORLD_CHARACTERS.map(character =>
      JSON.stringify(getFineVoxelCharacterStyleIndices(character.id))
    )).size).toBeGreaterThan(20);
  });
});
