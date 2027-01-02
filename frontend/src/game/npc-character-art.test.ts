import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

import { WORLD_CHARACTERS } from './world-characters';
import { NEXUS_PLAYABLE_SOURCE_ART_IDS } from './fine-voxel-character';
import {
  NPC_CHARACTER_ART_FOOT_PIVOT,
  NPC_CHARACTER_ART_VISIBLE_BODY_TOP_Y,
  NPC_CHARACTER_ART_DISPLAY_SCALE,
  NEXUS_CITY_NPC_CHARACTER_ART_DISPLAY_SCALE,
  getNpcCharacterArtEmotionAnchorY,
  getNpcCharacterArtRigTopOffset,
  NPC_CHARACTER_ART_RIG_SIZE,
  NPC_CHARACTER_ART_FRAME_WIDTH,
  NPC_CHARACTER_ART_FRAME_COUNT,
  NPC_CHARACTER_ART_FRAME,
  NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE,
  NPC_CHARACTER_ART_EMOTION_ANCHOR_Y,
  NPC_CHARACTER_ART_EMOTION_FALLBACK_IDS,
  NPC_CHARACTER_ART_AUTHORED_FACE_FRAMES,
  type NpcCharacterEmotion,
  getNpcCharacterArtFrameIndex,
  getNpcCharacterArtMotionFrameIndex,
  getNpcCharacterArtMappingReview,
  NPC_CHARACTER_ART_MAPPING_REVIEW_IDS,
  NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS,
  NPC_CHARACTER_ART_RETIRED_LEGACY_IDS,
  getNpcCharacterEmotionFrameIndex,
  getNpcCharacterAuthoredEmotionFrameIndex,
  getNpcCharacterRoutineEmotion,
  getNpcCharacterRapportEmotion,
  NPC_CHARACTER_ART_SHEETS,
  getNpcCharacterArtCoverage,
  getNpcCharacterArtSheet,
  getNpcCharacterArtSources,
  getNpcCharacterArtTextureKey,
  getNpcCharacterArtRenderScale,
  npcCharacterArtFacesLeft
} from './npc-character-art';

const npcProductionManifest=JSON.parse(readFileSync(new URL('../../../images/npc-character-sheets/production-source-manifest.json',import.meta.url),'utf8')) as {
  sourceCount:number;nativeFallbackIds:string[];confirmedMappings:Array<{id:string;sourceFile:string;bodyArchetype:string;status:string;supplementalFrameFiles?:string[]}>;
  supplementalMagnificMappings:Array<{id:string;sourceFile:string}>;unmappedCount:number;unmappedSourceFiles:string[];
};
const npcSpriteBuildScript=readFileSync(new URL('../../scripts/build-npc-sprites.mjs',import.meta.url),'utf8');
const npcSpriteBuildMappings=[...npcSpriteBuildScript.matchAll(/\['(npc_[^']+)','([^']+)','(standard|petite|tall)'\]/g)].map(match=>({id:match[1]!,sourceFile:match[2]!,bodyArchetype:match[3]!}));
const legacySpriteSourceBlock=npcSpriteBuildScript.match(/const legacySources = \[([\s\S]*?)\n\];/)?.[1] ?? '';
const npcLegacySpriteBuildMappings=[...legacySpriteSourceBlock.matchAll(/\[\s*"(npc_[^"]+)"\s*,\s*"([^"]+)"\s*,\s*"(standard|petite|tall)"\s*\]/g)].map(match=>({id:match[1]!,sourceFile:match[2]!,bodyArchetype:match[3]!}));

describe('NPC character-sheet runtime art', () => {
  it('maps all eighty canonical NPC sheets to canonical roster IDs', () => {
    expect(NPC_CHARACTER_ART_SHEETS).toHaveLength(80);
    expect(new Set(NPC_CHARACTER_ART_SHEETS.map((sheet) => sheet.id)).size).toBe(80);
    for (const sheet of NPC_CHARACTER_ART_SHEETS) {
      expect(WORLD_CHARACTERS.some((character) => character.id === sheet.id)).toBe(true);
      if(NPC_CHARACTER_ART_RETIRED_LEGACY_IDS.includes(sheet.id)){
        expect(sheet.file).toBeUndefined();
      }else{
        expect(typeof sheet.file).toBe('string');
        expect(sheet.file!.endsWith('.jpg') || sheet.file!.endsWith('.webp')).toBe(true);
      }
      expect(['standard', 'petite', 'tall']).toContain(sheet.bodyArchetype);
    }
  });

  it('keeps the 80-resident source manifest, build script and unresolved identity audit in sync',()=>{
    const primary=npcProductionManifest.confirmedMappings;
    const supplemental=npcProductionManifest.supplementalMagnificMappings;
    expect(npcProductionManifest.sourceCount).toBe(64);
    expect(primary).toHaveLength(64);
    expect(new Set(primary.map(item=>item.id)).size).toBe(64);
    expect(new Set(primary.map(item=>item.sourceFile)).size).toBe(64);
    expect(supplemental).toHaveLength(0);
    expect(new Set(primary.map(item=>item.id)).size).toBe(64);
    expect(npcProductionManifest.nativeFallbackIds).toEqual(NPC_CHARACTER_ART_RETIRED_LEGACY_IDS);
    expect(npcProductionManifest.nativeFallbackIds).toHaveLength(16);
    expect(new Set([...primary.map(item=>item.id),...npcProductionManifest.nativeFallbackIds]).size).toBe(80);
    expect(npcProductionManifest.unmappedCount).toBe(16);
    expect(npcProductionManifest.unmappedSourceFiles).toHaveLength(16);
    expect(npcSpriteBuildScript).toContain(".resize(drawWidth,drawHeight,{fit:'fill',kernel:'nearest'})");
    expect(npcSpriteBuildScript).toContain(".resize(78,76,{fit:'inside',kernel:'nearest'");
    expect(npcSpriteBuildScript).toContain("const RETAINED_CHARACTER_SHEET_SUPPLEMENT_IDS=Object.freeze(");
    for(const id of NPC_CHARACTER_ART_RETIRED_LEGACY_IDS){
      expect(npcSpriteBuildScript,id+' must not be rebuilt from the retired source sheet').not.toContain('npc-magnific-sheets/'+id+'.jpg');
    }
    expect(npcSpriteBuildScript).toContain("file:'npc-character-sheets/'+id+'-character-sheet.jpg'");
    expect(npcSpriteBuildScript).toContain("expressionPanels:[0,1,2,3]");
    expect(npcSpriteBuildScript).toContain("actionPanels:[5,6,7]");
    expect(npcSpriteBuildScript).toContain("file:'npc-magnific-sheets/npc_aster-expanded.jpg',\n      // This board has seven expression and seven action panels beneath the\n      // five-view turnaround; an eighth column split the edge panels in half.\n      columns:7");
    expect(npcSpriteBuildScript).toContain("file:'npc-magnific-sheets/npc_postmark-agent-supplement.jpg'");
    expect(npcSpriteBuildScript).toContain("actionPanels:[0,1,2,3,4,5]");
    expect(new Set([...primary.map(item=>item.sourceFile),...npcProductionManifest.unmappedSourceFiles]).size).toBe(80);
    expect(npcSpriteBuildMappings).toHaveLength(62);
    expect(npcLegacySpriteBuildMappings).toHaveLength(2);
    expect(new Set([...npcSpriteBuildMappings,...npcLegacySpriteBuildMappings].map(item=>item.id)).size).toBe(64);
    for(const source of npcSpriteBuildMappings){
      const mapping=primary.find(item=>item.id===source.id);
      expect(mapping?.sourceFile).toBe(source.sourceFile);
      expect(mapping?.bodyArchetype).toBe(source.bodyArchetype);
    }
    for(const source of npcLegacySpriteBuildMappings){
      const mapping=primary.find(item=>item.id===source.id);
      expect(mapping?.sourceFile).toBe(source.sourceFile);
    }
    expect(primary.filter(item=>item.status==='visual-qa-reviewed-runtime-map')).toHaveLength(49);
    expect(primary.filter(item=>item.status==='provisional-runtime-blocked').map(item=>item.id).sort()).toEqual(['npc_orbit']);
  });
  it('loads role-aligned replacement sheets and excludes the remaining provisional mapping', () => {
    const eligible = NPC_CHARACTER_ART_SHEETS.filter((sheet) => sheet.runtimePreviewEligible);
    const flagged = NPC_CHARACTER_ART_SHEETS.filter((sheet) => !sheet.runtimePreviewEligible);
    expect(eligible).toHaveLength(61);
    expect(flagged.map((sheet)=>sheet.id).sort()).toEqual([...NPC_CHARACTER_ART_RETIRED_LEGACY_IDS,'npc_aster','npc_orbit','npc_postmark'].sort());
    expect(NPC_CHARACTER_ART_RETIRED_LEGACY_IDS).toHaveLength(16);
    for(const sheet of flagged){
      expect(sheet.reviewNote).toBeTruthy();
      expect(getNpcCharacterArtSheet(sheet.id)).toBeUndefined();
      expect(getNpcCharacterArtTextureKey(sheet.id)).toBeUndefined();
      expect(getNpcCharacterArtSources([sheet.id])).toHaveLength(0);
    }
    expect(new Set(eligible.map((sheet) => sheet.file)).size).toBe(eligible.length);
  });

  it('restricts Nexus City source-rig loading to the 24 retained prebuilt identities',()=>{
    expect(NEXUS_PLAYABLE_SOURCE_ART_IDS).toHaveLength(24);
    for(const id of NEXUS_PLAYABLE_SOURCE_ART_IDS){
      const sheet=getNpcCharacterArtSheet(id);
      expect(sheet?.id).toBe(id);
      expect(sheet?.prebuiltRig).toBe(true);
      expect(sheet?.runtimePreviewEligible).toBe(true);
      expect(sheet?.reviewNote,id+' must not carry an unresolved identity/art-review note').toBeUndefined();
      expect(getNpcCharacterArtSources([id])).toEqual([expect.objectContaining({
        id,
        file:'/images/npc-character-sprites/'+id+'-production.webp',
        prebuiltRig:true
      })]);
    }
  });

  it('loads only the requested, retained NPC files and rejects a retired legacy sheet', () => {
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

  it('maps the forty-four additional production identities, including eight dedicated named sheets, to canonical NPCs', () => {
    const ids = ["npc_kiwi","npc_snowdrop","npc_taffy","npc_rocket","npc_mint","npc_doodle","npc_pancake","npc_ripple","npc_fable","npc_coral","npc_waffle","npc_finch","npc_ember","npc_mallow","npc_sushi","npc_tulip","npc_zuzu","npc_bean","npc_captain","npc_locket","npc_fizz","npc_sable","npc_momo","npc_peep","npc_acorn","npc_moth","npc_bloop","npc_kumo","npc_aster","npc_velvet","npc_saffron","npc_quill","npc_iris","npc_orbit","npc_marina","npc_thistle","npc_cinder","npc_postmark","npc_echo","npc_fennel","npc_sol","npc_mistral","npc_peri","npc_emberly"];
    for (const id of ids) {
      if(NPC_CHARACTER_ART_MAPPING_REVIEW_IDS.includes(id) || NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS.includes(id)){
        expect(getNpcCharacterArtSheet(id)).toBeUndefined();
        expect(getNpcCharacterArtSources([id])).toHaveLength(0);
      }else{
        expect(getNpcCharacterArtSheet(id)?.prebuiltRig).toBe(true);
        expect(getNpcCharacterArtSources([id])).toHaveLength(1);
      }
    }
  });

  it('keeps all sixteen retired legacy sheets out of every runtime art loader', () => {
    const ids = ['npc_fern','npc_bram','npc_nori','npc_tofu','npc_kiko','npc_puddle','npc_wisp','npc_sunny','npc_biscuit','npc_pebble','npc_berry','npc_clover','npc_miso','npc_button','npc_sprout','npc_bubbles'];
    expect(NPC_CHARACTER_ART_RETIRED_LEGACY_IDS).toEqual(ids);
    for (const id of ids) {
      const sheet = NPC_CHARACTER_ART_SHEETS.find((item) => item.id === id);
      expect(sheet?.runtimePreviewEligible).toBe(false);
      expect(sheet?.reviewNote).toContain('retired from runtime');
      expect(getNpcCharacterArtSheet(id)).toBeUndefined();
      expect(getNpcCharacterArtTextureKey(id)).toBeUndefined();
      expect(getNpcCharacterArtSources([id])).toHaveLength(0);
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

  it('keeps the full-colour 128×128 character rig and all 26 authored frames', () => {
    expect(NPC_CHARACTER_ART_FRAME_WIDTH).toBe(128);
    expect(NPC_CHARACTER_ART_RIG_SIZE).toBe(128);
    expect(NPC_CHARACTER_ART_FRAME_COUNT).toBe(26);
    expect(NPC_CHARACTER_ART_FOOT_PIVOT).toEqual({ x: 64, y: 116 });
    expect(getNpcCharacterArtRenderScale()).toBeCloseTo(0.78, 5);
    expect(getNpcCharacterArtRenderScale(0.9)).toBeCloseTo(0.702, 5);
    expect(NPC_CHARACTER_ART_FRAME.showcase).toBe(0);
    expect(NPC_CHARACTER_ART_FRAME.front).toBe(1);
    expect(NPC_CHARACTER_ART_FRAME.back).toBe(5);
    expect(NPC_CHARACTER_ART_FRAME.detailsStart).toBe(22);
  });

  it('aligns cropped source art to the common foot pivot',()=>{
    expect(getNpcCharacterArtRigTopOffset(28)).toBe(88);
    expect(getNpcCharacterArtRigTopOffset(30)).toBe(86);
    expect(getNpcCharacterArtRigTopOffset(0)).toBe(NPC_CHARACTER_ART_FOOT_PIVOT.y);
  });

  it('keeps non-city source sheets on their compact shared scale',()=>{
    expect(NPC_CHARACTER_ART_DISPLAY_SCALE).toBeCloseTo(0.78,5);
    expect(NEXUS_CITY_NPC_CHARACTER_ART_DISPLAY_SCALE *
      (NPC_CHARACTER_ART_FOOT_PIVOT.y - NPC_CHARACTER_ART_VISIBLE_BODY_TOP_Y)).toBeCloseTo(110,8);
    expect(getNpcCharacterArtEmotionAnchorY(NEXUS_CITY_NPC_CHARACTER_ART_DISPLAY_SCALE)).toBeCloseTo(-125.098,3);
    expect(getNpcCharacterArtRenderScale()).toBeCloseTo(0.78,5);
    expect(NPC_CHARACTER_ART_FOOT_PIVOT.y).toBe(116);
    expect(getNpcCharacterArtEmotionAnchorY()).toBeCloseTo(-90.48,2);
  });

  it('maps all eight authored emotions to their exact atlas frames', () => {
    expect(getNpcCharacterEmotionFrameIndex('neutral')).toBe(6);
    expect(getNpcCharacterEmotionFrameIndex('happy')).toBe(7);
    expect(getNpcCharacterEmotionFrameIndex('excited')).toBe(8);
    expect(getNpcCharacterEmotionFrameIndex('sad')).toBe(9);
    expect(getNpcCharacterEmotionFrameIndex('surprised')).toBe(10);
    expect(getNpcCharacterEmotionFrameIndex('angry')).toBe(11);
    expect(getNpcCharacterEmotionFrameIndex('curious')).toBe(12);
    expect(getNpcCharacterEmotionFrameIndex('sleepy')).toBe(13);
  });

  it('uses an independent head pivot and only maps verified source faces to matching moods', () => {
    expect(NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE).toBeCloseTo(0.42,5);
    expect(NPC_CHARACTER_ART_EMOTION_ANCHOR_Y).toBeCloseTo(-90.48,2);
    expect(NPC_CHARACTER_ART_EMOTION_FALLBACK_IDS).toHaveLength(11);
    expect(new Set(NPC_CHARACTER_ART_EMOTION_FALLBACK_IDS).size).toBe(11);
    expect(Object.keys(NPC_CHARACTER_ART_AUTHORED_FACE_FRAMES)).toHaveLength(3);
    const expectedFaces:Record<string,Partial<Record<NpcCharacterEmotion,number>>> = {
      npc_mira:{happy:6,excited:7},
      npc_pip:{happy:6,curious:7,surprised:8,sad:9,sleepy:11},
      npc_mochi:{happy:6,excited:7},
    };
    for(const [id,frames] of Object.entries(expectedFaces)){
      for(const emotion of ['neutral','happy','excited','sad','surprised','angry','curious','sleepy'] as const){
        expect(getNpcCharacterAuthoredEmotionFrameIndex(id,emotion)).toBe(frames[emotion]);
      }
    }
    for(const id of NPC_CHARACTER_ART_EMOTION_FALLBACK_IDS){
      for(const emotion of ['neutral','happy','excited','sad','surprised','angry','curious','sleepy'] as const){
        expect(getNpcCharacterAuthoredEmotionFrameIndex(id,emotion)).toBeUndefined();
      }
    }
    // No frame is treated as an authored expression merely because the
    // generated 26-frame atlas contains pixels there. Only three identities have
    // explicitly reviewed face/mood mappings; all other residents use native
    // pixel-rendered facial expressions or an emotion bubble.
    const unreviewed=NPC_CHARACTER_ART_SHEETS.filter(sheet=>
      !Object.hasOwn(NPC_CHARACTER_ART_AUTHORED_FACE_FRAMES,sheet.id)
    );
    expect(unreviewed).toHaveLength(77);
    for(const sheet of unreviewed){
      for(const emotion of ['neutral','happy','excited','sad','surprised','angry','curious','sleepy'] as const){
        expect(getNpcCharacterAuthoredEmotionFrameIndex(sheet.id,emotion)).toBeUndefined();
      }
    }
  });

  it('maps saved rapport to warmer resident reactions without overriding a new acquaintance', () => {
    expect(getNpcCharacterRapportEmotion(0)).toBeNull();
    expect(getNpcCharacterRapportEmotion(3)).toBeNull();
    expect(getNpcCharacterRapportEmotion(4)).toBe('curious');
    expect(getNpcCharacterRapportEmotion(7)).toBe('curious');
    expect(getNpcCharacterRapportEmotion(8)).toBe('happy');
    expect(getNpcCharacterRapportEmotion(13)).toBe('happy');
    expect(getNpcCharacterRapportEmotion(14)).toBe('excited');
    expect(getNpcCharacterRapportEmotion(Number.NaN)).toBeNull();
  });

  it('maps scheduled activities to stable resident moods', () => {
    expect(getNpcCharacterRoutineEmotion('sleep_inside')).toBe('sleepy');
    expect(getNpcCharacterRoutineEmotion('stargaze')).toBe('curious');
    expect(getNpcCharacterRoutineEmotion('use_telescope')).toBe('curious');
    expect(getNpcCharacterRoutineEmotion('read_or_write')).toBe('curious');
    expect(getNpcCharacterRoutineEmotion('craft_or_repair')).toBe('curious');
    expect(getNpcCharacterRoutineEmotion('eat_and_chat')).toBe('happy');
    expect(getNpcCharacterRoutineEmotion('water_plants')).toBe('happy');
    expect(getNpcCharacterRoutineEmotion('tend_garden')).toBe('happy');
    expect(getNpcCharacterRoutineEmotion('prepare_or_serve')).toBe('happy');
    expect(getNpcCharacterRoutineEmotion('help_neighbors')).toBe('happy');
    expect(getNpcCharacterRoutineEmotion('unknown_routine')).toBe('neutral');
  });

  it('flags visual source-to-roster mismatches without changing stable NPC identifiers', () => {
    expect(NPC_CHARACTER_ART_MAPPING_REVIEW_IDS).toEqual(['npc_orbit']);
    expect(NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS).toEqual(['npc_aster','npc_postmark']);
    for(const id of ['npc_aster','npc_postmark']){
      const mapping=npcProductionManifest.confirmedMappings.find(item=>item.id===id);
      expect(mapping?.supplementalFrameFiles).toHaveLength(2);
      for(const file of mapping!.supplementalFrameFiles!){
        const bytes=readFileSync(new URL('../../../images/'+file,import.meta.url));
        expect(bytes.byteLength).toBeGreaterThan(10000);
      }
    }
    for(const id of NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS){
      const sheet=NPC_CHARACTER_ART_SHEETS.find((item)=>item.id===id);
      expect(sheet?.runtimePreviewEligible).toBe(false);
      expect(sheet?.reviewNote).toContain('authored');
    }
    for(const id of NPC_CHARACTER_ART_MAPPING_REVIEW_IDS){
      const mapping=NPC_CHARACTER_ART_SHEETS.find((sheet)=>sheet.id===id);
      expect(mapping?.id).toBe(id);
      expect(mapping?.runtimePreviewEligible).toBe(false);
      expect(getNpcCharacterArtSheet(id)).toBeUndefined();
      expect(getNpcCharacterArtMappingReview(id)).toContain('owner confirmation');
    }
    expect(getNpcCharacterArtSheet('npc_quill')?.reviewNote).toBeUndefined();
    expect(getNpcCharacterArtSheet('npc_iris')?.reviewNote).toBeUndefined();
  });

  it('alternates authored walking and running poses into a stable gait',()=>{
    expect(getNpcCharacterArtMotionFrameIndex('down','walk',0)).toBe(15);
    expect(getNpcCharacterArtMotionFrameIndex('down','walk',1)).toBe(16);
    expect(getNpcCharacterArtMotionFrameIndex('down','walk',2)).toBe(15);
    expect(getNpcCharacterArtMotionFrameIndex('left','walk',3)).toBe(16);
    expect(getNpcCharacterArtMotionFrameIndex('down','run',0)).toBe(16);
  });

  it('maps authored direction views and action poses instead of mirroring a flat stand sprite', () => {
    expect(getNpcCharacterArtFrameIndex('down')).toBe(1);
    expect(getNpcCharacterArtFrameIndex('up')).toBe(5);
    expect(getNpcCharacterArtFrameIndex('left')).toBe(3);
    expect(getNpcCharacterArtFrameIndex('right')).toBe(4);
    expect(getNpcCharacterArtFrameIndex('down-left')).toBe(2);
    expect(getNpcCharacterArtFrameIndex('down', 'walk')).toBe(15);
    expect(getNpcCharacterArtFrameIndex('down', 'run')).toBe(16);
    expect(getNpcCharacterArtFrameIndex('down', 'wave')).toBe(17);
    expect(getNpcCharacterArtFrameIndex('down', 'sit')).toBe(18);
    expect(getNpcCharacterArtFrameIndex('down', 'work_craft')).toBe(19);
    expect(getNpcCharacterArtFrameIndex('down', 'chat_npc')).toBe(20);
    expect(getNpcCharacterArtFrameIndex('down', 'emote')).toBe(21);
    expect(getNpcCharacterArtFrameIndex('right', 'blink')).toBe(4);
    expect(getNpcCharacterArtFrameIndex('down', true, 3)).toBe(15);
    expect(npcCharacterArtFacesLeft('left')).toBe(false);
    expect(npcCharacterArtFacesLeft('down-left')).toBe(false);
  });

  it('reports unique artwork coverage without duplicating NPC identities', () => {
    expect(getNpcCharacterArtCoverage(['npc_mira','npc_mira','npc_pip'], 80)).toBe('2/80');
  });
});
