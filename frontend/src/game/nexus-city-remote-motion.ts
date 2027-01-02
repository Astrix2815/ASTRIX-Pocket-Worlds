import type { AvatarPosition } from '../core/world-avatar';

/** Discontinuous presence updates should not animate through intervening buildings. */
export function shouldSnapNexusRemoteMotion(previous: AvatarPosition, next: AvatarPosition): boolean {
  return Math.abs(previous.x-next.x)+Math.abs(previous.y-next.y)>2;
}
