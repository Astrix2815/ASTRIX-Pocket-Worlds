import { describe, expect, it } from 'vitest';
import { getWorldCharacter, WORLD_CHARACTERS } from './world-characters';
import {
  drawFineVoxelCharacter,
  drawFineVoxelCharacterDepthSide,
  getFineVoxelCharacterCreatureTrait,
  getFineVoxelCharacterHorizontalScale,
  getFineVoxelCharacterStyleIndices,
  isValidFineVoxelCharacterStyleIndices,
  resolveFineVoxelCharacterStyleIndices,
  NEXUS_REFERENCE_GUIDED_CHARACTER_IDS,
  NEXUS_NATIVE_IDENTITY_REDRAW_IDS,
  NEXUS_ROLE_GUIDED_RESCUE_IDS,
  NEXUS_VERIFIED_REFERENCE_SOURCE_IDS,
  NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS,
  NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS,
  NEXUS_RUNTIME_MAPPED_SOURCE_IDS,
  NEXUS_VISUALLY_REVIEWED_RUNTIME_SOURCE_IDS,
  NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS,
  NEXUS_PLAYABLE_SOURCE_ART_IDS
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

  it('enables only exact or review-cleared NPC source rigs in Nexus City',()=>{
    expect(NEXUS_PLAYABLE_SOURCE_ART_IDS).toHaveLength(35);
    expect(new Set(NEXUS_PLAYABLE_SOURCE_ART_IDS).size).toBe(35);
    expect(NEXUS_PLAYABLE_SOURCE_ART_IDS).toEqual([
      ...NEXUS_VERIFIED_REFERENCE_SOURCE_IDS,
      ...NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS.filter(id=>!NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS.includes(id)),
      ...NEXUS_VISUALLY_REVIEWED_RUNTIME_SOURCE_IDS
    ]);
    for(const id of NEXUS_PLAYABLE_SOURCE_ART_IDS){
      expect(NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS,id+' must not be under art review').not.toContain(id);
      if(NEXUS_RUNTIME_MAPPED_SOURCE_IDS.includes(id))expect(NEXUS_VISUALLY_REVIEWED_RUNTIME_SOURCE_IDS,id+' must pass visual source review').toContain(id);
      expect(NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS,id+' must not use a provisional mapping').not.toContain(id);
      expect(WORLD_CHARACTERS.some(character=>character.id===id),id+' must exist in the canonical roster').toBe(true);
      expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS,id+' must retain a native fallback').toContain(id);
    }
  });

  it('keeps 57 identity-specific residents on the native redraw path, including the nine role-guided rescues',()=>{
    expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).toHaveLength(57);
    expect(new Set(NEXUS_NATIVE_IDENTITY_REDRAW_IDS).size).toBe(57);
    expect(NEXUS_ROLE_GUIDED_RESCUE_IDS).toHaveLength(9);
    expect(new Set(NEXUS_ROLE_GUIDED_RESCUE_IDS).size).toBe(9);
    for(const id of NEXUS_ROLE_GUIDED_RESCUE_IDS){
      expect(NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS,id+' keeps its source provisional').toContain(id);
      expect(NEXUS_NATIVE_IDENTITY_REDRAW_IDS,id+' receives a native role-guided redraw').toContain(id);
      expect(NEXUS_PLAYABLE_SOURCE_ART_IDS,id+' must not be promoted to the mismatched source rig').not.toContain(id);
      const style=getFineVoxelCharacterStyleIndices(id);
      expect(style.hair).toBeGreaterThanOrEqual(0);expect(style.hair).toBeLessThan(16);
      expect(style.outfit).toBeGreaterThanOrEqual(0);expect(style.outfit).toBeLessThan(16);
      expect(style.accessory).toBeGreaterThanOrEqual(0);expect(style.accessory).toBeLessThan(16);
    }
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

  it('gives Bram a clearly taller body silhouette while keeping petite residents shorter',()=>{
    const measure=(id:string)=>{
      const rectangles:Array<[number,number,number,number]>=[];
      const graphics={
        fillStyle:()=>undefined,
        fillRect:(x:number,y:number,width:number,height:number)=>rectangles.push([x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawFineVoxelCharacter(graphics,100,140,getWorldCharacter(id),0,'down',{emotion:'neutral'});
      const minY=Math.min(...rectangles.map(([,y])=>y));
      const maxY=Math.max(...rectangles.map(([,y,,height])=>y+height));
      return {height:maxY-minY,foot:maxY};
    };
    const petite=measure('npc_puddle');
    const standard=measure('npc_mira');
    const tall=measure('npc_bram');
    expect(getWorldCharacter('npc_bram').bodyBase).toBe('tall');
    expect(tall.height).toBeGreaterThan(standard.height+3);
    expect(petite.height).toBeLessThan(standard.height);
    expect(Math.abs(tall.foot-standard.foot)).toBeLessThanOrEqual(2);
  });

  it('draws a dark, foot-aligned side plane behind the matching native identity',()=>{
    const render=(depth:boolean)=>{
      let colour=0;
      const pixels:Array<[number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(next:number)=>{colour=next;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([colour,x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      const character=getWorldCharacter('npc_bram');
      if(depth)drawFineVoxelCharacterDepthSide(graphics,0,0,character,2,'down',{action:'walk',frame:2},1.5);
      else drawFineVoxelCharacter(graphics,0,0,character,2,'down',{action:'walk',frame:2},1.5);
      return pixels;
    };
    const front=render(false),side=render(true);
    expect(side.length).toBe(front.length);
    const min=(items:Array<[number,number,number,number,number]>,at:1|2)=>Math.min(...items.map(p=>p[at]));
    expect(min(side,1)).toBeGreaterThanOrEqual(min(front,1)+1);
    expect(min(side,2)).toBeGreaterThanOrEqual(min(front,2)+1);
    const mean=(items:Array<[number,number,number,number,number]>)=>items.reduce((sum,p)=>sum+
      ((p[0]>>>16)&255)+((p[0]>>>8)&255)+(p[0]&255),0)/(items.length*3);
    expect(mean(side)).toBeLessThan(mean(front));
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

  it('renders nine distinct role-guided pixel identities for the confirmed provisional-source mismatches',()=>{
    const signatures=NEXUS_ROLE_GUIDED_RESCUE_IDS.map(id=>{
      let colour=0;
      const pixels:Array<[number,number,number,number,number]>=[];
      const graphics={
        fillStyle:(nextColour:number)=>{colour=nextColour;},
        fillRect:(x:number,y:number,width:number,height:number)=>pixels.push([colour,x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawFineVoxelCharacter(graphics,0,0,getWorldCharacter(id),0,'down',{emotion:'neutral'});
      expect(pixels.length,id+' should produce a complete pixel character').toBeGreaterThan(80);
      return JSON.stringify(pixels);
    });
    expect(new Set(signatures).size).toBe(NEXUS_ROLE_GUIDED_RESCUE_IDS.length);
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
