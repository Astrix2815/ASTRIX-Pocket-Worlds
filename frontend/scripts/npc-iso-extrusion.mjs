/**
 * Adds a small, pixel-aligned lower-right side plane behind a front-facing
 * character frame. The original face pixels stay untouched and the foot line
 * is clamped so the projected actor keeps its shared ground anchor.
 */
export const NEXUS_ISO_ACTOR_FRAME_INDICES = Object.freeze([
  0,1,2,3,4,5,14,15,16,17,18,19,20,21
]);

export function extrudeIsoActorFrame(frame, width = 128, height = 128, footPivotY = 116) {
  if (!(frame instanceof Uint8Array) || frame.length !== width * height * 4) {
    throw new TypeError('Expected one RGBA actor frame.');
  }
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      !Number.isInteger(footPivotY) || footPivotY < 0 || footPivotY >= height) {
    throw new RangeError('Invalid actor frame dimensions or foot pivot.');
  }

  const output = new Uint8Array(frame.length);
  const offsets = [
    { x: 4, y: 4, shade: 0.38 },
    { x: 2, y: 2, shade: 0.56 }
  ];
  const lastFootRow = footPivotY - 1;

  // Paint the far bevel first and the nearer bevel second. Only exposed side
  // pixels are retained; the original character is composited over both.
  for (const layer of offsets) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const source = (y * width + x) * 4;
        const alpha = frame[source + 3] ?? 0;
        if (alpha <= 12) continue;
        const targetX = x + layer.x;
        const targetY = y + layer.y;
        if (targetX >= width || targetY > lastFootRow || targetY >= height) continue;
        const target = (targetY * width + targetX) * 4;
        if ((frame[target + 3] ?? 0) > 12) continue;
        if ((output[target + 3] ?? 0) >= alpha) continue;
        output[target] = Math.round((frame[source] ?? 0) * layer.shade);
        output[target + 1] = Math.round((frame[source + 1] ?? 0) * layer.shade);
        output[target + 2] = Math.round((frame[source + 2] ?? 0) * layer.shade);
        output[target + 3] = alpha;
      }
    }
  }

  // The original front plane always wins. This preserves source identity,
  // details, transparent cut-outs and every animation frame pixel.
  for (let offset = 0; offset < frame.length; offset += 4) {
    if ((frame[offset + 3] ?? 0) <= 12) continue;
    output[offset] = frame[offset] ?? 0;
    output[offset + 1] = frame[offset + 1] ?? 0;
    output[offset + 2] = frame[offset + 2] ?? 0;
    output[offset + 3] = frame[offset + 3] ?? 0;
  }
  return output;
}
