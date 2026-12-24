import { describe, expect, it } from 'vitest';
import { isValidWorldDocument } from '../core/world';
import { createMultiverseLobbyWorld, MULTIVERSE_GATEWAYS, NEXUS_CITY_FIXTURES } from './multiverse-lobby';

describe('ASTRIX Nexus City', () => {
  it('creates a connected city map with canals, streets, plazas and a fountain', () => {
    const world = createMultiverseLobbyWorld();
    expect(isValidWorldDocument(world)).toBe(true);
    expect(world.width).toBe(64);
    expect(world.height).toBe(48);
    expect(world.name).toBe('ASTRIX Nexus City');
    expect(world.tiles[18]?.[24]).toBe('water');
    expect(world.tiles[21]?.[24]).toBe('sand');
    expect(world.tiles[5]?.[0]).toBe('water');
    expect(world.tiles[18]?.[0]).toBe('stone');
    expect(world.tiles[18]?.[63]).toBe('stone');
    expect(world.tiles[0]?.[24]).toBe('stone');
    expect(world.tiles[47]?.[24]).toBe('stone');
    expect(world.tiles[33]?.[56]).toBe('water');
  });

  it('keeps every multiverse gateway on a walkable tile and gives it a unique portal', () => {
    const world = createMultiverseLobbyWorld();
    const portals = world.decorations.filter((item) => item.type === 'portal');
    expect(portals).toHaveLength(MULTIVERSE_GATEWAYS.length);
    expect(new Set(portals.map((item) => item.id)).size).toBe(MULTIVERSE_GATEWAYS.length);
    expect(MULTIVERSE_GATEWAYS.map((gateway) => gateway.id)).toContain('voice');
    expect(MULTIVERSE_GATEWAYS.find((gateway) => gateway.id === 'voice')?.destinationReady).toBe(false);
    expect(MULTIVERSE_GATEWAYS.find((gateway) => gateway.id === 'storybook')?.destinationReady).toBe(true);
    for (const gateway of MULTIVERSE_GATEWAYS) {
      expect(world.tiles[gateway.y]?.[gateway.x]).not.toBe('water');
    }
  });

  it('builds several urban neighbourhoods with more than twenty residents', () => {
    const world = createMultiverseLobbyWorld();
    const residents = world.decorations.filter((item) => item.id.startsWith('city-resident-'));
    const buildings = world.decorations.filter((item) => item.id.startsWith('city-building-'));
    const trees = world.decorations.filter((item) => item.type === 'tree');
    expect(residents.length).toBeGreaterThanOrEqual(44);
    expect(buildings.length).toBeGreaterThanOrEqual(18);
    expect(trees.length).toBeGreaterThanOrEqual(14);
    expect(new Set(residents.map((item) => item.id)).size).toBe(residents.length);
    for (const resident of residents) {
      expect(world.tiles[resident.y]?.[resident.x]).not.toBe('water');
      expect(resident.type.startsWith('npc_')).toBe(true);
    }
  });

  it('provides layered city fixtures without mixing them into player world saves', () => {
    expect(NEXUS_CITY_FIXTURES.length).toBeGreaterThanOrEqual(30);
    expect(NEXUS_CITY_FIXTURES.some((item) => item.type === 'fountain')).toBe(true);
    expect(NEXUS_CITY_FIXTURES.some((item) => item.type === 'market-stall')).toBe(true);
    expect(NEXUS_CITY_FIXTURES.some((item) => item.type === 'bridge')).toBe(true);
    const keys = NEXUS_CITY_FIXTURES.map((item) => item.id);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('reserves four empty six-by-six home plots without removing the rest of the town', () => {
    const world = createMultiverseLobbyWorld();
    const plots = world.decorations.filter((item) => item.type === 'land-plot');
    expect(plots).toHaveLength(4);
    expect(plots.map(({ id, x, y }) => [id, x, y])).toEqual([
      ['lot-northwest', 5, 11],
      ['lot-northeast', 43, 11],
      ['lot-southwest', 17, 31],
      ['lot-southeast', 31, 31]
    ]);
    expect(plots.filter((plot) => plot.y < 18)).toHaveLength(2);
    expect(plots.filter((plot) => plot.y >= 18)).toHaveLength(2);
    expect(world.decorations.filter((item) => item.id.startsWith('city-building-'))).toHaveLength(18);
    for (const plot of plots) {
      const left = plot.x - 3;
      const right = plot.x + 2;
      const top = plot.y - 3;
      const bottom = plot.y + 2;
      for (let y = top; y <= bottom; y += 1) {
        for (let x = left; x <= right; x += 1) {
          expect(world.tiles[y]?.[x], `plot ${plot.id} cell ${x},${y}`).toBe('grass');
        }
      }
      const intrudingDecorations = world.decorations.filter((item) =>
        item.id !== plot.id && item.type !== 'land-plot' &&
        item.x >= left && item.x <= right && item.y >= top && item.y <= bottom
      );
      const intrudingFixtures = NEXUS_CITY_FIXTURES.filter((item) =>
        item.x >= left && item.x <= right && item.y >= top && item.y <= bottom
      );
      expect(intrudingDecorations.map((item) => item.id)).toEqual([]);
      expect(intrudingFixtures.map((item) => item.id)).toEqual([]);
    }
  });

});
