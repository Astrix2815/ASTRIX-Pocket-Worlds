import type Phaser from 'phaser';
import { quantizePixelColor } from './pixel-art-palette';
import type { ActorFacingDirection } from './actor-motion';

export type CharacterBodyBase = 'standard' | 'petite' | 'tall';
export type CharacterActionState =
  | 'idle' | 'blink' | 'walk' | 'wave' | 'sit'
  | 'work_craft' | 'chat_npc' | 'emote' | 'sleep'
  | 'read' | 'garden' | 'cook' | 'fish' | 'stargaze' | 'celebrate';

export type FineVoxelCharacterEmotion =
  | 'neutral' | 'happy' | 'excited' | 'sad'
  | 'surprised' | 'angry' | 'curious' | 'sleepy';

export interface FineVoxelCharacterPose {
  action?: CharacterActionState;
  blink?: boolean;
  emotion?: FineVoxelCharacterEmotion;
  frame?: number;
  winter?: boolean;
}

export interface FineVoxelCharacter {
  id: string;
  bodyBase?: CharacterBodyBase;
  palette: {
    skin: number;
    hair: number;
    outfit: number;
    trim: number;
    accent: number;
  };
}

type PixelBlock = readonly [number, number, number, number];

const HAIR_BACK_PROFILES: readonly (readonly PixelBlock[])[] = [
  [[10, 3, 44, 17], [7, 13, 10, 27], [47, 13, 10, 27], [3, 28, 9, 23], [52, 28, 9, 23]],
  [[10, 3, 44, 18], [7, 14, 10, 25], [47, 14, 10, 25]],
  [[10, 3, 44, 17], [7, 14, 9, 25], [48, 14, 9, 24], [47, 6, 15, 12], [53, 14, 8, 28]],
  [[12, 4, 40, 16], [9, 12, 10, 15], [45, 11, 9, 14]],
  [[9, 2, 46, 19], [6, 14, 11, 38], [47, 14, 11, 38]],
  [[12, 5, 40, 15], [7, 9, 13, 16], [44, 9, 13, 16], [5, 1, 12, 12], [47, 1, 12, 12]],
  [[8, 1, 48, 21], [5, 9, 11, 28], [48, 9, 11, 28]],
  [[11, 2, 42, 18], [7, 15, 10, 34], [48, 15, 9, 34], [52, 30, 7, 20]],
  [[10, 2, 44, 19], [6, 14, 10, 25], [48, 14, 10, 25], [34, 0, 20, 18]],
  [[10, 2, 44, 18], [6, 11, 12, 34], [47, 13, 11, 29], [4, 31, 10, 18]],
  [[10, 3, 44, 17], [7, 14, 10, 22], [47, 14, 10, 22], [2, 4, 13, 20], [49, 3, 13, 22]],
  [[13, 3, 39, 16], [7, 12, 12, 20], [47, 12, 10, 21]],
  [[10, 4, 44, 17], [7, 13, 10, 34], [47, 13, 10, 34], [2, 30, 8, 19], [54, 30, 8, 19]],
  [[11, 3, 42, 18], [7, 14, 10, 27], [47, 14, 10, 27], [19, 0, 25, 13]],
  [[11, 3, 42, 17], [7, 14, 9, 24], [48, 14, 9, 24], [2, 5, 22, 8]],
  [[9, 2, 46, 19], [5, 12, 12, 32], [47, 12, 12, 32], [13, 0, 37, 11]]
];

const FRINGE_PROFILES: readonly (readonly PixelBlock[])[] = [
  [[14, 10, 10, 10], [24, 8, 13, 12], [37, 10, 10, 10], [19, 18, 8, 7], [32, 17, 9, 8]],
  [[12, 8, 17, 12], [29, 8, 13, 10], [39, 13, 10, 7], [16, 18, 10, 5]],
  [[14, 9, 12, 11], [28, 8, 15, 10], [39, 12, 10, 10], [22, 17, 7, 7]],
  [[12, 8, 11, 11], [23, 10, 13, 10], [36, 7, 14, 12], [43, 14, 7, 7]],
  [[12, 9, 13, 11], [25, 8, 15, 12], [40, 9, 10, 10], [18, 17, 8, 7]],
  [[13, 8, 12, 12], [25, 7, 14, 12], [39, 9, 11, 11], [17, 18, 8, 6]],
  [[12, 8, 12, 12], [25, 10, 14, 11], [39, 8, 12, 13], [19, 17, 9, 8]],
  [[12, 8, 15, 12], [28, 7, 11, 13], [39, 11, 12, 10], [22, 17, 9, 7]],
  [[13, 9, 12, 11], [25, 8, 14, 12], [39, 10, 10, 10], [17, 18, 8, 6]],
  [[12, 7, 17, 13], [29, 8, 13, 10], [41, 12, 9, 9], [19, 17, 8, 7]],
  [[11, 9, 13, 10], [25, 7, 13, 13], [38, 11, 12, 9], [18, 17, 7, 7]],
  [[12, 8, 18, 11], [31, 8, 13, 10], [42, 12, 8, 7], [15, 17, 9, 7]],
  [[12, 8, 12, 11], [25, 7, 15, 12], [40, 9, 10, 11], [20, 17, 8, 6]],
  [[13, 8, 12, 12], [26, 8, 14, 10], [40, 10, 10, 10], [18, 17, 9, 7]],
  [[12, 8, 13, 11], [26, 7, 14, 12], [40, 10, 10, 10], [18, 16, 8, 7]],
  [[11, 8, 15, 12], [27, 7, 14, 13], [41, 10, 9, 10], [17, 17, 8, 7]]
];

const HEAD_PROFILES: readonly (readonly PixelBlock[])[] = [
  [[16, 10, 32, 7], [13, 16, 38, 18], [17, 31, 30, 10]],
  [[19, 7, 26, 8], [17, 14, 30, 21], [20, 34, 24, 8]],
  [[13, 13, 38, 7], [10, 19, 44, 18], [16, 35, 32, 7]],
  [[18, 7, 28, 8], [13, 15, 38, 19], [18, 31, 28, 11]],
  [[14, 9, 36, 8], [12, 17, 40, 19], [14, 33, 36, 9]],
  [[20, 12, 24, 8], [17, 19, 30, 17], [21, 34, 22, 7]],
  [[16, 8, 32, 9], [11, 17, 42, 18], [17, 33, 30, 9]],
  [[18, 8, 28, 8], [15, 15, 34, 20], [19, 33, 26, 9]]
];

const OUTFIT_PROFILES: readonly (readonly PixelBlock[])[] = [
  [[12, 45, 40, 24], [8, 62, 14, 22], [42, 62, 14, 22], [5, 78, 24, 14], [35, 78, 24, 14]],
  [[13, 46, 38, 23], [9, 63, 13, 14], [42, 63, 13, 14], [10, 77, 44, 8]],
  [[7, 43, 50, 26], [3, 60, 58, 25], [17, 77, 30, 12]],
  [[15, 46, 34, 23], [8, 61, 48, 24], [12, 82, 40, 8]],
  [[9, 44, 46, 28], [5, 62, 54, 21], [11, 80, 42, 10]],
  [[13, 46, 38, 24], [10, 62, 44, 18], [15, 78, 34, 12]],
  [[11, 45, 42, 25], [7, 62, 50, 23], [13, 81, 38, 9]],
  [[14, 46, 36, 22], [10, 62, 44, 18], [15, 78, 34, 12]],
  [[10, 44, 44, 21], [7, 59, 14, 18], [43, 59, 14, 18], [15, 79, 34, 10]],
  [[14, 43, 36, 21], [10, 58, 44, 22], [17, 79, 30, 11]],
  [[8, 46, 48, 17], [3, 59, 13, 20], [48, 59, 13, 20], [17, 79, 30, 10]],
  [[12, 43, 40, 24], [7, 61, 50, 19], [13, 79, 38, 11]],
  [[15, 45, 34, 19], [8, 60, 48, 20], [18, 78, 28, 12]],
  [[9, 46, 46, 20], [5, 61, 54, 17], [13, 78, 38, 12]],
  [[12, 44, 40, 23], [4, 61, 56, 21], [16, 80, 32, 10]],
  [[17, 44, 30, 18], [10, 59, 44, 22], [15, 79, 34, 11]]
];

function shade(color: number, amount: number): number {
  const r = Math.max(0, Math.min(255, ((color >>> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((color >>> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (color & 0xff) + amount));
  return (r << 16) | (g << 8) | b;
}

function hashIdentity(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export const FINE_VOXEL_STYLE_VARIANT_COUNT = 16;

export interface FineVoxelCharacterStyleIndices {
  hair: number;
  outfit: number;
  accessory: number;
  eye: number;
  head: number;
}

/**
 * These are hand-authored silhouette choices for the first twenty residents
 * with dedicated visual reference sheets. The source art supplies identity
 * cues only; every visible pixel is repainted by this renderer on the native
 * 16×32 grid instead of extracting a source panel.
 */
const REFERENCE_GUIDED_STYLE_OVERRIDES: Readonly<Record<string,FineVoxelCharacterStyleIndices>> = Object.freeze({
  npc_mira:   {hair:4,outfit:3,accessory:1,eye:2,head:1},
  npc_pip:    {hair:14,outfit:10,accessory:1,eye:1,head:4},
  npc_mochi:  {hair:7,outfit:2,accessory:3,eye:0,head:0},
  npc_lumi:   {hair:3,outfit:13,accessory:6,eye:2,head:2},
  npc_comet:  {hair:14,outfit:4,accessory:8,eye:1,head:0},
  npc_maple:  {hair:4,outfit:5,accessory:7,eye:1,head:4},
  npc_cocoa:  {hair:3,outfit:10,accessory:3,eye:2,head:2},
  npc_daisy:  {hair:4,outfit:2,accessory:12,eye:1,head:0},
  npc_socks:  {hair:2,outfit:13,accessory:6,eye:2,head:1},
  npc_fern:   {hair:12,outfit:14,accessory:12,eye:1,head:3},
  npc_bram:   {hair:5,outfit:14,accessory:9,eye:1,head:5},
  npc_nori:   {hair:5,outfit:10,accessory:3,eye:2,head:4},
  npc_tofu:   {hair:1,outfit:13,accessory:5,eye:1,head:1},
  npc_kiko:   {hair:9,outfit:14,accessory:12,eye:2,head:2},
  npc_puddle: {hair:7,outfit:6,accessory:4,eye:2,head:3},
  npc_wisp:   {hair:13,outfit:13,accessory:6,eye:3,head:0},
  npc_sunny:  {hair:11,outfit:5,accessory:12,eye:1,head:0},
  npc_biscuit:{hair:0,outfit:3,accessory:10,eye:1,head:5},
  npc_pebble: {hair:4,outfit:14,accessory:9,eye:3,head:6},
  npc_berry:  {hair:11,outfit:6,accessory:7,eye:2,head:2},
  npc_clover: {hair:12,outfit:14,accessory:7,eye:1,head:0},
  npc_miso:   {hair:5,outfit:6,accessory:3,eye:1,head:4},
  npc_button: {hair:8,outfit:7,accessory:5,eye:3,head:0},
  npc_sprout: {hair:15,outfit:14,accessory:12,eye:1,head:0},
  npc_bubbles:{hair:3,outfit:10,accessory:1,eye:1,head:2},
  // Keeps the complete sixteen-style library represented after the authored overrides.
  npc_iris:{hair:6,outfit:15,accessory:5,eye:0,head:7}
});

export type FineVoxelCreatureTrait =
  | 'fox' | 'frog' | 'ghost' | 'puppy' | 'cat' | 'rabbit'
  | 'chick' | 'hedgehog' | 'moth' | 'axolotl' | 'tanuki' | 'wind-spirit' | 'pond-sprite' | 'fairy';

const CREATURE_TRAITS:Readonly<Record<string,FineVoxelCreatureTrait>>=Object.freeze({
  npc_kiko:'fox',
  npc_puddle:'pond-sprite',
  npc_wisp:'ghost',
  npc_biscuit:'puppy',
  npc_socks:'cat',
  npc_moonie:'rabbit',
  npc_sprout:'fairy',
  npc_peep:'chick',
  npc_finch:'chick',
  npc_acorn:'hedgehog',
  npc_moth:'moth',
  npc_bloop:'axolotl',
  npc_kumo:'tanuki',
  npc_zuzu:'wind-spirit'
});

export function getFineVoxelCharacterCreatureTrait(id:string):FineVoxelCreatureTrait|undefined{
  return CREATURE_TRAITS[id];
}

export function getFineVoxelCharacterStyleIndices(id: string): FineVoxelCharacterStyleIndices {
  const authored=REFERENCE_GUIDED_STYLE_OVERRIDES[id];
  if(authored)return authored;
  const hash = hashIdentity(id);
  return {
    hair: hash & (FINE_VOXEL_STYLE_VARIANT_COUNT - 1),
    outfit: (hash >>> 4) & (FINE_VOXEL_STYLE_VARIANT_COUNT - 1),
    accessory: (hash >>> 7) & (FINE_VOXEL_STYLE_VARIANT_COUNT - 1),
    eye: (hash >>> 11) & 3,
    head: (hash >>> 13) & 7
  };
}

/**
 * Procedural pixel character model.
 * Compact 64-unit authoring profiles are projected into a 16×32 native sprite
 * with a fixed foot pivot, snapped integer pixels and the shared 32-colour palette.
 * Each resident receives independent hair, face, garment and accessory planes.
 */
export function drawFineVoxelCharacter(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  character: FineVoxelCharacter,
  walkFrame = 0,
  facing: ActorFacingDirection = 'down',
  pose: FineVoxelCharacterPose = {}
): void {
  const p = character.palette;
  const idHash = hashIdentity(character.id);
  const styleIndices = getFineVoxelCharacterStyleIndices(character.id);
  const bodyBase = character.bodyBase ?? 'standard';
  const bodyScaleY = bodyBase === 'petite' ? 0.84 : bodyBase === 'tall' ? 1.14 : 1;
  const headScale = bodyBase === 'petite' ? 0.76 : bodyBase === 'tall' ? 0.68 : 0.72;
  const shoulderScale = bodyBase === 'petite' ? 0.32 : bodyBase === 'tall' ? 0.42 : 0.36;
  const armScale = bodyBase === 'petite' ? 0.68 : bodyBase === 'tall' ? 0.78 : 0.74;
  const legScale = bodyBase === 'petite' ? 0.64 : bodyBase === 'tall' ? 1 : 0.82;
  const hairStyle = styleIndices.hair;
  const outfitStyle = styleIndices.outfit;
  const accessoryStyle = styleIndices.accessory;
  const eyeStyle = styleIndices.eye;
  const headStyle = styleIndices.head;
  const hairShade = shade(p.hair, -46);
  const hairLight = shade(p.hair, 34);
  const skinShade = shade(p.skin, -28);
  const skinLight = shade(p.skin, 22);
  const outfitShade = shade(p.outfit, -42);
  const outfitLight = shade(p.outfit, 28);
  const outfitRed = (p.outfit >>> 16) & 0xff;
  const outfitGreen = (p.outfit >>> 8) & 0xff;
  const outfitBlue = p.outfit & 0xff;
  const warmMaterial = outfitRed > outfitGreen * 1.22 && outfitRed > outfitBlue * 1.18;
  const outline = warmMaterial ? 0x3a2921 : 0x2a2233;
  const innerLine = warmMaterial ? 0x826052 : 0x756d88;
  const backFacing = facing === 'up' || facing === 'up-left' || facing === 'up-right';
  const sideFacing = facing === 'left' || facing === 'right';
  const mirror = facing.endsWith('left');
  const phase = walkFrame > 0 ? (walkFrame - 1) & 3 : -1;
  const bob = phase === 0 || phase === 2 ? -1 : phase === 1 ? 1 : 0;
  const faceEmotion=pose.emotion??'neutral';
  // Native 128×128 rig: hair starts at y=14, the facial plane is about 20–74,
  // torso/legs continue to y=116, and the foot pivot is fixed at (64,116).
  // Profile tables are promoted from compact authoring units before projection.
  const x0 = Math.round(centerX - 8);
  // Body height changes below the face plane while the source foot pivot
  // remains at y=116, so every body type stands on the same ground line.
  const footPivotY = 74 + (116 - 74) * bodyScaleY;
  const targetCharacterHeight = bodyBase === 'petite' ? 26 : bodyBase === 'tall' ? 30 : 28;
  const outputYScale = targetCharacterHeight / Math.max(1, footPivotY - 14);
  const y0 = Math.round(centerY - targetCharacterHeight);
  const mapSourceY = (y: number): number => y <= 80
    ? Math.round(14 + y * 60 / 80)
    : Math.round(74 + (y - 80) * 42 / 120);
  const projectRigY = (y: number): number => y <= 74 ? y : 74 + (y - 74) * bodyScaleY;

  const draw = (color: number, x: number, y: number, width: number, height: number, alpha = 1): void => {
    const sourceX = x * 2;
    const sourceY = y * 2;
    const sourceWidth = width * 2;
    const sourceHeight = height * 2;
    const mirroredX = mirror ? 128 - sourceX - sourceWidth : sourceX;
    const sourceTop = sourceY + bob * 2;
    const sourceBottom = sourceTop + sourceHeight;
    const top = projectRigY(mapSourceY(sourceTop));
    const bottom = projectRigY(mapSourceY(sourceBottom));
    const horizontalScale = sourceTop < 80
      ? headScale
      : sourceTop < 150
        ? (sourceX <= 34 || sourceX + sourceWidth >= 94 ? armScale : shoulderScale)
        : legScale;
    const actionLean = ['work_craft','read','garden','cook','fish'].includes(pose.action ?? '') &&
      sourceTop >= 80 && sourceTop < 160
      ? ((pose.frame ?? 0) % 2 === 0 ? 2 : -2)
      : 0;
    const scaledX = 64 + (mirroredX - 64) * horizontalScale + actionLean;
    const scaledWidth = sourceWidth * horizontalScale;
    const sittingOffset = pose.action === 'sit' && sourceTop >= 148 ? 6 * bodyScaleY : 0;
    graphics.fillStyle(quantizePixelColor(color), alpha);
    graphics.fillRect(
      x0 + Math.round(scaledX * 0.125),
      y0 + Math.round((top - 14 + sittingOffset) * outputYScale),
      Math.max(1, Math.round(scaledWidth * 0.125)),
      Math.max(1, Math.round((bottom - top) * outputYScale))
    );
  };

  // A stepped contact shadow remains attached to the shoe line.
  draw(0x26263c, 8, 93, 48, 4, 0.16);
  draw(0x34334b, 13, 92, 38, 3, 0.22);
  draw(0x48465e, 20, 91, 24, 2, 0.16);

  // Rear hair mass: distinct outer shapes are laid down before the body.
  for (const [x, y, width, height] of HAIR_BACK_PROFILES[hairStyle] ?? HAIR_BACK_PROFILES[0]!) {
    draw(outline, x - 2, y - 1, width + 4, height + 3);
    draw(hairShade, x, y, width, height);
    draw(p.hair, x + 2, y + 1, Math.max(1, width - 4), Math.max(1, height - 3));
  }
  draw(hairLight, 17, 5, 8, 2, 0.82);
  draw(p.hair, 27, 3, 16, 4, 0.96);
  draw(hairShade, 12, 22, 5, 18, 0.95);
  draw(hairLight, 49, 20, 3, 15, 0.84);

  // Species silhouettes are painted as new native pixels, never copied from a
  // reference-sheet panel. They remain behind the face/body and share the same
  // foot pivot, palette and 2px pixel grid as every humanoid resident.
  const creatureTrait=getFineVoxelCharacterCreatureTrait(character.id);
  if(creatureTrait==='fox'||creatureTrait==='cat'){
    draw(outline,7,0,16,15);draw(hairShade,10,0,10,15);draw(p.hair,11,1,8,11);
    draw(outline,43,0,16,15);draw(hairShade,46,0,10,15);draw(p.hair,47,1,8,11);
    draw(creatureTrait==='fox'?0xe7b17b:0xd5b4d2,13,5,4,8,0.92);
    draw(creatureTrait==='fox'?0xe7b17b:0xd5b4d2,49,5,4,8,0.92);
    draw(outline,45,65,18,16);draw(hairShade,47,67,14,12);draw(p.hair,49,68,10,9);
    if(creatureTrait==='fox')draw(p.trim,53,70,5,3);
  }else if(creatureTrait==='puppy'){
    draw(outline,4,17,15,29);draw(hairShade,6,19,11,24);draw(p.hair,7,21,8,19);
    draw(outline,45,16,15,27);draw(hairShade,47,18,11,23);draw(p.hair,48,20,8,18);
    draw(outline,45,68,18,15);draw(hairShade,47,70,14,11);draw(p.hair,49,71,10,8);
  }else if(creatureTrait==='rabbit'){
    draw(outline,15,0,12,17);draw(hairShade,17,2,8,13);draw(p.hair,18,3,6,11);
    draw(outline,37,0,12,19);draw(hairShade,39,2,8,15);draw(p.hair,40,3,6,13);
    draw(p.trim,19,4,4,11);draw(p.trim,41,3,4,12);
    draw(outline,43,73,16,13);draw(p.trim,46,76,10,8);
  }else if(creatureTrait==='pond-sprite'){
    // Puddle is a green pond/leaf sprite: pointed leaf fins, soft frills and
    // a little reed-tail, not a frog with raised eye stalks.
    draw(outline,2,24,17,8);draw(p.hair,4,26,13,4);draw(p.trim,4,24,9,2);
    draw(outline,45,24,17,8);draw(p.hair,47,26,13,4);draw(p.trim,49,24,9,2);
    draw(outline,47,68,17,14);draw(p.hair,49,70,13,10);draw(p.accent,53,72,8,5);
    draw(p.trim,55,74,5,2);
  }else if(creatureTrait==='fairy'){
    // Sprout's source design has translucent leaf wings and pointed ears.
    draw(outline,1,35,19,23);draw(0xa8d8c1,3,37,15,19,0.78);
    draw(p.trim,4,40,12,2,0.84);draw(p.accent,5,45,10,2,0.82);
    draw(outline,44,35,19,23);draw(0xa8d8c1,46,37,15,19,0.78);
    draw(p.trim,47,40,12,2,0.84);draw(p.accent,48,45,10,2,0.82);
    draw(outline,3,23,13,7);draw(p.skin,5,25,9,3);
    draw(outline,48,23,13,7);draw(p.skin,50,25,9,3);
    draw(p.trim,30,38,5,6);draw(0xffe6a1,31,39,3,3);
  }else if(creatureTrait==='chick'){
    draw(outline,5,48,12,20);draw(p.outfit,7,50,8,16);draw(p.trim,8,53,7,3);
    draw(outline,47,48,12,20);draw(p.outfit,49,50,8,16);draw(p.trim,49,53,7,3);
    draw(outline,29,34,8,5);draw(p.accent,30,35,6,3);
  }else if(creatureTrait==='hedgehog'){
    for(let spike=0;spike<7;spike++){
      const x=8+spike*8;
      draw(outline,x,4-(spike%2)*4,8,12);
      draw(p.hair,x+2,5-(spike%2)*4,4,8);
    }
  }else if(creatureTrait==='moth'){
    draw(outline,0,39,21,30);draw(shade(p.accent,-30),3,42,15,24);draw(p.accent,5,44,11,19,0.86);
    draw(outline,43,39,21,30);draw(shade(p.accent,-30),46,42,15,24);draw(p.accent,48,44,11,19,0.86);
    draw(outline,22,0,7,11);draw(p.trim,24,0,3,9);
    draw(outline,37,0,7,11);draw(p.trim,39,0,3,9);
  }else if(creatureTrait==='axolotl'){
    for(let gill=0;gill<3;gill++){
      const y=20+gill*6;
      draw(outline,2,y,15,5);draw(p.accent,4,y+1,11,3);
      draw(outline,47,y,15,5);draw(p.accent,49,y+1,11,3);
    }
  }else if(creatureTrait==='tanuki'){
    draw(outline,6,3,14,17);draw(hairShade,8,5,10,12);draw(p.hair,9,6,8,10);
    draw(outline,44,3,14,17);draw(hairShade,46,5,10,12);draw(p.hair,47,6,8,10);
    draw(outline,44,65,18,18);draw(hairShade,46,67,14,14);draw(p.hair,48,68,10,12);
    draw(p.trim,50,70,7,2);draw(p.trim,49,75,8,2);draw(p.trim,50,80,7,2);
  }else if(creatureTrait==='ghost'){
    draw(outline,5,50,12,22);draw(p.accent,7,52,8,18,0.58);
    draw(outline,47,50,12,22);draw(p.accent,49,52,8,18,0.58);
    draw(p.trim,9,8,5,3,0.7);draw(p.trim,49,31,4,3,0.7);
  }else if(creatureTrait==='wind-spirit'){
    draw(outline,2,18,12,18);draw(p.trim,4,20,8,14,0.72);
    draw(outline,50,56,13,8);draw(p.accent,52,58,9,4,0.76);
    draw(p.trim,11,6,5,3,0.8);draw(p.trim,49,11,5,3,0.8);
  }

  // Three authored body bases: their shoulder and leg widths are structural, not palette swaps.
  const leftStep = phase === 0 ? -3 : phase === 2 ? 3 : phase === 1 ? -1 : 1;
  const rightStep = -leftStep;
  const legWidth = bodyBase === 'petite' ? 7 : bodyBase === 'tall' ? 11 : 9;
  const leftLegX = 26 - Math.floor(legWidth / 2);
  const rightLegX = 38 - Math.floor(legWidth / 2);
  const leftLegY = 78 + Math.max(0, leftStep);
  const rightLegY = 78 + Math.max(0, rightStep);
  draw(outline, leftLegX - 1, 75, legWidth + 2, 19);
  draw(outline, rightLegX - 1, 75, legWidth + 2, 19);
  draw(skinShade, leftLegX + 1, 78, Math.max(3, legWidth - 3), 12);
  draw(skinShade, rightLegX + 1, 78, Math.max(3, legWidth - 3), 12);
  draw(p.skin, leftLegX + 1, 77, Math.max(3, legWidth - 3), 12);
  draw(p.skin, rightLegX + 1, 77, Math.max(3, legWidth - 3), 12);
  draw(p.trim, leftLegX, 78, legWidth, 3);
  draw(p.trim, rightLegX, 78, legWidth, 3);
  const shoeWidth = bodyBase === 'petite' ? 11 : bodyBase === 'tall' ? 16 : 14;
  draw(outline, leftLegX - 3 + leftStep, leftLegY + 10, shoeWidth + 2, 8);
  draw(outline, rightLegX - 3 + rightStep, rightLegY + 10, shoeWidth + 2, 8);
  draw(0x252a3c, leftLegX - 2 + leftStep, leftLegY + 11, shoeWidth, 5);
  draw(0x252a3c, rightLegX - 2 + rightStep, rightLegY + 11, shoeWidth, 5);
  draw(p.accent, leftLegX + leftStep, leftLegY + 11, 5, 2);
  draw(p.trim, rightLegX + 5 + rightStep, rightLegY + 11, 5, 2);
  draw(0xe8d7c8, leftLegX + leftStep, leftLegY + 15, 8, 1, 0.92);
  draw(0xe8d7c8, rightLegX + 4 + rightStep, rightLegY + 15, 8, 1, 0.92);

  // Torso and garment panels use layered shoulders, waist, hems and material shading.
  const body = OUTFIT_PROFILES[outfitStyle] ?? OUTFIT_PROFILES[0]!;
  for (const [x, y, width, height] of body) {
    draw(outline, x - 1, y - 1, width + 2, height + 2);
    draw(outfitShade, x, y, width, height);
    draw(p.outfit, x + 1, y + 1, Math.max(1, width - 2), Math.max(1, height - 2));
  }
  draw(outfitLight, 18, 49, 10, 3, 0.86);
  draw(outfitLight, 34, 49, 10, 3, 0.78);
  draw(outfitShade, 17, 60, 4, 15, 0.82);
  draw(outfitShade, 43, 60, 4, 15, 0.82);
  draw(p.trim, 17, 68, 30, 3);
  draw(p.accent, 28, 67, 8, 5);
  draw(0xffe8ae, 30, 68, 3, 2);
  draw(outline, 30, 50, 4, 25);
  draw(p.trim, 31, 51, 2, 21);
  draw(0xffffff, 31, 53, 1, 2, 0.76);
  draw(p.trim, 15, 47, 12, 4);
  draw(p.trim, 37, 47, 12, 4);

  // Counter-swing arms: separate sleeves, cuffs, hands and small glove seams.
  const armSwing = pose.action === 'wave'
    ? (pose.frame ?? 0) % 2 === 0 ? -5 : -9
    : pose.action === 'work_craft'
      ? (pose.frame ?? 0) % 2 === 0 ? -1 : 3
      : phase < 0 ? 0 : [2, -2, 1, -1][phase] ?? 0;
  draw(outline, 7, 47 + armSwing, 12, 29);
  draw(outfitShade, 8, 49 + armSwing, 9, 22);
  draw(p.outfit, 9, 49 + armSwing, 7, 19);
  draw(outfitLight, 10, 50 + armSwing, 3, 8, 0.92);
  draw(p.trim, 8, 68 + armSwing, 10, 4);
  draw(skinShade, 9, 72 + armSwing, 8, 9);
  draw(p.skin, 10, 73 + armSwing, 6, 7);
  draw(outline, 45, 47 - armSwing, 12, 29);
  draw(outfitShade, 47, 49 - armSwing, 9, 22);
  draw(p.outfit, 48, 49 - armSwing, 7, 19);
  draw(outfitLight, 49, 50 - armSwing, 3, 8, 0.92);
  draw(p.trim, 46, 68 - armSwing, 10, 4);
  draw(skinShade, 47, 72 - armSwing, 8, 9);
  draw(p.skin, 48, 73 - armSwing, 6, 7);
  draw(p.accent, 11, 76 + armSwing, 3, 2);
  draw(p.accent, 49, 76 - armSwing, 3, 2);

  // Costume family details: garment identity is structural, not a recolored torso.
  if (outfitStyle === 0) {
    draw(outline, 8, 54, 14, 29); draw(outline, 42, 54, 14, 29);
    draw(p.outfit, 10, 56, 10, 24); draw(p.outfit, 44, 56, 10, 24);
    draw(outfitLight, 11, 58, 3, 15); draw(outfitShade, 49, 58, 3, 17);
    draw(p.trim, 10, 82, 12, 2); draw(p.trim, 42, 82, 12, 2);
  } else if (outfitStyle === 1) {
    draw(outline, 11, 72, 42, 12); draw(p.trim, 12, 73, 40, 3);
    draw(p.outfit, 14, 76, 36, 6); draw(outfitLight, 16, 76, 4, 2);
  } else if (outfitStyle === 2) {
    draw(outline, 4, 48, 56, 31); draw(outfitShade, 6, 51, 52, 24);
    draw(p.outfit, 7, 50, 50, 20); draw(outfitLight, 8, 51, 12, 3);
    draw(p.trim, 25, 51, 14, 3); draw(p.accent, 30, 52, 4, 4);
  } else if (outfitStyle === 3) {
    draw(outline, 9, 66, 46, 19); draw(p.outfit, 11, 67, 42, 15);
    draw(outfitLight, 14, 69, 7, 8); draw(p.trim, 11, 82, 42, 3);
    for (let pleat = 0; pleat < 5; pleat += 1) draw(outfitShade, 15 + pleat * 8, 75, 2, 6);
  } else if (outfitStyle === 4) {
    draw(outline, 8, 43, 48, 11); draw(outfitShade, 10, 45, 44, 8);
    draw(p.outfit, 12, 44, 40, 5); draw(p.trim, 15, 49, 34, 2);
    draw(p.accent, 29, 46, 6, 4);
  } else if (outfitStyle === 5) {
    draw(0x4a3a35, 15, 50, 4, 30); draw(p.trim, 17, 51, 2, 26);
    draw(0x4a3a35, 18, 74, 29, 3); draw(p.trim, 20, 75, 23, 1);
    draw(outline, 43, 69, 10, 12); draw(p.trim, 44, 70, 8, 9);
    draw(p.accent, 46, 72, 4, 4);
  } else if (outfitStyle === 6) {
    draw(outline, 20, 47, 25, 36); draw(p.trim, 21, 49, 23, 31);
    draw(p.outfit, 23, 54, 19, 23); draw(outfitLight, 24, 56, 5, 9);
    draw(p.accent, 29, 62, 8, 7); draw(0xf3d38b, 31, 64, 4, 3);
  } else if (outfitStyle === 7) {
    draw(outline, 13, 40, 38, 12); draw(p.trim, 15, 42, 34, 8);
    draw(p.outfit, 19, 50, 26, 25); draw(outfitShade, 20, 58, 4, 15);
    draw(p.accent, 28, 55, 8, 8); draw(0xf4d9a4, 30, 57, 4, 3);
  } else if (outfitStyle === 8) {
    // Short mantle with a high collar and two offset shoulder tails.
    draw(outline, 7, 45, 50, 18); draw(outfitShade, 9, 47, 46, 14);
    draw(p.outfit, 12, 49, 40, 9); draw(p.trim, 17, 48, 30, 3);
    draw(outline, 8, 59, 13, 23); draw(outline, 43, 57, 13, 25);
    draw(p.outfit, 10, 61, 9, 18); draw(p.outfit, 45, 59, 9, 20);
    draw(p.accent, 28, 48, 8, 7); draw(0xffe7ad, 31, 50, 2, 2);
  } else if (outfitStyle === 9) {
    // Split long coat with a visible inner panel and weighted hem.
    draw(outline, 11, 47, 42, 37); draw(outfitShade, 13, 49, 38, 33);
    draw(p.outfit, 15, 50, 34, 27); draw(outline, 29, 52, 6, 31);
    draw(p.trim, 31, 54, 2, 24); draw(p.accent, 19, 58, 7, 5);
    draw(p.trim, 16, 82, 13, 2); draw(p.trim, 35, 82, 13, 2);
  } else if (outfitStyle === 10) {
    // Cropped jacket, reinforced elbows, belt and a side utility pouch.
    draw(outline, 9, 46, 46, 25); draw(p.outfit, 11, 48, 42, 19);
    draw(outfitLight, 13, 49, 11, 3); draw(p.trim, 13, 68, 38, 3);
    draw(outline, 44, 59, 13, 18); draw(p.outfit, 46, 61, 9, 14);
    draw(p.accent, 47, 64, 6, 5); draw(0xf4d9a4, 49, 65, 2, 2);
  } else if (outfitStyle === 11) {
    // Wide-sleeve robe with layered cuffs and a narrow waist cord.
    draw(outline, 3, 48, 58, 27); draw(outfitShade, 5, 50, 54, 22);
    draw(p.outfit, 8, 51, 48, 17); draw(p.trim, 8, 69, 48, 4);
    draw(outline, 26, 50, 12, 31); draw(p.trim, 29, 53, 6, 26);
    draw(p.accent, 30, 62, 4, 5);
  } else if (outfitStyle === 12) {
    // Artisan apron, double pocket and stitched shoulder straps.
    draw(outline, 15, 47, 34, 36); draw(p.trim, 18, 49, 28, 4);
    draw(outline, 20, 56, 24, 24); draw(p.outfit, 22, 58, 20, 20);
    draw(outfitLight, 24, 60, 6, 5); draw(p.accent, 31, 66, 8, 6);
    draw(0xffe3a2, 33, 68, 3, 2); draw(p.trim, 23, 78, 18, 2);
  } else if (outfitStyle === 13) {
    // Layered skirt with five hem pleats and a separate sash.
    draw(outline, 7, 63, 50, 22); draw(outfitShade, 9, 65, 46, 17);
    draw(p.outfit, 11, 65, 42, 13); draw(p.trim, 11, 80, 42, 3);
    for (let pleat = 0; pleat < 5; pleat += 1) draw(outfitLight, 14 + pleat * 8, 70, 2, 8);
    draw(p.accent, 29, 62, 7, 5);
  } else if (outfitStyle === 14) {
    // Scout cloak with diagonal clasp, split cape tips and a reinforced belt.
    draw(outline, 5, 47, 54, 34); draw(outfitShade, 8, 49, 48, 28);
    draw(p.outfit, 10, 50, 44, 22); draw(p.trim, 14, 72, 36, 3);
    draw(outline, 9, 77, 15, 9); draw(outline, 40, 75, 15, 11);
    draw(p.accent, 45, 53, 7, 7); draw(0xffe8ae, 47, 55, 3, 3);
  } else {
    // Padded travel jacket with a high scarf and layered chest panels.
    draw(outline, 10, 44, 44, 37); draw(outfitShade, 12, 46, 40, 32);
    draw(p.outfit, 15, 49, 34, 27); draw(outfitLight, 17, 51, 8, 5);
    draw(p.trim, 14, 45, 36, 4); draw(outline, 28, 56, 8, 19);
    draw(p.accent, 30, 60, 4, 6); draw(0xffedb7, 31, 62, 2, 2);
  }

  // Neck and face are a separate sculpted volume with tonal cheek and chin planes.
  draw(outline, 22, 32, 20, 17);
  draw(skinShade, 24, 34, 16, 13);
  draw(p.skin, 23, 33, 18, 13);
  draw(skinLight, 25, 34, 9, 5, 0.92);
  draw(skinShade, 36, 41, 5, 4, 0.78);
  // Eight actual face silhouettes: jaw width, cheek volume, forehead and chin
  // change independently of skin tone so each resident reads as a different model.
  const headProfile = HEAD_PROFILES[headStyle] ?? HEAD_PROFILES[0]!;
  for (const [x, y, width, height] of headProfile) {
    draw(outline, x - 2, y - 1, width + 4, height + 3);
    draw(skinShade, x, y + 1, width, Math.max(1, height - 1));
    draw(p.skin, x + 1, y, Math.max(1, width - 2), Math.max(1, height - 2));
    draw(skinLight, x + 3, y + 2, Math.max(2, Math.floor(width / 3)), 3, 0.82);
  }
  draw(skinShade, 19, 35, 25, 4, 0.76);
  draw(p.skin, 23, 36, 18, 4, 0.96);
  draw(skinLight, 22, 16, 8, 4, 0.42);

  if (backFacing) {
    draw(outline, 11, 10, 42, 32);
    draw(hairShade, 13, 12, 38, 28);
    draw(p.hair, 15, 13, 34, 24);
    draw(hairLight, 18, 15, 11, 3);
    draw(hairShade, 25, 25, 18, 11, 0.7);
    draw(p.trim, 28, 46, 8, 2);
    draw(p.accent, 31, 49, 3, 3);
  } else {
    // Eye frames, irises, pupils, catchlights and lashes stay readable at normal zoom.
    if (sideFacing) {
      draw(outline, 36, 23, 8, 12);
      draw(0xffffff, 38, 25, 5, 8);
      draw(p.accent, 40, 26, 3, 6);
      draw(0x28243a, 41, 27, 2, 5);
      draw(0xffffff, 40, 26, 2, 2);
      draw(outline, 37, 21, 8, 2);
      draw(outline, 39, 35, 5, 1);
      draw(skinShade, 27, 28, 8, 3, 0.6);
      draw(outline, 43, 34, 2, 2);
      draw(0x9a5968, 39, 38, 5, 2);
    } else {
      const closedEyes=pose.blink||pose.action==='blink'||pose.action==='sleep'||
        faceEmotion==='sleepy'||faceEmotion==='happy';
      if (closedEyes) {
        const eyeLine=faceEmotion==='happy'?0x3a2938:innerLine;
        draw(eyeLine,23,faceEmotion==='happy'?26:28,8,2);
        draw(eyeLine,35,faceEmotion==='happy'?26:28,8,2);
        draw(0xe58e9c,19,33,5,2,faceEmotion==='happy'?0.94:0.72);
        draw(0xe58e9c,42,33,5,2,faceEmotion==='happy'?0.94:0.72);
      } else {
        const emotionEyeBoost=faceEmotion==='surprised'||faceEmotion==='excited'?1:0;
        const eyeHeight=(eyeStyle===0?8:eyeStyle===1?7:eyeStyle===2?9:7)+emotionEyeBoost;
        const eyeWidth=eyeStyle===2?7:eyeStyle===3?5:6;
        const eyeY=faceEmotion==='sad'?25:faceEmotion==='surprised'?20:eyeStyle===1?23:eyeStyle===2?22:23;
        const eyePositions=eyeStyle===3?[25,34]:eyeStyle===2?[23,36]:[24,35];
        for(let eyeIndex=0;eyeIndex<eyePositions.length;eyeIndex+=1){
          const eyeX=eyePositions[eyeIndex]!;
          draw(outline,eyeX-1,eyeY-2,eyeWidth+2,eyeHeight+3);
          draw(0xf7f5f2,eyeX,eyeY,eyeWidth,eyeHeight);
          draw(shade(p.accent,-24),eyeX+1,eyeY+1,Math.max(2,eyeWidth-2),Math.max(2,Math.floor(eyeHeight/2)));
          draw(shade(p.accent,24),eyeX+1,eyeY+Math.floor(eyeHeight/2),Math.max(2,eyeWidth-2),Math.max(2,Math.floor(eyeHeight/2)));
          draw(0x25243a,eyeX+2,eyeY+2,Math.max(2,eyeWidth-3),Math.max(2,eyeHeight-3));
          draw(0xf7f5f2,eyeX+1,eyeY+1,2,2);
          draw(0xf7f5f2,eyeX+eyeWidth-2,eyeY+eyeHeight-2,1,1);
          const browY=faceEmotion==='angry'?eyeY-4:faceEmotion==='sad'?eyeY-1:eyeY-3;
          draw(outline,eyeX-1,browY,eyeWidth+2,2);
          draw(innerLine,eyeX,eyeY+eyeHeight+1,eyeWidth,1);
          if(faceEmotion==='angry')draw(outline,eyeIndex===0?eyeX+2:eyeX-1,browY-2,eyeWidth-1,2);
        }
        if(faceEmotion==='surprised'){
          draw(outline,29,34,7,6);draw(0x582f47,31,35,3,3);draw(0xffc1b1,32,39,2,1);
        }else if(faceEmotion==='sad'){
          draw(outline,30,37,6,2);draw(0xa5c8e8,43,31,2,4,0.86);
        }else if(faceEmotion==='angry'){
          draw(outline,30,35,6,2);draw(0xb85d6e,20,33,5,2,0.6);draw(0xb85d6e,42,33,5,2,0.6);
        }else if(faceEmotion==='excited'){
          draw(p.trim,24,18,2,2);draw(p.trim,42,18,2,2);draw(outline,30,34,6,4);
          draw(0xffd9d0,31,35,3,1);
        }else if(faceEmotion==='curious'){
          draw(outline,30,35,4,1);draw(outline,35,17,6,1);
        }else{
          draw(pose.action==='chat_npc'?0xa44e68:outline,30,35,4,pose.action==='chat_npc'?3:1);
          draw(0xffd9d0,31,35,2,1,0.9);
        }
        draw(skinShade,30,31,3,2,0.4);
      }
    }
  }

  if(creatureTrait==='puppy'&&!backFacing&&!sideFacing){
    // Biscuit's dog muzzle and nose are part of the face silhouette.
    draw(outline,26,32,14,9);draw(0xe7d8bf,28,34,10,5);
    draw(outline,31,31,6,4);draw(0x40313a,32,32,4,3);
    draw(0xf9eee1,30,37,3,2);draw(0xf9eee1,35,37,3,2);
  }

  // Fringe falls over the forehead as independent layers; highlights follow hair volume.
  for (const [x, y, width, height] of FRINGE_PROFILES[hairStyle] ?? FRINGE_PROFILES[0]!) {
    draw(outline, x - 1, y - 1, width + 2, height + 2);
    draw(hairShade, x, y, width, height);
    draw(p.hair, x + 1, y + 1, Math.max(1, width - 2), Math.max(1, height - 2));
  }
  draw(hairLight, 19, 11, 9, 2, 0.95);
  draw(hairLight, 34, 10, 7, 2, 0.86);
  draw(hairShade, 13, 28, 3, 13, 0.9);
  draw(hairLight, 48, 27, 3, 12, 0.9);
  for (let strand = 0; strand < 5; strand += 1) {
    draw(shade(p.hair, 18 - strand * 4), 17 + strand * 7, 17 + (strand % 2) * 2, 1, 8);
  }

  // The signature accessory is a second strong identity cue beside the hairstyle.
  switch (accessoryStyle) {
    case 0: draw(outline, 7, 13, 10, 8); draw(p.accent, 9, 14, 6, 5); draw(0xffedb7, 11, 15, 2, 2); break;
    case 1: draw(outline, 46, 8, 13, 7); draw(p.trim, 48, 10, 9, 3); draw(p.accent, 51, 8, 3, 7); break;
    case 2: draw(outline, 16, 20, 32, 3); draw(p.trim, 18, 21, 28, 1); draw(p.accent, 30, 18, 5, 5); break;
    case 3: draw(outline, 6, 18, 8, 13); draw(p.trim, 8, 20, 4, 8); draw(p.accent, 9, 22, 2, 3); break;
    case 4: draw(outline, 48, 16, 9, 11); draw(p.trim, 50, 18, 5, 7); draw(p.accent, 51, 20, 3, 3); break;
    case 5: draw(outline, 16, 3, 31, 5); draw(p.trim, 18, 4, 27, 2); draw(p.accent, 29, 2, 6, 5); break;
    case 6: draw(outline, 24, 0, 17, 4); draw(p.trim, 26, 1, 13, 1); draw(p.accent, 32, 0, 4, 4); break;
    case 7: draw(outline, 9, 7, 14, 7); draw(p.trim, 11, 8, 10, 4); draw(p.accent, 13, 7, 5, 5); break;
    case 8: draw(outline, 43, 4, 15, 10); draw(p.outfit, 45, 6, 11, 6); draw(p.accent, 48, 7, 6, 3); break;
    case 9: draw(outline, 25, 44, 15, 9); draw(p.trim, 27, 46, 11, 5); draw(p.accent, 30, 47, 5, 3); break;
    case 10: draw(outline, 4, 44, 15, 15); draw(p.outfit, 6, 46, 11, 11); draw(p.trim, 8, 48, 7, 2); break;
    case 11: draw(outline, 44, 60, 14, 16); draw(p.outfit, 46, 62, 10, 12); draw(p.trim, 47, 65, 8, 2); break;
    case 12: draw(outline, 7, 6, 7, 13); draw(p.trim, 9, 8, 3, 8); draw(p.accent, 8, 8, 2, 3); break;
    case 13: draw(outline, 43, 17, 13, 10); draw(p.trim, 45, 19, 9, 6); draw(p.accent, 48, 20, 4, 3); break;
    case 14: draw(outline, 18, 46, 28, 6); draw(p.trim, 20, 47, 24, 2); draw(p.accent, 31, 45, 5, 5); break;
    default: draw(outline, 45, 6, 13, 15); draw(p.hair, 47, 8, 9, 11); draw(p.accent, 49, 10, 5, 3); break;
  }

  // Character-specific identity anchors from the visual reference sheets.
  // These are native geometry accents attached to the rig, not source-image crops.
  switch(character.id){
    case 'npc_mira':
      // Gold circlet + blue gem, teal scarf, cross-body guide satchel and bright hem.
      draw(outline,15,7,34,5);draw(p.trim,17,8,30,2);draw(outline,29,4,8,8);
      draw(0x3b76b6,31,5,4,5);draw(0xc5e7ff,32,6,2,2);
      draw(outline,17,42,30,8);draw(0x287d85,19,44,26,5);draw(0x5dc0bb,21,44,20,2);
      for(let step=0;step<7;step++)draw(0x4a342e,20+step*4,53+step*3,3,3);
      draw(outline,44,63,15,18);draw(0x76503d,46,65,11,14);draw(p.trim,48,68,7,2);
      draw(0xf1e8dc,16,86,34,3);draw(0xd5c9b6,20,89,26,2);break;
    case 'npc_pip':
      // Twin brass goggles, mint field jacket, cross strap and tool pouch.
      draw(outline,12,4,17,11);draw(0x8f7956,14,6,12,7);draw(0xaadce5,16,7,8,4);
      draw(outline,36,4,17,11);draw(0x8f7956,38,6,12,7);draw(0xaadce5,40,7,8,4);
      draw(outline,18,52,28,5);draw(0x2e6f64,20,54,24,2);
      for(let step=0;step<5;step++)draw(0x76503d,19+step*5,55+step*4,2,3);
      draw(outline,43,66,16,17);draw(0x6c503a,45,68,12,13);draw(p.trim,47,71,8,2);
      draw(0xc5e7eb,50,76,3,3);break;
    case 'npc_mochi':
      // Pink baker dress and cream apron; the flower clip is the key hair detail.
      draw(outline,45,8,13,12);draw(0xf2cf73,47,10,9,8);draw(0x8c4c78,49,11,5,5);
      draw(p.accent,50,10,3,3);draw(p.trim,54,13,3,3);
      draw(outline,17,52,30,32);draw(p.outfit,19,54,26,27);
      draw(outline,23,60,18,23);draw(0xf4e8d2,25,62,14,18);
      draw(p.trim,27,65,10,2);draw(p.trim,27,71,10,2);draw(p.trim,27,77,10,2);
      draw(outline,17,46,9,16);draw(0xf3e9d9,19,48,5,12);
      draw(outline,39,46,9,16);draw(0xf3e9d9,41,48,5,12);
      draw(0xf3e9d9,21,86,22,3);break;
    case 'npc_lumi':
      // Star hood and crescent mantle around the sky-blue tunic.
      draw(outline,8,7,48,15);draw(0x243c62,10,9,44,11);draw(0x395c86,14,10,36,7);
      draw(outline,7,18,10,32);draw(0x31517c,9,20,6,27);
      draw(outline,47,18,10,32);draw(0x31517c,49,20,6,27);
      for(const [x,y] of [[14,57],[22,66],[40,58],[47,72],[29,75]]){draw(0xffe5a1,x,y,2,2);draw(0xe8f2ff,x+2,y+2,1,1);}
      draw(0xf6dc91,31,46,6,6);draw(0x2c4268,32,48,4,3);draw(0xffefc0,33,47,2,4);
      draw(outline,21,57,26,4);draw(0x8aaed0,23,59,22,2);break;
    case 'npc_fern':
      // Leaf circlet, long green mantle and turquoise botanical pendant.
      draw(outline,11,4,10,17);draw(0x7b9d60,13,6,6,12);draw(p.accent,14,7,4,7);
      draw(outline,45,1,10,19);draw(0x7b9d60,47,3,6,13);draw(p.accent,48,4,4,7);
      draw(outline,12,50,40,30);draw(p.outfit,14,52,36,25);draw(p.trim,17,55,30,3);
      draw(outline,27,57,12,26);draw(p.trim,29,60,8,20);
      draw(0x4b8990,30,43,7,8);draw(0x9fe2d1,32,45,3,4);
      draw(p.accent,18,82,5,3);draw(p.accent,45,82,5,3);break;
    case 'npc_bram':
      // Rust-red travel coat, crossing harness, belt and cyan utility satchel.
      draw(outline,16,51,32,32);draw(0x8e4938,18,53,28,26);
      draw(0x4a302d,20,54,4,23);draw(0x4a302d,42,54,4,23);
      for(let step=0;step<7;step++)draw(0xb68d55,21+step*3,54+step*4,2,3);
      draw(outline,42,64,17,20);draw(0x465b68,44,66,13,16);
      draw(0x3d9eaa,47,69,7,7);draw(0xc3f0eb,49,71,3,3);
      draw(outline,24,81,20,5);draw(0xc69b62,26,83,16,2);break;
    case 'npc_nori':
      // Teal courier jacket, dark collar, cross-body satchel and water gem.
      draw(outline,16,50,34,32);draw(0x267c80,18,52,30,26);
      draw(0x174d5c,21,53,6,9);draw(0x174d5c,39,53,6,9);
      draw(outline,42,65,17,19);draw(0x654a3d,44,67,13,15);
      draw(p.trim,46,69,9,2);draw(0x4a9dac,48,73,5,6);draw(0xb7e6ec,49,74,2,3);
      draw(outline,24,55,18,4);draw(0xc6ddd9,26,57,14,2);break;
    case 'npc_tofu':
      // Silver cloud hair, soft blue scarf, cream cloud-cloak and blue gem.
      draw(outline,15,41,35,10);draw(0xdcecf0,17,43,31,6);draw(0xf5f1e6,21,43,23,3);
      draw(outline,16,52,32,32);draw(0xf3eee1,18,54,28,26);
      for(const [x,y] of [[20,61],[39,67],[24,78],[42,81]]){draw(0xd9eaf0,x,y,4,2);draw(0xf8f5eb,x+2,y-2,3,2);}
      draw(0x78b4c3,31,48,5,7);draw(0xbce3ed,32,49,3,4);
      draw(outline,18,85,29,4);draw(0xe3d9ca,21,87,23,2);break;
    case 'npc_kiko':
      // Fox scout's orange tunic, dark neckerchief, chest harness and pouch.
      draw(outline,18,40,28,9);draw(0x2f2b39,20,42,24,5);draw(0xc1a46b,29,43,6,2);
      draw(outline,16,52,34,30);draw(0xc56a2f,18,54,30,26);
      for(let step=0;step<6;step++)draw(0x593d30,20+step*4,56+step*4,2,3);
      draw(outline,43,68,16,17);draw(0x744d36,45,70,12,13);
      draw(0xd5a65b,48,73,6,4);break;
    case 'npc_puddle':
      // Pond sprite's leaf hood, reed-coloured cloak and aqua seed charm.
      draw(outline,8,10,48,18);draw(0x276d51,10,12,44,14);
      draw(0x4c9d76,14,14,36,9);draw(p.accent,20,16,5,5);draw(p.accent,40,16,5,5);
      draw(outline,15,51,34,32);draw(0x27794f,17,53,30,27);
      draw(0x83b86a,21,56,22,3);draw(0xe1d89b,24,64,16,2);
      draw(outline,29,44,10,11);draw(0x4c9caa,31,46,6,7);draw(0xc0edf0,32,47,3,3);
      draw(outline,44,71,15,12);draw(0x318a68,46,73,11,8);break;
    case 'npc_wisp':
      // Pale spirit under a midnight star cloak, with two tiny candle flames.
      draw(outline,13,49,38,34);draw(0x27304e,15,51,34,28);draw(0x3a4770,19,54,26,19);
      for(const [x,y] of [[20,60],[44,58],[25,73],[42,78],[32,55]]){draw(0xf3d994,x,y,2,2);draw(0xa9d9ed,x+2,y+2,1,1);}
      draw(outline,10,62,8,14);draw(0x8e8ca9,12,64,4,10);draw(0xf7d98b,13,61,2,4);
      draw(outline,48,62,8,14);draw(0x8e8ca9,50,64,4,10);draw(0xf7d98b,51,61,2,4);
      draw(0xc2b6eb,8,77,4,5,0.72);draw(0xc2b6eb,52,80,4,4,0.72);break;
    case 'npc_sunny':
      // Orange ponytail, sunflower clip, yellow field vest and garden pockets.
      draw(outline,44,4,15,16);draw(0xe58b2e,46,6,11,12);draw(0xf2bb4a,49,8,6,7);
      draw(outline,43,12,13,13);draw(0xf4d16f,45,14,9,9);draw(0x9f7735,48,17,4,4);
      draw(outline,16,52,32,25);draw(0xe7b84f,18,54,28,21);
      draw(0xffe4a0,21,56,22,3);draw(outline,19,65,9,11);draw(0x9a6c3b,21,67,5,7);
      draw(outline,39,65,9,11);draw(0x9a6c3b,41,67,5,7);break;
    case 'npc_biscuit':
      // Shaggy puppy ears, cream muzzle and a sage bakery apron.
      draw(outline,16,44,31,9);draw(0x8f6a43,18,46,27,5);
      draw(outline,17,51,31,31);draw(0x517767,19,53,27,25);
      draw(0xf0e2c9,23,59,18,20);draw(0x9fbca0,25,61,14,2);
      draw(0xc79750,43,69,10,11);draw(0x6c4a35,45,71,6,7);
      draw(outline,29,72,8,6);draw(0xf0bb72,30,73,6,4);break;
    case 'npc_pebble':
      // Surveyor's lavender field jacket, satchel, magnifier and mineral shards.
      draw(outline,43,55,13,18);draw(0x7f718f,45,57,9,14);draw(0x9eb2c1,48,60,4,5);
      draw(outline,15,53,34,29);draw(0x7d7890,17,55,30,24);
      draw(0x554b66,20,59,22,4);draw(0xb5a18b,22,61,18,2);
      draw(outline,42,72,17,15);draw(0x72543d,44,74,13,11);draw(0x9ec3d0,47,77,7,5);
      draw(outline,8,57,12,12);draw(0x9ba8b2,10,59,8,8);draw(0xd9e9e8,12,61,4,4);
      draw(0x56b3c0,28,85,3,3);draw(0xb18cdb,35,84,3,4);break;
    case 'npc_berry':
      // Berry-gatherer hood, warm scarf and woven fruit basket.
      draw(outline,44,8,12,12);draw(0x8a3d59,46,10,8,8);draw(p.accent,49,8,3,3);draw(p.trim,50,6,2,3);
      draw(outline,16,43,32,10);draw(0x9f816a,18,45,28,6);
      draw(outline,16,54,34,29);draw(0x6d5260,18,56,30,25);draw(0x9f9a87,22,58,22,4);
      draw(outline,42,69,18,17);draw(0x855f42,44,71,14,13);
      draw(0xb85e78,46,74,4,4);draw(0x6d995a,51,73,4,5);draw(0xe4b6a1,55,76,2,2);break;
    case 'npc_clover':
      // Green travel cloak, leaf clasp, backpack and hanging gem charms.
      draw(outline,44,2,15,14);draw(p.accent,47,5,4,5);draw(p.accent,52,5,4,5);
      draw(p.accent,47,10,4,4);draw(p.accent,52,10,4,4);draw(p.trim,50,8,3,4);
      draw(outline,12,51,40,32);draw(0x47704a,14,53,36,27);draw(0x8dab72,18,57,28,3);
      draw(outline,42,58,17,25);draw(0x6d5a44,44,60,13,21);
      draw(0x54a7b0,47,68,5,5);draw(0xd7be68,52,74,4,5);break;
    case 'npc_miso':
      // High hair bun, rust-orange cook jacket, cream apron and teal waist sash.
      draw(outline,18,0,28,10);draw(0x4a322b,20,2,24,6);draw(p.trim,26,3,10,2);
      draw(outline,15,52,34,30);draw(0xb85e34,17,54,30,26);
      draw(outline,22,60,20,22);draw(0xf1e4c9,24,62,16,18);
      draw(0x287c83,19,79,28,5);draw(0x6db6b2,22,80,22,2);
      draw(0x714b38,48,70,8,11);draw(0xd7c8a6,50,72,4,7);break;
    case 'npc_button':
      // Purple-haired tailor, flower clip, lilac pinafore, blouse cuffs and pocket.
      draw(outline,45,2,14,13);draw(0xa88bc8,47,4,10,9);draw(0xe8c9e8,49,6,5,5);
      draw(p.accent,51,7,3,3);draw(0xf3e8d5,17,53,30,28);
      draw(outline,18,57,30,26);draw(0x8a6ca1,20,59,26,22);
      draw(0xb69bc9,22,62,22,2);draw(0x60486e,22,67,4,3);draw(0x60486e,38,67,4,3);
      draw(outline,23,72,18,10);draw(0xb69bc9,25,74,14,6);draw(0xe6d6ed,27,75,10,1);break;
    case 'npc_sprout':
      // Leaf dress, pointed fairy ears, seed medallion and visible glassy wings.
      draw(outline,14,52,34,32);draw(0x78a854,16,54,30,27);
      draw(0xa7cf77,18,57,26,3);draw(0x5f8945,20,72,22,7);
      draw(outline,27,42,12,14);draw(0xd8b65f,29,44,8,10);draw(0xffe9a4,31,46,4,4);break;
    case 'npc_bubbles':
      // Bubble scientist's goggles, aqua lab coat, belt bottles and wand.
      draw(outline,13,3,39,10);draw(0x8796ad,16,5,13,6);draw(0x9ac8d1,18,6,9,4);
      draw(0x8796ad,36,5,13,6);draw(0x9ac8d1,38,6,9,4);
      draw(outline,14,52,36,31);draw(0x4a9ca0,16,54,32,27);
      draw(0xd2e7db,21,58,22,3);draw(0x26757a,20,76,25,4);
      draw(outline,45,65,14,18);draw(0xd0e8e8,47,67,10,14);
      draw(0x8bd2db,49,70,6,7);draw(0xe8f9ef,51,71,2,2);
      draw(0x8bd2db,4,26,4,4,0.65);draw(0x8bd2db,58,18,4,4,0.65);break;
  }


  // A 24-bit tailor mark becomes a tiny woven motif on the sash, not a palette-only swap.
  const motif = idHash >>> 8;
  for (let bit = 0; bit < 24; bit += 1) {
    const x = 21 + (bit % 8) * 3;
    const y = 70 + Math.floor(bit / 8) * 2;
    const set = ((motif >>> bit) & 1) === 1;
    draw(set ? p.accent : p.trim, x, y, set ? 2 : 1, 1, 0.94);
  }

  // Back-view model gets its own fabric treatment and backpack/coat construction.
  if (backFacing) {
    draw(outline, 15, 47, 34, 32);
    draw(p.outfit, 18, 49, 28, 27);
    draw(outfitShade, 20, 60, 24, 15);
    draw(p.trim, 25, 49, 14, 3);
    draw(p.accent, 29, 52, 6, 6);
    draw(outline, 41, 52, 14, 24);
    draw(p.outfit, 43, 54, 10, 20);
    draw(p.trim, 45, 58, 6, 2);
    draw(p.trim, 26, 74, 12, 2);
    draw(p.hair, 13, 14, 38, 29);
    draw(hairShade, 17, 34, 30, 8);
    draw(hairLight, 19, 17, 12, 3);
  }

  // Procedural actions share this base rig; only the active pose planes are redrawn.
  if (pose.action === 'wave') {
    draw(outline, 44, 25, 13, 25);
    draw(outfitShade, 47, 27, 8, 18);
    draw(p.outfit, 48, 27, 6, 16);
    draw(outline, 46, 20, 9, 10);
    draw(p.skin, 48, 21, 6, 8);
    for (let finger = 0; finger < 3; finger += 1) draw(p.skin, 48 + finger * 2, 16 + (finger % 2), 2, 6);
  } else if (pose.action === 'work_craft') {
    draw(0x704f39, 49, 43, 3, 29);
    draw(0x8d99a4, 45, 40, 11, 7);
    draw(0xd4e1e8, 47, 41, 7, 2);
    draw(shade(p.accent, 38), 46, 39, 9, 2, 0.9);
    const particleFrame = pose.frame ?? 0;
    draw(0xf5d487, 55 + (particleFrame % 2) * 2, 36 - (particleFrame % 3), 2, 2, 0.9);
    draw(0xffe8b5, 58 - (particleFrame % 2) * 2, 32 + (particleFrame % 3), 1, 2, 0.82);
    draw(p.accent, 52 + (particleFrame % 3), 29 - (particleFrame % 2), 2, 1, 0.82);
  }
  // Activity-specific silhouettes make each resident's scheduled task
  // readable even at 16×32: these are drawn into the body rig, not shown as
  // detached source-sheet props masquerading as animation frames.
  if(pose.action==='sit'){
    draw(outline,17,77,30,12);draw(outfitShade,19,79,26,8);
    draw(outline,12,70,14,15);draw(p.outfit,14,72,10,10);
    draw(outline,37,70,14,15);draw(p.outfit,39,72,10,10);
    draw(outline,20,84,28,8);draw(0x252a3c,22,86,24,4);
    draw(p.trim,22,82,22,2);
  }else if(pose.action==='sleep'){
    draw(outline,43,15,15,8);draw(p.trim,46,17,9,3);
    const sleepFrame=(pose.frame??0)%3;
    draw(0xf1e9c4,54-sleepFrame*2,8-sleepFrame*2,3,2,0.94);
    draw(0xf1e9c4,59-sleepFrame*2,4-sleepFrame*2,2,2,0.82);
  }else if(pose.action==='read'){
    draw(outline,15,61,35,20);draw(0xeadfc8,18,64,14,14);draw(0xf7f1dd,33,64,14,14);
    draw(p.trim,20,66,9,2);draw(p.accent,20,70,8,2);
    draw(p.trim,35,66,9,2);draw(p.accent,35,70,8,2);
    draw(outline,29,63,4,15);draw(p.outfit,30,65,2,11);
  }else if(pose.action==='garden'){
    draw(outline,45,66,15,12);draw(0x8a9eaa,48,68,9,8);
    draw(p.trim,51,65,5,3);draw(outline,54,61,5,7);
    const waterFrame=(pose.frame??0)%3;
    draw(0x83d4e5,57,72+waterFrame,2,3);draw(0x83d4e5,60,75-waterFrame,2,3);
    draw(p.accent,45,78,3,2);
  }else if(pose.action==='cook'){
    draw(outline,14,64,39,17);draw(0xc7d5d6,17,67,33,10);
    draw(outline,23,62,22,4);draw(p.trim,25,63,18,2);
    draw(p.accent,30,66,7,5);draw(0xffe5a4,32,65,3,2);
    draw(outline,50,58,5,8);draw(p.trim,52,58,2,7);
  }else if(pose.action==='fish'){
    draw(outline,46,39,4,36);draw(0x8d633f,47,40,2,31);
    draw(outline,49,38,13,3);draw(p.trim,50,39,10,1);
    draw(0x9bd9e5,61,41,1,18,0.9);draw(0x9bd9e5,58,58,4,3,0.9);
    draw(p.accent,55,73,5,4);draw(0xf4e1a1,56,74,3,2);
  }else if(pose.action==='stargaze'){
    draw(outline,45,25,12,23);draw(p.outfit,47,27,8,19);
    draw(outline,47,19,8,10);draw(p.skin,49,20,5,7);
    draw(outline,51,12,4,8);draw(p.trim,52,12,2,6);
    draw(0xf6dc91,58,7,4,4);draw(0xfaf0c4,59,5,2,8);draw(0xfaf0c4,56,8,8,2);
  }else if(pose.action==='celebrate'||pose.action==='emote'){
    draw(outline,4,37,13,26);draw(p.outfit,6,39,9,20);
    draw(outline,47,37,13,26);draw(p.outfit,49,39,9,20);
    draw(outline,7,28,8,14);draw(p.skin,9,29,5,11);
    draw(outline,50,27,8,15);draw(p.skin,52,28,5,12);
    const sparkle=(pose.frame??0)%2;
    draw(0xffdf87,3+sparkle*2,19,3,3);draw(0xffdf87,56-sparkle*2,17,3,3);
    draw(0xfff0bd,30,7+sparkle*2,3,3);
  }

  if (pose.winter) {
    draw(outline, 16, 4, 32, 10);
    draw(0xdce5ec, 18, 3, 28, 7);
    draw(0xf7f5f2, 23, 4, 17, 2, 0.9);
    draw(outline, 16, 43, 32, 8);
    draw(0x8fa8b8, 18, 44, 28, 5);
    draw(0xdce5ec, 19, 44, 26, 2);
  }

  // Stable shoe highlights and four readable footfall silhouettes.
  if (phase >= 0) {
    draw(outline, 14 + leftStep, 91, 18, 8);
    draw(outline, 33 + rightStep, 91, 18, 8);
    draw(0x252a3c, 16 + leftStep, 92, 14, 5);
    draw(0x252a3c, 35 + rightStep, 92, 14, 5);
    draw(p.accent, 19 + leftStep, 93, 6, 2);
    draw(p.trim, 38 + rightStep, 93, 6, 2);
  }
}
