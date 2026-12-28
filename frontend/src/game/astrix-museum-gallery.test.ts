import { describe, expect, it } from 'vitest';
import { parseAstrixMuseumSnapshot } from './astrix-museum-bridge';
import {
  ASTRIX_MUSEUM_GALLERIES,
  buildAstrixMuseumGalleryViews,
  createAstrixMuseumGalleryState,
  placeAstrixMuseumCurio,
  reconcileAstrixMuseumGallery,
  removeAstrixMuseumCurio
} from './astrix-museum-gallery';

function snapshot(accountLinkId = 'link-a', snapshotId = 'snapshot-a') {
  return parseAstrixMuseumSnapshot({
    schemaVersion: 1,
    source: 'astrix-bot-museum',
    accountLinkId,
    snapshotId,
    generatedAt: '2026-12-29T00:00:00.000Z',
    catalogRevision: 'astrix-main-curio-30',
    signature: 'verified-by-server',
    ownedItems: [
      { id: 'CUR-001', canonicalId: 'ASTRIX:CUR-001', name: 'The Atlas of Dying Stars', kind: 'curio', game: 'ASTRIX', category: 'The Starbound Atlas', quantity: 1 },
      { id: 'CUR-002', canonicalId: 'ASTRIX:CUR-002', name: 'The Celestial Meridian', kind: 'curio', game: 'ASTRIX', category: 'The Starbound Atlas', quantity: 1 },
      { id: 'CUR-006', canonicalId: 'ASTRIX:CUR-006', name: 'The Chronos Shard', kind: 'curio', game: 'ASTRIX', category: 'Chronicles Beyond Time', quantity: 1 },
      { id: 'HSR:CHAR:robin', canonicalId: 'HSR:CHAR:robin', name: 'Robin', kind: 'character', game: 'HSR', category: 'Characters', quantity: 1 },
      { id: 'HSR:ARM:cone', canonicalId: 'HSR:ARM:cone', name: 'Light Cone', kind: 'armament', game: 'HSR', category: 'Armaments', quantity: 1 }
    ]
  });
}

describe('ASTRIX Museum gallery model', () => {
  it('defines six canonical Curio galleries with five pedestals each', () => {
    expect(ASTRIX_MUSEUM_GALLERIES).toHaveLength(6);
    expect(ASTRIX_MUSEUM_GALLERIES.map((gallery) => gallery.capacity)).toEqual([5, 5, 5, 5, 5, 5]);
  });

  it('builds account-bound empty galleries without assuming ownership', () => {
    const source = snapshot();
    const state = createAstrixMuseumGalleryState(source, '2026-12-29T01:00:00.000Z');
    expect(state.accountLinkId).toBe('link-a');
    expect(state.placements).toEqual([]);
    expect(buildAstrixMuseumGalleryViews(source, state).map((room) => room.ownedCount))
      .toEqual([2, 1, 0, 0, 0, 0]);
  });

  it('allows only owned Curios in their matching category and prevents duplicate displays', () => {
    const source = snapshot();
    const state = createAstrixMuseumGalleryState(source);
    const placed = placeAstrixMuseumCurio(
      state, source, 'ASTRIX:CUR-001', 'starbound-atlas', 0, '2026-12-29T01:01:00.000Z'
    );
    expect(placed.placements).toHaveLength(1);
    expect(() => placeAstrixMuseumCurio(
      placed, source, 'ASTRIX:CUR-001', 'starbound-atlas', 1
    )).toThrow(/already on display/);
    expect(() => placeAstrixMuseumCurio(
      state, source, 'HSR:CHAR:robin', 'starbound-atlas', 0
    )).toThrow(/Only Curios/);
    expect(() => placeAstrixMuseumCurio(
      state, source, 'ASTRIX:CUR-006', 'starbound-atlas', 1
    )).toThrow(/different Museum gallery/);
  });

  it('keeps slots unique and rejects stale snapshots', () => {
    const source = snapshot();
    const state = createAstrixMuseumGalleryState(source);
    const placed = placeAstrixMuseumCurio(
      state, source, 'ASTRIX:CUR-001', 'starbound-atlas', 0
    );
    expect(() => placeAstrixMuseumCurio(
      placed, source, 'ASTRIX:CUR-002', 'starbound-atlas', 0
    )).toThrow(/already occupied/);
    expect(() => placeAstrixMuseumCurio(
      state, snapshot('link-a', 'snapshot-b'), 'ASTRIX:CUR-001', 'starbound-atlas', 0
    )).toThrow(/Refresh/);
  });

  it('reconciles retained placements and removes items no longer owned', () => {
    const original = snapshot();
    const state = placeAstrixMuseumCurio(
      createAstrixMuseumGalleryState(original),
      original,
      'ASTRIX:CUR-001',
      'starbound-atlas',
      0
    );
    const reduced = parseAstrixMuseumSnapshot({
      ...snapshot('link-a', 'snapshot-b'),
      ownedItems: snapshot('link-a', 'snapshot-b').ownedItems.filter((item) => item.id !== 'CUR-001')
    });
    const reconciled = reconcileAstrixMuseumGallery(state, reduced, '2026-12-29T02:00:00.000Z');
    expect(reconciled.snapshotId).toBe('snapshot-b');
    expect(reconciled.placements).toEqual([]);
    expect(buildAstrixMuseumGalleryViews(reduced, reconciled)[0]?.displayedCount).toBe(0);
  });

  it('resets placements when the linked ASTRIX account changes', () => {
    const original = snapshot('link-a');
    const state = placeAstrixMuseumCurio(
      createAstrixMuseumGalleryState(original),
      original,
      'ASTRIX:CUR-001',
      'starbound-atlas',
      0
    );
    const other = snapshot('link-b', 'snapshot-c');
    expect(reconcileAstrixMuseumGallery(state, other).placements).toEqual([]);
  });

  it('removes a display slot without changing ASTRIX ownership', () => {
    const source = snapshot();
    const state = placeAstrixMuseumCurio(
      createAstrixMuseumGalleryState(source),
      source,
      'ASTRIX:CUR-002',
      'starbound-atlas',
      2
    );
    const next = removeAstrixMuseumCurio(state, 'ASTRIX:CUR-002', '2026-12-29T03:00:00.000Z');
    expect(next.placements).toEqual([]);
    expect(buildAstrixMuseumGalleryViews(source, next)[0]?.ownedCount).toBe(2);
  });
});
