export interface FillPixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface ConnectedFillResult {
  data: Uint8ClampedArray;
  removedPixels: number;
}

export const MAX_CONNECTED_FILL_PIXELS = 4_194_304;

/**
 * Removes only the 4-connected region whose RGB color is within tolerance of
 * the clicked pixel. The source buffer is never mutated. This is a simple
 * color-key tool, not semantic subject segmentation.
 */
export function removeConnectedBackground(
  pixels: FillPixelBuffer,
  seedX: number,
  seedY: number,
  tolerance = 32
): ConnectedFillResult {
  const { width, height, data } = pixels;
  const pixelCount = width * height;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || !Number.isSafeInteger(pixelCount) ||
      data.length !== pixelCount * 4 ||
      !Number.isInteger(seedX) || !Number.isInteger(seedY) ||
      seedX < 0 || seedY < 0 || seedX >= width || seedY >= height ||
      !Number.isFinite(tolerance) || tolerance < 0 || tolerance > 441) {
    throw new Error('Image pixels, seed point or tolerance are invalid.');
  }
  if (pixelCount > MAX_CONNECTED_FILL_PIXELS) {
    throw new Error('Magic erase supports images up to 4 megapixels. Use the brush for larger images.');
  }

  const output = new Uint8ClampedArray(data);
  const seedOffset = (seedY * width + seedX) * 4;
  if (output[seedOffset + 3] === 0) return { data: output, removedPixels: 0 };

  const seedR = output[seedOffset];
  const seedG = output[seedOffset + 1];
  const seedB = output[seedOffset + 2];
  const toleranceSquared = tolerance * tolerance;
  const queue = new Uint32Array(pixelCount);
  let read = 0;
  let write = 0;
  let removedPixels = 0;

  const enqueueIfMatch = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const offset = (y * width + x) * 4;
    if (output[offset + 3] === 0) return;
    const dr = output[offset] - seedR;
    const dg = output[offset + 1] - seedG;
    const db = output[offset + 2] - seedB;
    if (dr * dr + dg * dg + db * db > toleranceSquared) return;
    output[offset + 3] = 0;
    queue[write] = y * width + x;
    write += 1;
    removedPixels += 1;
  };

  enqueueIfMatch(seedX, seedY);
  while (read < write) {
    const index = queue[read];
    read += 1;
    const x = index % width;
    const y = Math.floor(index / width);
    enqueueIfMatch(x - 1, y);
    enqueueIfMatch(x + 1, y);
    enqueueIfMatch(x, y - 1);
    enqueueIfMatch(x, y + 1);
  }

  return { data: output, removedPixels };
}
