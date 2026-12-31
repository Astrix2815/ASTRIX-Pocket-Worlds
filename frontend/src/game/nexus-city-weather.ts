/** Screen-space weather samples for Nexus City. Values are in viewport pixels. */
export interface NexusRainDrop { x: number; y: number; length: number; opacity: number }
export interface NexusMistBand { x: number; y: number; width: number; height: number; opacity: number }

function fraction(value: number): number {
  return value - Math.floor(value);
}

function sample(index: number, salt: number): number {
  return fraction(Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453);
}

function wrap(value: number, span: number): number {
  return ((value % span) + span) % span;
}

export function getNexusRainFrame(width: number, height: number, elapsedMs: number): NexusRainDrop[] {
  if (![width, height, elapsedMs].every(Number.isFinite) || width <= 0 || height <= 0) return [];
  const count = Math.min(90, Math.max(24, Math.round(width * height / 18000)));
  return Array.from({ length: count }, (_, i) => {
    const speed = 0.19 + sample(i, 2) * 0.17;
    const y = wrap(sample(i, 1) * (height + 20) + elapsedMs * speed, height + 20) - 10;
    const x = wrap(sample(i, 3) * (width + 20) - elapsedMs * speed * 0.27, width + 20) - 10;
    return { x, y, length: 7 + sample(i, 4) * 8, opacity: 0.25 + sample(i, 5) * 0.22 };
  });
}

export function getNexusMistFrame(width: number, height: number, elapsedMs: number): NexusMistBand[] {
  if (![width, height, elapsedMs].every(Number.isFinite) || width <= 0 || height <= 0) return [];
  return Array.from({ length: 7 }, (_, i) => {
    const bandWidth = width * (0.22 + sample(i, 6) * 0.25);
    return {
      x: wrap(sample(i, 7) * (width + bandWidth) + elapsedMs * (0.008 + sample(i, 8) * 0.008), width + bandWidth) - bandWidth,
      y: height * (0.14 + sample(i, 9) * 0.74),
      width: bandWidth,
      height: 9 + sample(i, 10) * 16,
      opacity: 0.055 + sample(i, 11) * 0.045
    };
  });
}
