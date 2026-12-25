import { describe, expect, it } from 'vitest';
import { WORLD_CHARACTERS } from './world-characters';
import {
  NPC_CHARACTER_ART_FOOT_PIVOT,
  NPC_CHARACTER_ART_RIG_SIZE,
  NPC_CHARACTER_ART_FRAME_WIDTH,
  NPC_CHARACTER_ART_FRAME_COUNT,
  getNpcCharacterArtFrameIndex,
  NPC_CHARACTER_ART_SHEETS,
  getNpcCharacterArtCoverage,
  getNpcCharacterArtSheet,
  getNpcCharacterArtSources,
  getNpcCharacterArtTextureKey,
  getNpcCharacterArtRenderScale,
  npcCharacterArtFacesLeft
} from './npc-character-art';

describe('NPC character-sheet runtime art', () => {
  it('maps all eighty canonical NPC sheets to canonical roster IDs', () => {
    expect(NPC_CHARACTER_ART_SHEETS).toHaveLength(80);
    expect(new Set(NPC_CHARACTER_ART_SHEETS.map((sheet) => sheet.id)).size).toBe(80);
    for (const sheet of NPC_CHARACTER_ART_SHEETS) {
      expect(WORLD_CHARACTERS.some((character) => character.id === sheet.id)).toBe(true);
      expect(sheet.file.endsWith('.jpg') || sheet.file.endsWith('.webp')).toBe(true);
      expect(['standard', 'petite', 'tall']).toContain(sheet.bodyArchetype);
    }
  });

  it('loads all eighty eligible production art sources', () => {
    const eligible = NPC_CHARACTER_ART_SHEETS.filter((sheet) => sheet.runtimePreviewEligible);
    const flagged = NPC_CHARACTER_ART_SHEETS.filter((sheet) => !sheet.runtimePreviewEligible);
    expect(eligible).toHaveLength(80);
    expect(flagged).toHaveLength(0);
    expect(new Set(eligible.map((sheet) => sheet.file)).size).toBe(80);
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
      },
      {
        id: 'npc_berry',
        key: 'npc-art-source-npc_berry',
        file: '/images/npc-character-sprites/npc_berry-production.webp',
        bodyArchetype: 'standard',
        prebuiltRig: true
      }
    ]);
    expect(getNpcCharacterArtTextureKey('npc_mira')).toBe('npc-art-npc_mira');
    expect(getNpcCharacterArtTextureKey('npc_comet')).toBe('npc-art-npc_comet');
    expect(getNpcCharacterArtTextureKey('npc_berry')).toBe('npc-art-npc_berry');
    expect(getNpcCharacterArtSheet('npc_unknown')).toBeUndefined();
  });

  it('maps the forty-four additional production identities, including eight dedicated named sheets, to canonical NPCs', () => {
    const ids = ["npc_kiwi","npc_snowdrop","npc_taffy","npc_rocket","npc_mint","npc_doodle","npc_pancake","npc_ripple","npc_fable","npc_coral","npc_waffle","npc_finch","npc_ember","npc_mallow","npc_sushi","npc_tulip","npc_zuzu","npc_bean","npc_captain","npc_locket","npc_fizz","npc_sable","npc_momo","npc_peep","npc_acorn","npc_moth","npc_bloop","npc_kumo","npc_aster","npc_velvet","npc_saffron","npc_quill","npc_iris","npc_orbit","npc_marina","npc_thistle","npc_cinder","npc_postmark","npc_echo","npc_fennel","npc_sol","npc_mistral","npc_peri","npc_emberly"];
    for (const id of ids) {
      expect(getNpcCharacterArtSheet(id)?.prebuiltRig).toBe(true);
      expect(getNpcCharacterArtSources([id])).toHaveLength(1);
    }
  });

  it('compiles all sixteen legacy review sheets into the same clean runtime sprite rig', () => {
    const ids = ['npc_fern','npc_bram','npc_nori','npc_tofu','npc_kiko','npc_puddle','npc_wisp','npc_sunny','npc_biscuit','npc_pebble','npc_berry','npc_clover','npc_miso','npc_button','npc_sprout','npc_bubbles'];
    for (const id of ids) {
      const sheet = getNpcCharacterArtSheet(id);
      expect(sheet?.prebuiltRig).toBe(true);
      expect(sheet?.file).toBe(id.replace('npc_', 'npc_') + '-production.webp');
      expect(getNpcCharacterArtSources([id])[0]?.file).toBe('/images/npc-character-sprites/' + id + '-production.webp');
    }
  });

  it('keeps the eight newly supplied named character sheets on their exact existing NPC IDs', () => {
    const ids = ['npc_marsh','npc_tinsel','npc_ginger','npc_peko','npc_sol','npc_mistral','npc_peri','npc_emberly'];
    for (const id of ids) {
      const sheet = getNpcCharacterArtSheet(id);
      expect(sheet?.prebuiltRig).toBe(true);
      expect(sheet?.file).toBe(id + '-production.webp');
      expect(getNpcCharacterArtSources([id])).toHaveLength(1);
    }
  });

  it('uses 16×32 source frames, four directional idle poses and four-step walk loops', () => {
    expect(NPC_CHARACTER_ART_FRAME_WIDTH).toBe(16);
    expect(NPC_CHARACTER_ART_RIG_SIZE).toBe(32);
    expect(NPC_CHARACTER_ART_FRAME_COUNT).toBe(20);
    expect(NPC_CHARACTER_ART_FOOT_PIVOT).toEqual({ x: 8, y: 31 });
    expect(getNpcCharacterArtRenderScale()).toBeCloseTo(2, 5);
    expect(getNpcCharacterArtRenderScale(0.9)).toBeCloseTo(1.8, 5);
  });

  it('maps cardinal and diagonal facings to stable direction and walking frames', () => {
    expect(getNpcCharacterArtFrameIndex('down')).toBe(0);
    expect(getNpcCharacterArtFrameIndex('up')).toBe(1);
    expect(getNpcCharacterArtFrameIndex('left')).toBe(2);
    expect(getNpcCharacterArtFrameIndex('right')).toBe(3);
    expect(getNpcCharacterArtFrameIndex('up-left', true, 1)).toBe(8);
    expect(getNpcCharacterArtFrameIndex('down-right', true, 2)).toBe(5);
    expect(getNpcCharacterArtFrameIndex('left', true, 4)).toBe(15);
    expect(npcCharacterArtFacesLeft('left')).toBe(false);
    expect(npcCharacterArtFacesLeft('down-left')).toBe(true);
  });

  it('faces raster sprites consistently and reports unique art coverage', () => {
    expect(npcCharacterArtFacesLeft('left')).toBe(false);
    expect(npcCharacterArtFacesLeft('up-left')).toBe(true);
    expect(npcCharacterArtFacesLeft('down-left')).toBe(true);
    expect(npcCharacterArtFacesLeft('right')).toBe(false);
    expect(getNpcCharacterArtCoverage(['npc_mira','npc_mira','npc_pip'], 80)).toBe('2/80');
  });
});
