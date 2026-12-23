import { describe, expect, it, vi } from 'vitest';
import { PlayerAssetsClient, PlayerAssetsApiError, type PlayerCloudAsset } from './player-assets';

const asset: PlayerCloudAsset = {
  id: '3c3d19d4-aab0-4b66-8ee8-10a4e1ed9aaa',
  contentType: 'image/png',
  byteSize: 3,
  width: 1,
  height: 1,
  createdAt: '2026-12-22T00:00:00.000Z',
  status: 'ready'
};

describe('PlayerAssetsClient', () => {
  it('validates HTTPS endpoints and refuses unconfigured URLs', () => {
    expect(() => new PlayerAssetsClient('', async () => 'token')).toThrow(/not configured/);
    expect(() => new PlayerAssetsClient('http://cloud.example', async () => 'token')).toThrow(/HTTPS/);
    expect(() => new PlayerAssetsClient('https://cloud.example', async () => 'token')).not.toThrow();
    expect(() => new PlayerAssetsClient('http://localhost:8080', async () => 'token')).not.toThrow();
  });

  it('requires a fresh account token before any request', async () => {
    const fetcher = vi.fn(async () => Response.json({}));
    const client = new PlayerAssetsClient('https://cloud.example', async () => null, fetcher);
    await expect(client.list()).rejects.toMatchObject({ status: 401 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('lists the signed-in account cloud images with no-store caching', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const client = new PlayerAssetsClient('https://cloud.example/', async () => 'signed-jwt', async (url, init) => {
      calls.push({ url: String(url), init: init ?? {} });
      return Response.json({ assets: [asset] });
    });
    await expect(client.list()).resolves.toEqual([asset]);
    expect(calls[0]?.url).toBe('https://cloud.example/api/v1/assets');
    expect(new Headers(calls[0]?.init.headers).get('authorization')).toBe('Bearer signed-jwt');
    expect(calls[0]?.init.cache).toBe('no-store');
  });

  it('uploads only supported bounded image blobs as raw bytes', async () => {
    const captured: Array<{ url: string; init: RequestInit }> = [];
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
    const client = new PlayerAssetsClient('https://cloud.example', async () => 'jwt', async (url, init) => {
      captured.push({ url: String(url), init: init ?? {} });
      return Response.json({ asset }, { status: 201 });
    });
    await expect(client.upload(blob)).resolves.toEqual(asset);
    const call = captured[0];
    expect(call?.url).toBe('https://cloud.example/api/v1/assets');
    expect(call?.init.method).toBe('POST');
    expect(new Headers(call?.init.headers).get('content-type')).toBe('image/png');
    expect(call?.init.body).toBe(blob);
    expect(call?.init.signal).toBeInstanceOf(AbortSignal);
  });

  it('rejects unsupported, empty and oversized images before network access', async () => {
    const fetcher = vi.fn(async () => Response.json({ asset }));
    const client = new PlayerAssetsClient('https://cloud.example', async () => 'jwt', fetcher);
    await expect(client.upload(new Blob(['x'], { type: 'image/svg+xml' }))).rejects.toThrow(/PNG, JPEG and WebP/);
    await expect(client.upload(new Blob([], { type: 'image/png' }))).rejects.toThrow(/non-empty/);
    await expect(client.upload(new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: 'image/png' }))).rejects.toThrow(/8 MB/);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('downloads image bytes only from a valid supported media response', async () => {
    const fetcher = vi.fn(async (url: RequestInfo | URL) => {
      expect(String(url)).toBe('https://cloud.example/api/v1/assets/' + asset.id);
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
    });
    const client = new PlayerAssetsClient('https://cloud.example', async () => 'jwt', fetcher);
    const blob = await client.download(asset.id);
    expect(blob.type).toBe('image/png');
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([1, 2, 3]);
  });

  it('keeps the request timeout active until a streamed image body is fully read', async () => {
    vi.useFakeTimers();
    try {
      const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        const signal = init?.signal;
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            signal?.addEventListener('abort', () => controller.error(new Error('aborted')), { once: true });
          }
        });
        return new Response(body, { headers: { 'content-type': 'image/png' } });
      });
      const client = new PlayerAssetsClient('https://cloud.example', async () => 'jwt', fetcher);
      const pending = client.download(asset.id);
      const rejection = expect(pending).rejects.toMatchObject({ status: 408, code: 'REQUEST_TIMEOUT' });
      await vi.advanceTimersByTimeAsync(15_000);
      await rejection;
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects malformed IDs before network access', async () => {
    const fetcher = vi.fn(async () => Response.json({}));
    const client = new PlayerAssetsClient('https://cloud.example', async () => 'jwt', fetcher);
    await expect(client.download('../secret')).rejects.toMatchObject({ code: 'INVALID_ASSET_ID' });
    await expect(client.delete('not-a-uuid')).rejects.toMatchObject({ code: 'INVALID_ASSET_ID' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('deletes only the selected cloud asset', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('https://cloud.example/api/v1/assets/' + asset.id);
      expect(init?.method).toBe('DELETE');
      return Response.json({ ok: true });
    });
    const client = new PlayerAssetsClient('https://cloud.example', async () => 'jwt', fetcher);
    await expect(client.delete(asset.id)).resolves.toBeUndefined();
  });

  it('surfaces server status and quota code while local files remain independent', async () => {
    const fetcher = vi.fn(async () =>
      Response.json({ error: 'Quota reached.', code: 'ASSET_QUOTA_REACHED' }, { status: 409 })
    );
    const client = new PlayerAssetsClient('https://cloud.example', async () => 'jwt', fetcher);
    await expect(client.upload(new Blob(['x'], { type: 'image/png' }))).rejects.toMatchObject({
      status: 409,
      code: 'ASSET_QUOTA_REACHED'
    } satisfies Partial<PlayerAssetsApiError>);
  });
});
