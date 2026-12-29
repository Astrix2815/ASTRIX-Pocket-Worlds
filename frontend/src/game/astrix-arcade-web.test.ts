import { describe, expect, it, vi } from 'vitest';
import {
  AstrixArcadeWebApiError,
  AstrixArcadeWebClient,
  parseAstrixArcadeWebSession
} from './astrix-arcade-web';

const ACTIVE = {
  runId: '0123456789abcdef',
  game: 'memory',
  difficulty: 'adept',
  finished: false,
  progress: { completed: 1, total: 4, index: 1 },
  title: 'Astral Paradox',
  description: 'Inspect the record.',
  controls: [
    { id: 'inspect', type: 'button', label: 'Inspect', style: 1, disabled: false },
    { id: 'records', type: 'select', placeholder: 'Choose a record', minValues: 1, maxValues: 1, options: [{ label: 'Record A', value: 'a' }], disabled: false }
  ],
  rewardEligible: true,
  notices: []
};
describe('ASTRIX Arcade web session adapter', () => {
  it('parses Bot-owned live sessions and their game-specific controls', () => {
    const session = parseAstrixArcadeWebSession(ACTIVE);
    expect(session.progress).toEqual({ completed: 1, total: 4, index: 1 });
    expect(session.controls).toHaveLength(2);
    expect(session.controls[1]?.type).toBe('select');
  });
  it('parses answer and cipher modal requests while binding them to the active run', () => {
    const answer = parseAstrixArcadeWebSession({
      ...ACTIVE, controls: [],
      modal: { type: 'answer', title: 'Submit Answer', runId: ACTIVE.runId, encounterIndex: 1,
        fields: [{ id: 'answer', label: 'Your answer', required: true, maxLength: 200 }] }
    });
    expect(answer.modal?.fields[0]?.id).toBe('answer');
    expect(() => parseAstrixArcadeWebSession({
      ...ACTIVE, modal: { type: 'answer', title: 'Submit', runId: 'different-run', encounterIndex: 1, fields: [] }
    })).toThrow();
  });
  it('rejects malformed controls, duplicate option values and oversized results', () => {
    expect(() => parseAstrixArcadeWebSession({ ...ACTIVE, controls: [{ id: 'x', type: 'button', disabled: false }] })).toThrow();
    expect(() => parseAstrixArcadeWebSession({
      ...ACTIVE, controls: [{ id: 's', type: 'select', disabled: false, placeholder: 'Pick', minValues: 1, maxValues: 1,
        options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'a' }] }]
    })).toThrow();
    expect(() => parseAstrixArcadeWebSession({ ...ACTIVE, description: 'x'.repeat(12_001) })).toThrow();
  });
  it('creates, resumes and submits through authenticated Bot proxy endpoints', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(ACTIVE), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(ACTIVE), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(ACTIVE), { status: 200 }));
    const client = new AstrixArcadeWebClient('https://api.example', async () => 'managed-token', fetcher);
    await client.createSession({ game: 'memory', difficulty: 'adept' });
    await client.getSession();
    await client.act({ runId: ACTIVE.runId, type: 'control', actionId: 'inspect' });
    expect(fetcher.mock.calls.map((call) => String(call[0]))).toEqual([
      'https://api.example/api/pocket-worlds/arcade/session',
      'https://api.example/api/pocket-worlds/arcade/session',
      'https://api.example/api/pocket-worlds/arcade/action'
    ]);
    expect(new Headers((fetcher.mock.calls[0]?.[1] as RequestInit).headers).get('authorization')).toBe('Bearer managed-token');
    expect(JSON.parse(String((fetcher.mock.calls[2]?.[1] as RequestInit).body))).toMatchObject({ runId: ACTIVE.runId, actionId: 'inspect' });
  });
  it('treats only the Bot no-active-session response as an empty state', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'none', code: 'NO_ACTIVE_SESSION' }), { status: 404 }));
    const client = new AstrixArcadeWebClient('https://api.example', async () => 'managed-token', fetcher);
    await expect(client.getSession()).resolves.toBeNull();
  });
  it('surfaces structured API errors without pretending a run started', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Link Discord', code: 'DISCORD_ACCOUNT_REQUIRED' }), { status: 409 }));
    const client = new AstrixArcadeWebClient('https://api.example', async () => 'managed-token', fetcher);
    await expect(client.createSession({ game: 'memory', difficulty: 'adept' })).rejects.toMatchObject({
      name: 'AstrixArcadeWebApiError', status: 409, code: 'DISCORD_ACCOUNT_REQUIRED'
    });
  });
});
