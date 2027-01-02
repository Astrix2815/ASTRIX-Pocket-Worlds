import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import { createWorld } from '../core/world';
import { createMultiverseLobbyWorld } from './multiverse-lobby';
import { getNpcCharacterId, getNpcStepTowardTarget } from './npc-routines';
import { getNpcCharacterArtSources, NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS, NPC_CHARACTER_ART_MAPPING_REVIEW_IDS, NPC_CHARACTER_ART_RETIRED_LEGACY_IDS } from './npc-character-art';
import { getWorldCharacter, getWorldCharacterDialogue, WORLD_CHARACTERS } from './world-characters';
import { getNexusCityResidentPositions, getNexusNpcRoutine, NEXUS_CITY_DISTRICTS, NEXUS_CITY_RESIDENT_IDS } from './nexus-city-life';

describe('Nexus City resident integration', () => {
  it('maps each of the 80 world instances to its stable character, dialogue and artwork status', () => {
    const world = createMultiverseLobbyWorld();
    const residents = world.decorations.filter((item) => item.id.startsWith('city-resident-'));
    expect(residents).toHaveLength(80);
    expect(new Set(residents.map(getNpcCharacterId))).toEqual(new Set(NEXUS_CITY_RESIDENT_IDS));
    expect(new Set(WORLD_CHARACTERS.map((character) => character.id))).toEqual(new Set(NEXUS_CITY_RESIDENT_IDS));
    expect(getNpcCharacterId({ id: 'legacy-npc-instance', type: 'npc' })).toBe('npc_mira');
    expect(getNpcCharacterId({ id: 'legacy-tree-instance', type: 'tree' })).toBeNull();
    const manifest = JSON.parse(readFileSync(new URL('../../../images/npc-character-sheets/production-source-manifest.json', import.meta.url), 'utf8')) as { confirmedMappings: Array<{ id: string; sourceFile: string }>; supplementalMagnificMappings: Array<{ id: string; sourceFile: string }>; nativeFallbackIds:string[] };
    expect(manifest.confirmedMappings).toHaveLength(64);
    expect(manifest.supplementalMagnificMappings).toHaveLength(0);
    expect(manifest.nativeFallbackIds).toEqual(NPC_CHARACTER_ART_RETIRED_LEGACY_IDS);
    const pending = new Set([...NPC_CHARACTER_ART_FRAME_COMPLETENESS_PENDING_IDS, ...NPC_CHARACTER_ART_MAPPING_REVIEW_IDS, ...NPC_CHARACTER_ART_RETIRED_LEGACY_IDS]);
    for (const resident of residents) {
      const id = getNpcCharacterId(resident)!;
      expect(resident.id).toBe('city-resident-' + id);
      expect(getWorldCharacter(id).id).toBe(id);
      expect(getWorldCharacterDialogue(id).length, id).toBeGreaterThan(0);
      const sources = getNpcCharacterArtSources([id]);
      if (pending.has(id)) expect(sources, id).toHaveLength(0);
      else {
        expect(sources, id).toHaveLength(1);
        expect(sources[0]?.prebuiltRig, id).toBe(true);
        const source = [...manifest.confirmedMappings, ...manifest.supplementalMagnificMappings].find((entry) => entry.id === id);
        expect(source, id).toBeDefined();
        expect(['', 'npc-character-sheets/'].some((prefix) => existsSync(fileURLToPath(new URL('../../../images/' + prefix + source!.sourceFile, import.meta.url)))), id).toBe(true);
      }
    }
  });

  it('walks every resident to each schedule station and home without crossing occupied cells', () => {
    const world = createMultiverseLobbyWorld();
    const homes = getNexusCityResidentPositions();
    const workDate = new Date(Date.UTC(2026, 2, 2, 3));
    for (const home of homes) {
      const actor = world.decorations.find((item) => item.id === 'city-resident-' + home.id)!;
      const district = NEXUS_CITY_DISTRICTS.find((item) => item.id === home.district)!;
      const index = district.residentIds.indexOf(home.id);
      const routine = getNexusNpcRoutine(home.id, workDate)!;
      expect(routine.district, home.id).toBe(home.district);
      // Ignore only this actor's starting tile; every other resident and fixture remains solid.
      const navigationWorld = { ...world, decorations: world.decorations.filter((item) => item.id !== actor.id) };
      const grid = createAvatarWalkabilityGrid(navigationWorld);
      const moving = { ...actor };
      const targets = [district.workPoints[index]!, district.socialPoints[index]!, district.outingPoints[index]!, home];
      for (const target of targets) {
        let previous: { x: number; y: number } | undefined;
        let steps = 0;
        while (Math.abs(moving.x - target.x) + Math.abs(moving.y - target.y) > 1 && steps < 400) {
          const next = getNpcStepTowardTarget(navigationWorld, moving, target, { x: -1, y: -1 }, steps, previous, grid);
          expect(Math.abs(next.x - moving.x) + Math.abs(next.y - moving.y), home.id + ' stalled from ' + moving.x + ',' + moving.y + ' toward ' + target.x + ',' + target.y).toBe(1);
          expect(isAvatarCellWalkableInGrid(grid, next), home.id).toBe(true);
          previous = { x: moving.x, y: moving.y };
          moving.x = next.x; moving.y = next.y; steps += 1;
        }
        expect(Math.abs(moving.x - target.x) + Math.abs(moving.y - target.y), home.id + ' failed to reach station').toBeLessThanOrEqual(1);
      }
    }
  }, 120_000);

  it('finds long detours beyond the former 4,096-cell search limit', () => {
    const world = createWorld({ id: 'long-route', width: 110, height: 110 });
    for (const row of world.tiles) row.fill('water');
    for (let row = 0; row < 50; row += 1) {
      const y = row * 2 + 1;
      for (let x = 1; x <= 108; x += 1) world.tiles[y]![x] = 'grass';
      if (row < 49) world.tiles[y + 1]![row % 2 === 0 ? 108 : 1] = 'grass';
    }
    const actor = { id: 'resident', type: 'npc_mira' as const, x: 1, y: 1, rotation: 0 as const, scale: 1 };
    const grid = createAvatarWalkabilityGrid(world);
    expect(getNpcStepTowardTarget(world, actor, { x: 1, y: 99 }, { x: -1, y: -1 }, 0, undefined, grid))
      .toEqual({ x: 2, y: 1 });
  });
});
