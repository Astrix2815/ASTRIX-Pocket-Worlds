import { describe, expect, it } from 'vitest';
import { MAX_SEGMENTATION_MASK_PIXELS } from '../src/core/segmentation-mask';
import { contentRectFromProcessorMetadata, mapSegmentationMaskToSource } from '../src/core/segmentation-mask-mapping';

describe('segmentation mask source mapping', () => {
  it('returns an exact copy for an identity mapping', () => {
    const mask = new Uint8Array([0, 64, 128, 255]);
    const mapped = mapSegmentationMaskToSource({
      mask, maskWidth: 2, maskHeight: 2,
      contentRect: { x: 0, y: 0, width: 2, height: 2 },
      targetWidth: 2, targetHeight: 2
    });
    expect([...mapped]).toEqual([...mask]);
    expect(mapped).not.toBe(mask);
  });

  it('crops right and bottom padding before mapping to the source grid', () => {
    const mask = new Uint8Array([
      10, 20, 30, 240,
      40, 50, 60, 240,
      70, 80, 90, 240,
      250, 250, 250, 255
    ]);
    const before = [...mask];
    const mapped = mapSegmentationMaskToSource({
      mask, maskWidth: 4, maskHeight: 4,
      contentRect: { x: 0, y: 0, width: 3, height: 3 },
      targetWidth: 3, targetHeight: 3
    });
    expect([...mapped]).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90]);
    expect([...mask]).toEqual(before);
  });

  it('crops left and top padding when the preprocessor reports centered content', () => {
    const mask = new Uint8Array([
      255, 255, 255, 255,
      255, 10, 20, 255,
      255, 30, 40, 255,
      255, 255, 255, 255
    ]);
    const mapped = mapSegmentationMaskToSource({
      mask, maskWidth: 4, maskHeight: 4,
      contentRect: { x: 1, y: 1, width: 2, height: 2 },
      targetWidth: 2, targetHeight: 2
    });
    expect([...mapped]).toEqual([10, 20, 30, 40]);
  });

  it('uses bilinear interpolation for downscaled and upscaled grayscale edges', () => {
    const mask = new Uint8Array([
      0, 255,
      0, 255
    ]);
    const mapped = mapSegmentationMaskToSource({
      mask, maskWidth: 2, maskHeight: 2,
      contentRect: { x: 0, y: 0, width: 2, height: 2 },
      targetWidth: 4, targetHeight: 4
    });
    expect([...mapped.slice(0, 4)]).toEqual([0, 64, 191, 255]);
    expect([...mapped.slice(12, 16)]).toEqual([0, 64, 191, 255]);
  });

  it('handles one-pixel dimensions without out-of-bounds reads', () => {
    const mapped = mapSegmentationMaskToSource({
      mask: new Uint8Array([37, 201]),
      maskWidth: 2, maskHeight: 1,
      contentRect: { x: 0, y: 0, width: 2, height: 1 },
      targetWidth: 1, targetHeight: 1
    });
    expect([...mapped]).toEqual([119]);
  });

  it('rejects invalid sizes, buffers, rectangles and oversized outputs', () => {
    const valid = {
      mask: new Uint8Array(4), maskWidth: 2, maskHeight: 2,
      contentRect: { x: 0, y: 0, width: 2, height: 2 },
      targetWidth: 2, targetHeight: 2
    };
    expect(() => mapSegmentationMaskToSource({ ...valid, maskWidth: 3 })).toThrow('invalid');
    expect(() => mapSegmentationMaskToSource({ ...valid, targetWidth: 0 })).toThrow('invalid');
    expect(() => mapSegmentationMaskToSource({
      ...valid, contentRect: { x: -1, y: 0, width: 2, height: 2 }
    })).toThrow('invalid');
    expect(() => mapSegmentationMaskToSource({
      ...valid, contentRect: { x: 1, y: 1, width: 2, height: 2 }
    })).toThrow('invalid');
    expect(() => mapSegmentationMaskToSource({
      ...valid, targetWidth: MAX_SEGMENTATION_MASK_PIXELS + 1, targetHeight: 1
    })).toThrow('invalid');
  });
});


describe('processor-reported segmentation geometry', () => {
  it('converts [height, width] metadata and explicit top-left padding', () => {
    expect(contentRectFromProcessorMetadata(
      { reshaped_input_sizes: [[768, 1024]] },
      1024, 1024, { x: 0, y: 0 }
    )).toEqual({ x: 0, y: 0, width: 1024, height: 768 });
  });

  it('supports an explicitly reported centered padding offset', () => {
    expect(contentRectFromProcessorMetadata(
      { reshaped_input_sizes: [[512, 1024]] },
      1024, 1024, { x: 0, y: 256 }
    )).toEqual({ x: 0, y: 256, width: 1024, height: 512 });
  });

  it('rejects batches, missing dimensions and offsets outside model output', () => {
    expect(() => contentRectFromProcessorMetadata(
      { reshaped_input_sizes: [[768, 1024], [768, 1024]] },
      1024, 1024, { x: 0, y: 0 }
    )).toThrow('invalid');
    expect(() => contentRectFromProcessorMetadata(
      {},
      1024, 1024, { x: 0, y: 0 }
    )).toThrow('invalid');
    expect(() => contentRectFromProcessorMetadata(
      { reshaped_input_sizes: [[768]] },
      1024, 1024, { x: 0, y: 0 }
    )).toThrow('invalid');
    expect(() => contentRectFromProcessorMetadata(
      { reshaped_input_sizes: [[1025, 1024]] },
      1024, 1024, { x: 0, y: 0 }
    )).toThrow('invalid');
    expect(() => contentRectFromProcessorMetadata(
      { reshaped_input_sizes: [[768, 1024]] },
      1024, 1024, { x: 0, y: 300 }
    )).toThrow('invalid');
  });
});
