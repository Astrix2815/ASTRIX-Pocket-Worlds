export const MAX_AI_SEGMENTATION_PIXELS = 4_194_304;

export interface RgbaPixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface GrayscaleSegmentationMask {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
  channels: number;
}

export interface SegmentationMaskOptions {
  lowThreshold?: number;
  highThreshold?: number;
}

function validateSource(source: RgbaPixelBuffer): void {
  const pixels = source.width * source.height;
  if (!Number.isSafeInteger(source.width) || !Number.isSafeInteger(source.height) ||
      source.width < 1 || source.height < 1 || pixels > MAX_AI_SEGMENTATION_PIXELS ||
      source.data.length !== pixels * 4) {
    throw new Error('AI background removal is limited to valid images up to 4 megapixels.');
  }
}

function validateMask(mask: GrayscaleSegmentationMask): void {
  const pixels = mask.width * mask.height;
  if (!Number.isSafeInteger(mask.width) || !Number.isSafeInteger(mask.height) ||
      mask.width < 1 || mask.height < 1 || pixels > MAX_AI_SEGMENTATION_PIXELS ||
      (mask.channels !== 1 && mask.channels !== 4) ||
      mask.data.length !== pixels * mask.channels) {
    throw new Error('The AI model returned an invalid segmentation mask.');
  }
}

function smoothstep(low: number, high: number, value: number): number {
  const amount = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return amount * amount * (3 - 2 * amount);
}

function sampleMask(mask: GrayscaleSegmentationMask, x: number, y: number): number {
  const offset = (y * mask.width + x) * mask.channels;
  return mask.data[offset] ?? 0;
}

/**
 * Applies an AI foreground confidence mask without changing the source pixels.
 * The mask is bilinearly sampled onto the original image grid, feathered between
 * thresholds and capped by the original alpha so existing transparent pixels
 * can never become opaque.
 */
export function applyAiSegmentationMask(
  source: RgbaPixelBuffer,
  mask: GrayscaleSegmentationMask,
  options: SegmentationMaskOptions = {}
): RgbaPixelBuffer {
  validateSource(source);
  validateMask(mask);
  const low = options.lowThreshold ?? 0.16;
  const high = options.highThreshold ?? 0.78;
  if (!Number.isFinite(low) || !Number.isFinite(high) || low < 0 || high > 1 || low >= high) {
    throw new Error('Segmentation thresholds must be ordered values between 0 and 1.');
  }

  const sourcePixels = source.width * source.height;
  const output = new Uint8ClampedArray(source.data);
  let retainedPixels = 0;
  let opaqueSourcePixels = 0;

  for (let y = 0; y < source.height; y += 1) {
    const maskY = (y + 0.5) * mask.height / source.height - 0.5;
    const y0 = Math.max(0, Math.min(mask.height - 1, Math.floor(maskY)));
    const y1 = Math.max(0, Math.min(mask.height - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, maskY - Math.floor(maskY)));
    for (let x = 0; x < source.width; x += 1) {
      const sourceIndex = (y * source.width + x) * 4;
      const originalAlpha = source.data[sourceIndex + 3] ?? 0;
      if (originalAlpha === 0) {
        transparentPixels += 1;
        continue;
      }

      const maskX = (x + 0.5) * mask.width / source.width - 0.5;
      const x0 = Math.max(0, Math.min(mask.width - 1, Math.floor(maskX)));
      const x1 = Math.max(0, Math.min(mask.width - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, maskX - Math.floor(maskX)));
      const topLeft = sampleMask(mask, x0, y0);
      const topRight = sampleMask(mask, x1, y0);
      const bottomLeft = sampleMask(mask, x0, y1);
      const bottomRight = sampleMask(mask, x1, y1);
      const top = topLeft + (topRight - topLeft) * fx;
      const bottom = bottomLeft + (bottomRight - bottomLeft) * fx;
      const confidence = Math.max(0, Math.min(1, (top + (bottom - top) * fy) / 255));
      const foregroundAlpha = Math.round(smoothstep(low, high, confidence) * originalAlpha);
      output[sourceIndex + 3] = Math.min(originalAlpha, foregroundAlpha);
      if (output[sourceIndex + 3] > 0) retainedPixels += 1;
    }
  }

  if (retainedPixels === 0 || retainedPixels === opaqueSourcePixels) {
    throw new Error('The AI mask did not produce a usable foreground. Keep the original and try manual cleanup.');
  }

  return { width: source.width, height: source.height, data: output };
}
