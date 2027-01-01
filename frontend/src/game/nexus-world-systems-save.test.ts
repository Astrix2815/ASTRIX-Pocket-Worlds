import { describe, expect, it } from 'vitest';
import {
  createDefaultNexusWorldSystemsSave,
  isValidNexusWorldSystemsSave,
  parseNexusWorldSystemsSave,
  serializeNexusWorldSystemsSave
} from './nexus-world-systems-save';
import { createNexusActivityProgress, recordNexusActivityAction } from './nexus-activity-progress';
import { createDefaultPlayerSave, parsePlayerSave, serializePlayerSave } from '../storage/player-save';
import { addInventoryItem, createDefaultInventory } from './inventory';
import { createDefaultEstateState } from './estate';
import { applyNexusCityEconomyAction, NEXUS_CITY_PLANTER } from './nexus-city-economy';
import { crossbreedWorldseed } from './nexus-worldseed';
import {
  addNexusPhoto,
  createNexusCreatorStudio
} from './nexus-creator-studio';

describe('Nexus world systems Player Save envelope', () => {
  it('round-trips separate daily-board and world-life progress alongside the garden and Creator Studio', () => {
    const state = createDefaultNexusWorldSystemsSave();
    let dailyBoard = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-2026-12-29-greet-resident', activityId: 'greet-resident', goal: 1, targetId: 'npc_mira' }
    ]);
    dailyBoard = recordNexusActivityAction(dailyBoard, {
      actionId: 'daily-board:greet:2026-12-29:npc-mira',
      townDate: '2026-12-29',
      activityId: 'greet-resident',
      targetId: 'npc_mira'
    });
    let worldLife = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-residents', activityId: 'greet-resident', goal: 3, distinctTargets: true },
      { id: 'daily-stroll', activityId: 'stroll-together', goal: 10 },
      { id: 'daily-shops', activityId: 'browse-shops', goal: 2, distinctTargets: true },
      { id: 'daily-discoveries', activityId: 'hidden-object-hunt', goal: 3, distinctTargets: true }
    ]);
    worldLife = recordNexusActivityAction(worldLife, {
      actionId: 'world-life:greet:2026-12-29:npc-pip',
      townDate: '2026-12-29',
      activityId: 'greet-resident',
      targetId: 'npc-pip'
    });
    const withProgress = { ...state, activityProgress: dailyBoard, worldLifeProgress: worldLife };
    const restored = parseNexusWorldSystemsSave(JSON.parse(serializeNexusWorldSystemsSave(withProgress)));
    expect(restored.activityProgress?.missions[0]?.progress).toBe(1);
    expect(restored.worldLifeProgress?.missions[0]?.progress).toBe(1);
    expect(restored.legacyActivityProgress).toBeNull();
    expect(Object.keys(restored.worldseedGarden.plots)).toHaveLength(6);
    expect(restored.creatorStudio.photos).toEqual([]);
    expect(isValidNexusWorldSystemsSave(restored)).toBe(true);
  });

  it('rejects a ledger stored under the wrong feature owner or with altered World Life goals', () => {
    const state = createDefaultNexusWorldSystemsSave();
    const dailyBoard = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-2026-12-29-photo', activityId: 'photo', goal: 1 }
    ]);
    const worldLife = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-residents', activityId: 'greet-resident', goal: 3, distinctTargets: true },
      { id: 'daily-stroll', activityId: 'stroll-together', goal: 10 },
      { id: 'daily-shops', activityId: 'browse-shops', goal: 2, distinctTargets: true },
      { id: 'daily-discoveries', activityId: 'hidden-object-hunt', goal: 3, distinctTargets: true }
    ]);
    expect(isValidNexusWorldSystemsSave({
      ...state, activityProgress: worldLife
    })).toBe(false);
    expect(isValidNexusWorldSystemsSave({
      ...state, worldLifeProgress: dailyBoard
    })).toBe(false);
    expect(isValidNexusWorldSystemsSave({
      ...state,
      worldLifeProgress: {
        ...worldLife,
        missions: worldLife.missions.map((mission) =>
          mission.id === 'daily-stroll' ? { ...mission, goal: 9 } : mission
        )
      }
    })).toBe(false);
  });

  it('migrates schema-v1 world-life progress without confusing it with the daily board', () => {
    const defaults = createDefaultNexusWorldSystemsSave();
    let legacyProgress = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-residents', activityId: 'greet-resident', goal: 3, distinctTargets: true },
      { id: 'daily-stroll', activityId: 'stroll-together', goal: 10 },
      { id: 'daily-shops', activityId: 'browse-shops', goal: 2, distinctTargets: true },
      { id: 'daily-discoveries', activityId: 'hidden-object-hunt', goal: 3, distinctTargets: true }
    ]);
    legacyProgress = recordNexusActivityAction(legacyProgress, {
      actionId: 'legacy-world-life:greet',
      townDate: '2026-12-29',
      activityId: 'greet-resident',
      targetId: 'npc-pip'
    });
    const legacy = {
      schemaVersion: 1,
      activityProgress: legacyProgress,
      worldseedGarden: defaults.worldseedGarden,
      worldseedJournal: defaults.worldseedJournal,
      creatorStudio: defaults.creatorStudio,
      museumGalleryLayouts: defaults.museumGalleryLayouts
    };
    const migrated = parseNexusWorldSystemsSave(legacy);
    expect(migrated.activityProgress).toBeNull();
    expect(migrated.worldLifeProgress?.missions[0]?.progress).toBe(1);
    expect(migrated.legacyActivityProgress).toBeNull();
    expect(migrated.schemaVersion).toBe(3);
  });

  it('migrates schema-v1 daily-board progress and preserves unknown legacy missions for recovery', () => {
    const defaults = createDefaultNexusWorldSystemsSave();
    const board = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-2026-12-29-photo', activityId: 'photo', goal: 1 }
    ]);
    const legacyBase = {
      worldseedGarden: defaults.worldseedGarden,
      worldseedJournal: defaults.worldseedJournal,
      creatorStudio: defaults.creatorStudio,
      museumGalleryLayouts: defaults.museumGalleryLayouts
    };
    const dailyMigrated = parseNexusWorldSystemsSave({
      schemaVersion: 1, activityProgress: board, ...legacyBase
    });
    expect(dailyMigrated.activityProgress).toEqual(board);
    expect(dailyMigrated.worldLifeProgress).toBeNull();

    const unknown = createNexusActivityProgress('2026-12-29', [
      { id: 'old-custom-mission', activityId: 'photo', goal: 1 }
    ]);
    const unknownMigrated = parseNexusWorldSystemsSave({
      schemaVersion: 1, activityProgress: unknown, ...legacyBase
    });
    expect(unknownMigrated.activityProgress).toBeNull();
    expect(unknownMigrated.worldLifeProgress).toBeNull();
    expect(unknownMigrated.legacyActivityProgress).toEqual(unknown);
  });

  it('preserves harvested parent species and hybrid lineage in the garden save', () => {
    let state = createDefaultNexusWorldSystemsSave();
    state.worldseedGarden = crossbreedWorldseed(
      state.worldseedGarden, 'worldseed-bed-01', 'lumen-petal', 'moon-bloom',
      '2026-12-29T03:00:00.000Z'
    );
    state.worldseedJournal = [
      { speciesId: 'lumen-petal', harvestedAt: '2026-12-28T03:00:00.000Z', count: 1 },
      { speciesId: 'moon-bloom', harvestedAt: '2026-12-28T04:00:00.000Z', count: 1 }
    ];
    const restored = parseNexusWorldSystemsSave(JSON.parse(serializeNexusWorldSystemsSave(state)));
    expect(restored.worldseedGarden.unlockedSpecies).toContain('aurora-bloom');
    expect(restored.worldseedGarden.plots['worldseed-bed-01']?.hybridParents)
      .toEqual(['lumen-petal', 'moon-bloom']);
    expect(restored.worldseedJournal).toHaveLength(2);
  });

  it('round-trips private Creator Studio metadata without treating it as image/video assets', () => {
    const photo = {
      id: 'memory-001', worldId: 'nexus-city', sceneId: 'city-building-artisan-guild-12',
      capturedAt: '2026-12-29T03:00:00.000Z', poseId: 'standing', outfitId: 'current-look',
      caption: 'A calm evening in the Creator Gallery', visibility: 'private' as const
    };
    const state = createDefaultNexusWorldSystemsSave();
    const creatorStudio = addNexusPhoto(createNexusCreatorStudio(), photo);
    const restored = parseNexusWorldSystemsSave(JSON.parse(serializeNexusWorldSystemsSave({
      ...state, creatorStudio
    })));
    expect(restored.creatorStudio.photos[0]?.caption).toContain('calm evening');
  });

  it('round-trips account-bound Curio Museum placements and rejects forged source IDs', () => {
    const state = createDefaultNexusWorldSystemsSave();
    const layout = {
      schemaVersion: 1 as const,
      source: 'astrix-bot-museum' as const,
      accountLinkId: 'abcdef0123456789abcdef01',
      snapshotId: 'snapshot-test-0001',
      updatedAt: '2026-12-29T03:00:00.000Z',
      placements: [{
        canonicalId: 'ASTRIX:CUR-001',
        galleryId: 'starbound-atlas',
        pedestalIndex: 0,
        placedAt: '2026-12-29T03:00:00.000Z',
        snapshotId: 'snapshot-test-0001'
      }]
    };
    const restored = parseNexusWorldSystemsSave(JSON.parse(serializeNexusWorldSystemsSave({
      ...state, museumGalleryLayouts: [layout]
    })));
    expect(restored.museumGalleryLayouts).toHaveLength(1);
    expect(restored.museumGalleryLayouts[0]?.placements[0]?.canonicalId).toBe('ASTRIX:CUR-001');

    expect(isValidNexusWorldSystemsSave({
      ...state,
      museumGalleryLayouts: [{ ...layout, placements: [{
        ...layout.placements[0], canonicalId: 'HSR:CHAR:robin'
      }] }]
    })).toBe(false);
    expect(isValidNexusWorldSystemsSave({
      ...state,
      museumGalleryLayouts: [{ ...layout, placements: [
        layout.placements[0],
        { ...layout.placements[0], canonicalId: 'ASTRIX:CUR-002' }
      ] }]
    })).toBe(false);
    expect(isValidNexusWorldSystemsSave({
      ...state,
      museumGalleryLayouts: [layout, layout]
    })).toBe(false);
    expect(isValidNexusWorldSystemsSave({
      ...state,
      museumGalleryLayouts: [{
        ...layout,
        placements: [{ ...layout.placements[0], snapshotId: 'snapshot-from-another-refresh' }]
      }]
    })).toBe(false);
  });

  it('rejects noncanonical timestamps, missing starter seeds and forged hybrid ancestry', () => {
    const state = createDefaultNexusWorldSystemsSave();
    expect(isValidNexusWorldSystemsSave({
      ...state,
      worldseedGarden: { ...state.worldseedGarden, unlockedSpecies: ['lumen-petal'] }
    })).toBe(false);

    const planted = {
      ...state.worldseedGarden,
      plots: {
        ...state.worldseedGarden.plots,
        'worldseed-bed-01': {
          id: 'worldseed-bed-01',
          speciesId: 'lumen-petal',
          plantedAt: '2026-12-29T03:00:00Z',
          lastWateredAt: '2026-12-29T03:00:00Z',
          growthMinutesAccrued: 0
        }
      }
    };
    expect(isValidNexusWorldSystemsSave({ ...state, worldseedGarden: planted })).toBe(false);

    const forgedHybrid = {
      ...state.worldseedGarden,
      unlockedSpecies: [...state.worldseedGarden.unlockedSpecies, 'aurora-bloom'],
      plots: {
        ...state.worldseedGarden.plots,
        'worldseed-bed-01': {
          id: 'worldseed-bed-01',
          speciesId: 'aurora-bloom',
          plantedAt: '2026-12-29T03:00:00.000Z',
          lastWateredAt: '2026-12-29T03:00:00.000Z',
          growthMinutesAccrued: 0,
          hybridParents: ['moon-bloom', 'glass-daisy']
        }
      }
    };
    expect(isValidNexusWorldSystemsSave({ ...state, worldseedGarden: forgedHybrid })).toBe(false);
    expect(isValidNexusWorldSystemsSave({
      ...state,
      worldseedJournal: [{ speciesId: 'moon-bloom', harvestedAt: '2026-12-29T03:00:00Z', count: 1 }]
    })).toBe(false);
  });

  it('rejects unknown plot IDs, oversized journals and malformed creator references', () => {
    const state = createDefaultNexusWorldSystemsSave();
    const badGarden = {
      ...state,
      worldseedGarden: {
        ...state.worldseedGarden,
        plots: { ...state.worldseedGarden.plots, 'unknown-bed': {
          id: 'unknown-bed', speciesId: null, plantedAt: null, lastWateredAt: null, growthMinutesAccrued: 0
        } }
      }
    };
    expect(isValidNexusWorldSystemsSave(badGarden)).toBe(false);
    expect(isValidNexusWorldSystemsSave({
      ...state,
      worldseedJournal: Array.from({ length: 129 }, () => ({
        speciesId: 'lumen-petal', harvestedAt: '2026-12-29T03:00:00Z', count: 1
      }))
    })).toBe(false);
    expect(isValidNexusWorldSystemsSave({
      ...state,
      creatorStudio: { ...state.creatorStudio, albums: [{
        id: 'album-001', title: 'Broken', assetIds: ['missing-photo'],
        createdAt: '2026-12-29T03:00:00Z', visibility: 'private'
      }] }
    })).toBe(false);
  });
  it('round-trips bounded four-track skill mastery in World Systems v3', () => {
    const state = createDefaultNexusWorldSystemsSave();
    const withSkills = {
      ...state,
      skillProgress: {
        schemaVersion: 1 as const,
        xp: { gardening: 148, foraging: 920, crafting: 0, community: 35 },
        awardedActionIds: ['gardening:plant:2026-12-30:city-building-garden-house-19:potting']
      }
    };
    const restored = parseNexusWorldSystemsSave(JSON.parse(serializeNexusWorldSystemsSave(withSkills)));
    expect(restored.schemaVersion).toBe(3);
    expect(restored.skillProgress.xp).toEqual(withSkills.skillProgress.xp);
    expect(restored.skillProgress.awardedActionIds).toEqual(withSkills.skillProgress.awardedActionIds);
    expect(isValidNexusWorldSystemsSave({
      ...withSkills,
      skillProgress: { ...withSkills.skillProgress, xp: { ...withSkills.skillProgress.xp, gardening: 15_001 } }
    })).toBe(false);
  });

  it('migrates World Systems v2 to v3 without losing separate activity ledgers or garden progress', () => {
    const state = createDefaultNexusWorldSystemsSave();
    const dailyBoard = createNexusActivityProgress('2026-12-30', [
      { id: 'daily-2026-12-30-greet-resident', activityId: 'greet-resident', goal: 2 }
    ]);
    const worldLife = createNexusActivityProgress('2026-12-30', [
      { id: 'daily-residents', activityId: 'greet-resident', goal: 3, distinctTargets: true },
      { id: 'daily-stroll', activityId: 'stroll-together', goal: 10 },
      { id: 'daily-shops', activityId: 'browse-shops', goal: 2, distinctTargets: true },
      { id: 'daily-discoveries', activityId: 'hidden-object-hunt', goal: 3, distinctTargets: true }
    ]);
    const legacyV2 = {
      ...state,
      schemaVersion: 2 as const,
      activityProgress: dailyBoard,
      worldLifeProgress: worldLife
    };
    const withoutSkills: Record<string, unknown> = { ...legacyV2 };
    delete withoutSkills.skillProgress;
    const migrated = parseNexusWorldSystemsSave(withoutSkills);
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.activityProgress?.missions[0]?.goal).toBe(2);
    expect(migrated.worldLifeProgress?.missions).toHaveLength(4);
    expect(migrated.skillProgress.xp).toEqual({ gardening: 0, foraging: 0, crafting: 0, community: 0 });
    expect(migrated.worldseedGarden).toEqual(state.worldseedGarden);
    expect(migrated.worldseedJournal).toEqual(state.worldseedJournal);
  });


  it('preserves the legacy photo activity identity and shop de-duplication across Player Save reloads', () => {
    const save = createDefaultPlayerSave(new Date('2027-01-05T05:00:00.000Z'));
    let progress = createNexusActivityProgress('2027-01-05', [
      { id: 'daily-2027-01-05-shops', activityId: 'browse-shops', goal: 2, distinctTargets: true },
      { id: 'daily-2027-01-05-photo', activityId: 'photo', goal: 1 }
    ]);
    progress = recordNexusActivityAction(progress, {
      actionId: 'shop:market-hall:first',
      townDate: '2027-01-05',
      activityId: 'browse-shops',
      targetId: 'city-building-market-hall-01'
    });
    progress = recordNexusActivityAction(progress, {
      actionId: 'legacy-photo:existing-action',
      townDate: '2027-01-05',
      activityId: 'photo'
    });
    save.worldSystems = { ...save.worldSystems, activityProgress: progress };

    const restored = parsePlayerSave(serializePlayerSave(save));
    const restoredProgress = restored.worldSystems.activityProgress!;
    expect(restoredProgress.missions.find((mission) => mission.id === 'daily-2027-01-05-photo'))
      .toMatchObject({ activityId: 'photo', progress: 1, completed: true });
    expect(restoredProgress.missions.find((mission) => mission.id === 'daily-2027-01-05-shops'))
      .toMatchObject({ activityId: 'browse-shops', progress: 1, countedTargetIds: ['city-building-market-hall-01'] });

    const repeatedShop = recordNexusActivityAction(restoredProgress, {
      actionId: 'shop:market-hall:after-reload',
      townDate: '2027-01-05',
      activityId: 'browse-shops',
      targetId: 'city-building-market-hall-01'
    });
    expect(repeatedShop.missions.find((mission) => mission.id === 'daily-2027-01-05-shops')?.progress).toBe(1);

    const secondShop = recordNexusActivityAction(repeatedShop, {
      actionId: 'shop:general-store:after-reload',
      townDate: '2027-01-05',
      activityId: 'browse-shops',
      targetId: 'city-building-general-store-03'
    });
    const finalSave = parsePlayerSave(serializePlayerSave({
      ...restored,
      worldSystems: { ...restored.worldSystems, activityProgress: secondShop }
    }));
    expect(finalSave.worldSystems.activityProgress?.missions.find((mission) => mission.id === 'daily-2027-01-05-shops'))
      .toMatchObject({
        progress: 2,
        completed: true,
        countedTargetIds: ['city-building-market-hall-01', 'city-building-general-store-03']
      });
    expect(finalSave.worldSystems.activityProgress?.missions.find((mission) => mission.id === 'daily-2027-01-05-photo')?.activityId)
      .toBe('photo');
  });


  it('keeps the two-day planter lifecycle durable through Player Save v8 reloads', () => {
    const firstTownDay = new Date('2027-01-05T05:00:00.000Z');
    const secondTownDay = new Date('2027-01-06T05:00:00.000Z');
    let save = createDefaultPlayerSave(firstTownDay);
    save.inventory = addInventoryItem(createDefaultInventory(), 'seed', 1).inventory;

    const applyCrop = (step: 'plant' | 'water' | 'harvest', now: Date) =>
      applyNexusCityEconomyAction(
        save.estate,
        save.inventory,
        {
          action: 'city-crop',
          buildingId: NEXUS_CITY_PLANTER.buildingId,
          interactionId: NEXUS_CITY_PLANTER.interactionId,
          step
        },
        now,
        save.farm
      );

    const planted = applyCrop('plant', firstTownDay);
    expect(planted.ok).toBe(true);
    if (!planted.ok || !planted.farm) throw new Error('Expected a persisted planted crop.');
    save = parsePlayerSave(serializePlayerSave({ ...save, inventory: planted.inventory, farm: planted.farm }));
    expect(save.farm.planters['garden-planter']).toMatchObject({
      cropId: 'sunroom-petal',
      plantedDay: '2027-01-05',
      wateredDays: []
    });

    const firstWater = applyCrop('water', firstTownDay);
    expect(firstWater.ok).toBe(true);
    if (!firstWater.ok || !firstWater.farm) throw new Error('Expected first watering to persist.');
    const duplicateWater = applyNexusCityEconomyAction(
      save.estate, firstWater.inventory,
      { action: 'city-crop', buildingId: NEXUS_CITY_PLANTER.buildingId,
        interactionId: NEXUS_CITY_PLANTER.interactionId, step: 'water' },
      firstTownDay, firstWater.farm
    );
    expect(duplicateWater).toMatchObject({ ok: false, code: 'CITY_CROP_ALREADY_WATERED' });
    save = parsePlayerSave(serializePlayerSave({ ...save, inventory: firstWater.inventory, farm: firstWater.farm }));

    const secondWater = applyNexusCityEconomyAction(
      save.estate, save.inventory,
      { action: 'city-crop', buildingId: NEXUS_CITY_PLANTER.buildingId,
        interactionId: NEXUS_CITY_PLANTER.interactionId, step: 'water' },
      secondTownDay, save.farm
    );
    expect(secondWater.ok).toBe(true);
    if (!secondWater.ok || !secondWater.farm) throw new Error('Expected second watering to persist.');
    save = parsePlayerSave(serializePlayerSave({ ...save, inventory: secondWater.inventory, farm: secondWater.farm }));
    expect(save.farm.planters['garden-planter']?.wateredDays).toEqual(['2027-01-05', '2027-01-06']);

    const harvested = applyNexusCityEconomyAction(
      save.estate, save.inventory,
      { action: 'city-crop', buildingId: NEXUS_CITY_PLANTER.buildingId,
        interactionId: NEXUS_CITY_PLANTER.interactionId, step: 'harvest' },
      secondTownDay, save.farm
    );
    expect(harvested.ok).toBe(true);
    if (!harvested.ok || !harvested.farm) throw new Error('Expected harvest to return the cleared farm state.');
    save = parsePlayerSave(serializePlayerSave({ ...save, inventory: harvested.inventory, farm: harvested.farm }));
    expect(save.farm.planters['garden-planter']).toBeUndefined();
    expect(save.inventory.items).toMatchObject({ petal: 3, leaf: 2, seed: 1 });

    const duplicateHarvest = applyNexusCityEconomyAction(
      save.estate, save.inventory,
      { action: 'city-crop', buildingId: NEXUS_CITY_PLANTER.buildingId,
        interactionId: NEXUS_CITY_PLANTER.interactionId, step: 'harvest' },
      secondTownDay, save.farm
    );
    expect(duplicateHarvest).toMatchObject({ ok: false, code: 'CITY_PLANTER_EMPTY' });
  });

  it('migrates legacy v4 planter markers into Farm v1 without retaining them in bounded harvest history', () => {
    const current = createDefaultPlayerSave(new Date('2027-01-07T05:00:00.000Z'));
    const legacy: Record<string, unknown> = {
      ...current,
      schemaVersion: 4,
      inventory: {
        ...current.inventory,
        harvestedNodes: [
          'nexus-city:crop:planted:garden-planter',
          'nexus-city:crop:watered:2027-01-05:garden-planter',
          'nexus-city:crop:watered:2027-01-06:garden-planter',
          'ordinary-gather:keep-me'
        ]
      }
    };
    delete legacy.farm;
    delete legacy.worldClock;
    delete legacy.playerCharacters;
    delete legacy.activePlayerCharacterId;
    delete legacy.worldSystems;

    const migrated = parsePlayerSave(JSON.stringify(legacy));
    expect(migrated.schemaVersion).toBe(8);
    expect(migrated.farm.planters['garden-planter']).toMatchObject({
      cropId: 'sunroom-petal',
      plantedDay: '2027-01-05',
      wateredDays: ['2027-01-05', '2027-01-06']
    });
    expect(migrated.inventory.harvestedNodes).toEqual(['ordinary-gather:keep-me']);
    expect(migrated.estate).toEqual(createDefaultEstateState());
  });


  it('keeps an active crop when more than 512 unrelated gather-history entries are recorded', () => {
    const now = new Date('2027-01-08T05:00:00.000Z');
    const save = createDefaultPlayerSave(now);
    save.farm = {
      schemaVersion: 1,
      planters: {
        'garden-planter': {
          cropId: 'sunroom-petal',
          plantedDay: '2027-01-07',
          wateredDays: ['2027-01-07']
        }
      }
    };
    save.inventory.harvestedNodes = Array.from(
      { length: 512 }, (_, index) => 'legacy-gather:' + String(index).padStart(3, '0')
    );

    const gathered = applyNexusCityEconomyAction(
      save.estate,
      save.inventory,
      {
        action: 'city-gather',
        buildingId: 'city-building-greenhouse-02',
        interactionId: 'seedling'
      },
      now,
      save.farm
    );
    expect(gathered.ok).toBe(true);
    if (!gathered.ok) throw new Error('Expected an unrelated gather action to succeed.');
    expect(gathered.inventory.harvestedNodes).toHaveLength(512);
    expect(gathered.inventory.harvestedNodes).not.toContain('legacy-gather:000');

    const restored = parsePlayerSave(serializePlayerSave({
      ...save,
      inventory: gathered.inventory
    }));
    expect(restored.farm.planters['garden-planter']).toEqual({
      cropId: 'sunroom-petal',
      plantedDay: '2027-01-07',
      wateredDays: ['2027-01-07']
    });
  });

});
