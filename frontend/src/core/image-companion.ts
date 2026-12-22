export interface CharacterPixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface CharacterImageBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CharacterBackgroundHint = 'transparent' | 'likely-uniform-edge' | 'mixed-edge';

export interface CharacterImageAnalysis {
  sourceWidth: number;
  sourceHeight: number;
  transparentPercent: number;
  visibleBounds: CharacterImageBounds | null;
  edgeUniformityPercent: number;
  backgroundHint: CharacterBackgroundHint;
}

/**
 * Deterministic, offline image inspection. It never edits pixels or claims to
 * identify a character; edge uniformity is only a heuristic for the next step.
 */
export function analyzeCharacterPixels(
  pixels: CharacterPixelBuffer,
  sourceWidth = pixels.width,
  sourceHeight = pixels.height
): CharacterImageAnalysis {
  const { width, height, data } = pixels;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      !Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1 ||
      data.length !== width * height * 4) {
    throw new Error('Image pixels or dimensions are invalid.');
  }

  let transparentPixels = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha < 250) transparentPixels += 1;
      if (alpha > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const edge: Array<[number, number, number]> = [];
  const stride = Math.max(1, Math.floor((2 * width + 2 * height) / 1024));
  const addEdge = (x: number, y: number): void => {
    const offset = (y * width + x) * 4;
    if (data[offset + 3] >= 250) edge.push([data[offset], data[offset + 1], data[offset + 2]]);
  };
  for (let x = 0; x < width; x += stride) {
    addEdge(x, 0);
    if (height > 1) addEdge(x, height - 1);
  }
  for (let y = stride; y < height - 1; y += stride) {
    addEdge(0, y);
    if (width > 1) addEdge(width - 1, y);
  }

  let edgeUniformity = 0;
  if (edge.length > 0) {
    const mean = edge.reduce((sum, color) => [
      sum[0] + color[0], sum[1] + color[1], sum[2] + color[2]
    ], [0, 0, 0]).map((channel) => channel / edge.length);
    const nearMean = edge.filter((color) => {
      const dr = color[0] - mean[0];
      const dg = color[1] - mean[1];
      const db = color[2] - mean[2];
      return dr * dr + dg * dg + db * db <= 42 * 42;
    }).length;
    edgeUniformity = nearMean / edge.length;
  }

  const transparentPercent = transparentPixels / (width * height) * 100;
  const scaleX = sourceWidth / width;
  const scaleY = sourceHeight / height;
  const visibleBounds = maxX < minX || maxY < minY ? null : {
    x: Math.max(0, Math.floor(minX * scaleX)),
    y: Math.max(0, Math.floor(minY * scaleY)),
    width: Math.min(sourceWidth, Math.ceil((maxX + 1) * scaleX)) - Math.max(0, Math.floor(minX * scaleX)),
    height: Math.min(sourceHeight, Math.ceil((maxY + 1) * scaleY)) - Math.max(0, Math.floor(minY * scaleY))
  };

  return {
    sourceWidth,
    sourceHeight,
    transparentPercent: Math.round(transparentPercent * 10) / 10,
    visibleBounds,
    edgeUniformityPercent: Math.round(edgeUniformity * 100),
    backgroundHint: transparentPercent >= 1
      ? 'transparent'
      : edge.length > 0 && edgeUniformity >= 0.78
        ? 'likely-uniform-edge'
        : 'mixed-edge'
  };
}
