import type { AvatarDirection, AvatarPosition } from './world-avatar';

/**
 * A quick key press can start and end between two simulation steps, so held
 * movement never sees it. Remember where each press began; a release that has
 * not changed the player's tile along that axis is a tap worth one grid step.
 */
export class KeyboardTapTracker {
  private presses = new Map<AvatarDirection, AvatarPosition>();

  press(direction: AvatarDirection, position: AvatarPosition): void {
    if (!this.presses.has(direction)) this.presses.set(direction, { ...position });
  }

  /** True when the caller should apply one step for this released direction. */
  release(direction: AvatarDirection, position: AvatarPosition): boolean {
    const start = this.presses.get(direction);
    if (!start) return false;
    this.presses.delete(direction);
    const axis = direction === 'left' || direction === 'right' ? 'x' : 'y';
    return start[axis] === position[axis];
  }

  clear(): void {
    this.presses.clear();
  }
}
