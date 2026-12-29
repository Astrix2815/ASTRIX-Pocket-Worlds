import { describe, expect, it } from 'vitest';
import { isValidWorldDocument } from '../core/world';
import { getNexusBuildingFootprint } from './nexus-building-art';
import { getNexusCityBuildingTextureKey } from './nexus-building-sprites';
import { findAvatarSpawn, hasAvatarExit } from '../core/world-avatar';
import { NEXUS_WORLD_PACKS, getNexusDailyActivitySet, getNexusWorldClockView } from './nexus-world-content';
import { createDefaultWorldClock } from '../core/world-clock';
import { createDefaultPlayerProfile, getSavedPlayerPosition, withPlayerPosition } from '../core/player-profile';
import {
  createNexusRealmWorld,
  getNexusRealmIdForWorldDocument,
  isNexusRealmId,
  NEXUS_REALM_RETURN_PORTAL_ID,
  NEXUS_REALM_BUILDING_SPRITES
} from './nexus-realm-worlds';

const REALM_IDS = NEXUS_WORLD_PACKS
  .map((pack) => pack.id)
  .filter((id): id is Exclude<typeof id, 'nexus-city'> => id !== 'nexus-city');

describe('Nexus internal realm worlds', () => {
  it('creates six valid, playable world documents with a reachable return gate', () => {
    expect(REALM_IDS).toHaveLength(6);
    for (const realmId of REALM_IDS) {
      const world = createNexusRealmWorld(realmId);
      expect(isValidWorldDocument(world)).toBe(true);
      expect(world.id).toBe('astrix-nexus-realm-' + realmId);
      expect(world.width).toBeGreaterThan(30);
      expect(world.height).toBeGreaterThan(24);
      expect(world.decorations.some((item) =>
        item.id === NEXUS_REALM_RETURN_PORTAL_ID && item.type === 'portal'
      )).toBe(true);
      expect(hasAvatarExit(world, findAvatarSpawn(world))).toBe(true);
      // The portal itself is a solid decoration; the adjacent approach tile must be walkable.
      expect(hasAvatarExit(world, { x: 24, y: 30 })).toBe(true);
      expect(world.decorations.filter((item) => item.type === 'house').length).toBeGreaterThanOrEqual(2);
      expect(world.decorations.filter((item) => item.type.startsWith('npc_')).length).toBe(4);
    }
  });

  it('assigns approved Nexus City sprite IDs and valid, non-overlapping footprints to every realm building', () => {
    for (const realmId of REALM_IDS) {
      const world = createNexusRealmWorld(realmId);
      const buildings = world.decorations.filter((item) => item.type === 'house');
      const assignedIds = NEXUS_REALM_BUILDING_SPRITES[realmId];
      expect(buildings.map((item) => item.id)).toEqual(assignedIds);
      expect(assignedIds.length).toBeGreaterThanOrEqual(2);
      const occupied: Array<{ x: number; y: number; width: number; height: number }> = [];
      for (const id of assignedIds) {
        const building = buildings.find((item) => item.id === id)!;
        const footprint = getNexusBuildingFootprint(id);
        expect(getNexusCityBuildingTextureKey(id)).toBe('nexus-city-sprite-' + id);
        expect(footprint).toBeDefined();
        const [width, height] = footprint!;
        expect(building.x).toBeGreaterThanOrEqual(1);
        expect(building.y).toBeGreaterThanOrEqual(1);
        expect(building.x + width).toBeLessThanOrEqual(world.width - 1);
        expect(building.y + height).toBeLessThanOrEqual(world.height - 1);
        expect(occupied.some((item) => building.x < item.x + item.width &&
          building.x + width > item.x && building.y < item.y + item.height &&
          building.y + height > item.y)).toBe(false);
        occupied.push({ x: building.x, y: building.y, width, height });
      }
    }
  });

  it('projects each realm clock and daily activity selection from the shared WorldClock', () => {
    const clock = createDefaultWorldClock(new Date('2026-06-15T12:00:00.000Z'));
    const localHours = new Set<number>();
    for (const realmId of REALM_IDS) {
      const daily = getNexusDailyActivitySet(clock, 3, realmId);
      const pack = NEXUS_WORLD_PACKS.find((entry) => entry.id === realmId)!;
      expect(daily.length).toBeLessThanOrEqual(3);
      expect(daily.every((activity) => pack.activityIds.includes(activity.id))).toBe(true);
      localHours.add(getNexusWorldClockView(clock, realmId).hour);
    }
    expect(NEXUS_WORLD_PACKS.filter((pack) => pack.id !== 'nexus-city')).toHaveLength(6);
    expect(localHours.size).toBeGreaterThan(1);
  });

  it('stores separate player positions for each stable realm world ID', () => {
    const garden = createNexusRealmWorld('astral-garden');
    const archive = createNexusRealmWorld('celestial-archive');
    const gardenSpawn = findAvatarSpawn(garden);
    const archiveSpawn = findAvatarSpawn(archive);
    const profile = withPlayerPosition(
      withPlayerPosition(createDefaultPlayerProfile(), garden.id, gardenSpawn),
      archive.id,
      { x: archiveSpawn.x + 1, y: archiveSpawn.y }
    );
    expect(getSavedPlayerPosition(profile, garden)).toEqual(gardenSpawn);
    expect(getSavedPlayerPosition(profile, archive)).toEqual({ x: archiveSpawn.x + 1, y: archiveSpawn.y });
  });

  it('uses stable, reversible world document IDs for per-world player positions', () => {
    for (const realmId of REALM_IDS) {
      const first = createNexusRealmWorld(realmId);
      const second = createNexusRealmWorld(realmId);
      expect(first.id).toBe(second.id);
      expect(getNexusRealmIdForWorldDocument(first.id)).toBe(realmId);
      expect(isNexusRealmId(realmId)).toBe(true);
    }
    expect(getNexusRealmIdForWorldDocument('astrix-multiverse-lobby')).toBeNull();
    expect(getNexusRealmIdForWorldDocument('astrix-nexus-realm-not-real')).toBeNull();
    expect(isNexusRealmId('nexus-city')).toBe(false);
  });
});
