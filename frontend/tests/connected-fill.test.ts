import { describe, expect, it } from 'vitest';
import { MAX_CONNECTED_FILL_PIXELS, removeConnectedBackground } from '../src/core/connected-fill';

function pixels(width: number, height: number, fill: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    data.set(fill(x, y), (y * width + x) * 4);
  }
  return { width, height, data };
}

describe('connected-color background fill', () => {
  it('removes a connected edge region and preserves the source buffer', () => {
    const source = pixels(4, 3, (x, y) =>
      x === 2 && y === 1 ? [220, 40, 40, 255] : [20, 120, 180, 255]);
    const result = removeConnectedBackground(source, 0, 0, 8);
    expect(result.removedPixels).toBe(11);
    expect(result.data[(0 * 4 + 0) * 4 + 3]).toBe(0);
    expect(result.data[(1 * 4 + 2) * 4 + 3]).toBe(255);
    expect(source.data[(0 * 4 + 0) * 4 + 3]).toBe(255);
  });

  it('uses RGB tolerance while keeping disconnected matching pixels intact', () => {
    const source = pixels(3, 2, (x, y) => {
      if (x === 1 && y === 0) return [200, 30, 30, 255];
      if (x === 2 && y === 1) return [100, 100, 100, 255];
      return [200, 30, 30, 255];
    });
    const result = removeConnectedBackground(source, 0, 0, 0);
    expect(result.removedPixels).toBe(5);
    expect(result.data[(1 * 3 + 2) * 4 + 3]).toBe(255);
  });

  it('does not fill through a different-color subject boundary', () => {
    const source = pixels(5, 3, (x, y) =>
      x === 2 ? [240, 40, 40, 255] : [10, 140, 200, 255]);
    const result = removeConnectedBackground(source, 0, 1, 12);
    expect(result.removedPixels).toBe(6);
    expect(result.data[(1 * 5 + 2) * 4 + 3]).toBe(255);
  });

  it('does nothing when the clicked pixel is already transparent', () => {
    const source = pixels(2, 2, () => [0, 0, 0, 0]);
    expect(removeConnectedBackground(source, 1, 1)).toMatchObject({ removedPixels: 0 });
  });

  it('rejects invalid coordinates, tolerance, buffers and oversized images', () => {
    const source = pixels(1, 1, () => [0, 0, 0, 255]);
    expect(() => removeConnectedBackground(source, -1, 0)).toThrow('invalid');
    expect(() => removeConnectedBackground(source, 0, 0, 442)).toThrow('invalid');
    expect(() => removeConnectedBackground({ ...source, data: new Uint8ClampedArray(0) }, 0, 0)).toThrow('invalid');
    expect(() => removeConnectedBackground({
      width: MAX_CONNECTED_FILL_PIXELS + 1,
      height: 1,
      data: new Uint8ClampedArray((MAX_CONNECTED_FILL_PIXELS + 1) * 4)
    }, 0, 0)).toThrow('4 megapixels');
  });
});
