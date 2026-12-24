import { describe, expect, it } from 'vitest';
import { WORLD_CHARACTERS } from './world-characters';
import {
  NPC_CHARACTER_ART_FOOT_PIVOT,
  NPC_CHARACTER_ART_RIG_SIZE,
  NPC_CHARACTER_ART_SHEETS,
  getNpcCharacterArtCoverage,
  getNpcCharacterArtSheet,
  getNpcCharacterArtSources,
  getNpcCharacterArtTextureKey,
  getNpcCharacterArtRenderScale,
  npcCharacterArtFacesLeft
} from './npc-character-art';

describe('NPC character-sheet runtime art', () => {
  it('maps all twenty named review sheets to canonical roster IDs', () => {
    expect(NPC_CHARACTER_ART_SHEETS).toHaveLength(36);
    expect(new Set(NPC_CHARACTER_ART_SHEETS.map((sheet) => sheet.id)).size).toBe(36);
    for (const sheet of NPC_CHARACTER_ART_SHEETS) {
      expect(WORLD_CHARACTERS.some((character) => character.id === sheet.id)).toBe(true);
      expect(sheet.file).toMatch(/^npc_[a-z]+-(?:character-sheet\.jpg|production-sheet\.png)$/);
      expect(['standard', 'petite', 'tall']).toContain(sheet.bodyArchetype);
    }
  });

  it('only loads the fifteen unflagged review previews as in-game art', () => {
    const eligible = NPC_CHARACTER_ART_SHEETS.filter((sheet) => sheet.runtimePreviewEligible);
    const flagged = NPC_CHARACTER_ART_SHEETS.filter((sheet) => !sheet.runtimePreviewEligible);
    expect(eligible).toHaveLength(31);
    expect(flagged.map((sheet) => sheet.id).sort()).toEqual([
      'npc_berry', 'npc_bram', 'npc_puddle', 'npc_sprout', 'npc_wisp'
    ]);
    expect(new Set(eligible.map((sheet) => sheet.file)).size).toBe(31);
  });

  it('loads only the requested, mapped NPC files and exposes stable texture keys', () => {
    const requested = ['npc_mira', 'npc_pip', 'npc_berry', 'npc_unknown'];
    expect(getNpcCharacterArtSources(requested)).toEqual([
      {
        id: 'npc_mira',
        key: 'npc-art-source-npc_mira',
        file: '/images/npc-character-sprites/npc_mira-production.webp',
        bodyArchetype: 'standard',
        prebuiltRig: true
      },
      {
        id: 'npc_pip',
        key: 'npc-art-source-npc_pip',
        file: '/images/npc-character-sprites/npc_pip-production.webp',
        bodyArchetype: 'standard',
        prebuiltRig: true
      }
    ]);
    expect(getNpcCharacterArtTextureKey('npc_mira')).toBe('npc-art-npc_mira');
    expect(getNpcCharacterArtTextureKey('npc_comet')).toBe('npc-art-npc_comet');
    expect(getNpcCharacterArtTextureKey('npc_berry')).toBeUndefined();
    expect(getNpcCharacterArtSheet('npc_unknown')).toBeUndefined();
  });

  it('maps the sixteen additional production sheets to their canonical NPC identities', () => {
    const ids = ['npc_comet','npc_maple','npc_cocoa','npc_daisy','npc_socks','npc_marsh','npc_tinsel','npc_ginger','npc_peko','npc_soda','npc_lilac','npc_oreo','npc_moonie','npc_rusty','npc_poppy','npc_sprinkles'];
    for (const id of ids) {
      expect(getNpcCharacterArtSheet(id)?.prebuiltRig).toBe(true);
      expect(getNpcCharacterArtSources([id])).toHaveLength(1);
    }
  });

  it('keeps the shared 128×128 rig and foot pivot stable', () => {
    expect(NPC_CHARACTER_ART_RIG_SIZE).toBe(128);
    expect(NPC_CHARACTER_ART_FOOT_PIVOT).toEqual({ x: 64, y: 116 });
    expect(getNpcCharacterArtRenderScale()).toBeCloseTo(0.46, 5);
    expect(getNpcCharacterArtRenderScale(0.9)).toBeCloseTo(0.414, 5);
  });

  it('faces raster sprites consistently and reports unique art coverage', () => {
    expect(npcCharacterArtFacesLeft('left')).toBe(true);
    expect(npcCharacterArtFacesLeft('up-left')).toBe(true);
    expect(npcCharacterArtFacesLeft('down-left')).toBe(true);
    expect(npcCharacterArtFacesLeft('right')).toBe(false);
    expect(getNpcCharacterArtCoverage(['npc_mira','npc_mira','npc_pip'], 80)).toBe('2/80');
  });
});
