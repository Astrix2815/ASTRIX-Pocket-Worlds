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

  it('preserves the original source alpha channel', () => {
    const sourceAlpha = new Uint8Array([255, 128, 0]);
    const result = refineSegmentationMask({
      width: 3, height: 1,
      mask: new Uint8Array([255, 255, 255]),
      sourceAlpha
    });
    expect([...result.alpha]).toEqual([255, 128, 0]);
    expect([...sourceAlpha]).toEqual([255, 128, 0]);
  });

  it('feathers only boundary pixels while retaining solid interior and exterior', () => {
    const mask = new Uint8Array(25);
    for (let y = 1; y <= 3; y += 1) for (let x = 1; x <= 3; x += 1) mask[y * 5 + x] = 255;
    const result = refineSegmentationMask({ width: 5, height: 5, mask }, { featherRadius: 1 });
    expect(result.alpha[0]).toBe(0);
    expect(result.alpha[2 * 5 + 2]).toBe(255);
    expect(result.alpha[2 * 5 + 1]).toBeGreaterThan(0);
    expect(result.alpha[2 * 5 + 1]).toBeLessThan(255);
    expect(mask[2 * 5 + 1]).toBe(255);
  });

  it('supports two feather passes without changing the source mask', () => {
    const mask = new Uint8Array([0, 0, 255, 255, 255]);
    const result = refineSegmentationMask({ width: 5, height: 1, mask }, { featherRadius: 2 });
    expect(result.featherRadius).toBe(2);
    expect(result.alpha[0]).toBe(0);
    expect(result.alpha[2]).toBeGreaterThan(0);
    expect([...mask]).toEqual([0, 0, 255, 255, 255]);
  });

  it('rejects mismatched buffers, invalid thresholds, invalid feather values and oversized masks', () => {
    expect(() => refineSegmentationMask({ width: 2, height: 2, mask: new Uint8Array(3) })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: 2, height: 2, mask: new Uint8Array(4), sourceAlpha: new Uint8Array(2) })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: 1, height: 1, mask: new Uint8Array(1) }, { lowThreshold: 200, highThreshold: 100 })).toThrow('invalid');
    expect(() => refineSegmentationMask({ width: 1, height: 1, mask: new Uint8Array(1) }, { featherRadius: 3 })).toThrow('invalid');
    expect(() => refineSegmentationMask({
      width: MAX_SEGMENTATION_MASK_PIXELS + 1, height: 1,
      mask: new Uint8Array(MAX_SEGMENTATION_MASK_PIXELS + 1)
    })).toThrow('4 megapixels');
  });
});
