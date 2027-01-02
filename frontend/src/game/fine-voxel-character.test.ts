import { describe, expect, it } from 'vitest';
import { getWorldCharacter, WORLD_CHARACTERS } from './world-characters';
import { ASTRIX_PIXEL_PALETTE } from './pixel-art-palette';
import {
  drawFineVoxelCharacter,
  getFineVoxelCharacterCreatureTrait,
  getFineVoxelCharacterHorizontalScale,
  getFineVoxelCharacterStyleIndices,
  isValidFineVoxelCharacterStyleIndices,
  resolveFineVoxelCharacterStyleIndices,
  NEXUS_REFERENCE_GUIDED_CHARACTER_IDS,
  NEXUS_NATIVE_IDENTITY_REDRAW_IDS,
  NEXUS_VERIFIED_REFERENCE_SOURCE_IDS,
  NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS,
  NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS,
  NEXUS_RUNTIME_MAPPED_SOURCE_IDS,
  NEXUS_VISUALLY_REVIEWED_RUNTIME_SOURCE_IDS,
  NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS,
  NEXUS_PLAYABLE_SOURCE_ART_IDS,
  NEXUS_NATIVE_ROLE_MOTIFS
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

  it('separates exact sources, supplemental Magnific sheets, runtime mappings and provisional matches',()=>{
    expect(NEXUS_VERIFIED_REFERENCE_SOURCE_IDS).toHaveLength(12);
    expect(NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS).toHaveLength(16);
    expect(NEXUS_RUNTIME_MAPPED_SOURCE_IDS).toHaveLength(12);
    expect(NEXUS_VISUALLY_REVIEWED_RUNTIME_SOURCE_IDS).toEqual(NEXUS_RUNTIME_MAPPED_SOURCE_IDS);
    expect(NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS).toHaveLength(40);
    for(const group of [
      NEXUS_VERIFIED_REFERENCE_SOURCE_IDS,
      NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS,
      NEXUS_RUNTIME_MAPPED_SOURCE_IDS,
      NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS
    ])expect(new Set(group).size).toBe(group.length);
    const exact=new Set(NEXUS_VERIFIED_REFERENCE_SOURCE_IDS);
    const supplemental=new Set(NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS);
    const mapped=new Set(NEXUS_RUNTIME_MAPPED_SOURCE_IDS);
    const provisional=new Set(NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS);
    for(const id of supplemental)expect(exact.has(id)||mapped.has(id)||provisional.has(id)).toBe(false);
    for(const id of mapped)expect(exact.has(id)||supplemental.has(id)||provisional.has(id)).toBe(false);
    for(const id of provisional)expect(exact.has(id)||supplemental.has(id)||mapped.has(id)).toBe(false);
    const all=[...exact,...supplemental,...mapped,...provisional];
    expect(all).toHaveLength(80);
    expect(new Set(all).size).toBe(80);
    for(const id of all)expect(WORLD_CHARACTERS.some(character=>character.id===id),id+' must exist in canonical roster').toBe(true);
    expect(NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS).toEqual(
      expect.arrayContaining(['npc_bram','npc_puddle','npc_wisp','npc_berry','npc_sprout'])
    );
    expect(NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS.every(id=>supplemental.has(id))).toBe(true);
    for(const id of NEXUS_VISUALLY_REVIEWED_RUNTIME_SOURCE_IDS){
      expect(NEXUS_RUNTIME_MAPPED_SOURCE_IDS,id+' must originate from the visually checked runtime group').toContain(id);
    }
    for(const id of ['npc_marsh','npc_tinsel','npc_ginger','npc_peko','npc_sol','npc_mistral','npc_peri','npc_emberly']){
      expect(exact.has(id),id+' is backed by its dedicated named production sheet').toBe(true);
    }
  });

  it('keeps every NPC image source reference-only and disables all imported city rigs',()=>{
    expect(NEXUS_PLAYABLE_SOURCE_ART_IDS).toEqual([]);
    for(const id of NEXUS_NATIVE_IDENTITY_REDRAW_IDS){
      expect(WORLD_CHARACTERS.some(character=>character.id===id),id+' must exist in the canonical roster').toBe(true);
    }
    for(const id of NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS){
      expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS,id+' must be repainted by the native code renderer').toContain(id);
    }
    for(const id of NEXUS_VERIFIED_REFERENCE_SOURCE_IDS){
      expect(WORLD_CHARACTERS.some(character=>character.id===id),id+' source remains design reference only').toBe(true);
    }
    expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).toContain('npc_aster');
    expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).toContain('npc_orbit');
    expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).toContain('npc_postmark');
    expect(NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS).toEqual(
      expect.arrayContaining(['npc_bram','npc_puddle','npc_wisp','npc_berry','npc_sprout'])
    );
    expect(NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS).toHaveLength(40);
  });

  it('keeps fifty-one native residents on the identity redraw path',()=>{
    expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).toHaveLength(51);
    expect(new Set(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).size).toBe(51);
    const exactNamedAndCanonicalIds=['npc_mira','npc_pip','npc_mochi','npc_lumi','npc_marsh','npc_tinsel','npc_ginger','npc_peko','npc_sol','npc_mistral','npc_peri','npc_emberly'];
    const supplementalMagnificIds=['npc_fern','npc_bram','npc_nori','npc_tofu','npc_kiko','npc_puddle','npc_wisp','npc_sunny','npc_biscuit','npc_pebble','npc_berry','npc_clover','npc_miso','npc_button','npc_sprout','npc_bubbles'];
    for(const id of [...exactNamedAndCanonicalIds,...supplementalMagnificIds]){
      expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS,id+' must have a native redraw').toContain(id);
      expect(WORLD_CHARACTERS.some(character=>character.id===id),id+' must exist').toBe(true);
    }
    for(const id of exactNamedAndCanonicalIds){
      expect(NEXUS_VERIFIED_REFERENCE_SOURCE_IDS,id+' must have an exact named/canonical source').toContain(id);
    }
    for(const id of supplementalMagnificIds){
      expect(NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS,id+' must be in the supplemental Magnific group').toContain(id);
    }
  });


  it('gives every one of the remaining twenty-nine residents a role-specific native pixel prop',()=>{
    const ids=Object.keys(NEXUS_NATIVE_ROLE_MOTIFS);
    expect(ids).toHaveLength(29);
    expect(new Set(Object.values(NEXUS_NATIVE_ROLE_MOTIFS)).size).toBeGreaterThanOrEqual(20);
    for(const id of ids){
      expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS,id+' must not duplicate a dedicated identity panel').not.toContain(id);
      const character=getWorldCharacter(id);
      const render=(value:Parameters<typeof drawFineVoxelCharacter>[3])=>{
        const pixels:Array<[number,number,number,number,number]>=[];
        let currentColour=0;
        const graphics={
          fillStyle:(colour:number)=>{currentColour=colour;},
          fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([currentColour,x,y,width,height])
        } as unknown as import('phaser').GameObjects.Graphics;
        drawFineVoxelCharacter(graphics,0,120,value,0,'down',{emotion:'neutral'});
        return pixels;
      };
      const rolePixels=render(character);
      const baselinePixels=render({...character,id:'npc-role-motif-baseline',style:getFineVoxelCharacterStyleIndices(id)});
      expect(rolePixels.length,id+' role motif must add visible geometry').toBeGreaterThan(baselinePixels.length+4);
      for(const [colour] of rolePixels)expect(ASTRIX_PIXEL_PALETTE,id+' role motif colour '+colour).toContain(colour);
    }
  });

  it('gives Aster, Orbit and Postmark distinct native pixel-art role props while source rigs remain blocked',()=>{
    const ids=['npc_aster','npc_orbit','npc_postmark'];
    const signatures=ids.map(id=>{
      expect(WORLD_CHARACTERS.some(character=>character.id===id)).toBe(true);
      expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).toContain(id);
      const pixels:Array<[number,number,number,number,number]>=[];
      const colours:number[]=[];
      let colour=0;
      const graphics={
        fillStyle:(next:number)=>{colour=next;colours.push(next);},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([colour,x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawFineVoxelCharacter(graphics,0,120,getWorldCharacter(id),0,'down',{emotion:'neutral'});
      expect(pixels.length,id+' native fallback detail').toBeGreaterThan(120);
      for(const next of colours)expect(ASTRIX_PIXEL_PALETTE,id+' palette colour '+next).toContain(next);
      return JSON.stringify(pixels);
    });
    expect(new Set(signatures).size).toBe(3);
  });

  it('uses explicit player-owned appearance styles without changing authored NPC styles', () => {
    const styles = { hair: 12, outfit: 5, accessory: 9, eye: 3, head: 7 };
    expect(isValidFineVoxelCharacterStyleIndices(styles)).toBe(true);
    expect(resolveFineVoxelCharacterStyleIndices({
      id: 'player_character_0001020304050607',
      style: styles
    })).toEqual(styles);

    const expectedNpcStyle = getFineVoxelCharacterStyleIndices('npc_mira');
    expect(resolveFineVoxelCharacterStyleIndices({ id: 'npc_mira' })).toEqual(expectedNpcStyle);
    expect(isValidFineVoxelCharacterStyleIndices({ ...styles, hair: 16 })).toBe(false);
    expect(resolveFineVoxelCharacterStyleIndices({
      id: 'player_character_0001020304050607',
      style: { ...styles, head: 8 }
    })).toEqual(getFineVoxelCharacterStyleIndices('player_character_0001020304050607'));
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

  it('widens only the requested native fallback render while keeping the 16px default',()=>{
    const measureWidth=(horizontalScale:number)=>{
      const rectangles:Array<[number,number,number,number]>=[];
      const graphics={
        fillStyle:()=>undefined,
        fillRect:(x:number,y:number,width:number,height:number)=>rectangles.push([x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawFineVoxelCharacter(graphics,128,120,getWorldCharacter('npc_mira'),0,'down',{emotion:'neutral'},horizontalScale);
      const minX=Math.min(...rectangles.map(([x])=>x));
      const maxX=Math.max(...rectangles.map(([x,,width])=>x+width));
      return maxX-minX;
    };
    const defaultWidth=measureWidth(1);
    const nexusWidth=measureWidth(1.5);
    expect(defaultWidth).toBeLessThanOrEqual(16);
    expect(nexusWidth).toBeGreaterThan(defaultWidth);
    expect(nexusWidth).toBeLessThanOrEqual(24);
    expect(measureWidth(Number.NaN)).toBe(defaultWidth);
  });

  it('keeps native fallback torso volume proportionate beside the head at gameplay scale',()=>{
    let colour=0;
    const pixels:Array<[number,number,number,number,number]>=[];
    const graphics={
      fillStyle:(nextColour:number)=>{colour=nextColour;},
      fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([colour,x,y,width,height])
    } as unknown as import('phaser').GameObjects.Graphics;
    drawFineVoxelCharacter(graphics,0,120,getWorldCharacter('npc_mira'),0,'down',{emotion:'neutral'});
    const headRects=pixels.filter(([, ,y])=>y>=96&&y<=108);
    const torsoRects=pixels.filter(([, ,y])=>y>=109&&y<=118);
    const headWidth=Math.max(...headRects.map(([, , ,width])=>width));
    const torsoWidth=Math.max(...torsoRects.map(([, , ,width])=>width));
    expect(headWidth).toBeGreaterThan(0);
    expect(torsoWidth).toBeGreaterThanOrEqual(Math.ceil(headWidth*0.56));
  });

  it('uses a stepped shoulder-waist-hip profile for every native body height',()=>{
    for(const bodyBase of ['petite','standard','tall'] as const){
      const shoulder=getFineVoxelCharacterHorizontalScale(bodyBase,88,false);
      const waist=getFineVoxelCharacterHorizontalScale(bodyBase,112,false);
      const hip=getFineVoxelCharacterHorizontalScale(bodyBase,136,false);
      const arm=getFineVoxelCharacterHorizontalScale(bodyBase,112,true);
      const leg=getFineVoxelCharacterHorizontalScale(bodyBase,160,false);
      expect(shoulder).toBeGreaterThan(waist);
      expect(hip).toBeGreaterThan(waist);
      expect(arm).toBeLessThanOrEqual(leg);
      expect(leg).toBeGreaterThan(waist);
    }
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
    const identities=new Set(WORLD_CHARACTERS.map(character =>
      JSON.stringify(getFineVoxelCharacterStyleIndices(character.id))
    ));
    expect(identities.size).toBe(WORLD_CHARACTERS.length);
    expect(WORLD_CHARACTERS).toHaveLength(80);
  });
});
