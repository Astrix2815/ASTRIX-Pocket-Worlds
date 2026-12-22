export interface SegmentationMaskInput {
  width: number;
  height: number;
  mask: Uint8Array | Uint8ClampedArray;
  sourceAlpha?: Uint8Array | Uint8ClampedArray;
}

export interface SegmentationMaskOptions {
  /** Mask values at/below this value become transparent. */
  lowThreshold?: number;
  /** Mask values at/above this value become fully opaque. */
  highThreshold?: number;
  /** Number of conservative boundary-feather passes (0–2). */
  featherRadius?: number;
}

export interface SegmentationMaskResult {
  alpha: Uint8ClampedArray;
  width: number;
  height: number;
  featherRadius: number;
}

export const MAX_SEGMENTATION_MASK_PIXELS = 4_194_304;

/**
 * Converts a model-produced grayscale foreground mask into an alpha channel.
 *
 * The source image and model mask are never mutated. Smoothstep mapping keeps
 * uncertain model edges; optional feathering touches only partial-alpha edge
 * pixels, so fully opaque one-pixel details are not eroded. Existing source
 * transparency is preserved as an upper bound throughout refinement.
 *
 * This function deliberately does not load or run a model: callers can feed it
 * masks from any local/on-device segmentation backend.
 */
export function refineSegmentationMask(
  input: SegmentationMaskInput,
  options: SegmentationMaskOptions = {}
): SegmentationMaskResult {
  const { width, height, mask, sourceAlpha } = input;
  const pixelCount = width * height;
  const low = options.lowThreshold ?? 24;
  const high = options.highThreshold ?? 232;
  const featherRadius = options.featherRadius ?? 0;

  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || !Number.isSafeInteger(pixelCount) ||
      mask.length !== pixelCount || (sourceAlpha && sourceAlpha.length !== pixelCount) ||
      !Number.isFinite(low) || !Number.isFinite(high) ||
      low < 0 || high > 255 || low >= high ||
      !Number.isInteger(featherRadius) || featherRadius < 0 || featherRadius > 2) {
    throw new Error('Segmentation mask dimensions or options are invalid.');
  }
  if (pixelCount > MAX_SEGMENTATION_MASK_PIXELS) {
    throw new Error('Segmentation mask supports up to 4 megapixels.');
  }

  const alpha = new Uint8ClampedArray(pixelCount);
  const span = high - low;
  for (let index = 0; index < pixelCount; index += 1) {
    const normalized = Math.max(0, Math.min(1, (mask[index] - low) / span));
    const smooth = normalized * normalized * (3 - 2 * normalized);
    const originalAlpha = sourceAlpha?.[index] ?? 255;
    alpha[index] = Math.round(smooth * originalAlpha);
  }

  let current = alpha;
  for (let pass = 0; pass < featherRadius; pass += 1) {
    const next = new Uint8ClampedArray(current);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x;
        const center = current[index];

        // Leave transparent exterior and solid details (including thin strands) untouched.
        if (center <= 15 || center >= 240) continue;

        let hasTransparent = false;
        let hasOpaque = false;
        let sum = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const value = current[ny * width + nx];
            if (value < 16) hasTransparent = true;
            if (value > 239) hasOpaque = true;
            sum += value;
            count += 1;
          }
        }

        if (hasTransparent && hasOpaque && count > 0) {
          const neighborhood = sum / count;
          const softened = Math.round(center * 0.5 + neighborhood * 0.5);
          const originalAlpha = sourceAlpha?.[index] ?? 255;
          next[index] = Math.min(originalAlpha, softened);
        }
      }
    }
    current = next;
  }

  return { alpha: current, width, height, featherRadius };
}
