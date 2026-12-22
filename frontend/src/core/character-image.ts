export const MAX_CHARACTER_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_CHARACTER_IMAGE_DIMENSION = 4096;
export const MAX_CHARACTER_IMAGE_PIXELS = 16_777_216;
export const MAX_CHARACTER_IMAGES = 20;
export const MAX_CHARACTER_IMAGE_STORAGE_BYTES = 64 * 1024 * 1024;

export type CharacterImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export interface CharacterImageCandidate {
  fileName: string;
  declaredMime: string;
  detectedMime: CharacterImageMime;
  byteSize: number;
  width: number;
  height: number;
}

export type CharacterImageValidation =
  | { ok: true; mimeType: CharacterImageMime; width: number; height: number }
  | { ok: false; message: string };

export function detectCharacterImageMime(signature: Uint8Array): CharacterImageMime | null {
  if (signature.length >= 8 &&
      signature[0] === 0x89 && signature[1] === 0x50 && signature[2] === 0x4e &&
      signature[3] === 0x47 && signature[4] === 0x0d && signature[5] === 0x0a &&
      signature[6] === 0x1a && signature[7] === 0x0a) return 'image/png';
  if (signature.length >= 3 && signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff) {
    return 'image/jpeg';
  }
  if (signature.length >= 12 &&
      signature[0] === 0x52 && signature[1] === 0x49 && signature[2] === 0x46 && signature[3] === 0x46 &&
      signature[8] === 0x57 && signature[9] === 0x45 && signature[10] === 0x42 && signature[11] === 0x50) {
    return 'image/webp';
  }
  return null;
}

export interface CharacterImageDimensions {
  width: number;
  height: number;
}

function readUint24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

export function readCharacterImageDimensions(
  bytes: Uint8Array,
  mimeType: CharacterImageMime
): CharacterImageDimensions | null {
  if (mimeType === 'image/png') {
    if (bytes.length < 24) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
  }

  if (mimeType === 'image/jpeg') {
    let offset = 2;
    while (offset + 4 <= bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = bytes[offset + 1];
      offset += 2;
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) continue;
      if (offset + 2 > bytes.length) return null;
      const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
      if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;
      const isStartOfFrame = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker);
      if (isStartOfFrame) {
        if (segmentLength < 7) return null;
        return {
          height: (bytes[offset + 3] << 8) | bytes[offset + 4],
          width: (bytes[offset + 5] << 8) | bytes[offset + 6]
        };
      }
      if (marker === 0xda) return null;
      offset += segmentLength;
    }
    return null;
  }

  if (mimeType === 'image/webp') {
    if (bytes.length < 30) return null;
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunk === 'VP8X') {
      return { width: readUint24LE(bytes, 24) + 1, height: readUint24LE(bytes, 27) + 1 };
    }
    if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const b1 = bytes[21], b2 = bytes[22], b3 = bytes[23], b4 = bytes[24];
      return {
        width: 1 + (((b2 & 0x3f) << 8) | b1),
        height: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6))
      };
    }
    if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      return {
        width: ((bytes[27] & 0x3f) << 8) | bytes[26],
        height: ((bytes[29] & 0x3f) << 8) | bytes[28]
      };
    }
  }
  return null;
}

export function validateCharacterImage(candidate: CharacterImageCandidate): CharacterImageValidation {
  if (!candidate.fileName.trim()) return { ok: false, message: 'Choose an image with a file name.' };
  if (!Number.isSafeInteger(candidate.byteSize) || candidate.byteSize <= 0) {
    return { ok: false, message: 'The selected file is empty or has an invalid size.' };
  }
  if (candidate.byteSize > MAX_CHARACTER_IMAGE_BYTES) {
    return { ok: false, message: 'Image rejected: each image must be 8 MB or smaller.' };
  }
  if (candidate.declaredMime && candidate.declaredMime !== candidate.detectedMime) {
    return { ok: false, message: 'Image rejected: the file type does not match its actual content.' };
  }
  if (!Number.isInteger(candidate.width) || !Number.isInteger(candidate.height) ||
      candidate.width < 1 || candidate.height < 1) {
    return { ok: false, message: 'Image dimensions could not be verified.' };
  }
  if (candidate.width > MAX_CHARACTER_IMAGE_DIMENSION || candidate.height > MAX_CHARACTER_IMAGE_DIMENSION) {
    return { ok: false, message: 'Image rejected: width and height must each be 4096 px or less.' };
  }
  if (candidate.width * candidate.height > MAX_CHARACTER_IMAGE_PIXELS) {
    return { ok: false, message: 'Image rejected: the image may contain at most 16 megapixels.' };
  }
  return {
    ok: true,
    mimeType: candidate.detectedMime,
    width: candidate.width,
    height: candidate.height
  };
}

export function sanitizeCharacterImageName(fileName: string): string {
  const leaf = fileName.split(/[\\/]/).pop() ?? 'character-image';
  const cleaned = leaf.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80);
  return cleaned || 'character-image';
}

export function formatImageBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
