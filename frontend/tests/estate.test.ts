import { describe, expect, it } from "vitest";
import { createDefaultInventory } from "../src/game/inventory";
import {
  ESTATE_PLOTS, buyEstateMaterial, buyEstatePlot, buildEstateHouse,
  createDefaultEstateState, parseEstateState, serializeEstateState
} from "../src/game/estate";

describe("player-owned estate progression", () => {
  it("starts with empty land ownership and a bounded starter purse", () => {
    const state = createDefaultEstateState();
    expect(state.ownedPlots).toEqual([]);
    expect(state.buildings).toEqual([]);
    expect(state.coins).toBeGreaterThan(0);
    expect(parseEstateState(serializeEstateState(state))).toEqual(state);
  });

  it("requires a successful land purchase before construction", () => {
    const state = createDefaultEstateState();
    const inventory = createDefaultInventory();
    const failed = buildEstateHouse(state, inventory, ESTATE_PLOTS[0].id, "cottage");
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.code).toBe("LAND_NOT_OWNED");

    const bought = buyEstatePlot(state, inventory, ESTATE_PLOTS[0].id);
    expect(bought.ok).toBe(true);
    if (bought.ok) expect(bought.state.ownedPlots).toContain(ESTATE_PLOTS[0].id);
  });

  it("charges coins and places bought material in the existing inventory", () => {
    const state = createDefaultEstateState();
    const inventory = createDefaultInventory();
    const result = buyEstateMaterial(state, inventory, "wood", 2);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.coins).toBe(state.coins - 16);
      expect(result.inventory.items.wood).toBe(20);
    }
  });

  it("builds only after owning land and collecting every required material", () => {
    const state = createDefaultEstateState();
    const inventory = createDefaultInventory();
    const bought = buyEstatePlot(state, inventory, ESTATE_PLOTS[0].id);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;

    let nextState = bought.state;
    let nextInventory = bought.inventory;
    for (const [material, packs] of [["wood", 4], ["leaf", 1], ["thread", 1], ["glass_bead", 1]] as const) {
      const order = buyEstateMaterial(nextState, nextInventory, material, packs);
      expect(order.ok).toBe(true);
      if (!order.ok) return;
      nextState = order.state;
      nextInventory = order.inventory;
    }
    const built = buildEstateHouse(nextState, nextInventory, ESTATE_PLOTS[0].id, "observatory");
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.state.buildings[0]?.style).toBe("observatory");
      expect(built.inventory.items.wood).toBeUndefined();
    }
  });

  it("refuses duplicate plots, over-sized orders and overspending", () => {
    const state = createDefaultEstateState();
    const inventory = createDefaultInventory();
    const bought = buyEstatePlot(state, inventory, ESTATE_PLOTS[0].id);
    expect(bought.ok).toBe(true);
    if (bought.ok) {
      expect(buyEstatePlot(bought.state, inventory, ESTATE_PLOTS[0].id).ok).toBe(false);
      expect(buyEstateMaterial(bought.state, inventory, "wood", 21).ok).toBe(false);
      expect(buyEstateMaterial({ ...bought.state, coins: 0 }, inventory, "wood").ok).toBe(false);
    }
  });
});
