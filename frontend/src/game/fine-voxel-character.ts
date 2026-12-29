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
  /** Explicit styles are reserved for player-owned characters; resident IDs retain authored overrides. */
  style?: FineVoxelCharacterStyleIndices;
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
  npc_soda:   {hair:3,outfit:9,accessory:10,eye:1,head:3},
  npc_lilac:  {hair:4,outfit:2,accessory:11,eye:2,head:2},
  npc_oreo:   {hair:3,outfit:9,accessory:6,eye:1,head:1},
  npc_moonie: {hair:4,outfit:2,accessory:7,eye:1,head:3},
  npc_rusty:  {hair:6,outfit:9,accessory:10,eye:1,head:2},
  npc_poppy:  {hair:3,outfit:9,accessory:8,eye:2,head:0},
  npc_sprinkles:{hair:5,outfit:2,accessory:11,eye:1,head:0},
  npc_kiwi:{hair:3,outfit:10,accessory:10,eye:2,head:4},
  npc_snowdrop:{hair:3,outfit:13,accessory:9,eye:1,head:2},
  npc_taffy:{hair:4,outfit:2,accessory:5,eye:2,head:0},
  npc_rocket:{hair:14,outfit:8,accessory:6,eye:1,head:0},
  npc_mint:{hair:4,outfit:14,accessory:7,eye:1,head:4},
  npc_doodle:{hair:14,outfit:9,accessory:4,eye:1,head:3},
  npc_pancake:{hair:3,outfit:10,accessory:3,eye:2,head:1},
  npc_ripple:{hair:4,outfit:9,accessory:10,eye:1,head:1},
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
  npc_iris:{hair:6,outfit:15,accessory:5,eye:0,head:7},
  // Role-guided native rescue portraits: these nine numbered source pairings
  // visibly depict the wrong occupation, so the stable roster palette/role is
  // used for a hand-authored fallback while the original source stays archived.
  npc_aster:{hair:4,outfit:14,accessory:5,eye:1,head:2},
  npc_velvet:{hair:8,outfit:3,accessory:10,eye:2,head:1},
  npc_saffron:{hair:6,outfit:12,accessory:12,eye:1,head:4},
  npc_orbit:{hair:14,outfit:10,accessory:8,eye:1,head:3},
  npc_thistle:{hair:9,outfit:14,accessory:12,eye:2,head:5},
  npc_cinder:{hair:5,outfit:12,accessory:3,eye:1,head:5},
  npc_postmark:{hair:8,outfit:9,accessory:10,eye:2,head:3},
  npc_echo:{hair:13,outfit:11,accessory:5,eye:3,head:2},
  npc_fennel:{hair:6,outfit:12,accessory:7,eye:1,head:0}
});

/** NPCs with a hand-authored native-pixel identity pass; source images are reference only. */
export const NEXUS_NATIVE_IDENTITY_REDRAW_IDS:readonly string[]=Object.freeze([
  'npc_mira',
  'npc_pip',
  'npc_mochi',
  'npc_lumi',
  'npc_comet',
  'npc_maple',
  'npc_cocoa',
  'npc_daisy',
  'npc_socks',
  'npc_soda',
  'npc_lilac',
  'npc_oreo',
  'npc_moonie',
  'npc_rusty',
  'npc_poppy',
  'npc_sprinkles',
  'npc_kiwi',
  'npc_snowdrop',
  'npc_taffy',
  'npc_rocket',
  'npc_mint',
  'npc_doodle',
  'npc_pancake',
  'npc_ripple',
  'npc_fern',
  'npc_bram',
  'npc_nori',
  'npc_tofu',
  'npc_kiko',
  'npc_puddle',
  'npc_wisp',
  'npc_sunny',
  'npc_biscuit',
  'npc_pebble',
  'npc_berry',
  'npc_clover',
  'npc_miso',
  'npc_button',
  'npc_sprout',
  'npc_bubbles',
  'npc_marsh',
  'npc_tinsel',
  'npc_ginger',
  'npc_peko',
  'npc_sol',
  'npc_mistral',
  'npc_peri',
  'npc_emberly',
  'npc_aster','npc_velvet','npc_saffron','npc_orbit','npc_thistle',
  'npc_cinder','npc_postmark','npc_echo','npc_fennel'
]);

/** Native style profiles are not proof that a numbered source sheet is correctly paired. */
export const NEXUS_REFERENCE_GUIDED_CHARACTER_IDS:readonly string[]=Object.freeze([
  'npc_mira','npc_pip','npc_mochi','npc_lumi','npc_comet','npc_maple','npc_cocoa','npc_daisy',
  'npc_socks','npc_soda','npc_lilac','npc_oreo','npc_moonie','npc_rusty','npc_poppy','npc_sprinkles',
  'npc_fern','npc_bram','npc_nori','npc_tofu','npc_kiko','npc_puddle','npc_wisp','npc_sunny',
  'npc_biscuit','npc_pebble','npc_berry','npc_clover','npc_miso','npc_button','npc_sprout','npc_bubbles',
  'npc_kiwi','npc_snowdrop','npc_taffy','npc_rocket','npc_mint','npc_doodle','npc_pancake','npc_ripple'
]);

/** Exact dedicated-name or canonical Magnific source associations (4 + 8). */
/** Canonical-role rescue art for nine provisional sheets with confirmed visible occupation mismatch. This does not verify or remap their original source files. */
export const NEXUS_ROLE_GUIDED_RESCUE_IDS:readonly string[]=Object.freeze([
  'npc_aster','npc_velvet','npc_saffron','npc_orbit','npc_thistle',
  'npc_cinder','npc_postmark','npc_echo','npc_fennel'
]);

export const NEXUS_VERIFIED_REFERENCE_SOURCE_IDS:readonly string[]=Object.freeze([
  'npc_mira','npc_pip','npc_mochi','npc_lumi',
  'npc_marsh','npc_tinsel','npc_ginger','npc_peko','npc_sol','npc_mistral','npc_peri','npc_emberly'
]);

/** Supplemental Magnific boards match these canonical identities; five still carry art-quality review flags. */
export const NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS:readonly string[]=Object.freeze([
  'npc_fern','npc_bram','npc_nori','npc_tofu','npc_kiko','npc_puddle','npc_wisp','npc_sunny',
  'npc_biscuit','npc_pebble','npc_berry','npc_clover','npc_miso','npc_button','npc_sprout','npc_bubbles'
]);

/** The five supplemental boards with remaining species, face, pose, or uniqueness notes. */
export const NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS:readonly string[]=Object.freeze([
  'npc_bram','npc_puddle','npc_wisp','npc_berry','npc_sprout'
]);

/** Numbered files are connected to these IDs in the current runtime, but likeness has not been owner-verified. */
export const NEXUS_RUNTIME_MAPPED_SOURCE_IDS:readonly string[]=Object.freeze([
  'npc_comet','npc_maple','npc_cocoa','npc_daisy','npc_socks','npc_soda',
  'npc_lilac','npc_oreo','npc_moonie','npc_rusty','npc_poppy','npc_sprinkles'
]);

/** Twelve numbered sheets visually cross-checked against each resident's canonical role, key props and palette for this preview. Owner sign-off remains pending. */
export const NEXUS_VISUALLY_REVIEWED_RUNTIME_SOURCE_IDS:readonly string[]=Object.freeze([
  ...NEXUS_RUNTIME_MAPPED_SOURCE_IDS
]);

/** These 40 numbered-sheet pairings remain provisional order/role matches. */
export const NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS:readonly string[]=Object.freeze([
  'npc_kiwi','npc_snowdrop','npc_taffy','npc_rocket','npc_mint','npc_doodle','npc_pancake','npc_ripple',
  'npc_fable','npc_coral','npc_waffle','npc_finch','npc_ember','npc_mallow','npc_sushi','npc_tulip',
  'npc_zuzu','npc_bean','npc_captain','npc_locket','npc_fizz','npc_sable','npc_momo','npc_peep',
  'npc_acorn','npc_moth','npc_bloop','npc_kumo','npc_aster','npc_velvet','npc_saffron','npc_quill',
  'npc_iris','npc_orbit','npc_marina','npc_thistle','npc_cinder','npc_postmark','npc_echo','npc_fennel'
]);

/** Only exact named sources and supplemental boards without outstanding identity/art flags are enabled in Nexus City. */
export const NEXUS_PLAYABLE_SOURCE_ART_IDS:readonly string[]=Object.freeze([
  ...NEXUS_VERIFIED_REFERENCE_SOURCE_IDS,
  ...NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS.filter(id=>!NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS.includes(id)),
  ...NEXUS_VISUALLY_REVIEWED_RUNTIME_SOURCE_IDS
]);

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
export function isValidFineVoxelCharacterStyleIndices(value: unknown): value is FineVoxelCharacterStyleIndices {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const keys = ['hair', 'outfit', 'accessory', 'eye', 'head'];
  return Object.keys(candidate).length === keys.length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(candidate, key)) &&
    Number.isSafeInteger(candidate.hair) && (candidate.hair as number) >= 0 && (candidate.hair as number) < 16 &&
    Number.isSafeInteger(candidate.outfit) && (candidate.outfit as number) >= 0 && (candidate.outfit as number) < 16 &&
    Number.isSafeInteger(candidate.accessory) && (candidate.accessory as number) >= 0 && (candidate.accessory as number) < 16 &&
    Number.isSafeInteger(candidate.eye) && (candidate.eye as number) >= 0 && (candidate.eye as number) < 4 &&
    Number.isSafeInteger(candidate.head) && (candidate.head as number) >= 0 && (candidate.head as number) < 8;
}

export function resolveFineVoxelCharacterStyleIndices(character: Pick<FineVoxelCharacter, 'id' | 'style'>): FineVoxelCharacterStyleIndices {
  return character.style && isValidFineVoxelCharacterStyleIndices(character.style)
    ? { ...character.style }
    : getFineVoxelCharacterStyleIndices(character.id);
}

/** Stable horizontal profile for the native 16×32 chibi rig. */
export function getFineVoxelCharacterHorizontalScale(
  bodyBase:CharacterBodyBase,
  sourceTop:number,
  sideLimb=false
):number{
  const headScale=bodyBase==='petite'?0.78:bodyBase==='tall'?0.72:0.75;
  const shoulderScale=bodyBase==='petite'?0.52:bodyBase==='tall'?0.62:0.58;
  const waistScale=bodyBase==='petite'?0.44:bodyBase==='tall'?0.52:0.49;
  const hipScale=bodyBase==='petite'?0.54:bodyBase==='tall'?0.64:0.60;
  const armScale=bodyBase==='petite'?0.72:bodyBase==='tall'?0.82:0.78;
  const legScale=bodyBase==='petite'?0.78:bodyBase==='tall'?1.00:0.94;
  if(sourceTop<80)return headScale;
  if(sourceTop>=150)return legScale;
  if(sideLimb)return armScale;
  if(sourceTop<104)return shoulderScale;
  if(sourceTop<132)return waistScale;
  return hipScale;
}

/**
 * Draw the lower-right shaded side plane behind a front-facing actor.
 * The front plane is drawn separately afterwards, so identity pixels remain
 * exact while both source and native rigs gain the same small 2.5D thickness.
 */
export function drawFineVoxelCharacterDepthSide(
  graphics:Phaser.GameObjects.Graphics,
  centerX:number,
  centerY:number,
  character:FineVoxelCharacter,
  walkFrame=0,
  facing:ActorFacingDirection='down',
  pose:FineVoxelCharacterPose={},
  horizontalOutputScale=1
):void{
  const darken=(color:number):number=>{
    const red=Math.round(((color>>>16)&0xff)*0.42);
    const green=Math.round(((color>>>8)&0xff)*0.42);
    const blue=Math.round((color&0xff)*0.42);
    return quantizePixelColor((red<<16)|(green<<8)|blue);
  };
  const sideCharacter:FineVoxelCharacter={
    ...character,
    palette:{
      skin:darken(character.palette.skin),
      hair:darken(character.palette.hair),
      outfit:darken(character.palette.outfit),
      trim:darken(character.palette.trim),
      accent:darken(character.palette.accent)
    }
  };
  drawFineVoxelCharacter(
    graphics,centerX+1,centerY+1,sideCharacter,walkFrame,facing,pose,horizontalOutputScale
  );
}

export function drawFineVoxelCharacter(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  character: FineVoxelCharacter,
  walkFrame = 0,
  facing: ActorFacingDirection = 'down',
  pose: FineVoxelCharacterPose = {},
  horizontalOutputScale = 1
): void {
  const p = character.palette;
  const idHash = hashIdentity(character.id);
  const styleIndices = character.style && isValidFineVoxelCharacterStyleIndices(character.style)
    ? { ...character.style }
    : getFineVoxelCharacterStyleIndices(character.id);
  const bodyBase = character.bodyBase ?? 'standard';
  // Tall residents need a readable silhouette, not a nearly invisible 2px change.
  // The foot anchor stays fixed while the torso and legs gain height.
  const bodyScaleY = bodyBase === 'petite' ? 0.84 : bodyBase === 'tall' ? 1.22 : 1;
  // Native torso is drawn as a broad shoulder, tucked waist and fuller hip;
  // the profile helper is also tested independently for each height class.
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
  const safeHorizontalOutputScale=Number.isFinite(horizontalOutputScale)
    ? Math.min(1.5,Math.max(1,horizontalOutputScale))
    : 1;
  const nativeCanvasWidth=128*safeHorizontalOutputScale;
  const nativeCanvasCenter=nativeCanvasWidth/2;
  const phase = walkFrame > 0 ? (walkFrame - 1) & 3 : -1;
  const bob = phase === 0 || phase === 2 ? -1 : phase === 1 ? 1 : 0;
  const faceEmotion=pose.emotion??'neutral';
  // Native 128×128 rig: hair starts at y=14, the facial plane is about 20–74,
  // torso/legs continue to y=116, and the foot pivot is fixed at (64,116).
  // Profile tables are promoted from compact authoring units before projection.
  const x0 = Math.round(centerX - 8*safeHorizontalOutputScale);
  // Body height changes below the face plane while the source foot pivot
  // remains at y=116, so every body type stands on the same ground line.
  const footPivotY = 74 + (116 - 74) * bodyScaleY;
  const targetCharacterHeight = bodyBase === 'petite' ? 26 : bodyBase === 'tall' ? 32 : 28;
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
    const sideLimb = sourceWidth <= 36 && (sourceX <= 34 || sourceX + sourceWidth >= 94);
    const actionLean = ['work_craft','read','garden','cook','fish'].includes(pose.action ?? '') &&
      sourceTop >= 80 && sourceTop < 160
      ? ((pose.frame ?? 0) % 2 === 0 ? 2 : -2)
      : 0;
    // Split large authored torso blocks where the silhouette changes profile.
    // Shared boundaries are calculated identically so the stepped pixel edges
    // join without seams at all four foot-facing directions.
    const cuts = [
      sourceTop,
      ...[80,104,132,150].filter(boundary=>boundary>sourceTop&&boundary<sourceBottom),
      sourceBottom
    ];
    for(let index=0;index<cuts.length-1;index+=1){
      const segmentTop=cuts[index]!;
      const segmentBottom=cuts[index+1]!;
      const horizontalScale=getFineVoxelCharacterHorizontalScale(bodyBase,segmentTop,sideLimb);
      const scaledX=nativeCanvasCenter+(mirroredX-64)*horizontalScale*safeHorizontalOutputScale+actionLean*safeHorizontalOutputScale;
      const scaledWidth=sourceWidth*horizontalScale*safeHorizontalOutputScale;
      const clippedLeft=Math.max(0,scaledX);
      const clippedRight=Math.min(nativeCanvasWidth,scaledX+scaledWidth);
      if(clippedRight<=clippedLeft)continue;
      const leftPixel=x0+Math.round(clippedLeft*0.125);
      const rightPixel=x0+Math.round(clippedRight*0.125);
      const top=projectRigY(mapSourceY(segmentTop));
      const bottom=projectRigY(mapSourceY(segmentBottom));
      const sittingOffset=pose.action==='sit'&&segmentTop>=148?6*bodyScaleY:0;
      graphics.fillStyle(quantizePixelColor(color),alpha);
      graphics.fillRect(
        leftPixel,
        y0+Math.round((top-14+sittingOffset)*outputYScale),
        Math.max(1,rightPixel-leftPixel),
        Math.max(1,Math.round((bottom-top)*outputYScale))
      );
    }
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
      // Mira reference: violet bob, ornate gold leaf headpiece with a blue gem,
      // dark red/navy travel jacket, teal scarf, gold edging and leather satchel.
      draw(outline,10,7,44,17);draw(0x76518d,12,9,40,13);
      draw(0x9a75b3,18,8,24,4);draw(0x5d3d78,14,20,8,17);draw(0x5d3d78,44,19,7,17);
      draw(outline,7,2,18,14);draw(0x9a7947,9,4,14,10);draw(0xe0c17a,11,5,10,3);
      draw(outline,42,1,18,15);draw(0x9a7947,44,3,14,11);draw(0xe0c17a,46,4,10,3);
      draw(0x4e88b8,49,6,5,6);draw(0xbfe7f3,50,7,3,3);
      draw(outline,12,43,40,12);draw(0x302b42,14,45,36,8);
      draw(0x6f3948,17,48,30,26);draw(0x4d2d43,18,55,28,19);
      draw(0xc8a45e,18,49,28,2);draw(0xe4c47a,20,57,24,2);
      draw(0xeee4d4,17,78,31,5);draw(0xc5b7a2,21,81,23,2);
      draw(outline,12,39,40,8);draw(0x287b83,15,42,34,5);draw(0x65c0bd,19,42,24,2);
      draw(outline,43,62,17,22);draw(0x76513a,45,64,13,18);draw(0xd2b179,47,67,9,2);
      draw(0xe0c17a,50,73,4,4);draw(0x4e88b8,51,74,2,2);
      break;
    case 'npc_pip':
      // Pip reference: tousled dark-brown hair, brass crown goggles, mint work
      // coat, dark harness, utility belt, pocketed apron and tool satchel.
      draw(outline,10,3,44,17);draw(0x604331,12,5,40,13);draw(0x916b50,19,5,22,3);
      draw(outline,10,0,18,12);draw(0x9b8057,12,2,14,8);draw(0xa8d2dd,15,4,8,4);
      draw(outline,37,0,17,12);draw(0x9b8057,39,2,13,8);draw(0xa8d2dd,42,4,7,4);
      draw(outline,13,45,39,39);draw(0x5eaa87,15,47,35,35);draw(0x8ed0aa,19,49,27,3);
      draw(0x315b4c,18,55,5,24);draw(0x315b4c,43,55,5,24);
      draw(outline,21,55,23,27);draw(0x9a8b6d,23,57,19,23);draw(0xd9cfb5,25,59,15,3);
      draw(outline,17,67,32,9);draw(0x6a4b35,19,69,28,5);draw(0xd9b56f,30,70,6,3);
      draw(outline,44,63,16,20);draw(0x72513b,46,65,12,16);draw(0x4ca1a0,48,69,8,7);
      draw(0xdec88a,50,72,4,2);draw(outline,4,61,10,19);draw(0x806044,6,63,6,15);
      draw(0x9fc8c5,7,66,4,3);draw(0x9fc8c5,7,73,4,3);
      break;
    case 'npc_mochi':
      // Mochi reference: chestnut bob, small plum flower clip, rosy baker dress,
      // cream scalloped apron, crossed shoulder ties and a little ingredient pouch.
      draw(outline,11,5,43,22);draw(0x92563e,13,7,39,18);draw(0xb97758,18,7,25,5);
      draw(0x6f4238,12,20,8,19);draw(0x6f4238,45,20,7,18);
      draw(outline,44,4,13,13);draw(0x895b87,46,6,9,9);draw(0xc7a1c9,49,7,4,4);
      draw(0xf0d0d2,47,10,3,3);draw(0x8a5b48,51,16,4,4);
      draw(outline,14,49,37,35);draw(0xd77f91,16,51,33,31);draw(0xf0a8b5,19,54,27,3);
      draw(outline,20,56,26,29);draw(0xf6e8d8,22,58,22,25);
      draw(0xe8c9ba,23,60,20,2);draw(0xe8c9ba,23,78,20,2);
      draw(outline,18,47,30,7);draw(0xffe7d9,20,49,26,3);
      draw(outline,43,63,16,20);draw(0x78503a,45,65,12,16);draw(0xc69c69,47,68,8,3);
      draw(0x9d5c72,48,74,5,4);draw(outline,5,65,11,15);draw(0x8a5944,7,67,7,11);
      break;
    case 'npc_lumi':
      // Lumi reference: pale aqua bob beneath a deep blue hood, moon clasp,
      // star-patterned navy cape, sky-blue tunic, belt and tiny travel pouch.
      draw(outline,9,1,46,24);draw(0x315d78,11,3,42,19);draw(0x477e98,15,4,34,13);
      draw(outline,15,3,34,17);draw(0x9dcbd7,18,6,28,12);draw(0xc4e4e8,22,7,18,4);
      draw(outline,8,13,15,27);draw(0x315d78,10,15,11,22);draw(outline,43,13,14,27);draw(0x315d78,45,15,10,22);
      draw(outline,46,10,12,12);draw(0xd0b96e,48,12,8,8);draw(0xf2df9c,50,13,4,5);
      draw(outline,14,42,38,12);draw(0x365b82,16,44,34,8);draw(0x8cc2d4,20,46,25,3);
      draw(outline,9,49,16,35);draw(0x1c365e,11,51,12,31);draw(outline,41,49,16,35);draw(0x1c365e,43,51,12,31);
      for(const [sx,sy] of [[15,57],[25,66],[45,59],[51,74],[31,78],[18,81]])draw(0xf1dc8a,sx,sy,2,2);
      draw(0x87b8cf,22,54,20,3);draw(0x9acde0,25,59,14,2);
      draw(outline,44,65,16,20);draw(0x77543c,46,67,12,16);draw(0xd4bd78,49,70,6,3);
      break;
    case 'npc_comet':
      // Production sheet 05: tousled chestnut hair, gold star clip, blue scarf,
      // rust courier coat, belt, parchment tube and shoulder bag.
      draw(outline,43,4,13,11);draw(0x76513d,45,6,9,7);draw(0xe6c16b,49,5,4,4);
      draw(outline,13,42,38,10);draw(0x4a91b7,15,44,34,6);draw(0x9fc9d5,18,45,25,2);
      draw(outline,14,52,37,32);draw(0xc86c4d,16,54,33,27);
      draw(0x8a4938,19,58,4,23);draw(0x8a4938,43,58,4,23);
      draw(0xf0c16e,18,78,30,3);draw(0xead39a,27,56,7,20);
      draw(outline,43,63,18,21);draw(0x725039,45,65,14,17);draw(0xb58a53,48,68,8,3);
      draw(outline,4,65,8,22);draw(0x9a754a,6,67,4,18);
      draw(outline,4,61,12,6);draw(0xe8c77b,6,63,8,2);
      break;
    case 'npc_maple':
      // Production sheet 06: long chestnut braid, maple clip, olive scarf,
      // autumn embroidered coat, leather journal satchel and storybook.
      draw(outline,7,13,13,43);draw(0x60402d,9,15,9,38);draw(0x8a5634,11,19,5,31);
      for(let braid=0;braid<6;braid++)draw(0xc58b53,10+(braid%2)*4,23+braid*5,3,3);
      draw(outline,44,2,14,12);draw(0xc47e42,46,4,10,8);draw(0xf1bd6b,49,3,5,5);
      draw(outline,13,40,39,12);draw(0x64784b,15,42,35,8);draw(0xa5b078,19,44,27,2);
      draw(outline,14,51,38,33);draw(0xa9573b,16,53,34,28);
      draw(0x673f32,19,57,4,21);draw(0x673f32,43,57,4,21);
      for(let leaf=0;leaf<5;leaf++){draw(0xe3b15e,19+leaf*6,66+leaf%2*5,3,3);}
      draw(outline,43,68,17,17);draw(0x79533a,45,70,13,13);draw(0xe6c17d,47,73,9,2);
      draw(outline,6,55,14,20);draw(0x6d4d37,8,57,10,16);draw(0xc39a5c,10,60,6,2);
      break;
    case 'npc_cocoa':
      // Production sheet 07: plum bob with tiny cup clip, mauve cafe dress,
      // cream apron, dark tights, tall boots and warm cocoa cup.
      draw(outline,44,3,13,10);draw(0xf0e3cc,46,5,9,6);draw(0x8b6046,49,6,4,3);
      draw(outline,15,50,34,33);draw(0x866276,17,52,30,28);
      draw(outline,20,58,23,26);draw(0xf2e5cd,22,60,19,22);
      draw(0xb79a83,24,63,15,2);draw(0xb79a83,24,70,15,2);draw(0xb79a83,24,77,15,2);
      draw(outline,46,64,13,18);draw(0x74523e,48,66,9,14);draw(0xe8d4ae,50,68,5,4);
      draw(outline,4,33,10,22);draw(0x8b6147,6,35,6,18);
      draw(0xf4ddba,7,33,4,3);draw(0xd6a46b,8,29,2,4);
      break;
    case 'npc_daisy':
      // Production sheet 08: long chestnut ponytail, white daisy clips,
      // pale-gold petal dress, green sash and a wooden flute.
      draw(outline,4,1,17,22);draw(0x985b3b,6,3,13,18);draw(0xc78458,8,6,9,13);
      draw(outline,44,3,13,16);draw(0x985b3b,46,5,9,12);
      for(const [sx,sy] of [[14,4],[19,8],[46,4],[51,9]]){draw(0xf8f0db,sx,sy,3,3);draw(0xe4bd68,sx+1,sy+1,1,1);}
      draw(outline,14,47,38,35);draw(0xe9c36a,16,49,34,30);draw(0xffe7aa,19,52,28,4);
      draw(0xe7ca83,21,63,24,17);draw(0xf5dda0,23,65,20,13);
      draw(outline,16,78,34,5);draw(0x6f9657,18,80,30,2);
      draw(outline,2,49,6,25);draw(0xa97845,4,51,2,21);draw(0xd9c18a,3,53,4,2);
      draw(outline,53,50,7,25);draw(0x8b6541,55,52,3,21);
      break;
    case 'npc_soda':
      // Production sheet 14: short brown bob, ochre shirt, teal drink apron,
      // glass shaker, bottle pockets and a stitched waist tie.
      draw(outline,15,49,36,35);draw(0x4e8c7c,17,51,32,31);
      draw(0x73b5a0,20,54,26,3);draw(outline,25,56,16,25);draw(0x347967,27,58,12,21);
      draw(0xe3cba3,29,60,8,2);draw(0xd2b783,29,68,8,2);draw(0xd2b783,29,76,8,2);
      draw(outline,43,62,17,20);draw(0x76533e,45,64,13,16);
      draw(outline,47,55,7,13);draw(0xb8d7dc,49,57,3,8);draw(0x9ed3cb,49,59,3,4);
      draw(outline,4,58,10,21);draw(0x8b6243,6,60,6,17);draw(0xd8b77c,7,63,4,2);
      draw(outline,55,35,6,24);draw(0x98754b,57,37,2,20);draw(0xe7d2a7,56,40,4,2);
      break;
    case 'npc_lilac':
      // Production sheet 15: teal side braid, white flower clip, embroidered
      // aqua dress, watering can and a flower basket.
      draw(outline,43,4,15,13);draw(0x4a8290,45,6,11,9);
      draw(outline,47,16,11,31);draw(0x2f6f7d,49,18,7,27);draw(0x8fc8cc,50,24,4,5);
      draw(outline,43,2,10,10);draw(0xf5f0dc,45,4,6,6);draw(0xe5c675,47,6,2,2);
      draw(outline,14,47,39,37);draw(0x64afbd,16,49,35,31);
      draw(0xa9d8d8,20,55,27,3);draw(0xd8f1e7,22,61,23,2);draw(0xd8f1e7,24,69,19,2);
      for(let petal=0;petal<4;petal++)draw(0xf5f0de,21+petal*7,75-(petal%2)*3,3,3);
      draw(outline,3,53,12,13);draw(0x9abdc5,5,55,8,9);draw(0xd8eef0,7,57,4,5);
      draw(outline,44,65,17,18);draw(0x8b6345,46,67,13,14);draw(0x6b9b59,48,67,9,3);
      draw(0xf1e8d2,49,70,4,4);draw(0xf1e8d2,54,71,3,3);break;
    case 'npc_oreo':
      // Production sheet 16: silver hair, white baker-sailor cap with crescent,
      // double-breasted ivory coat, navy waist pouch and dark boots.
      draw(outline,15,1,36,13);draw(0xf3eee5,17,3,32,9);draw(0x62769b,18,5,30,3);
      draw(outline,42,2,12,10);draw(0xd5c28c,44,4,8,6);draw(0xffe3a1,47,5,3,3);
      draw(outline,14,48,38,36);draw(0xf0ece2,16,50,34,32);
      draw(0x6b7692,18,52,4,27);draw(0x6b7692,44,52,4,27);
      for(let button=0;button<3;button++){draw(0x4d5876,27,58+button*8,3,3);draw(0xc7b98f,28,59+button*8,1,1);}
      draw(outline,43,64,17,18);draw(0x35415d,45,66,13,14);draw(0xd8c89c,48,69,7,2);
      draw(outline,5,62,11,15);draw(0x85828a,7,64,7,11);draw(0xf0e9dc,8,67,5,4);
      draw(outline,23,45,18,5);draw(0x5a6680,25,47,14,2);break;
    case 'npc_moonie':
      // Production sheet 17: rabbit ears, orange moon cape, fur cuffs, star
      // staff lantern and a dark leather traveller satchel.
      draw(outline,14,0,12,31);draw(0xe9c7a5,16,2,8,25);draw(0xf6e1c9,18,5,4,18);
      draw(outline,38,0,12,31);draw(0xe9c7a5,40,2,8,25);draw(0xf6e1c9,42,5,4,18);
      draw(outline,11,46,42,37);draw(0xc17b3e,13,48,38,32);
      draw(0xe6b563,17,52,30,3);draw(0xf0d58c,23,62,4,4);draw(0xf0d58c,39,72,4,4);
      draw(outline,8,82,48,6);draw(0xf2e2c9,10,84,44,2);
      draw(outline,44,64,16,20);draw(0x704e35,46,66,12,16);draw(0xc49a61,48,69,8,3);
      draw(outline,3,28,5,52);draw(0x7c5734,4,30,3,47);
      draw(0xf2d77e,1,14,10,12);draw(0x8d7547,3,16,6,8);draw(0xf9eab2,5,18,2,4);
      draw(outline,1,10,11,3);draw(0xc6a66a,3,11,7,1);break;
    case 'npc_rusty':
      // Production sheet 18: green tied-back hair, long mechanic coat, cream
      // work apron, tool belt, gloves, wristwatch and oversized wrench.
      draw(outline,9,2,43,16);draw(0x3d805f,11,4,39,12);draw(0x68a37e,16,5,20,3);
      draw(outline,45,15,11,24);draw(0x376d55,47,17,7,20);draw(0x8ab38c,49,22,4,5);
      draw(outline,12,46,40,36);draw(0x4d8464,14,48,36,32);
      draw(outline,20,48,25,36);draw(0xd8ceb2,22,50,21,32);
      draw(0x847b62,24,55,17,2);draw(0x847b62,24,67,17,2);draw(0x847b62,24,78,17,2);
      draw(outline,18,76,27,8);draw(0x6a5038,20,78,23,4);
      for(let tool=0;tool<4;tool++)draw(0xb4a077,21+tool*6,69,3,10);
      draw(outline,44,59,17,24);draw(0x76573b,46,61,13,20);draw(0x9ba9aa,49,64,7,13);
      draw(outline,5,62,13,19);draw(0x8b6746,7,64,9,15);
      draw(outline,6,28,12,7);draw(0xc4a566,8,30,8,3);
      draw(0xd9be79,12,31,3,3);break;
    case 'npc_poppy':
      // Production sheet 19: blue bob with gold star clip, post uniform coat,
      // crossed messenger strap, leather satchel, letter and map tube.
      draw(outline,43,4,13,11);draw(0xe4c77d,45,6,9,7);draw(0xffe9a9,48,7,3,3);
      draw(outline,13,42,39,11);draw(0x3d577f,15,44,35,7);draw(0x8fa7c4,19,45,26,2);
      draw(outline,14,51,38,33);draw(0x6d8eb6,16,53,34,28);
      draw(0x4a5d7c,19,56,5,23);draw(0x4a5d7c,43,56,5,23);
      for(let button=0;button<4;button++)draw(0xe3ca87,27,57+button*6,2,2);
      draw(outline,42,65,18,19);draw(0x795b43,44,67,14,15);draw(0xc39c69,47,70,8,3);
      draw(outline,7,58,12,18);draw(0xb89a69,9,60,8,14);draw(0xefe0b9,10,62,6,5);
      draw(outline,3,44,7,24);draw(0x9b784f,5,46,3,20);draw(0xe0c98e,4,45,5,3);
      break;
    case 'npc_sprinkles':
      // Production sheet 20: blonde double buns, multicolour ribbons, yellow
      // ruffled party dress, rainbow sash, checklist, scissors and confetti.
      draw(outline,7,0,17,17);draw(0xe6ad50,9,2,13,13);draw(0xf4d07a,11,4,8,8);
      draw(outline,41,0,17,17);draw(0xe6ad50,43,2,13,13);draw(0xf4d07a,45,4,8,8);
      for(const [sx,sy,col] of [[8,4,0xc86a80],[18,11,0x68a6bc],[44,4,0x8eaa67],[54,11,0xc86a80]] as const){
        draw(col,sx,sy,4,3);draw(0xf4d9a2,sx+1,sy+1,2,1);
      }
      draw(outline,14,48,39,36);draw(0xf3cc72,16,50,35,32);
      draw(0xffe5a0,18,53,31,4);draw(0xfff0c8,18,65,31,3);draw(0xfff0c8,16,78,35,3);
      draw(outline,17,77,33,6);draw(0x65a17a,19,79,29,2);draw(0x8b73b3,26,79,13,2);
      draw(outline,44,65,16,19);draw(0x8c6646,46,67,12,15);draw(0xbfa06c,48,70,8,3);
      draw(outline,3,58,13,21);draw(0xf3e4c5,5,60,9,17);draw(0x6c8c9f,6,62,6,2);
      for(let confetti=0;confetti<5;confetti++){
        draw([0xd86d83,0x73a8be,0xe5c45f,0x83a96a,0x9479b6][confetti]!,3+confetti*12,29+(confetti%2)*4,3,2);
      }
      draw(0x9dc9ce,54,29,3,13);draw(0xe5c45f,57,29,3,13);
      draw(0x9dc9ce,52,25,7,5);draw(0xe5c45f,55,24,7,5);break;
    case 'npc_kiwi':
      // Sheet 21: lilac orchard hair, leaf clasp, green cape, violet tunic and fruit basket.
      draw(outline,44,3,13,11);draw(0x77a65c,46,5,9,7);draw(0xb4d77b,49,6,4,4);
      draw(outline,12,42,40,12);draw(0x668b4b,14,44,36,8);draw(0xa9c276,18,45,27,3);
      draw(outline,14,52,38,32);draw(0x8174a8,16,54,34,27);draw(0xaea0d2,20,56,26,3);
      draw(outline,45,65,16,20);draw(0x936b42,47,67,12,16);draw(0x9bb56b,49,70,8,3);break;
    case 'npc_snowdrop':
      // Sheet 22: mint expedition parka, cream fur hood, compass and lantern.
      draw(outline,8,1,48,19);draw(0x6db89c,10,3,44,15);draw(0xf1e6ce,12,4,40,4);
      draw(outline,13,48,39,35);draw(0x64c1a4,15,50,35,31);draw(0xf5e7cf,18,53,29,4);
      draw(outline,20,58,25,21);draw(0xe9dfc9,22,60,21,17);
      draw(outline,44,63,17,22);draw(0x8b6948,46,65,13,18);draw(0xb68e5f,49,68,7,3);
      draw(outline,3,24,12,12);draw(0xc5a66b,5,26,8,8);draw(0x6f9a9d,7,28,4,4);
      draw(outline,51,55,9,23);draw(0x98754c,53,57,5,18);draw(0xffdfa0,54,62,3,8);break;
    case 'npc_taffy':
      // Sheet 23: curled twin ponytails, candy bows, pink confectioner's dress and sugar wand.
      draw(outline,4,8,18,22);draw(0xa96f5d,6,10,14,18);draw(outline,42,8,18,22);draw(0xa96f5d,44,10,14,18);
      draw(outline,14,48,38,36);draw(0xe995a9,16,50,34,31);draw(outline,19,55,28,29);draw(0xffe4d6,21,57,24,25);
      draw(0xd97990,22,61,21,3);draw(0xd97990,22,69,21,3);draw(0x8ab1c2,20,85,9,8);
      draw(outline,49,25,7,57);draw(0x9c7049,51,27,3,53);draw(outline,44,72,16,14);break;
    case 'npc_rocket':
      // Sheet 24: blue astronaut suit, star clip, planet badge and rocket pack.
      draw(outline,44,4,13,11);draw(0xe8c76d,46,6,9,7);draw(0xffe9a4,49,7,3,3);
      draw(outline,13,43,39,41);draw(0x67a6d1,15,45,35,35);draw(outline,18,51,29,28);draw(0x83c0e0,20,53,25,24);
      draw(outline,25,61,13,12);draw(0x345b7b,27,63,9,8);draw(0xe4c46f,30,65,3,3);
      draw(outline,42,63,18,21);draw(0x92724d,44,65,14,17);draw(0x6d9fb8,47,68,8,8);
      draw(outline,3,35,11,22);draw(0x9a734c,5,37,7,18);break;
    case 'npc_mint':
      // Sheet 25: green braid, long dress, cream leaf apron and tea tray.
      draw(outline,9,10,13,47);draw(0x4f8050,11,12,9,43);draw(outline,15,48,37,36);draw(0x4a8559,17,50,33,32);
      draw(outline,20,56,25,28);draw(0xe9dfc2,22,58,21,24);draw(outline,43,63,17,20);draw(0x78553c,45,65,13,16);
      draw(outline,3,48,12,13);draw(0xa9b5a3,5,50,8,9);draw(0xe2e3cd,7,52,4,4);break;
    case 'npc_doodle':
      // Sheet 26: pencil clip, orange artist shirt, turquoise paint apron and sketchbook.
      draw(outline,42,3,13,9);draw(0xc49a56,44,5,9,4);draw(0x755138,51,1,3,13);
      draw(outline,13,48,39,35);draw(0x4c998e,15,50,35,31);draw(outline,20,55,24,27);draw(0x73afa1,22,57,20,23);
      draw(outline,43,62,17,22);draw(0x805d42,45,64,13,18);draw(0xe2d2ab,47,67,9,10);
      draw(outline,2,54,16,20);draw(0x806247,4,56,12,16);draw(0xf0e7d0,6,58,8,11);break;
    case 'npc_pancake':
      // Sheet 27: blue-haired cook, pancake clip, cream apron and frying pan.
      draw(outline,44,4,13,10);draw(0xb27b46,46,6,9,6);draw(0xf0ce7a,48,6,5,4);
      draw(outline,15,49,36,34);draw(0x5ca9c8,17,51,32,30);draw(outline,21,57,25,26);draw(0xffe5b9,23,59,21,22);
      for(let layer=0;layer<3;layer++)draw(0xd8a45e,27-layer,65+layer*4,15+layer*2,3);
      draw(outline,44,63,16,21);draw(0x77543a,46,65,12,17);draw(outline,2,50,15,22);draw(0x303b50,4,52,11,18);break;
    case 'npc_ripple':
      // Sheet 28: silver ponytail, pale field coat, specimen vials and magnifier.
      draw(outline,44,12,12,31);draw(0xc3bcb5,46,14,8,27);draw(outline,14,48,39,36);draw(0xf0f1e7,16,50,35,32);
      draw(outline,19,52,13,31);draw(0xc8bca2,21,54,9,27);draw(outline,35,52,13,31);draw(0xc8bca2,37,54,9,27);
      draw(outline,44,65,16,20);draw(0x74553f,46,67,12,16);draw(0x7cb6bf,48,70,8,6);
      draw(outline,3,48,11,13);draw(0x9a9b95,5,50,7,9);draw(0xd6e9ec,7,52,3,5);
      draw(outline,50,24,11,9);draw(0x9bbfca,52,26,7,5);draw(outline,8,64,14,18);draw(0x8e6b4a,10,66,10,14);break;
    case 'npc_fern':
      // Fern reference: moss-green hair, gold leaf circlet, long green cloak,
      // embroidered botanical trim, brown belt and a seed/herb satchel.
      draw(outline,10,4,44,22);draw(0x345a3b,12,6,40,18);draw(0x729451,17,7,29,7);
      draw(outline,6,1,19,11);draw(0x9b8353,8,3,15,7);draw(0xc8b578,11,4,9,3);
      draw(outline,42,0,19,13);draw(0x9b8353,44,2,15,9);draw(0x4e9a9b,48,4,7,5);
      draw(outline,13,43,39,42);draw(0x476e46,15,45,35,38);draw(0x759b5a,18,48,29,4);
      draw(outline,19,53,28,29);draw(0x355d42,21,55,24,25);
      for(let leaf=0;leaf<5;leaf++)draw(0xb1c47a,19+leaf*6,74+(leaf%2)*3,3,3);
      draw(outline,43,62,17,22);draw(0x79553a,45,64,13,18);draw(0x4e9ea0,48,68,7,6);
      draw(0xd2bd78,49,70,4,2);break;
    case 'npc_bram':
      // Bram: broad-shouldered helper with a longer russet work coat, dark
      // side seams, gold harness clasps, tool belt and a blue-green work pouch.
      // The tall body archetype below lengthens the full silhouette at its feet.
      draw(outline,10,4,44,20);draw(0x644332,12,6,40,16);draw(0x956548,19,7,24,4);
      draw(outline,13,45,39,39);draw(0x914e3b,15,47,35,35);draw(0xb76b4d,18,49,28,4);
      draw(0x4d3431,16,54,6,29);draw(0x4d3431,42,54,6,29);
      draw(outline,18,53,29,29);draw(0x713d37,20,55,25,25);
      for(let clasp=0;clasp<4;clasp++)draw(0xd9b66e,23+clasp*6,59+clasp*5,3,3);
      draw(outline,17,76,31,8);draw(0x5c3e32,19,78,27,4);draw(0xe0bc76,31,78,5,3);
      draw(outline,11,70,9,13);draw(0x75503a,13,72,5,9);draw(0xd8bd83,14,74,3,2);
      draw(outline,43,64,17,20);draw(0x466b68,45,66,13,16);draw(0x75b4a8,48,69,7,5);
      draw(outline,7,66,10,17);draw(0x765139,9,68,6,13);break;
    case 'npc_nori':
      // Nori reference: midnight-blue side ponytail, teal courier coat, pale
      // fur hem, leather crossbody bag and turquoise droplet charm.
      draw(outline,11,3,43,21);draw(0x283c63,13,5,39,17);draw(0x526b94,19,6,25,4);
      draw(outline,45,14,12,32);draw(0x283c63,47,16,8,28);draw(0x4a7890,49,22,4,17);
      draw(outline,13,46,39,38);draw(0x267b80,15,48,35,34);draw(0x52a5a3,18,51,29,4);
      draw(0x173f53,18,57,5,22);draw(0x173f53,43,57,5,22);
      draw(outline,22,54,20,27);draw(0x1b5365,24,56,16,23);
      draw(outline,43,64,17,21);draw(0x76513b,45,66,13,17);draw(0x4e9fa4,48,70,7,6);
      draw(0xbee7de,50,71,3,3);draw(outline,18,48,29,5);draw(0xd9d6bf,20,50,25,2);break;
    case 'npc_tofu':
      // Tofu reference: soft silver bob, cream cloud cape, pale blue scarf,
      // cloud-puff hem, small blue jewel and dark boots.
      draw(outline,11,6,43,20);draw(0x8997a8,13,8,39,16);draw(0xcbd6d9,19,8,26,5);
      draw(outline,12,39,40,14);draw(0xdce8e8,14,41,36,10);draw(0xf4f0e5,19,43,26,5);
      draw(outline,12,52,40,32);draw(0xf0eee3,14,54,36,28);draw(0xdce9e9,18,56,28,5);
      draw(0xb7d4df,18,77,7,4);draw(0xf8f4eb,25,79,12,3);draw(0xb7d4df,39,77,7,4);
      draw(outline,43,65,16,18);draw(0x514c5b,45,67,12,14);draw(0xa8d0da,48,69,6,3);
      draw(0x78b5c7,31,46,5,7);draw(0xe4f4f0,32,47,3,3);break;
    case 'npc_kiko':
      // Kiko reference: russet fox coat, upright fox ears and tail, dark
      // neck scarf, brass clasps, explorer belt and sand-coloured trousers.
      draw(outline,7,0,17,19);draw(0x934d33,9,2,13,15);draw(0xf1c79a,12,6,7,8);
      draw(outline,42,0,17,19);draw(0x934d33,44,2,13,15);draw(0xf1c79a,47,6,7,8);
      draw(outline,44,68,18,16);draw(0x934d33,46,70,14,12);draw(0xf0c58b,51,73,7,6);
      draw(outline,15,41,35,10);draw(0x2b3343,17,43,31,6);draw(0xd7ad61,28,44,7,3);
      draw(outline,14,51,38,33);draw(0xb76532,16,53,34,29);draw(0x8e492d,18,58,5,19);
      draw(outline,20,60,25,5);draw(0x624632,22,62,21,2);draw(0xd9b36b,31,61,5,4);
      draw(0xe6d2a7,17,80,29,3);draw(outline,7,50,10,17);draw(0x76503a,9,52,6,13);
      break;
    case 'npc_puddle':
      // Puddle: the humanoid pond-sprite identity stays stable in every pose.
      // Layered lily leaves and a water-drop charm avoid the bad frog motif.
      draw(outline,7,16,49,22);draw(0x1e765e,9,18,45,18);draw(0x45a887,15,20,33,10);
      draw(0x7ac9a9,19,22,7,5);draw(0x7ac9a9,39,22,7,5);
      draw(outline,11,45,42,37);draw(0x2d845f,13,47,38,33);draw(0x79b77a,17,51,30,4);
      draw(0xe2d18c,22,63,22,3);draw(0x9cdaae,24,70,17,4);
      draw(outline,14,47,13,9);draw(0x65b884,16,48,9,6);draw(0xc0e6a0,18,48,5,2);
      draw(outline,38,48,13,9);draw(0x65b884,40,49,9,6);draw(0xc0e6a0,42,49,5,2);
      draw(outline,28,41,10,12);draw(0x4eacb3,30,43,6,8);draw(0xc3eeeb,31,44,4,4);
      draw(0xe7f4cf,32,45,2,3);draw(outline,48,65,15,14);
      draw(0x31896f,50,67,11,10);draw(0x92d2b0,52,69,7,3);break;
    case 'npc_wisp':
      // Wisp: pale night-light with a midnight constellation mantle and a
      // hand-held star lantern. Side wisps taper instead of reading as sleeves.
      draw(outline,10,5,44,20);draw(0xa4b5c7,12,7,40,16);draw(0xdce8ec,18,7,28,5);
      draw(outline,43,4,16,14);draw(0x987d50,45,6,12,10);draw(0x4c8eac,49,8,5,5);
      draw(outline,12,44,40,40);draw(0x283453,14,46,36,36);draw(0x3e5077,18,49,28,5);
      draw(outline,18,54,28,27);draw(0xb6c9dc,20,56,24,23);
      for(const [sx,sy] of [[19,60],[43,57],[26,71],[47,76],[33,78]])draw(0xf4dc94,sx,sy,2,2);
      draw(outline,2,52,12,19);draw(0x8da9ca,4,54,8,14,0.68);
      draw(0xd2e7f1,5,58,6,8,0.70);draw(0x8da9ca,50,62,12,15,0.64);
      draw(0xd2e7f1,52,65,8,8,0.68);
      draw(0xffe6a8,57,38,4,4,0.92);draw(0xfff5d5,58,39,2,2,0.98);
      draw(outline,4,60,9,17);draw(0x8a7754,6,62,5,13);
      draw(0xffe29b,7,65,3,7);draw(0xb8dbed,2,52,3,3,0.75);break;
    case 'npc_sunny':
      // Sunny reference: bright orange ponytail, sunflower pin, golden
      // gardening smock, olive trousers, gloves and utility pockets.
      draw(outline,42,7,17,23);draw(0xe47a24,44,9,13,19);draw(0xf5b64b,48,11,7,12);
      draw(outline,45,2,12,13);draw(0xe9b44c,47,4,8,9);draw(0x6a9b50,49,6,4,4);
      draw(outline,13,49,39,35);draw(0xe8bd4f,15,51,35,31);draw(0xffe49a,18,53,29,4);
      draw(0x827348,17,71,30,8);draw(0x6e5b3c,19,73,26,4);
      draw(outline,5,62,11,19);draw(0x718c69,7,64,7,15);draw(0x96bdb0,8,66,5,4);
      draw(outline,43,62,17,20);draw(0x87613e,45,64,13,16);draw(0xd2af6d,48,67,7,3);
      break;
    case 'npc_biscuit':
      // Biscuit reference: shaggy floppy puppy ears, cream muzzle, sage
      // baker's apron, mustard scarf and tiny bread pouch.
      draw(outline,7,15,17,26);draw(0x815b43,9,17,13,22);draw(0xb88b63,11,20,8,15);
      draw(outline,42,15,17,26);draw(0x815b43,44,17,13,22);draw(0xb88b63,46,20,8,15);
      draw(outline,15,49,37,35);draw(0x557865,17,51,33,31);draw(0x89aa89,20,54,27,4);
      draw(outline,20,58,26,25);draw(0xf0e4cc,22,60,22,21);draw(0xa2b99a,24,63,18,3);
      draw(outline,44,66,16,18);draw(0x8b6542,46,68,12,14);draw(0xd6b06b,49,71,6,3);
      draw(outline,26,33,13,7);draw(0xead6b5,28,35,9,4);draw(0x6d4937,31,36,4,3);break;
    case 'npc_pebble':
      // Pebble reference: silver bob, slate-violet survey coat, gold clasp,
      // magnifier, sample pouch and faceted mineral token.
      draw(outline,10,5,44,20);draw(0x858494,12,7,40,16);draw(0xb9b8c7,18,7,27,5);
      draw(outline,44,4,14,13);draw(0xb49c63,46,6,10,9);draw(0x7bb4d1,49,8,4,4);
      draw(outline,13,49,39,35);draw(0x67637e,15,51,35,31);draw(0x9389a8,19,53,27,4);
      draw(outline,19,57,26,26);draw(0x514e68,21,59,22,22);draw(0xc7c0d3,24,62,16,3);
      draw(outline,43,64,17,20);draw(0x76543c,45,66,13,16);draw(0x8fc4d2,48,69,7,6);
      draw(outline,3,53,13,17);draw(0x87775d,5,55,9,13);draw(0xd4e5df,7,57,5,6);
      break;
    case 'npc_berry':
      // Berry: plum bob, petal pins, berry-red dress, sage shoulder cape and
      // wicker fruit basket. A picker's strap and berry sprig sharpen the role.
      draw(outline,10,6,44,20);draw(0x7f3d68,12,8,40,16);draw(0xb05b86,18,8,27,5);
      draw(outline,44,5,13,12);draw(0x9c8051,46,7,9,8);draw(0x80b3a0,49,8,4,4);
      draw(outline,13,47,39,37);draw(0x963e62,15,49,35,33);draw(0xc96d8a,19,52,27,4);
      draw(outline,16,55,33,28);draw(0x6b927e,18,57,29,24);draw(0xb7c49a,21,60,23,3);
      draw(outline,17,48,5,24);draw(0xa87855,19,50,2,19);
      draw(0x8fae73,23,57,8,4);draw(0xc75a69,25,56,3,3);
      draw(0x5279a2,29,57,3,3);draw(0xd2aa61,27,54,3,3);
      draw(outline,43,65,17,19);draw(0x805b3c,45,67,13,15);
      draw(0x9a6b48,48,70,7,3);
      for(const [sx,sy,col] of [[48,72,0xc75a69],[52,73,0x5279a2],[56,71,0xd2aa61]] as const)draw(col,sx,sy,3,3);
      draw(0x7eaa68,47,66,3,5);draw(0x9bcf8a,51,65,3,5);break;
    case 'npc_clover':
      // Clover reference: deep green bob, gold leaf clip, patterned forest
      // tunic, sage cloak and a little backpack with hanging charm bottles.
      draw(outline,10,6,44,20);draw(0x28583e,12,8,40,16);draw(0x568454,18,8,26,5);
      draw(outline,44,3,14,14);draw(0xad934f,46,5,10,10);draw(0x66a4a5,49,7,4,5);
      draw(outline,13,48,39,36);draw(0x456b48,15,50,35,32);draw(0x8aa66a,18,52,29,4);
      for(let stitch=0;stitch<6;stitch++)draw(0xbac18b,18+stitch*5,77+(stitch%2),3,2);
      draw(outline,43,62,17,22);draw(0x79563b,45,64,13,18);draw(0x4c93a0,48,68,7,6);
      draw(0xdbc27a,49,75,3,3);draw(0x8ac0bb,54,74,3,4);break;
    case 'npc_miso':
      // Miso reference: neat dark top bun, rust-orange chef coat, cream apron,
      // teal waist tie, rice bowl and a short wooden whisk.
      draw(outline,20,0,24,14);draw(0x49342d,22,2,20,10);draw(0x78523d,25,2,14,4);
      draw(outline,43,5,12,12);draw(0x49342d,45,7,8,8);draw(0xa47a4d,47,8,4,4);
      draw(outline,13,48,39,36);draw(0xb65a36,15,50,35,32);draw(0xd98a54,18,52,29,4);
      draw(outline,19,56,28,27);draw(0xf1e5ce,21,58,24,23);
      draw(0x4a8b82,18,78,30,5);draw(0x7dc0ac,21,79,24,2);
      draw(outline,43,65,17,19);draw(0x805a3d,45,67,13,15);draw(0xe6d4ab,48,70,7,3);
      draw(outline,3,64,12,14);draw(0xf4e5c7,5,66,8,10);draw(0xa5bcc0,7,68,4,3);
      break;
    case 'npc_button':
      // Button reference: plum bob, little flower barrette, cream blouse,
      // lavender pinafore with front buttons and patch pockets, sewing pouch.
      draw(outline,10,5,44,21);draw(0x633e78,12,7,40,17);draw(0x986caa,18,7,27,5);
      draw(outline,44,5,14,13);draw(0xb5a16a,46,7,10,9);draw(0xe7dfc7,49,8,4,4);
      draw(outline,14,48,38,36);draw(0xf0e5d2,16,50,34,32);
      draw(outline,18,54,30,30);draw(0x9476b1,20,56,26,26);draw(0xb79bcf,23,58,20,3);
      for(let button=0;button<3;button++)draw(0xf0d58c,31,62+button*7,3,3);
      draw(outline,19,73,11,9);draw(0x765d91,21,75,7,5);
      draw(outline,38,73,11,9);draw(0x765d91,40,75,7,5);
      draw(outline,44,65,16,19);draw(0x72533e,46,67,12,15);draw(0x9b7caa,49,70,6,5);
      break;
    case 'npc_sprout':
      // Sprout: bright leaf-green bob, pointed ears, translucent leaf wings,
      // layered leaf dress and seed medallion; one fairy silhouette per pose.
      draw(outline,10,5,44,20);draw(0x4a9a59,12,7,40,16);draw(0x8bc96d,19,7,26,5);
      draw(outline,2,20,15,10);draw(0x8dc6ab,4,22,11,6);
      draw(outline,47,20,15,10);draw(0x8dc6ab,49,22,11,6);
      // Stepped leaf wings narrow toward their tips rather than reading as boxes.
      draw(outline,1,39,18,5);draw(0x9dd8bd,4,38,12,4,0.82);
      draw(0x9dd8bd,7,34,9,4,0.78);draw(0x9dd8bd,11,30,5,4,0.72);
      draw(0xbedfc7,6,39,7,2,0.88);draw(0xbedfc7,10,35,4,2,0.82);
      draw(outline,45,39,18,5);draw(0x9dd8bd,48,38,12,4,0.82);
      draw(0x9dd8bd,48,34,9,4,0.78);draw(0x9dd8bd,50,30,5,4,0.72);
      draw(0xbedfc7,51,39,7,2,0.88);draw(0xbedfc7,50,35,4,2,0.82);
      draw(outline,14,49,38,35);draw(0x579b4b,16,51,34,31);draw(0x9ac95f,20,54,26,4);
      for(let leaf=0;leaf<5;leaf++)draw(0xbedc85,18+leaf*6,77-(leaf%2)*2,4,4);
      draw(0xe8d5a0,22,79,3,3);draw(0xf0e4b9,43,78,3,3);
      draw(outline,29,43,10,12);draw(0xc39a55,31,45,6,8);
      draw(0xf4e4a2,33,47,3,4);draw(0x5d9d60,23,59,17,3);break;
    case 'npc_bubbles':
      // Bubbles reference: lilac bob, crown goggles, seafoam scientist coat,
      // pocket panels, crossed belt, flask and softly glowing bubble accents.
      draw(outline,10,6,44,20);draw(0x9b86ac,12,8,40,16);draw(0xc7b5d0,19,8,26,5);
      draw(outline,12,1,19,12);draw(0x8d9ba7,14,3,15,8);draw(0xb5dce2,17,5,8,3);
      draw(outline,36,1,18,12);draw(0x8d9ba7,38,3,14,8);draw(0xb5dce2,41,5,8,3);
      draw(outline,13,47,39,37);draw(0x67b7aa,15,49,35,33);draw(0x9bd8c9,19,51,27,4);
      draw(outline,19,55,28,27);draw(0xd4eee4,21,57,24,23);
      draw(0x2f8b80,20,77,26,4);draw(0x8cd0c1,22,78,22,2);
      draw(outline,44,63,16,21);draw(0x3d5b5a,46,65,12,17);draw(0x93ddd4,49,69,6,7);
      draw(outline,4,61,10,18);draw(0x537f83,6,63,6,14);draw(0xd3ece4,7,65,4,4);
      for(const [sx,sy] of [[8,30],[55,35],[4,41],[58,50]] as const)draw(0xb7e5de,sx,sy,2,2,0.82);
      break;
    case 'npc_marsh':
      // Marsh: cream baker cap with marshmallow patch, mint confectioner coat,
      // scalloped cream apron, brown boots, sweet pouch and toasting fork.
      draw(outline,10,1,44,19);draw(0x625044,12,4,40,14);draw(0x9a7151,19,5,24,4);
      draw(outline,9,0,46,12);draw(0xf0eadb,11,2,42,8);draw(0xd7d0bd,15,5,32,3);
      draw(outline,44,4,12,10);draw(0xe9d5b0,46,6,8,6);draw(0x79b1a1,48,7,4,3);
      draw(outline,13,43,39,41);draw(0x62b79c,15,45,35,37);draw(0x9bd7bd,18,48,29,4);
      draw(outline,18,54,30,30);draw(0xf1ead5,20,56,26,26);
      draw(0xd8d0b8,22,60,22,2);draw(0xd8d0b8,22,75,22,2);
      draw(outline,43,62,17,22);draw(0x8a6244,45,64,13,18);draw(0xead3a3,48,69,7,3);
      draw(outline,5,66,12,16);draw(0x8a6244,7,68,8,12);draw(0xd7b882,8,71,6,2);
      draw(outline,2,34,10,28);draw(0x8b6749,4,36,6,23);draw(0xf2d2a0,5,30,4,7);
      draw(0xf6e8c6,5,27,5,4);draw(0xc58d58,6,25,4,4);
      draw(outline,49,69,12,13);draw(0x8a6547,51,71,8,9);draw(0xe3c58d,53,73,4,4);
      break;
    case 'npc_tinsel':
      // Tinsel: high chestnut bun and violet ribbon, rose ceremonial coat,
      // cream inner panels, purple sash, gold star embroidery and lantern.
      draw(outline,10,5,44,19);draw(0x9c634c,12,7,40,15);draw(0xc1886b,19,7,24,4);
      draw(outline,23,0,20,13);draw(0x9d674e,25,2,16,9);draw(0xd29a75,28,2,10,4);
      draw(outline,39,4,12,10);draw(0x8e70a7,41,6,8,6);draw(0xbda4d0,43,7,4,3);
      draw(outline,14,43,38,41);draw(0xe58e9e,16,45,34,37);draw(0xf2b6bd,20,47,26,4);
      draw(outline,21,48,24,34);draw(0xf2e4cf,23,50,20,30);
      draw(0x88659b,25,53,16,27);draw(0xb59ac8,27,56,12,20);
      for(let star=0;star<5;star++)draw(0xe9cf86,18+star*6,62+(star%2)*7,3,3);
      draw(outline,17,76,31,7);draw(0x75528f,19,78,27,3);draw(0xe6c981,31,78,5,3);
      draw(outline,43,64,17,20);draw(0x76533e,45,66,13,16);draw(0xe8c982,48,69,7,3);
      draw(outline,2,43,12,22);draw(0xb88258,4,45,8,18);draw(0xf1d58e,6,48,4,9);
      draw(0xe5bf6b,0,37,18,3);draw(0xe5bf6b,0,42,3,3);draw(0xe5bf6b,14,42,3,3);
      break;
    case 'npc_ginger':
      // Ginger: blue builder bob, gingerbread-house hair pin, sky-blue work
      // coat, cream icing-pattern apron, belt, ruler and building plan.
      draw(outline,10,5,44,21);draw(0x5686ad,12,7,40,17);draw(0x8ab2d0,18,7,26,5);
      draw(0x395d83,12,19,8,16);draw(0x395d83,45,19,7,15);
      draw(outline,43,3,14,14);draw(0x98744f,45,5,10,10);draw(0xf2d9a4,47,7,6,5);
      draw(0x9e633f,49,9,3,4);draw(0xf1debb,49,7,3,3);
      draw(outline,12,43,40,41);draw(0x72a8cf,14,45,36,37);draw(0xa9cfe4,17,48,30,4);
      draw(outline,19,55,28,29);draw(0xa86e49,21,57,24,25);draw(0xd19a6b,23,59,20,3);
      draw(0xf2e1c5,22,72,22,2);draw(0xf2e1c5,24,78,18,2);
      for(let stitch=0;stitch<4;stitch++)draw(0xf2e1c5,23+stitch*6,65+(stitch%2)*3,3,2);
      draw(outline,43,63,17,21);draw(0x79583d,45,65,13,17);draw(0xe0bd82,48,69,7,3);
      draw(outline,5,63,11,19);draw(0x8d6244,7,65,7,15);draw(0xd2ad78,8,68,5,2);
      draw(outline,2,27,7,37);draw(0xe1c888,4,29,3,33);draw(0x8a6b49,4,32,3,2);
      draw(outline,50,29,12,17);draw(0x345d83,52,31,8,13);draw(0xc6dce7,54,34,4,2);
      draw(0xf0d8aa,55,37,2,5);break;
    case 'npc_peko':
      // Peko: forest-green bob, feather ornament, mustard scarf, olive
      // explorer coat, crossed harness, notebook pouch and brass binoculars.
      draw(outline,10,4,44,20);draw(0x52734e,12,6,40,16);draw(0x83a06d,18,7,25,4);
      draw(outline,4,0,17,19);draw(0xe1d0a3,6,2,13,15);draw(0x8b9d63,10,4,6,10);
      draw(outline,12,40,40,12);draw(0xd6b268,14,42,36,8);draw(0xf0d18a,19,44,26,3);
      draw(outline,13,49,39,35);draw(0x688b5e,15,51,35,31);draw(0x9cb27b,18,54,29,4);
      draw(outline,19,55,26,28);draw(0x435b40,21,57,22,24);
      draw(0x6e5235,20,54,4,27);draw(0x6e5235,42,54,4,27);
      draw(0xdbc28c,19,75,29,4);draw(0x9c7446,30,75,7,5);
      draw(outline,43,62,17,22);draw(0x79563d,45,64,13,18);draw(0xb38a55,48,68,7,3);
      draw(outline,4,64,12,18);draw(0x77543b,6,66,8,14);draw(0xe3d0a0,7,69,6,2);
      draw(outline,49,20,13,12);draw(0x927044,51,22,9,8);draw(0x7db0ae,53,24,5,4);
      draw(0xa9d1d1,54,25,3,2);break;
    case 'npc_sol':
      // Sol: swept chestnut hair, amber festival coat with gold embroidery,
      // layered sash, belt pouch and tall lantern staff.
      draw(outline,10,5,44,20);draw(0x956144,12,7,40,16);draw(0xc38c5d,18,7,25,5);
      draw(outline,7,3,25,12);draw(0x956144,9,5,21,8);draw(0xd5a373,13,5,14,3);
      draw(outline,12,42,40,42);draw(0xd18a42,14,44,36,38);draw(0xf0b85f,18,47,28,4);
      draw(outline,18,51,29,30);draw(0x9d623b,20,53,25,26);draw(0xe7bf79,22,56,21,3);
      draw(0xf4d993,19,61,28,2);draw(0xf4d993,21,72,25,2);
      for(let motif=0;motif<4;motif++)draw(0xf6dc98,21+motif*7,64+(motif%2)*5,3,3);
      draw(outline,43,63,17,21);draw(0x775038,45,65,13,17);draw(0xd0a064,48,68,7,3);
      draw(outline,4,63,12,18);draw(0x8d6440,6,65,8,14);draw(0xe9c16f,7,69,6,3);
      draw(outline,1,19,6,64);draw(0x805c3d,3,21,2,59);
      draw(outline,0,14,17,21);draw(0xe7b85c,2,16,13,17);draw(0xffdf91,5,19,7,10);
      draw(0xf7e7b3,7,21,3,6);draw(0x9d633f,5,33,7,3);break;
    case 'npc_mistral':
      // Mistral: slate-blue high ponytail and ribbon, sea-blue scarf, long
      // wind-marked coat, notebook strap and brass wind-vane instrument.
      draw(outline,10,4,44,19);draw(0x536f8d,12,6,40,15);draw(0x8ca6c0,18,7,26,4);
      draw(outline,43,8,17,23);draw(0x536f8d,45,10,13,19);draw(0x7894b1,48,12,7,14);
      draw(0x4b6681,49,28,8,12);draw(0xd1d8da,50,30,5,4);
      draw(outline,43,3,13,12);draw(0x7298a9,45,5,9,8);draw(0xe1c98a,47,7,5,3);
      draw(outline,12,39,40,12);draw(0x73a6b2,14,41,36,8);draw(0xb7d5d7,18,43,28,3);
      draw(outline,13,50,39,34);draw(0x527c92,15,52,35,30);draw(0x80a8b2,18,55,29,4);
      draw(0x27465b,18,60,5,18);draw(0x27465b,43,60,5,18);
      for(const [sx,sy] of [[20,67],[31,74],[43,66],[24,79]] as const)draw(0xd8e7df,sx,sy,4,2);
      draw(outline,43,64,17,20);draw(0x77563d,45,66,13,16);draw(0xb2a077,48,69,7,3);
      draw(outline,3,56,12,22);draw(0x7b573d,5,58,8,18);draw(0xb3c6c2,6,61,6,3);
      draw(outline,49,23,13,12);draw(0xb89a5d,51,25,9,8);draw(0xe0d4a3,53,27,5,4);
      draw(0x8faebe,55,29,3,2);break;
    case 'npc_peri':
      // Peri: violet bob with tiny mushroom ornament, embroidered lilac cape,
      // lavender dress, collecting basket and glowing grove lantern.
      draw(outline,10,5,44,21);draw(0x765078,12,7,40,17);draw(0xa884a4,18,7,26,5);
      draw(outline,45,1,13,15);draw(0x9a786d,47,3,9,11);draw(0xd99a9c,48,4,7,5);
      draw(0xf2d9d7,49,8,5,3);draw(0x8d5d82,50,3,4,3);
      draw(outline,13,43,39,13);draw(0x8e72a6,15,45,35,9);draw(0xc3a6ca,18,48,29,3);
      for(let stitch=0;stitch<5;stitch++)draw(0xe8d9ef,18+stitch*7,51,3,2);
      draw(outline,14,55,38,29);draw(0x8a669c,16,57,34,25);draw(0xb49ac4,20,59,26,3);
      draw(0xf1e2e8,19,77,28,4);draw(0xc3a6ca,22,79,22,2);
      draw(outline,43,62,17,22);draw(0x76543c,45,64,13,18);draw(0xb2a16e,48,69,7,3);
      draw(outline,2,62,14,20);draw(0x986b49,4,64,10,16);draw(0xc49a65,6,67,6,2);
      draw(0x6c9a62,7,60,3,5);draw(0xf2d28a,52,69,4,4);
      draw(outline,51,43,10,19);draw(0x8a6749,53,45,6,15);draw(0xffe6a1,54,48,4,8);
      draw(0xfff0c1,55,51,2,4);break;
    case 'npc_emberly':
      // Emberly: warm chestnut layered bob with small braid, amber scarf,
      // russet storyteller coat, scroll tube, leather satchel and folktale book.
      draw(outline,10,5,44,21);draw(0x804a48,12,7,40,17);draw(0xb16d63,18,7,26,5);
      draw(0x6d3e3d,14,18,7,17);draw(0x6d3e3d,43,18,7,16);
      for(let braid=0;braid<4;braid++)draw(0xc07a65,46+(braid%2)*3,23+braid*4,3,4);
      draw(outline,13,43,39,41);draw(0xb96b58,15,45,35,37);draw(0xe0a47a,18,48,29,4);
      draw(outline,20,53,27,29);draw(0x884d49,22,55,23,25);draw(0xe6c39c,24,57,19,3);
      draw(outline,12,39,41,11);draw(0xb88a42,14,41,37,7);draw(0xe4c477,18,43,28,3);
      draw(outline,42,63,18,21);draw(0x76513d,44,65,14,17);draw(0xc09a66,47,68,8,3);
      draw(outline,3,62,12,18);draw(0x865b43,5,64,8,14);draw(0xc49b66,6,67,6,3);
      draw(outline,2,29,10,35);draw(0xc8a276,4,31,6,31);draw(0x775139,5,30,5,3);
      draw(outline,49,33,13,18);draw(0x554238,51,35,9,14);draw(0xe5cf9e,53,37,5,10);
      draw(0xf1d19a,54,39,3,6);break;
    case 'npc_aster':
      // Rooftop astronomer: indigo star mantle, brass compass clasp, folded
      // constellation chart and a slim telescope tube—not a harvest basket.
      draw(outline,10,44,44,40);draw(0x3d4c7b,12,46,40,36);draw(0x7284bd,17,49,30,4);
      draw(0xf1d28a,20,58,26,2);draw(0x8bc5da,25,62,16,3);
      for(const [sx,sy] of [[18,54],[29,57],[42,52],[36,72],[22,77]])draw(0xf5e6ae,sx,sy,2,2);
      draw(outline,44,63,17,21);draw(0x74583c,46,65,13,17);draw(0x8ec8d8,49,68,7,5);
      draw(outline,3,49,12,29);draw(0x5e688b,5,51,8,25);draw(0xd6b76d,6,54,6,2);
      draw(outline,44,3,14,11);draw(0xd4b36c,46,5,10,7);draw(0x9dd9ed,49,6,4,4);
      break;
    case 'npc_velvet':
      // Velvet tailor: plum cloak, embroidered hem, cross-body sewing kit,
      // thread spools and a soft measuring ribbon.
      draw(outline,10,43,44,41);draw(0x713e68,12,45,40,37);draw(0xb66c95,16,49,32,4);
      draw(0xf3d8e8,16,78,34,2);draw(0xe6a5c0,19,66,3,3);draw(0xe6a5c0,44,66,3,3);
      draw(outline,43,63,18,21);draw(0x79543e,45,65,14,17);draw(0xe6a5c0,48,68,8,3);
      draw(outline,4,62,15,21);draw(0x8b557e,6,64,11,17);draw(0xf3d8e8,8,66,7,2);
      draw(0xd9a0b7,10,72,3,3);draw(0xf3d8e8,7,76,8,2);
      draw(outline,44,5,14,12);draw(0xb984a9,46,7,10,8);draw(0xf3d8e8,49,9,4,4);
      break;
    case 'npc_saffron':
      // Spice-garden keeper: cinnamon hair, ochre apron, herb sprig and
      // seed pouch. Orange flower and leaf accents match the canonical palette.
      draw(outline,10,5,44,20);draw(0x7d4c31,12,7,40,16);draw(0xb67a4f,17,8,26,4);
      draw(outline,13,47,39,37);draw(0xa86635,15,49,35,33);draw(0xe0a45d,19,52,27,4);
      draw(outline,19,56,28,27);draw(0xd6a15e,21,58,24,23);draw(0xf4d99c,24,60,18,3);
      draw(0x91c27d,23,68,4,7);draw(0x91c27d,29,65,4,8);draw(0x638d50,35,69,4,6);
      draw(outline,43,64,18,20);draw(0x76513a,45,66,14,16);draw(0x91c27d,48,70,8,5);
      draw(outline,3,62,14,18);draw(0x94653f,5,64,10,14);draw(0xf4d99c,7,66,6,2);
      draw(0xe7a34d,48,5,7,6);draw(0xf4d99c,50,6,3,3);draw(0x91c27d,46,10,3,4);
      break;
    case 'npc_orbit':
      // Observatory mechanic: blue work jacket, brass instrument straps,
      // visible gear clasp, tool pouch and small telescope lens.
      draw(outline,10,5,44,20);draw(0x4e527f,12,7,40,16);draw(0x7b8fbd,18,8,26,4);
      draw(outline,12,45,40,39);draw(0x4b719b,14,47,36,35);draw(0xd8e8ff,18,50,28,3);
      draw(0x2d4867,19,57,5,21);draw(0x2d4867,43,57,5,21);
      draw(0xf5d88c,21,61,7,7);draw(0x806b49,23,63,3,3);draw(0xf5d88c,31,61,7,7);
      draw(outline,43,63,18,21);draw(0x78563d,45,65,14,17);draw(0xd8e8ff,48,68,8,3);
      draw(outline,3,60,13,20);draw(0x445b7a,5,62,9,16);draw(0xf5d88c,7,65,5,5);
      draw(outline,43,3,15,12);draw(0xd1ad63,45,5,11,8);draw(0xd8e8ff,48,7,5,4);
      break;
    case 'npc_thistle':
      // Forest herbalist: moss cloak, leaf-stitched hem, pressed-herb folio
      // and a bundle of moonleaf; the outfit is not a shell-gatherer.
      draw(outline,10,5,44,20);draw(0x5a6040,12,7,40,16);draw(0x87905c,18,8,26,4);
      draw(outline,12,44,40,40);draw(0x667f4e,14,46,36,36);draw(0xa6b77c,18,49,28,4);
      for(let leaf=0;leaf<6;leaf++){draw(0xd7e7b8,17+leaf*6,76+(leaf%2)*2,3,3);draw(0x91ab66,19+leaf*6,72,2,5);}
      draw(outline,43,64,18,20);draw(0x78553d,45,66,14,16);draw(0x91a66b,48,70,8,5);
      draw(outline,3,60,14,20);draw(0x8a6845,5,62,10,16);draw(0xd7e7b8,7,65,6,2);
      draw(0xf1c8a0,47,5,7,8);draw(0x91ab66,49,7,3,4);
      break;
    case 'npc_cinder':
      // Kiln and pottery artist: terracotta studio tunic, cream clay apron,
      // pottery rib, kiln-warm bowl and a tiny ember emblem.
      draw(outline,10,5,44,20);draw(0x58434a,12,7,40,16);draw(0x8c6762,18,8,26,4);
      draw(outline,12,45,40,39);draw(0x9c5f53,14,47,36,35);draw(0xe8c6a8,18,50,28,4);
      draw(outline,20,55,24,29);draw(0xe2c2a4,22,57,20,25);draw(0xc17c65,25,62,14,2);
      draw(outline,43,64,18,20);draw(0x79543b,45,66,14,16);draw(0xe9a66d,48,69,8,5);
      draw(outline,3,62,14,18);draw(0x97614c,5,64,10,14);draw(0xe8c6a8,7,66,6,2);
      draw(0xe9a66d,32,68,5,5);draw(0xf5d28e,33,69,3,3);
      draw(outline,44,3,14,12);draw(0x76534b,46,5,10,8);draw(0xe9a66d,49,7,4,4);
      break;
    case 'npc_postmark':
      // Keeper of lost letters: muted plum long coat, cross-body satchel,
      // paper bundle with a wax seal and a pale letter ribbon.
      draw(outline,10,5,44,20);draw(0x71516d,12,7,40,16);draw(0xad84a3,18,8,26,4);
      draw(outline,12,45,40,39);draw(0x72658f,14,47,36,35);draw(0xe5d5e9,18,50,28,4);
      draw(0x4f4a70,18,56,5,23);draw(0x4f4a70,43,56,5,23);draw(0xd9b6e8,22,76,25,2);
      draw(outline,43,63,18,21);draw(0x76533f,45,65,14,17);draw(0xd9b6e8,48,68,8,3);
      draw(outline,3,58,15,24);draw(0x927254,5,60,11,20);draw(0xf3dfc8,7,63,7,11);
      draw(0xc77c8b,9,66,3,3);draw(0xf3dfc8,9,72,3,2);
      draw(outline,44,3,14,12);draw(0x9a8c6f,46,5,10,8);draw(0xd9b6e8,49,7,4,4);
      break;
    case 'npc_echo':
      // Plaza sound collector: cool teal layered coat, pale sound-wave trim,
      // a tiny listening bell and a slim field recorder case.
      draw(outline,10,5,44,20);draw(0x4a4b78,12,7,40,16);draw(0x8186ae,18,8,26,4);
      draw(outline,12,45,40,39);draw(0x568c9c,14,47,36,35);draw(0xd2f2f2,18,50,28,4);
      for(let wave=0;wave<4;wave++){draw(0xa6d7f2,18+wave*8,65-(wave%2)*3,3,2);draw(0x2f687a,19+wave*8,68,2,4);}
      draw(outline,43,63,18,21);draw(0x70543f,45,65,14,17);draw(0xa6d7f2,48,68,8,3);
      draw(outline,3,61,14,19);draw(0x456d7b,5,63,10,15);draw(0xd2f2f2,7,66,6,2);
      draw(0xf0dca0,48,5,7,8);draw(0xa6d7f2,50,7,3,4);
      draw(outline,54,42,8,17);draw(0x9cb7bb,56,44,4,13);draw(0xf0dca0,57,46,2,3);
      break;
    case 'npc_fennel':
      // Bakery gardener: warm brown bob, sage baker's apron, herb basket,
      // wheat stitch and small loaf charm. No rain-umbrella motif.
      draw(outline,10,5,44,20);draw(0x98613e,12,7,40,16);draw(0xc28a5d,18,8,26,4);
      draw(outline,12,45,40,39);draw(0xb78a55,14,47,36,35);draw(0xf5e0b6,18,50,28,4);
      draw(outline,20,55,24,29);draw(0xeee0c3,22,57,20,25);draw(0x9ecb9a,25,61,14,3);
      for(let herb=0;herb<4;herb++){draw(0x6a965e,24+herb*6,69,3,8);draw(0x9ecb9a,22+herb*6,66,5,3);}
      draw(outline,43,64,18,20);draw(0x79563b,45,66,14,16);draw(0x9ecb9a,48,69,8,5);
      draw(outline,3,61,14,19);draw(0x936c45,5,63,10,15);draw(0xf5e0b6,7,66,6,2);
      draw(0xe4bf78,27,72,12,4);draw(0xf7e5bd,29,71,8,3);
      draw(0x9ecb9a,6,28,6,4);draw(0x688f57,8,24,2,6);
      break;
    case 'npc_socks':
      // Production sheet 09: purple cat ears and tail, gold bell, blue-violet
      // travel coat, cream cuffs and a small brown backpack.
      draw(outline,5,0,15,18);draw(0x8f77aa,7,2,11,14);draw(0xe7c7d9,10,7,5,6);
      draw(outline,44,0,15,18);draw(0x8f77aa,46,2,11,14);draw(0xe7c7d9,49,7,5,6);
      draw(outline,30,43,9,9);draw(0xd9b767,32,45,5,5);draw(0xffe8a5,33,46,2,2);
      draw(outline,15,50,36,33);draw(0x4b4a7f,17,52,32,28);
      draw(0x7d76b6,20,55,26,3);draw(0xd8c18b,22,61,22,2);
      draw(outline,44,59,16,22);draw(0x72513e,46,61,12,18);draw(0xb08a62,48,65,8,3);
      draw(0xf1dece,17,79,30,4);draw(0x7b658f,19,81,26,2);
      break;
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
