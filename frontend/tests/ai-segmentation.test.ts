import { describe, expect, it } from 'vitest';
import { detectAiBackgroundDevice } from '../src/game/ai-background-removal';
import {
  applyAiSegmentationMask,
  MAX_AI_SEGMENTATION_PIXELS,
  type RgbaPixelBuffer
} from '../src/core/ai-segmentation';

function rgba(width: number, height: number, alpha = 255): RgbaPixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    data[pixel * 4] = 220;
    data[pixel * 4 + 1] = 120;
    data[pixel * 4 + 2] = 60;
    data[pixel * 4 + 3] = alpha;
  }
  return { width, height, data };
}

describe('AI segmentation mask compositor', () => {
  it('removes background pixels and preserves foreground colors', () => {
    const source = rgba(2, 2);
    const original = new Uint8ClampedArray(source.data);
    const result = applyAiSegmentationMask(source, {
      width: 2,
      height: 2,
      channels: 1,
      data: new Uint8Array([0, 255, 255, 0])
    }, { lowThreshold: 0.1, highThreshold: 0.9 });

    expect([...result.data.filter((_, index) => index % 4 === 3)]).toEqual([0, 255, 255, 0]);
    expect(result.data[4]).toBe(220);
    expect(source.data).toEqual(original);
  });

  it('preserves existing transparency and caps generated alpha by source alpha', () => {
    const source = rgba(2, 1);
    source.data[3] = 0;
    source.data[7] = 112;
    const result = applyAiSegmentationMask(source, {
      width: 2,
      height: 1,
      channels: 1,
      data: new Uint8Array([255, 255])
    });
    expect(result.data[3]).toBe(0);
    expect(result.data[7]).toBe(112);
  });

  it('bilinearly resamples a lower-resolution mask onto the image grid', () => {
    const source = rgba(4, 1);
    const result = applyAiSegmentationMask(source, {
      width: 2,
      height: 1,
      channels: 1,
      data: new Uint8Array([0, 255])
    }, { lowThreshold: 0.2, highThreshold: 0.8 });
    const alpha = [0, 0, 255, 255].map((_, index) => result.data[index * 4 + 3]);
    expect(alpha[0]).toBe(0);
    expect(alpha[3]).toBe(255);
  });

  it('accepts RGBA masks by reading the grayscale confidence channel', () => {
    const source = rgba(2, 1);
    const result = applyAiSegmentationMask(source, {
      width: 2,
      height: 1,
      channels: 4,
      data: new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255])
    });
    expect(result.data[3]).toBe(0);
    expect(result.data[7]).toBe(255);
  });

  it('rejects unsupported dimensions, invalid channels and empty foreground masks', () => {
    expect(MAX_AI_SEGMENTATION_PIXELS).toBe(4_194_304);
    expect(() => applyAiSegmentationMask(
      { width: 2049, height: 2048, data: new Uint8ClampedArray(4) },
      { width: 1, height: 1, channels: 1, data: new Uint8Array([255]) }
    )).toThrow(/4 megapixels/);
    expect(() => applyAiSegmentationMask(rgba(1, 1), {
      width: 1, height: 1, channels: 3, data: new Uint8Array([255, 255, 255])
    })).toThrow(/invalid segmentation mask/);
    expect(() => applyAiSegmentationMask(rgba(1, 1), {
      width: 1, height: 1, channels: 1, data: new Uint8Array([0])
    })).toThrow(/usable foreground/);
    const allForeground = applyAiSegmentationMask(rgba(1, 1), {
      width: 1, height: 1, channels: 1, data: new Uint8Array([255])
    });
    expect(allForeground.data[3]).toBe(255);
  });

  it('rejects unordered or out-of-range feather thresholds', () => {
    expect(() => applyAiSegmentationMask(rgba(1, 1), {
      width: 1, height: 1, channels: 1, data: new Uint8Array([128])
    }, { lowThreshold: 0.8, highThreshold: 0.2 })).toThrow(/thresholds/);
  });
});


describe('AI execution-device detection', () => {
  it('uses WASM when WebGPU is missing', async () => {
    await expect(detectAiBackgroundDevice(undefined)).resolves.toBe('wasm');
  });

  it('uses WASM when the browser exposes WebGPU but no adapter is available', async () => {
    const requestAdapter = async () => null;
    await expect(detectAiBackgroundDevice({ requestAdapter })).resolves.toBe('wasm');
  });

  it('uses WASM when requesting a WebGPU adapter rejects', async () => {
    const requestAdapter = async () => { throw new Error('GPU adapter unavailable'); };
    await expect(detectAiBackgroundDevice({ requestAdapter })).resolves.toBe('wasm');
  });

  it('prefers WebGPU only after a real adapter is returned', async () => {
    const requestAdapter = async () => ({ name: 'test-adapter' });
    await expect(detectAiBackgroundDevice({ requestAdapter })).resolves.toBe('webgpu');
  });
});
