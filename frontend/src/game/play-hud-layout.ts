import { INVENTORY_ITEMS } from './inventory';

export interface PlayHudInventoryPlacement {
  x: number;
  y: number;
  slot: number;
}

/**
 * Keep the six inventory markers away from the mobile D-pad. Desktop retains
 * the mirrored corner groups; phones stack both groups on the left in two rows.
 */
export function getPlayHudInventoryLayout(width: number, height: number): PlayHudInventoryPlacement[] {
  const mobile = width <= 620;
  const slot = mobile ? 28 : 34;
  const gap = mobile ? 3 : 4;
  const bottom = height - 12 - slot;
  const leftStart = 12;
  const rightStart = Math.max(12, width - 12 - (slot * 3 + gap * 2));

  const perGroup = Math.ceil(INVENTORY_ITEMS.length / 2);
  return INVENTORY_ITEMS.map((_, index) => {
    const group = Math.floor(index / perGroup);
    const groupIndex = index % perGroup;
    const column = groupIndex % 3;
    const row = mobile ? Math.floor(index / 3) : Math.floor(groupIndex / 3);
    const x = mobile
      ? leftStart + column * (slot + gap)
      : (group === 0 ? leftStart : rightStart) + column * (slot + gap);
    return { x, y: bottom - row * (slot + gap), slot };
  });
}
