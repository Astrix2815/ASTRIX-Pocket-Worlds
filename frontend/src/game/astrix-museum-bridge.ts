/**
 * Read-only bridge contract for ASTRIX Bot's canonical Museum catalogue.
 *
 * The Pocket Worlds client never reads Discord bot saves directly and never
 * treats a locally supplied ownership list as authoritative. A verified bridge
 * response is required before exhibits can be placed or synchronized.
 */
export const ASTRIX_MUSEUM_BRIDGE_SCHEMA = 1 as const;
export const ASTRIX_MUSEUM_SOURCE = 'astrix-bot-museum' as const;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AstrixMuseumItemKind = 'curio' | 'character' | 'armament' | 'relic-set';

export interface AstrixMuseumCatalogItem {
  id: string;
  canonicalId: string;
  name: string;
  kind: AstrixMuseumItemKind;
  game?: 'HSR' | 'GI' | 'WUWA' | 'ZZZ' | 'AE' | 'ASTRIX';
  category: string;
  rarity?: string;
  description?: string;
  artwork?: string;
}

export interface AstrixMuseumOwnedItem extends AstrixMuseumCatalogItem {
  quantity: number;
  firstObtainedAt?: string;
}

export interface AstrixMuseumSnapshot {
  schemaVersion: typeof ASTRIX_MUSEUM_BRIDGE_SCHEMA;
  source: typeof ASTRIX_MUSEUM_SOURCE;
  accountLinkId: string;
  snapshotId: string;
  generatedAt: string;
  catalogRevision: string;
  ownedItems: readonly AstrixMuseumOwnedItem[];
  signature: string;
}

export interface AstrixMuseumSharePlacement {
  canonicalId: string;
  galleryId: string;
  pedestalIndex: number;
}
export interface AstrixMuseumShareRecord {
  shareId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}
export interface AstrixMuseumShareCreation {
  ok: true;
  shareId: string;
  token: string;
  createdAt: string;
  expiresAt: string;
  maxActiveShares: number;
}
export interface AstrixMuseumPublicShareItem {
  id: string;
  name: string;
  description: string;
  pedestalIndex: number;
}
export interface AstrixMuseumPublicShareGallery {
  id: string;
  title: string;
  items: readonly AstrixMuseumPublicShareItem[];
}
export interface AstrixMuseumPublicShare {
  schemaVersion: 1;
  source: 'astrix-museum-public-view';
  title: string;
  createdAt: string;
  expiresAt: string;
  galleries: readonly AstrixMuseumPublicShareGallery[];
}

export interface AstrixMuseumExhibit {
  slotId: string;
  source: typeof ASTRIX_MUSEUM_SOURCE;
  sourceItemId: string;
  canonicalId: string;
  displayName: string;
  roomId: string;
  pedestalId: string;
  placedAt: string;
  snapshotId: string;
}

export type AstrixMuseumBridgeStatus =
  | { state: 'unlinked' }
  | { state: 'link-required'; authorizationUrl: string }
  | { state: 'linked'; accountLinkId: string; lastSyncAt: string | null }
  | { state: 'unavailable'; reason: 'not-configured' | 'network' | 'invalid-response' | 'expired-link' };

export interface AstrixMuseumBridgeFetchResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}
export type AstrixMuseumBridgeFetch = (url: string, init?: {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
  credentials?: 'include' | 'omit' | 'same-origin';
}) => Promise<AstrixMuseumBridgeFetchResponse>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function nonEmpty(value: unknown, max = 180): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}
function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}
function isOwnedItem(value: unknown): value is AstrixMuseumOwnedItem {
  if (!isRecord(value)) return false;
  return nonEmpty(value.id) && nonEmpty(value.canonicalId) &&
    nonEmpty(value.name) && nonEmpty(value.category) &&
    ['curio', 'character', 'armament', 'relic-set'].includes(String(value.kind)) &&
    Number.isSafeInteger(value.quantity) && Number(value.quantity) > 0 &&
    Number(value.quantity) <= 999;
}

/** Validate a signed snapshot envelope before rendering any owned exhibits.
 * Signature verification belongs to the server; the client only checks that
 * the server attested to a bounded, versioned payload and has not omitted its
 * signature. Never treat this check as cryptographic verification.
 */
export function parseAstrixMuseumSnapshot(value: unknown): AstrixMuseumSnapshot {
  if (!isRecord(value) ||
      value.schemaVersion !== ASTRIX_MUSEUM_BRIDGE_SCHEMA ||
      value.source !== ASTRIX_MUSEUM_SOURCE ||
      !nonEmpty(value.accountLinkId, 128) ||
      !nonEmpty(value.snapshotId, 128) ||
      !nonEmpty(value.catalogRevision, 128) ||
      !isIsoDate(value.generatedAt) ||
      !nonEmpty(value.signature, 2048) ||
      !Array.isArray(value.ownedItems) ||
      value.ownedItems.length > 5000 ||
      !value.ownedItems.every(isOwnedItem)) {
    throw new TypeError('Invalid ASTRIX Museum bridge snapshot');
  }
  const ids = value.ownedItems.map((item) => (item as AstrixMuseumOwnedItem).canonicalId);
  if (new Set(ids).size !== ids.length) throw new TypeError('Duplicate Museum canonical IDs');
  return value as unknown as AstrixMuseumSnapshot;
}

export function createAstrixMuseumExhibit(
  snapshot: AstrixMuseumSnapshot,
  canonicalId: string,
  roomId: string,
  pedestalId: string,
  slotId: string,
  placedAt: string
): AstrixMuseumExhibit {
  const item = snapshot.ownedItems.find((entry) => entry.canonicalId === canonicalId);
  if (!item) throw new RangeError('This item is not present in the linked ASTRIX Museum collection');
  if (!nonEmpty(roomId, 96) || !nonEmpty(pedestalId, 96) || !nonEmpty(slotId, 96) || !isIsoDate(placedAt)) {
    throw new TypeError('Invalid Museum exhibit placement');
  }
  return {
    slotId, source: ASTRIX_MUSEUM_SOURCE, sourceItemId: item.id,
    canonicalId: item.canonicalId, displayName: item.name, roomId,
    pedestalId, placedAt, snapshotId: snapshot.snapshotId
  };
}

export class AstrixMuseumBridgeClient {
  constructor(
    private readonly baseUrl: string,
    private readonly fetcher: AstrixMuseumBridgeFetch
  ) {}

  async getSnapshot(signal?: AbortSignal): Promise<AstrixMuseumSnapshot> {
    if (!nonEmpty(this.baseUrl, 500)) throw new TypeError('Museum bridge is not configured');
    const response = await this.fetcher(this.baseUrl.replace(/\/+$/, '') + '/api/pocket-worlds/museum/snapshot', {
      headers: { accept: 'application/json' },
      credentials: 'include',
      signal
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('Sign in to Pocket Worlds before connecting the ASTRIX Museum.');
      }
      if (response.status === 409) {
        throw new Error('Link your ASTRIX Discord account to Pocket Worlds to load owned Curios.');
      }
      throw new Error('ASTRIX Museum bridge request failed');
    }
    return parseAstrixMuseumSnapshot(await response.json());
  }

  private async ownerRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await this.fetcher(this.baseUrl.replace(/\/+$/, '') + path, {
      method,
      headers: { accept: 'application/json', ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      credentials: 'include'
    });
    let payload: unknown;
    try { payload = await response.json(); } catch { payload = undefined; }
    if (!response.ok) {
      const detail = isRecord(payload) && typeof payload.error === 'string'
        ? payload.error : 'ASTRIX Museum request failed';
      throw new Error(detail);
    }
    return payload as T;
  }

  async createPublicShare(placements: readonly AstrixMuseumSharePlacement[]): Promise<AstrixMuseumShareCreation> {
    const value = await this.ownerRequest<unknown>('/api/pocket-worlds/museum/share', 'POST', { placements });
    if (!isRecord(value) || value.ok !== true ||
        typeof value.shareId !== 'string' || !UUID_PATTERN.test(value.shareId) ||
        typeof value.token !== 'string' || !/^[a-f0-9]{64}$/.test(value.token) ||
        !isIsoDate(value.createdAt) || !isIsoDate(value.expiresAt) ||
        !Number.isSafeInteger(value.maxActiveShares)) {
      throw new TypeError('ASTRIX Museum returned an invalid visitor link.');
    }
    return value as unknown as AstrixMuseumShareCreation;
  }

  async listPublicShares(): Promise<readonly AstrixMuseumShareRecord[]> {
    const value = await this.ownerRequest<unknown>('/api/pocket-worlds/museum/shares');
    if (!isRecord(value) || !Array.isArray(value.shares) || value.shares.length > 10) {
      throw new TypeError('ASTRIX Museum returned an invalid visitor-link list.');
    }
    return value.shares.map((item) => {
      if (!isRecord(item) || typeof item.shareId !== 'string' || !UUID_PATTERN.test(item.shareId) ||
          !isIsoDate(item.createdAt) || !isIsoDate(item.expiresAt) ||
          !(item.revokedAt === null || isIsoDate(item.revokedAt))) {
        throw new TypeError('ASTRIX Museum returned an invalid visitor-link record.');
      }
      return {
        shareId: item.shareId,
        createdAt: item.createdAt,
        expiresAt: item.expiresAt,
        revokedAt: item.revokedAt as string | null
      };
    });
  }

  async revokePublicShare(shareId: string): Promise<void> {
    if (!UUID_PATTERN.test(shareId)) throw new TypeError('Museum share ID is invalid.');
    await this.ownerRequest('/api/pocket-worlds/museum/shares/' + encodeURIComponent(shareId), 'DELETE');
  }

  async revokeAllPublicShares(): Promise<number> {
    const value = await this.ownerRequest<unknown>('/api/pocket-worlds/museum/shares/revoke-all', 'POST', {});
    if (!isRecord(value) || value.ok !== true ||
        !Number.isSafeInteger(value.revokedCount) || Number(value.revokedCount) < 0) {
      throw new TypeError('ASTRIX Museum returned an invalid revocation result.');
    }
    return Number(value.revokedCount);
  }
}

export function parseAstrixMuseumPublicShare(value: unknown): AstrixMuseumPublicShare {
  if (!isRecord(value) || value.schemaVersion !== 1 ||
      value.source !== 'astrix-museum-public-view' ||
      value.title !== 'ASTRIX Curio Museum' ||
      !isIsoDate(value.createdAt) || !isIsoDate(value.expiresAt) ||
      Date.parse(value.expiresAt) <= Date.parse(value.createdAt) ||
      !Array.isArray(value.galleries) || value.galleries.length !== 6) {
    throw new TypeError('Invalid public ASTRIX Museum view');
  }
  const galleryIds = new Set<string>();
  const curioIds = new Set<string>();
  const galleries = value.galleries.map((raw) => {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !nonEmpty(raw.title, 120) ||
        !Array.isArray(raw.items) || raw.items.length > 5) {
      throw new TypeError('Invalid public ASTRIX Museum gallery');
    }
    if (galleryIds.has(raw.id)) throw new TypeError('Duplicate public Museum gallery');
    galleryIds.add(raw.id);
    const items = raw.items.map((item) => {
      if (!isRecord(item) || typeof item.id !== 'string' || !/^CUR-\d{3}$/.test(item.id) ||
          !nonEmpty(item.name, 180) || !nonEmpty(item.description, 1200) && item.description !== '' ||
          !Number.isInteger(item.pedestalIndex) || Number(item.pedestalIndex) < 0 || Number(item.pedestalIndex) > 4) {
        throw new TypeError('Invalid public ASTRIX Museum exhibit');
      }
      if (curioIds.has(item.id)) throw new TypeError('Duplicate public Museum Curio');
      curioIds.add(item.id);
      return {
        id: item.id, name: item.name,
        description: typeof item.description === 'string' ? item.description : '',
        pedestalIndex: Number(item.pedestalIndex)
      };
    });
    return { id: raw.id, title: raw.title, items };
  });
  const expectedIds = ['starbound-atlas', 'chronicles-beyond-time', 'relics-of-the-abyss', 'echoes-of-eternity', 'genesis-remnants', 'heirlooms-of-the-firmament'];
  if (expectedIds.some((id) => !galleryIds.has(id))) throw new TypeError('Public Museum galleries are incomplete');
  return {
    schemaVersion: 1, source: 'astrix-museum-public-view', title: value.title,
    createdAt: value.createdAt, expiresAt: value.expiresAt, galleries
  };
}

/** Only canonical Curios are displayable in the first Museum room release.
 * Characters and armaments remain discoverable in the Index, not misfiled as
 * Curio exhibits. Future galleries can explicitly opt into other item kinds.
 */
export function getAstrixCurioExhibits(snapshot: AstrixMuseumSnapshot): readonly AstrixMuseumOwnedItem[] {
  return snapshot.ownedItems.filter((item) => item.kind === 'curio' && item.game === 'ASTRIX');
}


const PUBLIC_MUSEUM_VISITOR_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

/** Read new fragment-based visitor links, while accepting legacy query links. */
export function getAstrixMuseumVisitorTokenFromUrl(url: URL): string | null {
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
  const token = fragment.get("museum-share") ?? url.searchParams.get("museum-share");
  return token && PUBLIC_MUSEUM_VISITOR_TOKEN_PATTERN.test(token) ? token : null;
}

/** Remove only the visitor bearer token and retain unrelated URL state. */
export function clearAstrixMuseumVisitorTokenFromUrl(url: URL): URL {
  const clean = new URL(url.toString());
  clean.searchParams.delete("museum-share");
  const fragment = new URLSearchParams(clean.hash.replace(/^#/, ""));
  fragment.delete("museum-share");
  clean.hash = fragment.toString();
  return clean;
}
