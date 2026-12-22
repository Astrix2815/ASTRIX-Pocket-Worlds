export interface CenteredWorldBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Builds camera bounds that keep a world centered even when the viewport is
 * larger than the world. Phaser clamps cameras to their bounds; without this
 * padding, a small world becomes top/left aligned and the canvas center no
 * longer points at the world center.
 */
export function getCenteredWorldBounds(
  worldWidth: number,
  worldHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  zoom = 1
): CenteredWorldBounds {
  const values = [worldWidth, worldHeight, viewportWidth, viewportHeight, zoom];
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError('World size, viewport size and camera zoom must be positive finite numbers.');
  }

  const visibleWidth = viewportWidth / zoom;
  const visibleHeight = viewportHeight / zoom;
  const paddingX = Math.max(0, (visibleWidth - worldWidth) / 2);
  const paddingY = Math.max(0, (visibleHeight - worldHeight) / 2);

  return {
    x: paddingX === 0 ? 0 : -paddingX,
    y: paddingY === 0 ? 0 : -paddingY,
    width: worldWidth + paddingX * 2,
    height: worldHeight + paddingY * 2
  };
}
