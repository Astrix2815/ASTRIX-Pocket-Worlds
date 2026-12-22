import { describe, expect, it } from 'vitest';
import {
  CENTRAL_LOBBY_WORLD_ID,
  normalizeLobbyPlayer,
  resolveLobbyPresenceUrl,
  sanitizeLobbyDisplayName
} from './lobby-presence';

describe('public Central Lobby presence', () => {
  it('targets the shared lobby endpoint without changing the deployment host', () => {
    expect(resolveLobbyPresenceUrl('wss://voice.example.test/voice'))
      .toBe('wss://voice.example.test/lobby');
    expect(resolveLobbyPresenceUrl('ws://localhost:8080/voice'))
      .toBe('ws://localhost:8080/lobby');
    expect(CENTRAL_LOBBY_WORLD_ID).toBe('astrix-multiverse-lobby');
  });

  it('requires secure WebSockets in production', () => {
    expect(() => resolveLobbyPresenceUrl('https://voice.example.test')).toThrow(/WSS/);
    expect(() => resolveLobbyPresenceUrl('ws://voice.example.test/voice')).toThrow(/WSS/);
    expect(() => resolveLobbyPresenceUrl('wss://voice.example.test/voice/other')).toThrow(/\/lobby/);
    expect(() => resolveLobbyPresenceUrl('')).toThrow(/not configured/);
  });

  it('normalizes bounded, display-safe player snapshots', () => {
    expect(sanitizeLobbyDisplayName('  <Mira>   Visitor  ')).toBe('Mira Visitor');
    expect(sanitizeLobbyDisplayName('')).toBe('Wanderer');
    expect(sanitizeLobbyDisplayName('A'.repeat(40))).toHaveLength(24);
    expect(normalizeLobbyPlayer({ id: 'p1', displayName: 'Mira', x: 4, y: 9 }))
      .toEqual({ id: 'p1', displayName: 'Mira', x: 4, y: 9 });
    expect(normalizeLobbyPlayer({ id: 'p2', displayName: 'Guest', x: 48, y: 9 })).toBeNull();
    expect(normalizeLobbyPlayer({ id: 'p3', displayName: 'Guest', x: 3, y: 36 })).toBeNull();
    expect(normalizeLobbyPlayer({ id: 'p4', displayName: 'Guest', x: 1.5, y: 2 })).toBeNull();
    expect(normalizeLobbyPlayer({ id: 'p5', displayName: 'Guest', x: 1, y: 2 })).not.toBeNull();
  });
});
