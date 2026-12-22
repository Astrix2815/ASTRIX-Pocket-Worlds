import { describe, expect, it } from 'vitest';
import { MAX_SEGMENTATION_MASK_PIXELS, refineSegmentationMask } from '../src/core/segmentation-mask';

describe('segmentation mask refinement', () => {
  it('maps low-confidence and high-confidence mask values to transparent and opaque alpha', () => {
    const result = refineSegmentationMask({
      width: 4, height: 1,
      mask: new Uint8Array([0, 24, 232, 255])
    });
    expect([...result.alpha]).toEqual([0, 0, 255, 255]);
  });

  it('keeps a smooth transition for uncertain model predictions', () => {
    const result = refineSegmentationMask({
      width: 3, height: 1,
      mask: new Uint8Array([24, 128, 232])
    });
    expect(result.alpha[0]).toBe(0);
    expect(result.alpha[1]).toBeGreaterThan(0);
    expect(result.alpha[1]).toBeLessThan(255);
    expect(result.alpha[2]).toBe(255);
  });

  it('preserves source alpha as an upper bound and does not mutate either input buffer', () => {
    const sourceAlpha = new Uint8Array([255, 128, 0, 64]);
    const mask = new Uint8Array([255, 255, 255, 128]);
    const sourceAlphaBefore = [...sourceAlpha];
    const maskBefore = [...mask];
    const result = refineSegmentationMask(
      { width: 4, height: 1, mask, sourceAlpha },
      { featherRadius: 1 }
    );

    expect([...sourceAlpha]).toEqual(sourceAlphaBefore);
    expect([...mask]).toEqual(maskBefore);
    result.alpha.forEach((value, index) => expect(value).toBeLessThanOrEqual(sourceAlpha[index]));
    expect(result.alpha[2]).toBe(0);
  });

  it('softens uncertain boundary pixels while keeping the transparent exterior at zero', () => {
    const mask = new Uint8Array(25);
    for (let y = 1; y <= 3; y += 1) {
      for (let x = 1; x <= 3; x += 1) mask[y * 5 + x] = 255;
    }
    mask[2 * 5 + 1] = 128;

    const result = refineSegmentationMask({ width: 5, height: 5, mask }, { featherRadius: 1 });
    const edge = 2 * 5 + 1;
    expect(result.alpha[0]).toBe(0);
    expect(result.alpha[2 * 5 + 2]).toBe(255);
    expect(result.alpha[edge]).toBeGreaterThan(0);
    expect(result.alpha[edge]).not.toBe(128);
    expect(result.alpha[2 * 5]).toBe(0);
  });

  it('does not erode fully opaque one-pixel details or narrow hair-like strands', () => {
    const mask = new Uint8Array(35);
    for (let y = 1; y <= 5; y += 1) mask[y * 7 + 2] = 255;
    mask[3 * 7 + 5] = 255; // detached one-pixel ornament

    const result = refineSegmentationMask({ width: 7, height: 5, mask }, { featherRadius: 2 });
    for (let y = 1; y <= 5; y += 1) expect(result.alpha[y * 7 + 2]).toBe(255);
    expect(result.alpha[3 * 7 + 5]).toBe(255);
    expect(result.alpha[3 * 7 + 4]).toBe(0);
  });

  it('supports two feather passes and remains deterministic', () => {
    const mask = new Uint8Array([0, 0, 128, 255, 255]);
    const input = { width: 5, height: 1, mask };
    const first = refineSegmentationMask(input, { featherRadius: 2 });
    const second = refineSegmentationMask(input, { featherRadius: 2 });
    expect(first.featherRadius).toBe(2);
    expect([...first.alpha]).toEqual([...second.alpha]);
    expect(first.alpha[0]).toBe(0);
    expect([...mask]).toEqual([0, 0, 128, 255, 255]);
  });

  it('keeps all-transparent and all-opaque masks stable', () => {
    const transparent = refineSegmentationMask({
      width: 3, height: 2, mask: new Uint8Array(6)
    }, { featherRadius: 2 });
    const opaque = refineSegmentationMask({
      width: 3, height: 2, mask: new Uint8Array(6).fill(255)
    }, { featherRadius: 2 });
    expect([...transparent.alpha]).toEqual([0, 0, 0, 0, 0, 0]);
    expect([...opaque.alpha]).toEqual([255, 255, 255, 255, 255, 255]);
  });

  it('keeps alpha non-decreasing as model confidence increases', () => {
    const mask = new Uint8Array(Array.from({ length: 256 }, (_, value) => value));
    const result = refineSegmentationMask({ width: 256, height: 1, mask });
    for (let index = 1; index < result.alpha.length; index += 1) {
      expect(result.alpha[index]).toBeGreaterThanOrEqual(result.alpha[index - 1]);
    }
  });

  it('rejects mismatched buffers, invalid dimensions, thresholds, feather values and oversized masks', () => {
    expect(() => refineSegmentationMask({ width: 2, height: 2, mask: new Uint8Array(3) })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: 2, height: 2, mask: new Uint8Array(4), sourceAlpha: new Uint8Array(2) })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: 0, height: 1, mask: new Uint8Array(0) })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: Number.POSITIVE_INFINITY, height: 1, mask: new Uint8Array(1) })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: 1, height: 1, mask: new Uint8Array(1) }, { lowThreshold: 200, highThreshold: 100 })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: 1, height: 1, mask: new Uint8Array(1) }, { lowThreshold: -1 })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: 1, height: 1, mask: new Uint8Array(1) }, { featherRadius: 3 })).toThrow('invalid');
    expect(() => refineSegmentationMask({
      width: MAX_SEGMENTATION_MASK_PIXELS + 1, height: 1,
      mask: new Uint8Array(MAX_SEGMENTATION_MASK_PIXELS + 1)
    })).toThrow('4 megapixels');
  });
});
