import { describe, expect, it } from 'vitest';
import { createAstrixMuseumExhibit, getAstrixCurioExhibits, parseAstrixMuseumSnapshot, parseAstrixMuseumPublicShare, getAstrixMuseumVisitorTokenFromUrl, clearAstrixMuseumVisitorTokenFromUrl } from './astrix-museum-bridge';
const snapshot = () => parseAstrixMuseumSnapshot({
  schemaVersion: 1, source: 'astrix-bot-museum', accountLinkId: 'link-1', snapshotId: 'snap-1',
  generatedAt: '2027-01-01T00:00:00.000Z', catalogRevision: 'catalog-main',
  signature: 'server-signature',
  ownedItems: [
    { id: 'CUR-001', canonicalId: 'ASTRIX:CUR-001', name: 'The Atlas of Dying Stars', kind: 'curio', game: 'ASTRIX', category: 'The Starbound Atlas', quantity: 1 },
    { id: 'HSR:CHAR:robin', canonicalId: 'HSR:CHAR:robin', name: 'Robin', kind: 'character', game: 'HSR', category: 'Characters', quantity: 1 }
  ]
});
describe('ASTRIX Museum bridge', () => {
  it('accepts a bounded versioned ownership snapshot and selects only ASTRIX Curios', () => {
    const value = snapshot();
    expect(getAstrixCurioExhibits(value).map((item) => item.id)).toEqual(['CUR-001']);
  });
  it('creates exhibit placements only for owned source IDs', () => {
    const value = snapshot();
    expect(createAstrixMuseumExhibit(value, 'ASTRIX:CUR-001', 'hall-1', 'pedestal-2', 'slot-2', '2027-01-01T00:00:00Z')).toMatchObject({
      sourceItemId: 'CUR-001', roomId: 'hall-1', pedestalId: 'pedestal-2', snapshotId: 'snap-1'
    });
    expect(() => createAstrixMuseumExhibit(value, 'ASTRIX:CUR-999', 'hall-1', 'pedestal-2', 'slot-2', '2027-01-01T00:00:00Z')).toThrow();
  });
  it('rejects invalid signatures, duplicate IDs, unsupported schema and oversized quantities', () => {
    const value = snapshot();
    expect(() => parseAstrixMuseumSnapshot({ ...value, signature: '' })).toThrow();
    expect(() => parseAstrixMuseumSnapshot({ ...value, schemaVersion: 2 })).toThrow();
    expect(() => parseAstrixMuseumSnapshot({ ...value, ownedItems: [...value.ownedItems, value.ownedItems[0]] })).toThrow();
    expect(() => parseAstrixMuseumSnapshot({ ...value, ownedItems: [{ ...value.ownedItems[0], quantity: 1000 }] })).toThrow();
  });

  it('accepts a bounded visitor snapshot with exactly six galleries and no account identity', () => {
    const shared = parseAstrixMuseumPublicShare({
      schemaVersion: 1,
      source: 'astrix-museum-public-view',
      title: 'ASTRIX Curio Museum',
      createdAt: '2026-12-29T00:00:00.000Z',
      expiresAt: '2027-01-05T00:00:00.000Z',
      galleries: [
        { id: 'starbound-atlas', title: 'The Starbound Atlas', items: [{ id: 'CUR-001', name: 'The Atlas of Dying Stars', description: 'An atlas.', pedestalIndex: 0 }] },
        { id: 'chronicles-beyond-time', title: 'Chronicles Beyond Time', items: [] },
        { id: 'relics-of-the-abyss', title: 'Relics of the Abyss', items: [] },
        { id: 'echoes-of-eternity', title: 'Echoes of Eternity', items: [] },
        { id: 'genesis-remnants', title: 'Genesis Remnants', items: [] },
        { id: 'heirlooms-of-the-firmament', title: 'Heirlooms of the Firmament', items: [] }
      ]
    });
    expect(shared.galleries).toHaveLength(6);
    expect(shared.galleries[0]?.items[0]?.id).toBe('CUR-001');
    expect('accountLinkId' in shared).toBe(false);
  });
  it('rejects malformed, duplicated or oversized public visitor exhibits', () => {
    const valid = {
      schemaVersion: 1, source: 'astrix-museum-public-view', title: 'ASTRIX Curio Museum',
      createdAt: '2026-12-29T00:00:00.000Z', expiresAt: '2027-01-05T00:00:00.000Z',
      galleries: [
        { id: 'starbound-atlas', title: 'The Starbound Atlas', items: [] },
        { id: 'chronicles-beyond-time', title: 'Chronicles Beyond Time', items: [] },
        { id: 'relics-of-the-abyss', title: 'Relics of the Abyss', items: [] },
        { id: 'echoes-of-eternity', title: 'Echoes of Eternity', items: [] },
        { id: 'genesis-remnants', title: 'Genesis Remnants', items: [] },
        { id: 'heirlooms-of-the-firmament', title: 'Heirlooms of the Firmament', items: [] }
      ]
    };
    expect(() => parseAstrixMuseumPublicShare({ ...valid, galleries: valid.galleries.slice(0, 5) })).toThrow();
    expect(() => parseAstrixMuseumPublicShare({
      ...valid, galleries: valid.galleries.map((gallery, index) => index === 0
        ? { ...gallery, items: [{ id: 'CUR-001', name: 'One', description: '', pedestalIndex: 0 }, { id: 'CUR-001', name: 'Two', description: '', pedestalIndex: 1 }] }
        : gallery)
    })).toThrow();
    expect(() => parseAstrixMuseumPublicShare({
      ...valid, galleries: valid.galleries.map((gallery, index) => index === 0
        ? { ...gallery, items: [{ id: 'CUR-001', name: 'One', description: '', pedestalIndex: 6 }] }
        : gallery)
    })).toThrow();
  });
});

describe('ASTRIX Museum visitor URL', () => {
  const token = 'a'.repeat(64);
  it('reads the token from the fragment first and supports legacy query links', () => {
    expect(getAstrixMuseumVisitorTokenFromUrl(new URL('https://game.example/?keep=1#theme=dark&museum-share=' + token))).toBe(token);
    expect(getAstrixMuseumVisitorTokenFromUrl(new URL('https://game.example/?museum-share=' + token))).toBe(token);
    expect(getAstrixMuseumVisitorTokenFromUrl(new URL('https://game.example/#museum-share=short'))).toBeNull();
    expect(getAstrixMuseumVisitorTokenFromUrl(new URL('https://game.example/'))).toBeNull();
  });
  it('clears only the bearer token and preserves unrelated query and fragment state', () => {
    const clean = clearAstrixMuseumVisitorTokenFromUrl(
      new URL('https://game.example/world?keep=1&museum-share=' + token + '#theme=dark&museum-share=' + token)
    );
    expect(clean.pathname).toBe('/world');
    expect(clean.searchParams.get('keep')).toBe('1');
    expect(clean.searchParams.has('museum-share')).toBe(false);
    const fragment = new URLSearchParams(clean.hash.replace(/^#/, ''));
    expect(fragment.get('theme')).toBe('dark');
    expect(fragment.has('museum-share')).toBe(false);
  });
});

