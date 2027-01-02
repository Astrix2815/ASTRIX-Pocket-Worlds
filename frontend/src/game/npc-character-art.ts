import type Phaser from 'phaser';
import { quantizePixelColor } from './pixel-art-palette';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

export type NpcCharacterBodyArchetype = 'standard' | 'petite' | 'tall';

export interface NpcCharacterArtSheet {
  id: string;
  name: string;
  file: string;
  bodyArchetype: NpcCharacterBodyArchetype;
  runtimePreviewEligible: boolean;
  prebuiltRig?: boolean;
  reviewNote?: string;
}

export interface NpcCharacterArtSource {
  id: string;
  key: string;
  file: string;
  bodyArchetype: NpcCharacterBodyArchetype;
  prebuiltRig: boolean;
}

export const NPC_CHARACTER_ART_FRAME_WIDTH = 128;
export const NPC_CHARACTER_ART_RIG_SIZE = 128;
export const NPC_CHARACTER_ART_FRAME_COUNT = 26;
export const NPC_CHARACTER_ART_FOOT_PIVOT = Object.freeze({ x: 64, y: 116 });
/** Reviewed rigs reserve a transparent 14px margin above the visible body. */
export const NPC_CHARACTER_ART_VISIBLE_BODY_TOP_Y = 14;
export const NPC_CHARACTER_ART_DISPLAY_SCALE = 0.78;

/** Match visible head-to-foot body height, excluding the transparent 14px top margin. */
export const NEXUS_CITY_NPC_CHARACTER_ART_DISPLAY_SCALE =
  NEXUS_CITY_VISUAL_SCALE.actorHeightPx /
  (NPC_CHARACTER_ART_FOOT_PIVOT.y - NPC_CHARACTER_ART_VISIBLE_BODY_TOP_Y);

/** Align a cropped NPC body to the shared 128px rig's foot pivot. */
export function getNpcCharacterArtRigTopOffset(drawHeight:number):number {
  if(!Number.isFinite(drawHeight)||drawHeight<=0)return NPC_CHARACTER_ART_FOOT_PIVOT.y;
  return Math.max(0,Math.min(NPC_CHARACTER_ART_RIG_SIZE-1,
    Math.round(NPC_CHARACTER_ART_FOOT_PIVOT.y-drawHeight)));
}
/** Head-only crops use an independent head anchor instead of the shared foot pivot. */
export const NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE = 0.42;
export function getNpcCharacterArtEmotionAnchorY(displayScale = NPC_CHARACTER_ART_DISPLAY_SCALE): number {
  const safeScale = Number.isFinite(displayScale) ? Math.max(0.1, Math.min(2, displayScale)) : NPC_CHARACTER_ART_DISPLAY_SCALE;
  return -NPC_CHARACTER_ART_FOOT_PIVOT.y * safeScale;
}
export const NPC_CHARACTER_ART_EMOTION_ANCHOR_Y = getNpcCharacterArtEmotionAnchorY();

export const NPC_CHARACTER_ART_FRAME = Object.freeze({
  showcase: 0,
  front: 1,
  quarter: 2,
  left: 3,
  right: 4,
  back: 5,
  emotions: Object.freeze({
    neutral: 6, happy: 7, excited: 8, sad: 9,
    surprised: 10, angry: 11, curious: 12, sleepy: 13
  }),
  actions: Object.freeze({
    idle: 14, walking: 15, running: 16, waving: 17,
    sitting: 18, working: 19, interacting: 20, unique: 21
  }),
  detailsStart: 22
});

export type NpcCharacterEmotion =
  | 'neutral' | 'happy' | 'excited' | 'sad'
  | 'surprised' | 'angry' | 'curious' | 'sleepy';

/** Magnific lower rows mix portraits, full-body actions and detached props; only verified portrait crops are exposed as authored face frames. */
/** IDs with no head-only source crop; these residents use the mood bubble fallback. */
export const NPC_CHARACTER_ART_EMOTION_FALLBACK_IDS: readonly string[] = Object.freeze([
  'npc_lumi','npc_nori','npc_tofu','npc_kiko','npc_puddle',
  'npc_wisp','npc_sunny','npc_miso','npc_button','npc_sprout','npc_bubbles'
]);
/**
 * Source-reviewed first busts from these sheets have one safe facial state.
 * The emotion key reflects the visible face, not the panel's position alone.
 */
export const NPC_CHARACTER_ART_AUTHORED_FACE_FRAMES: Readonly<Partial<Record<string,Partial<Record<NpcCharacterEmotion,number>>>>> = Object.freeze({
  // Lower-row portraits were checked against the original character sheets.
  npc_mira:{happy:6,excited:7},
  npc_pip:{happy:6,curious:7,surprised:8,sad:9,sleepy:11},
  npc_mochi:{happy:6,excited:7},
  npc_fern:{happy:7},
  npc_bram:{neutral:6},
  npc_biscuit:{sleepy:6,happy:7,sad:10},
  npc_pebble:{neutral:6,surprised:8},
  npc_berry:{happy:6,excited:9},
  npc_clover:{neutral:6}
});

export type NpcCharacterAction =
  | 'idle' | 'walk' | 'walking' | 'run' | 'running'
  | 'wave' | 'waving' | 'sit' | 'sitting'
  | 'work_craft' | 'working' | 'chat_npc' | 'interacting'
  | 'emote' | 'unique' | 'sleep' | 'blink';

/**
 * Identity is sourced from the canonical roster and production source manifest.
 * All 80 mapped sheets compile to shared-palette 128×128 atlas frames. Authentic
 * face crops use an independent head anchor. Nine reviewed Magnific sheets provide
 * a neutral bust overlay; other moods use bubbles until their meaning is verified.
 */
export const NPC_CHARACTER_ART_SHEETS: readonly NpcCharacterArtSheet[] = Object.freeze([
  { id:'npc_mira',name:'Mira',file:'npc_mira-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_pip',name:'Pip',file:'npc_pip-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_mochi',name:'Mochi',file:'npc_mochi-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_lumi',name:'Lumi',file:'npc_lumi-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_comet',name:'Comet',file:'npc_comet-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_maple',name:'Maple',file:'npc_maple-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_cocoa',name:'Cocoa',file:'npc_cocoa-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_daisy',name:'Daisy',file:'npc_daisy-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_socks',name:'Socks',file:'npc_socks-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_marsh',name:'Marsh',file:'npc_marsh-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_tinsel',name:'Tinsel',file:'npc_tinsel-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_ginger',name:'Ginger',file:'npc_ginger-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_peko',name:'Peko',file:'npc_peko-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_soda',name:'Soda',file:'npc_soda-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_lilac',name:'Lilac',file:'npc_lilac-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_oreo',name:'Oreo',file:'npc_oreo-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_moonie',name:'Moonie',file:'npc_moonie-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_rusty',name:'Rusty',file:'npc_rusty-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_poppy',name:'Poppy',file:'npc_poppy-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_sprinkles',name:'Sprinkles',file:'npc_sprinkles-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_fern',name:'Fern',file:'npc_fern-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_bram',name:'Bram',file:'npc_bram-production.webp',bodyArchetype:'tall',runtimePreviewEligible:false,prebuiltRig:true,reviewNote:'Tall body archetype needs owner verification.' ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_nori',name:'Nori',file:'npc_nori-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_tofu',name:'Tofu',file:'npc_tofu-production.webp',bodyArchetype:'petite',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_kiko',name:'Kiko',file:'npc_kiko-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_puddle',name:'Puddle',file:'npc_puddle-production.webp',bodyArchetype:'petite',runtimePreviewEligible:false,prebuiltRig:true,reviewNote:'Species, turnaround and action-pose identity need correction.' ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_wisp',name:'Wisp',file:'npc_wisp-production.webp',bodyArchetype:'petite',runtimePreviewEligible:false,prebuiltRig:true,reviewNote:'Expression identity drift needs review.' ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_sunny',name:'Sunny',file:'npc_sunny-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_biscuit',name:'Biscuit',file:'npc_biscuit-production.webp',bodyArchetype:'tall',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_pebble',name:'Pebble',file:'npc_pebble-production.webp',bodyArchetype:'petite',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_berry',name:'Berry',file:'npc_berry-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true,reviewNote:'Face/costume uniqueness needs review.' ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_clover',name:'Clover',file:'npc_clover-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_miso',name:'Miso',file:'npc_miso-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_button',name:'Button',file:'npc_button-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_sprout',name:'Sprout',file:'npc_sprout-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true,reviewNote:'An action panel appears to include an extra character.' ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_bubbles',name:'Bubbles',file:'npc_bubbles-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true ,reviewNote:'Legacy supplemental art retired from runtime; use the native identity redraw.' },
  { id:'npc_kiwi',name:'Kiwi',file:'npc_kiwi-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_snowdrop',name:'Snowdrop',file:'npc_snowdrop-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_taffy',name:'Taffy',file:'npc_taffy-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_rocket',name:'Rocket',file:'npc_rocket-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_mint',name:'Mint',file:'npc_mint-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_doodle',name:'Doodle',file:'npc_doodle-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_pancake',name:'Pancake',file:'npc_pancake-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_ripple',name:'Ripple',file:'npc_ripple-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_fable',name:'Fable',file:'npc_fable-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_coral',name:'Coral',file:'npc_coral-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_waffle',name:'Waffle',file:'npc_waffle-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_finch',name:'Finch',file:'npc_finch-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_ember',name:'Ember',file:'npc_ember-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_mallow',name:'Mallow',file:'npc_mallow-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_sushi',name:'Sushi',file:'npc_sushi-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_tulip',name:'Tulip',file:'npc_tulip-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_zuzu',name:'Zuzu',file:'npc_zuzu-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_bean',name:'Bean',file:'npc_bean-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_captain',name:'Captain',file:'npc_captain-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_locket',name:'Locket',file:'npc_locket-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_fizz',name:'Fizz',file:'npc_fizz-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_sable',name:'Sable',file:'npc_sable-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_momo',name:'Momo',file:'npc_momo-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_peep',name:'Peep',file:'npc_peep-production.webp',bodyArchetype:'petite',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_acorn',name:'Acorn',file:'npc_acorn-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_moth',name:'Moth',file:'npc_moth-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_bloop',name:'Bloop',file:'npc_bloop-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_kumo',name:'Kumo',file:'npc_kumo-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_aster',name:'Aster',file:'npc_aster-production.webp',bodyArchetype:'petite',runtimePreviewEligible:false,prebuiltRig:true,reviewNote:"Role-aligned replacement source candidate is present, but exact-head rig QA found only 3/8 authored expressions and 2/8 authored actions; runtime remains blocked until the full frame contract and owner sign-off pass." },
  { id:'npc_velvet',name:'Velvet',file:'npc_velvet-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_saffron',name:'Saffron',file:'npc_saffron-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_quill',name:'Quill',file:'npc_quill-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_iris',name:'Iris',file:'npc_iris-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_orbit',name:'Orbit',file:'npc_orbit-production.webp',bodyArchetype:'tall',runtimePreviewEligible:false,prebuiltRig:true,reviewNote:"Source sheet 54 visibly features a drink/barrel market worker; the roster role is observatory mechanic. Visual identity needs owner confirmation." },
  { id:'npc_marina',name:'Marina',file:'npc_marina-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_thistle',name:'Thistle',file:'npc_thistle-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_cinder',name:'Cinder',file:'npc_cinder-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_postmark',name:'Postmark',file:'npc_postmark-production.webp',bodyArchetype:'standard',runtimePreviewEligible:false,prebuiltRig:true,reviewNote:"Role-aligned replacement source candidate is present, but exact-head rig QA found 0/8 authored expressions and 2/8 authored actions; runtime remains blocked until the full frame contract and owner sign-off pass." },
  { id:'npc_echo',name:'Echo',file:'npc_echo-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_fennel',name:'Fennel',file:'npc_fennel-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_sol',name:'Sol',file:'npc_sol-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_mistral',name:'Mistral',file:'npc_mistral-production.webp',bodyArchetype:'tall',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_peri',name:'Peri',file:'npc_peri-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true },
  { id:'npc_emberly',name:'Emberly',file:'npc_emberly-production.webp',bodyArchetype:'standard',runtimePreviewEligible:true,prebuiltRig:true }
]);

const sheetsById = new Map(NPC_CHARACTER_ART_SHEETS.map((sheet) => [sheet.id, sheet]));

/** Legacy supplemental boards retired from every runtime/preview loader after identity and pose quality review. */
export const NPC_CHARACTER_ART_RETIRED_LEGACY_IDS: readonly string[] = Object.freeze([
  'npc_fern', 'npc_bram', 'npc_nori', 'npc_tofu', 'npc_kiko', 'npc_puddle', 'npc_wisp', 'npc_sunny', 'npc_biscuit', 'npc_pebble', 'npc_berry', 'npc_clover', 'npc_miso', 'npc_button', 'npc_sprout', 'npc_bubbles'
]);

export const NPC_CHARACTER_ART_MAPPING_REVIEW_IDS: readonly string[] = Object.freeze([
  'npc_orbit'
]);

/** Correct-identity replacement sources that still lack a complete authored 26-frame rig. */
export const NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS: readonly string[] = Object.freeze([
  'npc_aster','npc_postmark'
]);

export function getNpcCharacterArtMappingReview(id: string): string | undefined {
  return NPC_CHARACTER_ART_SHEETS.find((sheet)=>sheet.id===id)?.reviewNote;
}

export function getNpcCharacterArtSheet(id: string): NpcCharacterArtSheet | undefined {
  const sheet = sheetsById.get(id);
  return sheet && sheet.runtimePreviewEligible ? sheet : undefined;
}

export function getNpcCharacterArtTextureKey(id: string): string | undefined {
  return getNpcCharacterArtSheet(id) ? 'npc-art-' + id : undefined;
}

export function getNpcCharacterArtSources(ids: readonly string[]): readonly NpcCharacterArtSource[] {
  const wanted = new Set(ids);
  return NPC_CHARACTER_ART_SHEETS
    .filter((sheet) => sheet.runtimePreviewEligible && wanted.has(sheet.id))
    .map((sheet) => ({
      id: sheet.id,
      key: 'npc-art-source-' + sheet.id,
      file: sheet.prebuiltRig ? '/images/npc-character-sprites/' + sheet.file : '/images/npc-character-sheets/' + sheet.file,
      bodyArchetype: sheet.bodyArchetype,
      prebuiltRig: Boolean(sheet.prebuiltRig)
    }));
}

function isLikelyPaperBackground(
  data: Uint8ClampedArray,
  offset: number,
  background: readonly [number, number, number]
): boolean {
  const red = data[offset] ?? 0;
  const green = data[offset + 1] ?? 0;
  const blue = data[offset + 2] ?? 0;
  if (Math.min(red, green, blue) < 218) return false;
  const dr = red - background[0];
  const dg = green - background[1];
  const db = blue - background[2];
  return dr * dr + dg * dg + db * db <= 58 * 58 &&
    Math.max(red, green, blue) - Math.min(red, green, blue) <= 64;
}

function samplePaperColor(
  data: Uint8ClampedArray,
  width: number,
  height: number
): readonly [number, number, number] {
  const samplePoints = [
    [3, 3], [width - 4, 3], [3, height - 4], [width - 4, height - 4],
    [Math.floor(width / 2), 3]
  ] as const;
  let red = 0;
  let green = 0;
  let blue = 0;
  for (const [x, y] of samplePoints) {
    const offset = (y * width + x) * 4;
    red += data[offset] ?? 0;
    green += data[offset + 1] ?? 0;
    blue += data[offset + 2] ?? 0;
  }
  return [
    Math.round(red / samplePoints.length),
    Math.round(green / samplePoints.length),
    Math.round(blue / samplePoints.length)
  ];
}

/** Remove only paper connected to the crop border; enclosed pale clothing stays intact. */
function removeBorderPaper(context: CanvasRenderingContext2D, width: number, height: number): void {
  const image = context.getImageData(0, 0, width, height);
  const data = image.data;
  const background = samplePaperColor(data, width, height);
  const visited = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let top = 0;

  const enqueue = (index: number): void => {
    if (visited[index]) return;
    if (!isLikelyPaperBackground(data, index * 4, background)) return;
    visited[index] = 1;
    stack[top++] = index;
  };

  for (let x = 0; x < width; x += 1) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }

  while (top > 0) {
    const index = stack[--top]!;
    const x = index % width;
    const y = Math.floor(index / width);
    data[index * 4 + 3] = 0;
    if (x > 0) enqueue(index - 1);
    if (x + 1 < width) enqueue(index + 1);
    if (y > 0) enqueue(index - width);
    if (y + 1 < height) enqueue(index + width);
  }
  context.putImageData(image, 0, 0);
}

function trimTransparentBounds(source: HTMLCanvasElement): HTMLCanvasElement | undefined {
  const context = source.getContext('2d', { willReadFrequently: true });
  if (!context) return undefined;
  const data = context.getImageData(0, 0, source.width, source.height).data;
  let minX = source.width;
  let minY = source.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      if ((data[(y * source.width + x) * 4 + 3] ?? 0) <= 8) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < minX || maxY < minY) return undefined;

  const padding = 3;
  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(source.width - 1, maxX + padding);
  maxY = Math.min(source.height - 1, maxY + padding);
  const trimmed = document.createElement('canvas');
  trimmed.width = maxX - minX + 1;
  trimmed.height = maxY - minY + 1;
  const trimmedContext = trimmed.getContext('2d');
  if (!trimmedContext) return undefined;
  trimmedContext.drawImage(source, minX, minY, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
  return trimmed;
}

function buildRigCanvas(
  source: HTMLImageElement,
  bodyArchetype: NpcCharacterBodyArchetype
): HTMLCanvasElement | undefined {
  if (source.naturalWidth < 700 || source.naturalHeight < 450) return undefined;
  const portraitSheet = source.naturalHeight > source.naturalWidth;
  const cropY = portraitSheet ? Math.round(source.naturalHeight * 0.105) : 0;
  const cropWidth = Math.min(source.naturalWidth, Math.round(source.naturalWidth * (portraitSheet ? 0.36 : 0.245)));
  const cropHeight = Math.min(source.naturalHeight - cropY, Math.round(source.naturalHeight * (portraitSheet ? 0.56 : 0.72)));
  const crop = document.createElement('canvas');
  crop.width = cropWidth; crop.height = cropHeight;
  const context = crop.getContext('2d', { willReadFrequently: true });
  if (!context) return;
  context.drawImage(source, 0, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  removeBorderPaper(context, cropWidth, cropHeight);
  const trimmed = trimTransparentBounds(crop);
  if (!trimmed) return;
  const targetHeight = bodyArchetype === 'petite' ? 26 : bodyArchetype === 'tall' ? 30 : 28;
  const scale = Math.min(targetHeight / trimmed.height, 16 / trimmed.width);
  const drawWidth = Math.max(1, Math.round(trimmed.width * scale));
  const drawHeight = Math.max(1, Math.round(trimmed.height * scale));
  const reduced = document.createElement('canvas');
  reduced.width = drawWidth; reduced.height = drawHeight;
  const reducedContext = reduced.getContext('2d', { willReadFrequently: true });
  if (!reducedContext) return;
  reducedContext.imageSmoothingEnabled = false;
  reducedContext.drawImage(trimmed, 0, 0, drawWidth, drawHeight);
  const frame = reducedContext.getImageData(0, 0, drawWidth, drawHeight);
  const data = frame.data;
  for (let offset = 0; offset < data.length; offset += 4) {
    if ((data[offset + 3] ?? 0) < 96) {
      data[offset] = 0; data[offset + 1] = 0; data[offset + 2] = 0; data[offset + 3] = 0;
      continue;
    }
    const color = quantizePixelColor(((data[offset] ?? 0) << 16) | ((data[offset + 1] ?? 0) << 8) | (data[offset + 2] ?? 0));
    data[offset] = color >>> 16; data[offset + 1] = (color >>> 8) & 255; data[offset + 2] = color & 255; data[offset + 3] = 255;
  }
  reducedContext.putImageData(frame, 0, 0);
  const rig = document.createElement('canvas');
  rig.width = 16;
  rig.height = NPC_CHARACTER_ART_RIG_SIZE;
  const rigContext = rig.getContext('2d');
  if (!rigContext) return;
  rigContext.imageSmoothingEnabled = false;
  // The Phaser origin uses the shared foot pivot (64,116). Align the crop
  // against that baseline instead of row 32, which floated non-prebuilt rigs.
  rigContext.drawImage(reduced, Math.floor((16 - drawWidth) / 2), getNpcCharacterArtRigTopOffset(drawHeight));
  return rig;
}

export function registerNpcCharacterArtTextures(
  scene: Phaser.Scene,
  characterIds: readonly string[]
): number {
  let registered = 0;
  for (const asset of getNpcCharacterArtSources(characterIds)) {
    const textureKey = getNpcCharacterArtTextureKey(asset.id)!;
    if (scene.textures.exists(textureKey) || !scene.textures.exists(asset.key)) continue;
    const source = scene.textures.get(asset.key).getSourceImage() as HTMLImageElement;
    if (asset.prebuiltRig) {
      scene.textures.addSpriteSheet(textureKey, source, {
        frameWidth: NPC_CHARACTER_ART_FRAME_WIDTH,
        frameHeight: NPC_CHARACTER_ART_RIG_SIZE
      });
      registered += 1;
      continue;
    }
    const rig = buildRigCanvas(source, asset.bodyArchetype);
    if (!rig) continue;
    scene.textures.addCanvas(textureKey, rig);
    registered += 1;
  }
  return registered;
}

export function getNpcCharacterEmotionFrameIndex(emotion: NpcCharacterEmotion): number {
  return NPC_CHARACTER_ART_FRAME.emotions[emotion];
}

/** Return a face frame only when that identity has an authored expression source. */
export function getNpcCharacterAuthoredEmotionFrameIndex(
  characterId: string,
  emotion: NpcCharacterEmotion
): number | undefined {
  // An emotion is an authored asset only when a reviewer explicitly mapped
  // that exact character/expression pair. Do not promote a repeated neutral
  // head or a build-time fallback frame into a fake expression.
  return NPC_CHARACTER_ART_AUTHORED_FACE_FRAMES[characterId]?.[emotion];
}

/** Map a resident's scheduled activity to a persistent ambient facial mood. */
export function getNpcCharacterRoutineEmotion(action: string): NpcCharacterEmotion {
  const normalized = action.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (normalized === 'sleep_inside' || normalized === 'nap' || normalized === 'sleep') return 'sleepy';
  if (['stargaze','use_telescope','read_or_write','gather_and_explore','craft_or_repair'].includes(normalized)) return 'curious';
  if (['eat_and_chat','sit_and_chat','water_plants','tend_garden','prepare_or_serve','fish_or_deliver','help_neighbors'].includes(normalized)) return 'happy';
  return 'neutral';
}

/** A resident's reaction warms as saved rapport grows; low rapport keeps the action's own mood. */
export function getNpcCharacterRapportEmotion(rapport: number): NpcCharacterEmotion | null {
  if (!Number.isFinite(rapport) || rapport < 4) return null;
  if (rapport >= 14) return 'excited';
  if (rapport >= 8) return 'happy';
  return 'curious';
}

export function getNpcCharacterArtFrameIndex(
  facing: string,
  actionOrWalking: NpcCharacterAction | boolean = 'idle',
  _legacyWalkFrame = 1
): number {
  const action = typeof actionOrWalking === 'boolean'
    ? actionOrWalking ? 'walk' : 'idle'
    : actionOrWalking;
  if (action === 'walk' || action === 'walking') return NPC_CHARACTER_ART_FRAME.actions.walking;
  if (action === 'run' || action === 'running') return NPC_CHARACTER_ART_FRAME.actions.running;
  if (action === 'wave' || action === 'waving') return NPC_CHARACTER_ART_FRAME.actions.waving;
  if (action === 'sit' || action === 'sitting' || action === 'sleep') return NPC_CHARACTER_ART_FRAME.actions.sitting;
  if (action === 'work_craft' || action === 'working') return NPC_CHARACTER_ART_FRAME.actions.working;
  if (action === 'chat_npc' || action === 'interacting') return NPC_CHARACTER_ART_FRAME.actions.interacting;
  if (action === 'emote' || action === 'unique') return NPC_CHARACTER_ART_FRAME.actions.unique;

  const value = facing.toLowerCase();
  if (value === 'up' || value.startsWith('up-')) return NPC_CHARACTER_ART_FRAME.back;
  if (value === 'left') return NPC_CHARACTER_ART_FRAME.left;
  if (value === 'right') return NPC_CHARACTER_ART_FRAME.right;
  if (value.includes('-')) return NPC_CHARACTER_ART_FRAME.quarter;
  return NPC_CHARACTER_ART_FRAME.front;
}

/** Alternate the source sheet's authored walk/run poses for a two-pose stride. */
export function getNpcCharacterArtMotionFrameIndex(
  facing:string,
  action:NpcCharacterAction,
  phase=0
):number{
  if(action==='walk'||action==='walking'){
    const step=Math.max(0,Number.isFinite(phase)?Math.floor(phase):0);
    return step%2===0?NPC_CHARACTER_ART_FRAME.actions.walking:NPC_CHARACTER_ART_FRAME.actions.running;
  }
  return getNpcCharacterArtFrameIndex(facing,action);
}

/** Directional turnaround views are already authored; never mirror them. */
export function npcCharacterArtFacesLeft(_facing: string): boolean {
  return false;
}

export function getNpcCharacterArtCoverage(
  renderedNpcIds: readonly string[],
  totalNpcCount: number
): string {
  const covered = new Set(renderedNpcIds).size;
  return covered + '/' + Math.max(0, totalNpcCount);
}

export function getNpcCharacterArtRenderScale(verticalScale = 1): number {
  const safeScale = Number.isFinite(verticalScale) ? Math.max(0.85, Math.min(1.15, verticalScale)) : 1;
  return NPC_CHARACTER_ART_DISPLAY_SCALE * safeScale;
}
