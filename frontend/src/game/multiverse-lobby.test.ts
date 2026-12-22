import { describe, expect, it } from 'vitest';
import { isValidWorldDocument } from '../core/world';
import { createMultiverseLobbyWorld, MULTIVERSE_GATEWAYS } from './multiverse-lobby';

describe('multiverse central lobby prototype', () => {
  it('creates a large valid atrium with a connected promenade', () => {
    const world = createMultiverseLobbyWorld();
    expect(isValidWorldDocument(world)).toBe(true);
    expect(world.width).toBe(48);
    expect(world.height).toBe(36);
    expect(world.tiles[18]?.[24]).toBe('water');
    expect(world.tiles[17]?.[24]).toBe('grass');
  });

  it('creates one distinct portal decoration for every named gateway', () => {
    const world = createMultiverseLobbyWorld();
    const portals = world.decorations.filter((item) => item.type === 'portal');
    expect(portals).toHaveLength(MULTIVERSE_GATEWAYS.length);
    expect(new Set(portals.map((item) => item.id)).size).toBe(MULTIVERSE_GATEWAYS.length);
    expect(MULTIVERSE_GATEWAYS.map((gateway) => gateway.id)).toContain('voice');
    expect(MULTIVERSE_GATEWAYS.find((gateway) => gateway.id === 'voice')?.destinationReady).toBe(false);
    expect(MULTIVERSE_GATEWAYS.find((gateway) => gateway.id === 'storybook')?.destinationReady).toBe(true);
  });

  it('places a small resident cast around the hub without blocking a gateway', () => {
    const world = createMultiverseLobbyWorld();
    const residents = world.decorations.filter((item) => item.id.startsWith('lobby-resident-'));
    const portalCells = new Set(world.decorations.filter((item) => item.type === 'portal').map((item) => item.x + ',' + item.y));
    expect(residents.length).toBeGreaterThanOrEqual(10);
    for (const resident of residents) {
      expect(portalCells.has(resident.x + ',' + resident.y)).toBe(false);
    }
  });
});
