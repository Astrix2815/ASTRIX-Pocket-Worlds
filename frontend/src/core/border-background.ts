export interface BorderBackgroundPixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export type BorderBackgroundStatus = 'removed' | 'no-background-found' | 'uniform-image';

export interface BorderBackgroundResult {
  data: Uint8ClampedArray;
  status: BorderBackgroundStatus;
  removedPixels: number;
  borderCoveragePercent: number;
  backgroundColor: { r: number; g: number; b: number } | null;
}

export const MAX_BORDER_ERASE_PIXELS = 4_194_304;
const MIN_BORDER_COVERAGE = 0.55;

/**
 * Conservative, offline edge-connected color cleanup.
 *
 * It estimates the dominant opaque color on the image perimeter, then removes
 * only matching pixels connected to that perimeter. It does not identify a
 * subject. The input buffer is never mutated and uncertain borders are a no-op.
 */
export function removeBorderBackground(
  pixels: BorderBackgroundPixelBuffer,
  tolerance = 36
): BorderBackgroundResult {
  const { width, height, data } = pixels;
  const pixelCount = width * height;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || !Number.isSafeInteger(pixelCount) ||
      data.length !== pixelCount * 4 || !Number.isFinite(tolerance) ||
      tolerance < 0 || tolerance > 441) {
    throw new Error('Image pixels, dimensions or tolerance are invalid.');
  }
  if (pixelCount > MAX_BORDER_ERASE_PIXELS) {
    throw new Error('Auto edge erase supports images up to 4 megapixels. Use Magic erase or Brush for larger images.');
  }

  const output = new Uint8ClampedArray(data);
  if (width < 3 || height < 3) {
    return { data: output, status: 'no-background-found', removedPixels: 0, borderCoveragePercent: 0, backgroundColor: null };
  }
  const bins = new Map<number, { count: number; r: number; g: number; b: number }>();
  let opaqueBorderSamples = 0;
  const addSample = (x: number, y: number): void => {
    const offset = (y * width + x) * 4;
    if (data[offset + 3] === 0) return;
    opaqueBorderSamples += 1;
    const r = data[offset], g = data[offset + 1], b = data[offset + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    bin.count += 1;
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bins.set(key, bin);
  };

  const perimeter = width === 1 ? height : height === 1 ? width : 2 * width + 2 * height - 4;
  const stride = Math.max(1, Math.floor(perimeter / 2048));
  const samplePerimeterIndex = (index: number): void => {
    if (height === 1) {
      addSample(index, 0);
    } else if (width === 1) {
      addSample(0, index);
    } else if (index < width) {
      addSample(index, 0);
    } else if (index < width + height - 1) {
      addSample(width - 1, index - width + 1);
    } else if (index < 2 * width + height - 2) {
      addSample(width - 2 - (index - width - height + 1), height - 1);
    } else {
      addSample(0, height - 2 - (index - 2 * width - height + 2));
    }
  };
  for (let index = 0; index < perimeter; index += stride) samplePerimeterIndex(index);
  if ((perimeter - 1) % stride !== 0) samplePerimeterIndex(perimeter - 1);

  if (opaqueBorderSamples === 0) {
    return { data: output, status: 'no-background-found', removedPixels: 0, borderCoveragePercent: 0, backgroundColor: null };
  }

  let dominant: { count: number; r: number; g: number; b: number } | null = null;
  for (const bin of bins.values()) {
    if (!dominant || bin.count > dominant.count) dominant = bin;
  }
  if (!dominant) {
    return { data: output, status: 'no-background-found', removedPixels: 0, borderCoveragePercent: 0, backgroundColor: null };
  }
  const coverage = dominant.count / opaqueBorderSamples;
  const backgroundColor = {
    r: Math.round(dominant.r / dominant.count),
    g: Math.round(dominant.g / dominant.count),
    b: Math.round(dominant.b / dominant.count)
  };
  if (coverage < MIN_BORDER_COVERAGE) {
    return {
      data: output, status: 'no-background-found', removedPixels: 0,
      borderCoveragePercent: Math.round(coverage * 100), backgroundColor
    };
  }

  const toleranceSquared = tolerance * tolerance;
  const queue = new Uint32Array(pixelCount);
  let read = 0;
  let write = 0;
  let removedPixels = 0;
  let opaquePixels = 0;
  for (let offset = 3; offset < data.length; offset += 4) {
    if (data[offset] > 0) opaquePixels += 1;
  }

  const matchesBackground = (offset: number): boolean => {
    const dr = data[offset] - backgroundColor.r;
    const dg = data[offset + 1] - backgroundColor.g;
    const db = data[offset + 2] - backgroundColor.b;
    return dr * dr + dg * dg + db * db <= toleranceSquared;
  };
  const enqueue = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const index = y * width + x;
    const offset = index * 4;
    if (output[offset + 3] === 0 || !matchesBackground(offset)) return;
    output[offset + 3] = 0;
    queue[write++] = index;
    removedPixels += 1;
  };

  for (let x = 0; x < width; x += 1) {
    enqueue(x, 0);
    if (height > 1) enqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    enqueue(0, y);
    if (width > 1) enqueue(width - 1, y);
  }

  while (read < write) {
    const index = queue[read++];
    const x = index % width;
    const y = Math.floor(index / width);
    enqueue(x - 1, y);
    enqueue(x + 1, y);
    enqueue(x, y - 1);
    enqueue(x, y + 1);
  }

  if (removedPixels === 0) {
    return { data: output, status: 'no-background-found', removedPixels: 0, borderCoveragePercent: Math.round(coverage * 100), backgroundColor };
  }
  if (removedPixels === opaquePixels) {
    return {
      data: new Uint8ClampedArray(data), status: 'uniform-image', removedPixels: 0,
      borderCoveragePercent: Math.round(coverage * 100), backgroundColor
    };
  }
  return {
    data: output, status: 'removed', removedPixels,
    borderCoveragePercent: Math.round(coverage * 100), backgroundColor
  };
}
