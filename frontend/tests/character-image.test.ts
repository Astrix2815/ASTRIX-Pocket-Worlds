import { describe, expect, it } from 'vitest';
import {
  detectCharacterImageMime,
  readCharacterImageDimensions,
  formatImageBytes,
  MAX_CHARACTER_IMAGE_BYTES,
  sanitizeCharacterImageName,
  validateCharacterImage
} from '../src/core/character-image';

const pngSignature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('Character Studio image validation', () => {
  it('detects supported image formats from their file signatures', () => {
    expect(detectCharacterImageMime(pngSignature)).toBe('image/png');
    expect(detectCharacterImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toBe('image/jpeg');
    expect(detectCharacterImageMime(new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50
    ]))).toBe('image/webp');
    expect(detectCharacterImageMime(new TextEncoder().encode('<svg></svg>'))).toBeNull();
  });

  it('reads PNG dimensions before decoding image pixels', () => {
    const pngHeader = new Uint8Array(24);
    pngHeader.set(pngSignature, 0);
    new DataView(pngHeader.buffer).setUint32(16, 2048, false);
    new DataView(pngHeader.buffer).setUint32(20, 1024, false);
    expect(readCharacterImageDimensions(pngHeader, 'image/png')).toEqual({ width: 2048, height: 1024 });
    expect(readCharacterImageDimensions(pngSignature, 'image/png')).toBeNull();
  });

  it('accepts a valid PNG and canonicalizes its MIME type', () => {
    expect(validateCharacterImage({
      fileName: 'hero.png', declaredMime: 'image/png', detectedMime: 'image/png',
      byteSize: 1024, width: 512, height: 768
    })).toEqual({ ok: true, mimeType: 'image/png', width: 512, height: 768 });
  });

  it('rejects oversized files and MIME spoofing', () => {
    expect(validateCharacterImage({
      fileName: 'hero.png', declaredMime: 'image/png', detectedMime: 'image/png',
      byteSize: MAX_CHARACTER_IMAGE_BYTES + 1, width: 32, height: 32
    })).toMatchObject({ ok: false });
    expect(validateCharacterImage({
      fileName: 'fake.png', declaredMime: 'image/svg+xml', detectedMime: 'image/png',
      byteSize: 1024, width: 32, height: 32
    })).toMatchObject({ ok: false, message: expect.stringContaining('does not match') });
  });

  it('rejects excessive dimensions and pixel counts', () => {
    expect(validateCharacterImage({
      fileName: 'huge.png', declaredMime: 'image/png', detectedMime: 'image/png',
      byteSize: 1024, width: 4097, height: 32
    })).toMatchObject({ ok: false });
    expect(validateCharacterImage({
      fileName: 'max-safe.png', declaredMime: 'image/png', detectedMime: 'image/png',
      byteSize: 1024, width: 4096, height: 4096
    })).toMatchObject({ ok: true, width: 4096, height: 4096 });
  });

  it('sanitizes filenames and formats storage sizes', () => {
    expect(sanitizeCharacterImageName('../../hero.png')).toBe('hero.png');
    expect(formatImageBytes(1024)).toBe('1.0 KB');
  });
});

[object Object]