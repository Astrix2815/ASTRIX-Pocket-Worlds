import { describe, expect, it } from 'vitest';
import { isValidWorldDocument } from '../core/world';
import { findAvatarSpawn, hasAvatarExit } from '../core/world-avatar';
import { NEXUS_WORLD_PACKS } from './nexus-world-content';
import {
  createNexusRealmWorld,
  getNexusRealmIdForWorldDocument,
  isNexusRealmId,
  NEXUS_REALM_RETURN_PORTAL_ID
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
      expect(hasAvatarExit(world, { x: 24, y: 31 })).toBe(true);
      expect(world.decorations.filter((item) => item.type === 'house').length).toBeGreaterThanOrEqual(2);
      expect(world.decorations.filter((item) => item.type.startsWith('npc_')).length).toBe(4);
    }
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
