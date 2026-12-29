import { describe, expect, it } from 'vitest';
import { ASTRIX_ARCADE_GAMES, AstrixArcadeWebClient, createArcadeIdempotencyKey, createAstrixArcadeLaunch, parseAstrixArcadeReceipt } from './astrix-arcade-bridge';
describe('ASTRIX Astral Arcade bridge', () => {
  it('maps all four canonical ASTRIX bot games and their six difficulty tiers', () => {
    expect(ASTRIX_ARCADE_GAMES.map((game) => game.id)).toEqual(['memory', 'cipher', 'expedition', 'raid']);
    expect(ASTRIX_ARCADE_GAMES.every((game) => Object.keys(game.encounterCounts).length === 6)).toBe(true);
  });
  it('creates validated launch intents with a stable idempotency key', () => {
    expect(createAstrixArcadeLaunch({
      schemaVersion: 1, source: 'astrix-astral-arcade', game: 'raid', difficulty: 'impossible',
      worldId: 'nexus-city', venueId: 'arcade-hall', idempotencyKey: 'pw:p1:intent1', locale: 'vi'
    }).game).toBe('raid');
    expect(createArcadeIdempotencyKey('player-1', 'intent-1')).toBe('pw:player-1:intent-1');
    expect(() => createArcadeIdempotencyKey('', 'intent-1')).toThrow();
  });
  it('accepts only server-completed receipts with bounded non-negative scores', () => {
    const receipt = { schemaVersion: 1, source: 'astrix-astral-arcade', sessionId: 's1', game: 'cipher',
      difficulty: 'expert', state: 'completed', score: 120, won: true, completedAt: '2027-01-01T00:00:00Z',
      resultId: 'r1', signature: 'signed' };
    expect(parseAstrixArcadeReceipt(receipt).resultId).toBe('r1');
    expect(() => parseAstrixArcadeReceipt({ ...receipt, score: -1 })).toThrow();
    expect(() => parseAstrixArcadeReceipt({ ...receipt, state: 'active' })).toThrow();
  });

  it('creates an authenticated Python session and keeps the server authoritative', async () => {
    const session = {
      runId: '0123456789abcdef', game: 'cipher', difficulty: 'expert', finished: false,
      progress: { completed: 1, total: 5, index: 1 },
      controls: [{ id: 'submit-answer', type: 'button', label: 'Submit answer', disabled: false }],
      modal: { type: 'answer', title: 'Solve the signal', runId: '0123456789abcdef', encounterIndex: 1,
        fields: [{ id: 'answer', label: 'Answer', required: true, maxLength: 200 }] }
    };
    let requestUrl = '';
    let requestInit: RequestInit | undefined;
    const client = new AstrixArcadeWebClient('https://api.example', async () => 'managed-auth-token',
      async (input, init) => {
        requestUrl = String(input);
        requestInit = init;
        return new Response(JSON.stringify(session), { status: 201, headers: { 'content-type': 'application/json' } });
      });

    const result = await client.start('cipher', 'expert');
    expect(result.runId).toBe('0123456789abcdef');
    expect(requestUrl).toBe('https://api.example/api/v1/pocket-worlds/arcade/session');
    expect(requestInit?.method).toBe('POST');
    expect(new Headers(requestInit?.headers).get('authorization')).toBe('Bearer managed-auth-token');
    expect(requestInit?.credentials).toBe('omit');
    expect(requestInit?.cache).toBe('no-store');
    expect(JSON.parse(String(requestInit?.body))).toEqual({ game: 'cipher', difficulty: 'expert' });
  });

  it('sends only a server-issued control ID or bounded modal answers', async () => {
    const responses = [
      { runId: '0123456789abcdef', game: 'cipher', difficulty: 'expert', finished: true, state: 'completed' },
      { runId: '0123456789abcdef', game: 'cipher', difficulty: 'expert', finished: true, state: 'completed' }
    ];
    const bodies: unknown[] = [];
    const client = new AstrixArcadeWebClient('https://api.example', async () => 'managed-auth-token',
      async (_input, init) => {
        bodies.push(JSON.parse(String(init?.body)));
        return new Response(JSON.stringify(responses[bodies.length - 1]), { status: 200 });
      });

    await client.control('0123456789abcdef', 'server-control-1', ['left']);
    await client.submitModal('0123456789abcdef', { answer: 'Aster', routeCount: '3' });
    expect(bodies).toEqual([
      { runId: '0123456789abcdef', type: 'control', actionId: 'server-control-1', values: ['left'] },
      { runId: '0123456789abcdef', type: 'modal-submit', values: { answer: 'Aster', routeCount: '3' } }
    ]);
    expect(JSON.stringify(bodies)).not.toMatch(/score|reward|discord/i);
  });

  it('requires authentication and rejects malformed server-controlled session options', async () => {
    const unauthenticated = new AstrixArcadeWebClient('https://api.example', async () => null);
    await expect(unauthenticated.start('cipher', 'expert')).rejects.toMatchObject({ code: 'AUTH_REQUIRED' });

    const malformed = new AstrixArcadeWebClient('https://api.example', async () => 'token',
      async () => new Response(JSON.stringify({
        runId: '0123456789abcdef', game: 'cipher', difficulty: 'expert', finished: false,
        progress: { completed: 0, total: 5, index: 0 },
        controls: [{ id: 'client-score', type: 'score', disabled: false }]
      }), { status: 200 }));
    await expect(malformed.start('cipher', 'expert')).rejects.toThrow('Invalid Arcade control');
  });

});
