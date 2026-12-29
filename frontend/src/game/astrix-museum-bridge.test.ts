import { describe, expect, it, vi } from 'vitest';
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

describe('ASTRIX Museum public visitor bridge', () => {
  const token = 'a'.repeat(64);
  const galleryIds = [
    'starbound-atlas',
    'chronicles-beyond-time',
    'relics-of-the-abyss',
    'echoes-of-eternity',
    'genesis-remnants',
    'heirlooms-of-the-firmament'
  ];
  const view = () => ({
    schemaVersion: 1,
    title: 'ASTRIX Curio Museum',
    source: 'astrix-bot-museum',
    generatedAt: '2026-12-29T08:00:00.000Z',
    galleries: galleryIds.map((id, index) => ({
      id,
      title: 'Gallery ' + (index + 1),
      capacity: 5 as const,
      exhibits: index === 0 ? [{
        id: 'CUR-001', canonicalId: 'ASTRIX:CUR-001', name: 'The Atlas of Dying Stars',
        description: 'A completed ASTRIX Curio.', pedestalIndex: 2
      }] : []
    }))
  });

  it('loads a bounded public view without cookies or referrer data', async () => {
    const calls: Array<{ url: string; init?: { credentials?: string; referrerPolicy?: string; headers?: Record<string,string> } }> = [];
    const client = new (await import('./astrix-museum-bridge')).AstrixMuseumPublicClient(
      'https://museum.example/',
      async (url, init) => {
        calls.push({ url, init });
        return { ok: true, status: 200, json: async () => view() };
      }
    );
    const result = await client.getView(token);
    expect(result.galleries).toHaveLength(6);
    expect(result.galleries[0]?.exhibits[0]?.canonicalId).toBe('ASTRIX:CUR-001');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('https://museum.example/api/pocket-worlds/museum/public/' + token);
    expect(calls[0]?.init?.credentials).toBe('omit');
    expect(calls[0]?.init?.referrerPolicy).toBe('no-referrer');
    expect(calls[0]?.init?.headers).toEqual({ accept: 'application/json' });
  });

  it('rejects invalid capability tokens before network access', async () => {
    const fetcher = vi.fn(async () => ({ ok: true, status: 200, json: async () => view() }));
    const { AstrixMuseumPublicClient } = await import('./astrix-museum-bridge');
    const client = new AstrixMuseumPublicClient('https://museum.example', fetcher);
    await expect(client.getView('not-a-token')).rejects.toThrow('share link is invalid');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('rejects duplicate pedestals in public visitor data', async () => {
    const body = view();
    body.galleries[0]!.exhibits.push({
      id: 'CUR-002', canonicalId: 'ASTRIX:CUR-002', name: 'A Second Curio',
      description: '', pedestalIndex: 2
    });
    const { AstrixMuseumPublicClient } = await import('./astrix-museum-bridge');
    const client = new AstrixMuseumPublicClient('https://museum.example', async () => ({
      ok: true, status: 200, json: async () => body
    }));
    await expect(client.getView(token)).rejects.toThrow('Duplicate public Museum pedestal');
  });

  it('returns the service message when a link has expired or been revoked', async () => {
    const { AstrixMuseumPublicClient } = await import('./astrix-museum-bridge');
    const client = new AstrixMuseumPublicClient('https://museum.example', async () => ({
      ok: false, status: 404, json: async () => ({ error: 'This visitor link has expired or was revoked.' })
    }));
    await expect(client.getView(token)).rejects.toThrow('expired or was revoked');
  });

  it('requires HTTPS for visitor endpoints outside localhost', async () => {
    const { AstrixMuseumPublicClient } = await import('./astrix-museum-bridge');
    expect(() => new AstrixMuseumPublicClient('http://museum.example')).toThrow('must use HTTPS');
    expect(() => new AstrixMuseumPublicClient('http://localhost:5173')).not.toThrow();
  });
});
