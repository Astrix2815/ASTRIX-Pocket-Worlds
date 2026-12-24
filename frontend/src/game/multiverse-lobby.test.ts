import { describe, expect, it } from 'vitest';
import { createMultiverseLobbyWorld, NEXUS_CITY_SIZE, MULTIVERSE_GATEWAYS } from './multiverse-lobby';
import { NEXUS_CITY_RESIDENT_IDS } from './nexus-city-life';

describe('Nexus City world template', () => {
  it('builds a 120×120 schema-v1 city and keeps all nine gateway IDs', () => {
    const world = createMultiverseLobbyWorld();
    expect(world.id).toBe('astrix-multiverse-lobby');
    expect(world.width).toBe(NEXUS_CITY_SIZE.width);
    expect(world.height).toBe(NEXUS_CITY_SIZE.height);
    expect(world.schemaVersion).toBe(1);
    expect(MULTIVERSE_GATEWAYS).toHaveLength(9);
    expect(world.decorations.filter((item) => item.type === 'portal')).toHaveLength(9);
  });

  it('places all 80 unique residents in the generated city with stable identifiers', () => {
    const world = createMultiverseLobbyWorld();
    const residents = world.decorations.filter((item) => item.id.startsWith('city-resident-'));
    expect(residents).toHaveLength(80);
    expect(new Set(residents.map((item) => item.type)).size).toBe(80);
    expect(new Set(residents.map((item) => item.type))).toEqual(new Set(NEXUS_CITY_RESIDENT_IDS));
    expect(new Set(residents.map((item) => item.id)).size).toBe(80);
  });

  it('keeps existing home plot ids and does not put residents on water', () => {
    const world = createMultiverseLobbyWorld();
    const plots = world.decorations.filter((item) => item.type === 'land-plot');
    expect(plots.map((item) => item.id).sort()).toEqual(['lot-northeast','lot-northwest','lot-southeast','lot-southwest']);
    for (const resident of world.decorations.filter((item) => item.id.startsWith('city-resident-'))) {
      expect(world.tiles[resident.y]?.[resident.x]).not.toBe('water');
    }
  });
});
