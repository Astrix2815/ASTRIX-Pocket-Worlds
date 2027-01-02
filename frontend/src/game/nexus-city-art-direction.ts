import { ASTRIX_PIXEL_PALETTE } from './pixel-art-palette';
import type { NexusCityDistrictId } from './nexus-city-block-plan';

/**
 * ASTRIX Living Celestial Town visual contract.
 *
 * Runtime artwork is still drawn from native code primitives. These tokens
 * centralize the palette roles, silhouette language and detail budgets so
 * district renderers cannot quietly invent unrelated styles.
 */
export const ASTRIX_ART_DIRECTION = Object.freeze({
  id: 'astrix-living-celestial-town-v1',
  projection: Object.freeze({ tileWidth: 64, tileHeight: 32, navigationCell: 32, pixelStep: 2 }),
  lighting: Object.freeze({ direction: 'upper-left', shadowX: 6, shadowY: 8, ambientShadowAlpha: 0.18 }),
  linework: Object.freeze({ outlinePx: 2, highlightPx: 2, minimumSilhouetteGapPx: 2 }),
  composition: Object.freeze({
    foregroundDepth: 'near-camera',
    actorDepthAnchor: 'feet',
    detailPrinciple: 'clustered-not-noisy',
    preserveWalkableCorridors: true
  })
} as const);

const color = (index: number): number => ASTRIX_PIXEL_PALETTE[index] ?? 0;

/** Semantic ramps reference the canonical 32-color palette by stable index. */
export const ASTRIX_MATERIAL_RAMPS = Object.freeze({
  grass: Object.freeze([color(12), color(13), color(14), color(15), color(16)] as const),
  earth: Object.freeze([color(2), color(3), color(4), color(5), color(6)] as const),
  stone: Object.freeze([color(8), color(9), color(10), color(11)] as const),
  water: Object.freeze([color(17), color(18), color(19), color(20)] as const),
  wood: Object.freeze([color(1), color(2), color(3), color(4)] as const),
  celestial: Object.freeze([color(27), color(28), color(29), color(30)] as const)
});

export type NexusDistrictPlant = 'flower-bed' | 'shrub' | 'fern' | 'herb-patch' | 'mossy-stone' | 'berry-bush' | 'mushroom-cluster' | 'fallen-log' | 'cattails' | 'clover-patch';

export const NEXUS_CITY_DISTRICT_IDS = ['residential','commercial','creative','nature','community','heartroot'] as const satisfies readonly NexusCityDistrictId[];

export interface NexusDistrictArtProfile {
  readonly id: NexusCityDistrictId;
  readonly accent: 'meadow-clover' | 'market-leaf' | 'atrium-crystal' | 'observatory-star' | 'riverside-reeds' | 'woods-moss';
  readonly accentModulo: number;
  readonly accentRemainder: number;
  readonly paletteRole: keyof typeof ASTRIX_MATERIAL_RAMPS;
  readonly architecture: 'cottage' | 'market' | 'observatory' | 'woodland' | 'waterfront' | 'celestial';
  readonly silhouette: 'pitched-roof' | 'awning' | 'dome' | 'organic-canopy' | 'low-bridge' | 'rooted-landmark';
  readonly plantFamilies: readonly NexusDistrictPlant[];
  readonly groveTreeCount: 2 | 3;
}

/** Districts share one pixel grammar but keep deliberately distinct identities. */
export const NEXUS_DISTRICT_ART_PROFILES: Readonly<Record<NexusCityDistrictId, NexusDistrictArtProfile>> = Object.freeze({
  residential: Object.freeze({ id: 'residential', accent: 'meadow-clover', accentModulo: 8, accentRemainder: 5, paletteRole: 'grass', architecture: 'cottage', silhouette: 'pitched-roof', plantFamilies: ['flower-bed','herb-patch','shrub','clover-patch'] as const, groveTreeCount: 3 }),
  commercial: Object.freeze({ id: 'commercial', accent: 'market-leaf', accentModulo: 8, accentRemainder: 3, paletteRole: 'earth', architecture: 'market', silhouette: 'awning', plantFamilies: ['flower-bed','shrub','herb-patch'] as const, groveTreeCount: 2 }),
  creative: Object.freeze({ id: 'creative', accent: 'observatory-star', accentModulo: 8, accentRemainder: 5, paletteRole: 'celestial', architecture: 'observatory', silhouette: 'dome', plantFamilies: ['mossy-stone','flower-bed','shrub','clover-patch'] as const, groveTreeCount: 2 }),
  nature: Object.freeze({ id: 'nature', accent: 'woods-moss', accentModulo: 4, accentRemainder: 1, paletteRole: 'grass', architecture: 'woodland', silhouette: 'organic-canopy', plantFamilies: ['fern','berry-bush','mossy-stone','mushroom-cluster','fallen-log'] as const, groveTreeCount: 3 }),
  community: Object.freeze({ id: 'community', accent: 'riverside-reeds', accentModulo: 2, accentRemainder: 1, paletteRole: 'water', architecture: 'waterfront', silhouette: 'low-bridge', plantFamilies: ['fern','flower-bed','shrub','cattails'] as const, groveTreeCount: 2 }),
  heartroot: Object.freeze({ id: 'heartroot', accent: 'atrium-crystal', accentModulo: 8, accentRemainder: 3, paletteRole: 'celestial', architecture: 'celestial', silhouette: 'rooted-landmark', plantFamilies: ['flower-bed','shrub','herb-patch','clover-patch'] as const, groveTreeCount: 2 })
});

export function getNexusDistrictArtProfile(id: NexusCityDistrictId): NexusDistrictArtProfile {
  return NEXUS_DISTRICT_ART_PROFILES[id];
}

export function shouldPlaceNexusDistrictAccent(id: NexusCityDistrictId, seed: number, hasWaterEdge = false): boolean {
  if (!Number.isFinite(seed)) return false;
  if (id === 'community' && !hasWaterEdge) return false;
  const profile = NEXUS_DISTRICT_ART_PROFILES[id];
  return (Math.abs(Math.trunc(seed)) % profile.accentModulo) === profile.accentRemainder;
}
