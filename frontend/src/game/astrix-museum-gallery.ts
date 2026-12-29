import {
  ASTRIX_MUSEUM_SOURCE,
  getAstrixCurioExhibits,
  type AstrixMuseumSnapshot,
  type AstrixMuseumOwnedItem
} from './astrix-museum-bridge';

export const ASTRIX_MUSEUM_GALLERY_SCHEMA = 1 as const;
export const ASTRIX_MUSEUM_GALLERY_BUILDING_ID = 'city-building-observatory-11' as const;
export const ASTRIX_MUSEUM_GALLERY_CAPACITY = 5 as const;

export interface AstrixMuseumGalleryDefinition {
  id: string;
  title: string;
  category: string;
  capacity: typeof ASTRIX_MUSEUM_GALLERY_CAPACITY;
}

export const ASTRIX_MUSEUM_GALLERIES: readonly AstrixMuseumGalleryDefinition[] = Object.freeze([
  { id: 'starbound-atlas', title: 'The Starbound Atlas', category: 'The Starbound Atlas', capacity: 5 },
  { id: 'chronicles-beyond-time', title: 'Chronicles Beyond Time', category: 'Chronicles Beyond Time', capacity: 5 },
  { id: 'relics-of-the-abyss', title: 'Relics of the Abyss', category: 'Relics of the Abyss', capacity: 5 },
  { id: 'echoes-of-eternity', title: 'Echoes of Eternity', category: 'Echoes of Eternity', capacity: 5 },
  { id: 'genesis-remnants', title: 'Genesis Remnants', category: 'Genesis Remnants', capacity: 5 },
  { id: 'heirlooms-of-the-firmament', title: 'Heirlooms of the Firmament', category: 'Heirlooms of the Firmament', capacity: 5 }
]);

export interface AstrixMuseumGalleryPlacement {
  canonicalId: string;
  galleryId: string;
  pedestalIndex: number;
  placedAt: string;
  snapshotId: string;
}

export interface AstrixMuseumGalleryState {
  schemaVersion: typeof ASTRIX_MUSEUM_GALLERY_SCHEMA;
  source: typeof ASTRIX_MUSEUM_SOURCE;
  accountLinkId: string;
  snapshotId: string;
  updatedAt: string;
  placements: readonly AstrixMuseumGalleryPlacement[];
}

export interface AstrixMuseumGalleryView {
  definition: AstrixMuseumGalleryDefinition;
  ownedItems: readonly AstrixMuseumOwnedItem[];
  placedItems: readonly {
    item: AstrixMuseumOwnedItem;
    pedestalIndex: number;
    placedAt: string;
  }[];
  emptyPedestals: readonly number[];
  ownedCount: number;
  displayedCount: number;
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}


function validateState(state: AstrixMuseumGalleryState): void {
  if (state.schemaVersion !== ASTRIX_MUSEUM_GALLERY_SCHEMA ||
      state.source !== ASTRIX_MUSEUM_SOURCE ||
      !state.accountLinkId || state.accountLinkId.length > 128 ||
      !state.snapshotId || state.snapshotId.length > 128 ||
      !isIsoDate(state.updatedAt) || !Array.isArray(state.placements) ||
      state.placements.length > ASTRIX_MUSEUM_GALLERIES.length * ASTRIX_MUSEUM_GALLERY_CAPACITY) {
    throw new TypeError('Invalid ASTRIX Museum gallery state');
  }
  const slots = new Set<string>();
  const items = new Set<string>();
  for (const placement of state.placements) {
    if (!placement || typeof placement.canonicalId !== 'string' || placement.canonicalId.length < 1 || placement.canonicalId.length > 128 ||
        typeof placement.galleryId !== 'string' ||
        !Number.isInteger(placement.pedestalIndex) ||
        placement.pedestalIndex < 0 || placement.pedestalIndex >= ASTRIX_MUSEUM_GALLERY_CAPACITY ||
        !isIsoDate(placement.placedAt) || typeof placement.snapshotId !== 'string' || placement.snapshotId.length < 1 || placement.snapshotId.length > 128 || placement.snapshotId !== state.snapshotId) {
      throw new TypeError('Invalid ASTRIX Museum pedestal placement');
    }
    const slot = placement.galleryId + ':' + placement.pedestalIndex;
    if (slots.has(slot) || items.has(placement.canonicalId)) {
      throw new TypeError('Museum placements must use unique pedestals and source items');
    }
    if (!ASTRIX_MUSEUM_GALLERIES.some((gallery) => gallery.id === placement.galleryId)) {
      throw new TypeError('Unknown ASTRIX Museum gallery');
    }
    slots.add(slot);
    items.add(placement.canonicalId);
  }
}

/** Parse a local layout before it is reconciled against a fresh signed ownership snapshot. */
export function parseAstrixMuseumGalleryState(value: unknown): AstrixMuseumGalleryState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Invalid ASTRIX Museum gallery state');
  }
  const state = value as AstrixMuseumGalleryState;
  validateState(state);
  return state;
}

/** Create an empty, account-bound gallery layout from a server-verified snapshot. */
export function createAstrixMuseumGalleryState(
  snapshot: AstrixMuseumSnapshot,
  now = new Date().toISOString()
): AstrixMuseumGalleryState {
  if (!isIsoDate(now)) throw new TypeError('Invalid Museum gallery timestamp');
  return {
    schemaVersion: ASTRIX_MUSEUM_GALLERY_SCHEMA,
    source: ASTRIX_MUSEUM_SOURCE,
    accountLinkId: snapshot.accountLinkId,
    snapshotId: snapshot.snapshotId,
    updatedAt: now,
    placements: []
  };
}

/** Reconcile saved display positions after a fresh ownership snapshot.
 * Account switches intentionally reset placements so one player's collection
 * can never be shown under another linked account.
 */
export function reconcileAstrixMuseumGallery(
  previous: AstrixMuseumGalleryState | null,
  snapshot: AstrixMuseumSnapshot,
  now = new Date().toISOString()
): AstrixMuseumGalleryState {
  const fresh = createAstrixMuseumGalleryState(snapshot, now);
  if (!previous || previous.accountLinkId !== snapshot.accountLinkId) return fresh;
  validateState(previous);
  const owned = new Map(getAstrixCurioExhibits(snapshot).map((item) => [item.canonicalId, item]));
  const placements = previous.placements.filter((placement) => {
    const item = owned.get(placement.canonicalId);
    const gallery = ASTRIX_MUSEUM_GALLERIES.find((entry) => entry.id === placement.galleryId);
    return Boolean(item && gallery && gallery.category === item.category);
  }).map((placement) => ({ ...placement, snapshotId: snapshot.snapshotId }));
  return { ...fresh, placements };
}

export function placeAstrixMuseumCurio(
  state: AstrixMuseumGalleryState,
  snapshot: AstrixMuseumSnapshot,
  canonicalId: string,
  galleryId: string,
  pedestalIndex: number,
  now = new Date().toISOString()
): AstrixMuseumGalleryState {
  validateState(state);
  if (state.accountLinkId !== snapshot.accountLinkId || state.snapshotId !== snapshot.snapshotId) {
    throw new Error('Refresh the linked ASTRIX Museum collection before arranging exhibits');
  }
  if (!isIsoDate(now)) throw new TypeError('Invalid Museum placement timestamp');
  const item = getAstrixCurioExhibits(snapshot).find((entry) => entry.canonicalId === canonicalId);
  if (!item) throw new RangeError('Only Curios owned by the linked ASTRIX account can be exhibited');
  const gallery = ASTRIX_MUSEUM_GALLERIES.find((entry) => entry.id === galleryId);
  if (!gallery || gallery.category !== item.category) {
    throw new RangeError('This Curio belongs in a different Museum gallery');
  }
  if (!Number.isInteger(pedestalIndex) || pedestalIndex < 0 || pedestalIndex >= gallery.capacity) {
    throw new RangeError('Invalid Museum pedestal');
  }
  if (state.placements.some((entry) => entry.canonicalId === canonicalId)) {
    throw new Error('This Curio is already on display');
  }
  if (state.placements.some((entry) => entry.galleryId === galleryId && entry.pedestalIndex === pedestalIndex)) {
    throw new Error('This Museum pedestal is already occupied');
  }
  const placements = [...state.placements, {
    canonicalId,
    galleryId,
    pedestalIndex,
    placedAt: now,
    snapshotId: snapshot.snapshotId
  }];
  const next = { ...state, updatedAt: now, placements };
  validateState(next);
  return next;
}

export function removeAstrixMuseumCurio(
  state: AstrixMuseumGalleryState,
  canonicalId: string,
  now = new Date().toISOString()
): AstrixMuseumGalleryState {
  validateState(state);
  if (!isIsoDate(now)) throw new TypeError('Invalid Museum placement timestamp');
  const placements = state.placements.filter((entry) => entry.canonicalId !== canonicalId);
  if (placements.length === state.placements.length) return state;
  return { ...state, updatedAt: now, placements };
}

export function buildAstrixMuseumGalleryViews(
  snapshot: AstrixMuseumSnapshot,
  state: AstrixMuseumGalleryState
): readonly AstrixMuseumGalleryView[] {
  validateState(state);
  if (state.accountLinkId !== snapshot.accountLinkId || state.snapshotId !== snapshot.snapshotId) {
    throw new Error('Museum gallery state does not match the linked ownership snapshot');
  }
  const owned = getAstrixCurioExhibits(snapshot);
  const byId = new Map(owned.map((item) => [item.canonicalId, item]));
  return ASTRIX_MUSEUM_GALLERIES.map((definition) => {
    const roomItems = owned.filter((item) => item.category === definition.category);
    const placedItems = state.placements
      .filter((entry) => entry.galleryId === definition.id)
      .flatMap((entry) => {
        const item = byId.get(entry.canonicalId);
        return item ? [{ item, pedestalIndex: entry.pedestalIndex, placedAt: entry.placedAt }] : [];
      })
      .sort((left, right) => left.pedestalIndex - right.pedestalIndex);
    const occupied = new Set(placedItems.map((entry) => entry.pedestalIndex));
    return {
      definition,
      ownedItems: roomItems,
      placedItems,
      emptyPedestals: Array.from({ length: definition.capacity }, (_, index) => index)
        .filter((index) => !occupied.has(index)),
      ownedCount: roomItems.length,
      displayedCount: placedItems.length
    };
  });
}
