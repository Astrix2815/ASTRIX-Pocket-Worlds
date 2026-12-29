import { describe, expect, it } from 'vitest';
import { createAstrixMuseumExhibit, getAstrixCurioExhibits, parseAstrixMuseumSnapshot } from './astrix-museum-bridge';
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
});
