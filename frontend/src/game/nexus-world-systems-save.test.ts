import { describe, expect, it } from 'vitest';
import {
  createDefaultNexusWorldSystemsSave,
  isValidNexusWorldSystemsSave,
  parseNexusWorldSystemsSave,
  serializeNexusWorldSystemsSave
} from './nexus-world-systems-save';
import { createNexusActivityProgress, recordNexusActivityAction } from './nexus-activity-progress';
import { crossbreedWorldseed } from './nexus-worldseed';
import {
  addNexusPhoto,
  createNexusCreatorStudio
} from './nexus-creator-studio';

describe('Nexus world systems Player Save envelope', () => {
  it('round-trips the six-plot garden, empty Creator Studio and activity progress', () => {
    let state = createDefaultNexusWorldSystemsSave();
    let progress = createNexusActivityProgress('2026-12-29', [
      { id: 'daily-residents', activityId: 'greet-resident', goal: 3, distinctTargets: true }
    ]);
    progress = recordNexusActivityAction(progress, {
      actionId: 'greet:2026-12-29:npc-pip',
      townDate: '2026-12-29',
      activityId: 'greet-resident',
      targetId: 'npc-pip'
    });
    state = { ...state, activityProgress: progress };
    const serialized = serializeNexusWorldSystemsSave(state);
    const restored = parseNexusWorldSystemsSave(JSON.parse(serialized));
    expect(restored.activityProgress?.missions[0]?.progress).toBe(1);
    expect(Object.keys(restored.worldseedGarden.plots)).toHaveLength(6);
    expect(restored.creatorStudio.photos).toEqual([]);
    expect(isValidNexusWorldSystemsSave(restored)).toBe(true);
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
});
