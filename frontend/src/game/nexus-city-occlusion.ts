import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

export interface NexusRenderBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface NexusOcclusionActorBounds {
  x: number;
  y: number;
  halfWidth?: number;
  height?: number;
}

/**
 * Fade only foreground scenery whose rendered bounds overlap the actor's
 * visible silhouette. The player is anchored at the feet; use the same
 * 110px shared actor height as the city renderer rather than a short,
 * hard-coded torso rectangle. Keep enough scenery visible to preserve
 * depth cues while making the resident readable underneath a canopy.
 */
export function getNexusOcclusionAlpha(
  scenery: NexusRenderBounds,
  sceneryDepth: number,
  player: NexusOcclusionActorBounds,
  playerDepth: number
): number {
  if (![scenery.left, scenery.top, scenery.right, scenery.bottom, sceneryDepth,
    player.x, player.y, playerDepth].every(Number.isFinite)) return 1;
  if (scenery.right <= scenery.left || scenery.bottom <= scenery.top ||
      sceneryDepth <= playerDepth) return 1;

  const halfWidth = Number.isFinite(player.halfWidth)
    ? Math.max(8, Math.min(40, player.halfWidth!))
    : NEXUS_CITY_VISUAL_SCALE.actorShadowWidthPx / 2;
  const height = Number.isFinite(player.height)
    ? Math.max(32, Math.min(160, player.height!))
    : NEXUS_CITY_VISUAL_SCALE.actorHeightPx;
  const actor = {
    left: player.x - halfWidth,
    right: player.x + halfWidth,
    top: player.y - height,
    bottom: player.y + 4
  };
  const overlaps = scenery.left < actor.right && scenery.right > actor.left &&
    scenery.top < actor.bottom && scenery.bottom > actor.top;
  return overlaps ? 0.36 : 1;
}
