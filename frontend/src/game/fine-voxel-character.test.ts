import { describe, expect, it } from 'vitest';
import { getWorldCharacter, WORLD_CHARACTERS } from './world-characters';
import {
  drawFineVoxelCharacter,
  getFineVoxelCharacterCreatureTrait,
  getFineVoxelCharacterStyleIndices,
  NEXUS_REFERENCE_GUIDED_CHARACTER_IDS,
  NEXUS_NATIVE_IDENTITY_REDRAW_IDS
} from './fine-voxel-character';

describe('Nexus native reference-guided pixel character designs', () => {
  it('keeps every reference-guided style profile within the shared authored shape tables', () => {
    const referenceIds = NEXUS_REFERENCE_GUIDED_CHARACTER_IDS;
    expect(new Set(referenceIds).size).toBe(40);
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

  it('reports forty residents with reviewed full identity references',()=>{
    expect(NEXUS_REFERENCE_GUIDED_CHARACTER_IDS).toHaveLength(40);
    for(const id of NEXUS_REFERENCE_GUIDED_CHARACTER_IDS){
      expect(WORLD_CHARACTERS.some(character=>character.id===id),id+' must exist in canonical roster').toBe(true);
    }
  });

  it('keeps forty reference-guided residents on the native identity redraw path',()=>{
    expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).toHaveLength(40);
    expect(new Set(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).size).toBe(40);
    const magnificIds=['npc_mira','npc_pip','npc_mochi','npc_lumi','npc_fern','npc_bram','npc_nori','npc_tofu','npc_kiko','npc_puddle','npc_wisp','npc_sunny','npc_biscuit','npc_pebble','npc_berry','npc_clover','npc_miso','npc_button','npc_sprout','npc_bubbles'];
    for(const id of magnificIds){
      expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS,id+' must have a native redraw').toContain(id);
      expect(NEXUS_REFERENCE_GUIDED_CHARACTER_IDS,id+' must be in the reviewed roster').toContain(id);
      expect(WORLD_CHARACTERS.some(character=>character.id===id),id+' must exist').toBe(true);
    }
  });

  it('uses explicit creature silhouettes for animal and spirit residents', () => {
    expect(getFineVoxelCharacterCreatureTrait('npc_kiko')).toBe('fox');
    expect(getFineVoxelCharacterCreatureTrait('npc_puddle')).toBe('pond-sprite');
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

  it('draws distinct native facial pixels for all eight emotions instead of reusing fallback portraits',()=>{
    const render=(emotion:'neutral'|'happy'|'excited'|'sad'|'surprised'|'angry'|'curious'|'sleepy')=>{
      let colour=0;
      const pixels:Array<[number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(nextColour:number)=>{colour=nextColour;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([colour,x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawFineVoxelCharacter(graphics,0,0,getWorldCharacter('npc_mira'),0,'down',{emotion});
      return pixels;
    };
    const emotions=['neutral','happy','excited','sad','surprised','angry','curious','sleepy'] as const;
    const signatures=emotions.map(emotion=>JSON.stringify(render(emotion)));
    expect(new Set(signatures).size).toBe(8);
  });

  it('renders different full-body native poses for work, rest, reading, gardening, cooking, fishing, stargazing and celebration',()=>{
    const render=(action:'idle'|'sit'|'sleep'|'work_craft'|'read'|'garden'|'cook'|'fish'|'stargaze'|'celebrate')=>{
      let colour=0;
      const pixels:Array<[number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(nextColour:number)=>{colour=nextColour;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([colour,x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawFineVoxelCharacter(graphics,0,0,getWorldCharacter('npc_fern'),2,'down',{action,emotion:'curious',frame:2});
      return pixels;
    };
    const actions=['idle','sit','sleep','work_craft','read','garden','cook','fish','stargaze','celebrate'] as const;
    const signatures=actions.map(action=>JSON.stringify(render(action)));
    expect(new Set(signatures).size).toBe(actions.length);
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
