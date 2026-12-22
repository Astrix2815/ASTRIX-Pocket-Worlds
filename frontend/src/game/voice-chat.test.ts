import { describe, expect, it } from 'vitest';
import {
  normalizeVoiceRoomId,
  resolveVoiceSignalingUrl,
  sanitizeVoiceDisplayName
} from './voice-chat';

describe('voice room input safety', () => {
  it('normalizes a room code case-insensitively and rejects unsafe values', () => {
    expect(normalizeVoiceRoomId('  CENTRAL-Atrium  ')).toBe('central-atrium');
    expect(normalizeVoiceRoomId('abc')).toBe('abc');
    expect(normalizeVoiceRoomId('a')).toBeNull();
    expect(normalizeVoiceRoomId('room with spaces')).toBeNull();
    expect(normalizeVoiceRoomId('<script>alert(1)</script>')).toBeNull();
  });

  it('sanitizes player names for the shared participant list', () => {
    expect(sanitizeVoiceDisplayName('  <Mira>    Visitor ')).toBe('Mira Visitor');
    expect(sanitizeVoiceDisplayName('')).toBe('Wanderer');
    expect(sanitizeVoiceDisplayName('a'.repeat(40))).toHaveLength(24);
  });

  it('requires secure WSS except on localhost development', () => {
    expect(resolveVoiceSignalingUrl('wss://voice.example.test')).toBe('wss://voice.example.test/voice');
    expect(resolveVoiceSignalingUrl('ws://localhost:8080/voice')).toBe('ws://localhost:8080/voice');
    expect(() => resolveVoiceSignalingUrl('http://voice.example.test')).toThrow(/WSS/);
    expect(() => resolveVoiceSignalingUrl('ws://voice.example.test')).toThrow(/WSS/);
    expect(() => resolveVoiceSignalingUrl('wss://voice.example.test/socket')).toThrow(/\/voice/);
    expect(() => resolveVoiceSignalingUrl('')).toThrow(/not configured/);
  });
});
