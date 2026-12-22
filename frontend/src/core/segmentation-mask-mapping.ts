import { MAX_SEGMENTATION_MASK_PIXELS } from './segmentation-mask';

export interface SegmentationMaskContentRect {
  /** Left offset of the unpadded image region in model-mask pixels. */
  x: number;
  /** Top offset of the unpadded image region in model-mask pixels. */
  y: number;
  /** Width of the unpadded image region in model-mask pixels. */
  width: number;
  /** Height of the unpadded image region in model-mask pixels. */
  height: number;
}

export interface SegmentationMaskMappingInput {
  /** Model output mask, in row-major grayscale pixels. */
  mask: Uint8Array | Uint8ClampedArray;
  maskWidth: number;
  maskHeight: number;
  /** Exact image rectangle inside the model's padded output. */
  contentRect: SegmentationMaskContentRect;
  /** Original source-image dimensions. */
  targetWidth: number;
  targetHeight: number;
}

/**
 * Crops model padding and resamples a grayscale mask onto the source image grid.
 *
 * Sampling is bilinear and pixel-center aligned. The content rectangle must be
 * supplied by the preprocessor adapter; this function never guesses padding
 * direction or aspect-ratio rounding. Neither the model mask nor its backing
 * buffer is modified.
 */
export function mapSegmentationMaskToSource(
  input: SegmentationMaskMappingInput
): Uint8Array {
  const { mask, maskWidth, maskHeight, contentRect, targetWidth, targetHeight } = input;
  const maskPixels = maskWidth * maskHeight;
  const targetPixels = targetWidth * targetHeight;
  const { x, y, width, height } = contentRect;

  if (
    !Number.isSafeInteger(maskWidth) || !Number.isSafeInteger(maskHeight) ||
    maskWidth < 1 || maskHeight < 1 || !Number.isSafeInteger(maskPixels) ||
    maskPixels > MAX_SEGMENTATION_MASK_PIXELS || mask.length !== maskPixels ||
    !Number.isSafeInteger(targetWidth) || !Number.isSafeInteger(targetHeight) ||
    targetWidth < 1 || targetHeight < 1 || !Number.isSafeInteger(targetPixels) ||
    targetPixels > MAX_SEGMENTATION_MASK_PIXELS ||
    !Number.isSafeInteger(x) || !Number.isSafeInteger(y) ||
    !Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
    x < 0 || y < 0 || width < 1 || height < 1 ||
    x + width > maskWidth || y + height > maskHeight
  ) {
    throw new Error('Segmentation mask mapping dimensions or content rectangle are invalid.');
  }

  const output = new Uint8Array(targetPixels);
  const right = x + width - 1;
  const bottom = y + height - 1;

  for (let targetY = 0; targetY < targetHeight; targetY += 1) {
    const sampleY = Math.min(bottom, Math.max(y,
      y + ((targetY + 0.5) * height / targetHeight) - 0.5));
    const y0 = Math.floor(sampleY);
    const y1 = Math.min(bottom, y0 + 1);
    const fy = sampleY - y0;

    for (let targetX = 0; targetX < targetWidth; targetX += 1) {
      const sampleX = Math.min(right, Math.max(x,
        x + ((targetX + 0.5) * width / targetWidth) - 0.5));
      const x0 = Math.floor(sampleX);
      const x1 = Math.min(right, x0 + 1);
      const fx = sampleX - x0;

      const topLeft = mask[y0 * maskWidth + x0];
      const topRight = mask[y0 * maskWidth + x1];
      const bottomLeft = mask[y1 * maskWidth + x0];
      const bottomRight = mask[y1 * maskWidth + x1];
      const topValue = topLeft + (topRight - topLeft) * fx;
      const bottomValue = bottomLeft + (bottomRight - bottomLeft) * fx;
      output[targetY * targetWidth + targetX] =
        Math.round(topValue + (bottomValue - topValue) * fy);
    }
  }

  return output;
}
