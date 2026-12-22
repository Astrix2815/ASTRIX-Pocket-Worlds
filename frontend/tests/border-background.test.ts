import { describe, expect, it } from 'vitest';
import { MAX_BORDER_ERASE_PIXELS, removeBorderBackground } from '../src/core/border-background';

function pixels(width: number, height: number, fill: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    data.set(fill(x, y), (y * width + x) * 4);
  }
  return { width, height, data };
}

describe('conservative border-connected background cleanup', () => {
  it('removes a dominant perimeter color while preserving a different-color subject', () => {
    const source = pixels(5, 5, (x, y) =>
      x >= 1 && x <= 3 && y >= 1 && y <= 3 ? [220, 45, 45, 255] : [30, 140, 190, 255]);
    const result = removeBorderBackground(source, 20);
    expect(result.status).toBe('removed');
    expect(result.removedPixels).toBe(16);
    expect(result.borderCoveragePercent).toBe(100);
    expect(result.data[(0 * 5) * 4 + 3]).toBe(0);
    expect(result.data[(2 * 5 + 2) * 4 + 3]).toBe(255);
    expect(source.data[(0 * 5) * 4 + 3]).toBe(255);
  });

  it('keeps a mixed perimeter unchanged when no dominant background exists', () => {
    const source = pixels(4, 4, (x, y) =>
      (x + y) % 2 ? [0, 0, 0, 255] : [255, 255, 255, 255]);
    const result = removeBorderBackground(source, 10);
    expect(result.status).toBe('no-background-found');
    expect(result.removedPixels).toBe(0);
    expect(result.data).toEqual(source.data);
  });

  it('does not erase an entirely uniform image', () => {
    const source = pixels(3, 3, () => [40, 120, 180, 255]);
    const result = removeBorderBackground(source);
    expect(result.status).toBe('uniform-image');
    expect(result.removedPixels).toBe(0);
    expect(result.data).toEqual(source.data);
  });

  it('does not cross a subject boundary or erase disconnected matching pixels', () => {
    const source = pixels(5, 3, (x, y) => {
      if (x === 2) return [230, 40, 40, 255];
      if (x === 4 && y === 1) return [30, 140, 190, 255];
      return [30, 140, 190, 255];
    });
    const result = removeBorderBackground(source, 8);
    expect(result.status).toBe('removed');
    expect(result.data[(1 * 5 + 2) * 4 + 3]).toBe(255);
    expect(result.data[(1 * 5 + 4) * 4 + 3]).toBe(0);
  });

  it('respects existing transparent pixels and rejects invalid or oversized buffers', () => {
    const source = pixels(4, 4, (x, y) => {
      if (x === 1 && y === 1) return [220, 45, 45, 255];
      if (x === 2 && y === 2) return [0, 0, 0, 0];
      return [30, 140, 190, 255];
    });
    const result = removeBorderBackground(source);
    expect(result.status).toBe('removed');
    expect(result.data[(2 * 4 + 2) * 4 + 3]).toBe(0);
    expect(result.data[(1 * 4 + 1) * 4 + 3]).toBe(255);
    expect(() => removeBorderBackground({ ...source, data: new Uint8ClampedArray(1) })).toThrow('invalid');
    expect(() => removeBorderBackground(source, 442)).toThrow('invalid');
    expect(() => removeBorderBackground({
      width: MAX_BORDER_ERASE_PIXELS + 1, height: 1,
      data: new Uint8ClampedArray((MAX_BORDER_ERASE_PIXELS + 1) * 4)
    })).toThrow('4 megapixels');
  });

  it('samples narrow borders once so repeated endpoints cannot fake a dominant color', () => {
    const source = pixels(1, 5, (_x, y) => y === 0 || y === 4
      ? [220, 45, 45, 255]
      : [30, 140, 190, 255]);
    const result = removeBorderBackground(source, 10);
    expect(result.backgroundColor).toEqual({ r: 30, g: 140, b: 190 });
    expect(result.borderCoveragePercent).toBe(60);
    expect(result.removedPixels).toBe(3);
  });

  it('handles one-pixel-wide images without double-removing or indexing outside the buffer', () => {
    const source = pixels(1, 3, () => [30, 140, 190, 255]);
    const result = removeBorderBackground(source);
    expect(result.status).toBe('uniform-image');
    expect(result.data).toEqual(source.data);
  });
});
