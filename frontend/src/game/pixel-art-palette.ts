import paletteData from './pixel-art-palette.json' with { type: 'json' };

export const ASTRIX_PIXEL_PALETTE: readonly number[] = Object.freeze(
  paletteData.colors.map((value) => Number.parseInt(value.slice(1), 16))
);

const QUANTIZED_COLOR_CACHE = new Map<number, number>();

export function quantizePixelColor(color: number): number {
  const cached = QUANTIZED_COLOR_CACHE.get(color);
  if (cached !== undefined) return cached;
  const red = (color >>> 16) & 0xff;
  const green = (color >>> 8) & 0xff;
  const blue = color & 0xff;
  let best = ASTRIX_PIXEL_PALETTE[0] ?? 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of ASTRIX_PIXEL_PALETTE) {
    const dr = red - ((candidate >>> 16) & 0xff);
    const dg = green - ((candidate >>> 8) & 0xff);
    const db = blue - (candidate & 0xff);
    const distance = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    if (distance < bestDistance) { bestDistance = distance; best = candidate; }
  }
  QUANTIZED_COLOR_CACHE.set(color, best);
  return best;
}
