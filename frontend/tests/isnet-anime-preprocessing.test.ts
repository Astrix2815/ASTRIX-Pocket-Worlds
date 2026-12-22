import { describe, expect, it } from 'vitest';
import { MAX_SEGMENTATION_MASK_PIXELS } from '../src/core/segmentation-mask';
import {
  ISNET_ANIME_MODEL_HEIGHT,
  ISNET_ANIME_MODEL_WIDTH,
  prepareIsNetAnimeInput
} from '../src/core/isnet-anime-preprocessing';

const planeSize = ISNET_ANIME_MODEL_WIDTH * ISNET_ANIME_MODEL_HEIGHT;

function prepare(
  resizedRgb: Uint8Array,
  resizedWidth: number,
  resizedHeight: number,
  paddingOffset = { x: 0, y: 0 },
  paddingRgb: readonly [number, number, number] = [0, 0, 0]
) {
  return prepareIsNetAnimeInput({
    resizedRgb, resizedWidth, resizedHeight, paddingOffset, paddingRgb
  });
}

describe('IS-Net-Anime tensor preparation', () => {
  it('packs RGB bytes into NCHW planes and applies the pinned channel normalization', () => {
    const result = prepare(new Uint8Array([255, 128, 0]), 1, 1);
    expect(result.pixelValues).toHaveLength(3 * planeSize);
    expect(result.width).toBe(1024);
    expect(result.height).toBe(1024);
    expect(result.contentRect).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(result.pixelValues[0]).toBeCloseTo(1 - 0.485);
    expect(result.pixelValues[planeSize]).toBeCloseTo(128 / 255 - 0.456);
    expect(result.pixelValues[2 * planeSize]).toBeCloseTo(-0.406);
  });

  it('places pixels at the exact supplied offset and returns matching content geometry', () => {
    const result = prepare(
      new Uint8Array([10, 20, 30, 40, 50, 60]),
      2, 1,
      { x: 7, y: 9 }
    );
    const firstTargetPixel = 9 * ISNET_ANIME_MODEL_WIDTH + 7;
    expect(result.contentRect).toEqual({ x: 7, y: 9, width: 2, height: 1 });
    expect(result.pixelValues[firstTargetPixel]).toBeCloseTo(10 / 255 - 0.485);
    expect(result.pixelValues[firstTargetPixel + 1]).toBeCloseTo(40 / 255 - 0.485);
    expect(result.pixelValues[planeSize + firstTargetPixel]).toBeCloseTo(20 / 255 - 0.456);
  });

  it('normalizes the explicit RGB padding fill in each channel', () => {
    const result = prepare(new Uint8Array([255, 255, 255]), 1, 1, { x: 1, y: 1 }, [255, 128, 0]);
    const paddingIndex = 0;
    expect(result.pixelValues[paddingIndex]).toBeCloseTo(1 - 0.485);
    expect(result.pixelValues[planeSize + paddingIndex]).toBeCloseTo(128 / 255 - 0.456);
    expect(result.pixelValues[2 * planeSize + paddingIndex]).toBeCloseTo(-0.406);
  });

  it('does not mutate the resized RGB source buffer', () => {
    const source = new Uint8Array([12, 34, 56]);
    const before = [...source];
    prepare(source, 1, 1);
    expect([...source]).toEqual(before);
  });

  it('supports right/bottom padding geometry without assuming centered padding', () => {
    const result = prepare(
      new Uint8Array([1, 2, 3, 4, 5, 6]),
      2, 1,
      { x: 1022, y: 1023 }
    );
    expect(result.contentRect).toEqual({ x: 1022, y: 1023, width: 2, height: 1 });
    const lastPixel = 1023 * 1024 + 1023;
    expect(result.pixelValues[lastPixel]).toBeCloseTo(4 / 255 - 0.485);
  });

  it('rejects malformed buffers, dimensions, offsets and padding colors', () => {
    expect(() => prepare(new Uint8Array([1, 2]), 1, 1)).toThrow('invalid');
    expect(() => prepare(new Uint8Array([1, 2, 3]), 0, 1)).toThrow('invalid');
    expect(() => prepare(new Uint8Array([1, 2, 3]), 1, 1, { x: -1, y: 0 })).toThrow('invalid');
    expect(() => prepare(new Uint8Array([1, 2, 3]), 1, 1, { x: 1024, y: 0 })).toThrow('invalid');
    expect(() => prepare(new Uint8Array([1, 2, 3]), 1, 1, { x: 0, y: 0 }, [0, 256, 0])).toThrow('invalid');
    expect(() => prepare(new Uint8Array(3 * (MAX_SEGMENTATION_MASK_PIXELS + 1)), MAX_SEGMENTATION_MASK_PIXELS + 1, 1)).toThrow('invalid');
  });

  it('keeps the model canvas dimensions fixed at 1024 by 1024', () => {
    expect(ISNET_ANIME_MODEL_WIDTH).toBe(1024);
    expect(ISNET_ANIME_MODEL_HEIGHT).toBe(1024);
  });
});

describe('IS-Net-Anime rembg-compatible tensor preparation', () => {
  it('uses one image-wide maximum across RGB channels, not byte rescaling or per-channel maxima', async () => {
    const { prepareIsNetAnimeRembgInput } = await import('../src/core/isnet-anime-preprocessing');
    const rgb = new Uint8Array(planeSize * 3);
    rgb.set([10, 20, 40], 0);
    const before = [...rgb.slice(0, 3)];
    const tensor = prepareIsNetAnimeRembgInput({ resizedRgb: rgb });
    expect(tensor).toHaveLength(3 * planeSize);
    expect(tensor[0]).toBeCloseTo(10 / 40 - 0.485);
    expect(tensor[planeSize]).toBeCloseTo(20 / 40 - 0.456);
    expect(tensor[2 * planeSize]).toBeCloseTo(1 - 0.406);
    expect([...rgb.slice(0, 3)]).toEqual(before);
  });

  it('handles a fully black image with rembg’s 1e-6 denominator guard', async () => {
    const { prepareIsNetAnimeRembgInput } = await import('../src/core/isnet-anime-preprocessing');
    const tensor = prepareIsNetAnimeRembgInput({ resizedRgb: new Uint8Array(planeSize * 3) });
    expect(tensor[0]).toBeCloseTo(-0.485);
    expect(tensor[planeSize]).toBeCloseTo(-0.456);
    expect(tensor[2 * planeSize]).toBeCloseTo(-0.406);
  });

  it('rejects any input that was not resized to exactly 1024×1024 RGB', async () => {
    const { prepareIsNetAnimeRembgInput } = await import('../src/core/isnet-anime-preprocessing');
    expect(() => prepareIsNetAnimeRembgInput({ resizedRgb: new Uint8Array(3) }))
      .toThrow('1024');
  });
});

