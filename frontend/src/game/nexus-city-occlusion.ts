export interface NexusRenderBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Fade foreground scenery only while it overlaps the local player's silhouette. */
export function getNexusOcclusionAlpha(
  scenery: NexusRenderBounds,
  sceneryDepth: number,
  player: { x: number; y: number },
  playerDepth: number
): number {
  if (sceneryDepth <= playerDepth) return 1;
  const overlaps = scenery.left < player.x + 18 && scenery.right > player.x - 18 &&
    scenery.top < player.y - 8 && scenery.bottom > player.y - 72;
  return overlaps ? 0.18 : 1;
}
