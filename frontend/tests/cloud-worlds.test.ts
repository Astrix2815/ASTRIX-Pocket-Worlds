import { describe, expect, it } from 'vitest';
import {
  CloudWorldApiError,
  CloudWorldsClient,
  type CloudFetch
} from '../src/game/cloud-worlds';

const WORLD_ID = '123e4567-e89b-42d3-a456-426614174000';

function makeClient(
  respond: (url: string, init: RequestInit) => Response | Promise<Response> = () => Response.json({ ok: true })
) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetcher: CloudFetch = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, init });
    return respond(url, init);
  };
  const client = new CloudWorldsClient(
    'https://cloud.example.test/',
    async () => 'short-lived-access-token',
    fetcher
  );
  return { client, calls };
}

describe('CloudWorldsClient', () => {
  it('requires HTTPS outside localhost and sends the signed access token', async () => {
    expect(() => new CloudWorldsClient('http://cloud.example.test', async () => 'token'))
      .toThrow(/HTTPS/);

    const { client, calls } = makeClient(() => Response.json({ worlds: [] }));
    await client.list();
    expect(calls[0]?.url).toBe('https://cloud.example.test/api/worlds');
    expect(new Headers(calls[0]?.init.headers).get('authorization'))
      .toBe('Bearer short-lived-access-token');
    expect(calls[0]?.init.cache).toBe('no-store');
  });

  it('lists owned/shared worlds and public discovery separately', async () => {
    const { client, calls } = makeClient((url) => Response.json({
      worlds: url.endsWith('/public') ? [{ id: WORLD_ID, name: 'Public Meadow' }] : [{ id: WORLD_ID, name: 'Private Meadow' }]
    }));
    const owned = await client.list();
    const publicWorlds = await client.listPublic();
    expect(owned[0]?.name).toBe('Private Meadow');
    expect(publicWorlds[0]?.name).toBe('Public Meadow');
    expect(calls.map((call) => call.url)).toEqual([
      'https://cloud.example.test/api/worlds',
      'https://cloud.example.test/api/worlds/public'
    ]);
  });

  it('creates, reads and version-saves a world with explicit visibility', async () => {
    const payloads: Array<{ url: string; method: string; body: unknown }> = [];
    const { client } = makeClient(async (url, init) => {
      payloads.push({
        url,
        method: init.method ?? 'GET',
        body: init.body ? JSON.parse(String(init.body)) : null
      });
      if (init.method === 'POST') {
        return Response.json({ world: { id: WORLD_ID, name: 'Meadow', visibility: 'private', version: 1, document: { tiles: [] } } }, { status: 201 });
      }
      if (init.method === 'PUT') {
        return Response.json({ world: { id: WORLD_ID, name: 'Meadow', visibility: 'public', version: 2, document: { tiles: ['water'] } } });
      }
      return Response.json({ world: { id: WORLD_ID, name: 'Meadow', visibility: 'private', version: 1, document: { tiles: [] } } });
    });

    const created = await client.create({
      name: 'Meadow',
      visibility: 'private',
      document: { tiles: [] }
    });
    const loaded = await client.get(WORLD_ID);
    const saved = await client.save(WORLD_ID, {
      baseVersion: loaded.version,
      name: 'Meadow',
      visibility: 'public',
      document: { tiles: ['water'] }
    });

    expect(created.version).toBe(1);
    expect(saved.version).toBe(2);
    expect(payloads.map((item) => item.method)).toEqual(['POST', 'GET', 'PUT']);
    expect(payloads[2]?.body).toMatchObject({ baseVersion: 1, visibility: 'public' });
  });

  it('exposes member management, revisions, restore and deletion routes', async () => {
    const { client, calls } = makeClient((url, init) => {
      if (url.endsWith('/members') && (init.method ?? 'GET') === 'GET') {
        return Response.json({ members: [{ user_id: 'user-2', role: 'editor' }] });
      }
      if (url.endsWith('/revisions')) {
        return Response.json({ revisions: [{ version: 1, created_by: 'user-1', created_at: '2026-12-22T00:00:00Z' }] });
      }
      if (url.endsWith('/restore')) {
        return Response.json({ world: { id: WORLD_ID, version: 3, document: { tiles: [] } } });
      }
      return Response.json({ ok: true });
    });

    const members = await client.members(WORLD_ID);
    await client.share(WORLD_ID, 'user-3', 'visitor');
    await client.removeMember(WORLD_ID, 'user-2');
    const revisions = await client.revisions(WORLD_ID);
    const restored = await client.restore(WORLD_ID, 2, 1);
    await client.delete(WORLD_ID);

    expect(members[0]?.role).toBe('editor');
    expect(revisions[0]?.version).toBe(1);
    expect(restored.version).toBe(3);
    expect(calls.map((call) => call.url.replace('https://cloud.example.test', ''))).toEqual([
      `/api/worlds/${WORLD_ID}/members`,
      `/api/worlds/${WORLD_ID}/members`,
      `/api/worlds/${WORLD_ID}/members?userId=user-2`,
      `/api/worlds/${WORLD_ID}/revisions`,
      `/api/worlds/${WORLD_ID}/restore`,
      `/api/worlds/${WORLD_ID}`
    ]);
    expect(JSON.parse(String(calls[1]?.init.body))).toEqual({ userId: 'user-3', role: 'visitor' });
    expect(JSON.parse(String(calls[4]?.init.body))).toEqual({ baseVersion: 2, targetVersion: 1 });
    expect(calls[5]?.init.method).toBe('DELETE');
  });

  it('surfaces optimistic version conflicts with the server current version', async () => {
    const { client } = makeClient(() => Response.json({
      error: 'The world was updated by someone else.',
      code: 'VERSION_CONFLICT',
      currentVersion: 8
    }, { status: 409 }));

    await expect(client.save(WORLD_ID, {
      baseVersion: 7,
      document: { tiles: [] }
    })).rejects.toMatchObject<Partial<CloudWorldApiError>>({
      name: 'CloudWorldApiError',
      status: 409,
      code: 'VERSION_CONFLICT',
      currentVersion: 8
    });
  });

  it('fails closed when no signed-in account token is available', async () => {
    const fetcher: CloudFetch = async () => {
      throw new Error('Fetch should not be called.');
    };
    const client = new CloudWorldsClient('https://cloud.example.test', async () => null, fetcher);
    await expect(client.list()).rejects.toMatchObject({
      name: 'CloudWorldApiError',
      status: 401,
      code: 'AUTH_REQUIRED'
    });
  });
});
