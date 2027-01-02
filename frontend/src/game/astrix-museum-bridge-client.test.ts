import { describe, expect, it, vi } from 'vitest';
import {
  AstrixMuseumBridgeClient,
  parseAstrixMuseumSnapshot,
  type AstrixMuseumBridgeFetch
} from './astrix-museum-bridge';

const snapshot = parseAstrixMuseumSnapshot({
  schemaVersion: 1,
  source: 'astrix-bot-museum',
  accountLinkId: 'link-012345678901234567890123',
  snapshotId: 'snapshot-1',
  generatedAt: '2027-01-01T00:00:00.000Z',
  catalogRevision: 'catalog-1',
  signature: 'server-attested-signature',
  ownedItems: [{
    id: 'CUR-001',
    canonicalId: 'ASTRIX:CUR-001',
    name: 'The Atlas of Dying Stars',
    kind: 'curio',
    game: 'ASTRIX',
    category: 'The Starbound Atlas',
    quantity: 1
  }]
});

function response(status: number, payload: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload };
}

describe('ASTRIX Museum bridge HTTP client', () => {
  it('requests the signed ownership snapshot with same-origin credentials', async () => {
    const fetcher = vi.fn<AstrixMuseumBridgeFetch>().mockResolvedValue(response(200, snapshot));
    const client = new AstrixMuseumBridgeClient('https://bot.example/', fetcher);
    await expect(client.getSnapshot()).resolves.toEqual(snapshot);
    expect(fetcher).toHaveBeenCalledWith(
      'https://bot.example/api/pocket-worlds/museum/snapshot',
      expect.objectContaining({
        credentials: 'include',
        headers: { accept: 'application/json' }
      })
    );
  });

  it('maps authentication and account-link failures to actionable errors', async () => {
    const unauthorized = new AstrixMuseumBridgeClient('https://bot.example', vi.fn<AstrixMuseumBridgeFetch>()
      .mockResolvedValue(response(401, {})));
    const unlinked = new AstrixMuseumBridgeClient('https://bot.example', vi.fn<AstrixMuseumBridgeFetch>()
      .mockResolvedValue(response(409, {})));
    await expect(unauthorized.getSnapshot()).rejects.toThrow(/Sign in/);
    await expect(unlinked.getSnapshot()).rejects.toThrow(/Link your ASTRIX Discord account/);
  });

  it('does not accept malformed bridge snapshots as owned collection data', async () => {
    const malformed = { ...snapshot, signature: '', ownedItems: [] };
    const client = new AstrixMuseumBridgeClient('https://bot.example', vi.fn<AstrixMuseumBridgeFetch>()
      .mockResolvedValue(response(200, malformed)));
    await expect(client.getSnapshot()).rejects.toThrow(/Invalid ASTRIX Museum bridge snapshot/);
  });

  it('creates a visitor share using the authenticated owner endpoint and validates the bearer token', async () => {
    const fetcher = vi.fn<AstrixMuseumBridgeFetch>().mockResolvedValue(response(200, {
      ok: true,
      shareId: '123e4567-e89b-42d3-a456-426614174000',
      token: 'a'.repeat(64),
      createdAt: '2027-01-01T00:00:00.000Z',
      expiresAt: '2027-01-02T00:00:00.000Z',
      maxActiveShares: 10
    }));
    const client = new AstrixMuseumBridgeClient('https://bot.example', fetcher);
    const share = await client.createPublicShare([{
      canonicalId: 'ASTRIX:CUR-001',
      galleryId: 'starbound-atlas',
      pedestalIndex: 0
    }]);
    expect(share.token).toBe('a'.repeat(64));
    expect(fetcher).toHaveBeenCalledWith(
      'https://bot.example/api/pocket-worlds/museum/share',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ placements: [{
          canonicalId: 'ASTRIX:CUR-001',
          galleryId: 'starbound-atlas',
          pedestalIndex: 0
        }] })
      })
    );
  });

  it('rejects malformed visitor tokens and invalid revoke IDs before sending requests', async () => {
    const fetcher = vi.fn<AstrixMuseumBridgeFetch>().mockResolvedValue(response(200, { ok: true, token: 'bad' }));
    const client = new AstrixMuseumBridgeClient('https://bot.example', fetcher);
    await expect(client.createPublicShare([])).rejects.toThrow(/invalid visitor link/i);
    await expect(client.revokePublicShare('not-a-uuid')).rejects.toThrow(/share ID is invalid/i);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('rejects an unconfigured bridge before making a network request', async () => {
    const fetcher = vi.fn<AstrixMuseumBridgeFetch>();
    const client = new AstrixMuseumBridgeClient('', fetcher);
    await expect(client.getSnapshot()).rejects.toThrow(/not configured/i);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
