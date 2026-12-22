import { describe, expect, it } from 'vitest';
import { analyzeCharacterPixels } from '../src/core/image-companion';

function pixels(width: number, height: number, fill: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    data.set(fill(x, y), (y * width + x) * 4);
  }
  return { width, height, data };
}

describe('Image Companion local analysis', () => {
  it('detects transparency and maps visible bounds to source dimensions', () => {
    const image = pixels(4, 4, (x, y) =>
      x >= 1 && x <= 2 && y >= 1 && y <= 2 ? [240, 180, 80, 255] : [0, 0, 0, 0]);
    const result = analyzeCharacterPixels(image, 400, 400);
    expect(result.transparentPercent).toBe(75);
    expect(result.visibleBounds).toEqual({ x: 100, y: 100, width: 200, height: 200 });
    expect(result.backgroundHint).toBe('transparent');
  });

  it('flags a likely uniform edge without claiming that the background is removable', () => {
    const result = analyzeCharacterPixels(pixels(8, 8, () => [30, 120, 170, 255]));
    expect(result.edgeUniformityPercent).toBe(100);
    expect(result.backgroundHint).toBe('likely-uniform-edge');
    expect(result.transparentPercent).toBe(0);
  });

  it('does not label a high-contrast edge as a uniform background', () => {
    const image = pixels(8, 8, (x, y) =>
      x === 0 || y === 0 || x === 7 || y === 7
        ? ((x + y) % 2 ? [0, 0, 0, 255] : [255, 255, 255, 255])
        : [100, 100, 100, 255]);
    expect(analyzeCharacterPixels(image).backgroundHint).toBe('mixed-edge');
  });

  it('reports fully transparent images with no visible bounds', () => {
    const result = analyzeCharacterPixels(pixels(3, 2, () => [0, 0, 0, 0]));
    expect(result.transparentPercent).toBe(100);
    expect(result.visibleBounds).toBeNull();
    expect(result.backgroundHint).toBe('transparent');
  });

  it('rejects inconsistent pixel buffers and invalid source dimensions', () => {
    expect(() => analyzeCharacterPixels({ width: 2, height: 2, data: new Uint8ClampedArray(4) })).toThrow('invalid');
    expect(() => analyzeCharacterPixels(pixels(1, 1, () => [0, 0, 0, 255]), 0, 1)).toThrow('invalid');
  });
});
