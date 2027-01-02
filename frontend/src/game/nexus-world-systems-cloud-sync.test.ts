import { describe, expect, it, vi } from 'vitest';
import {
  addNexusPhoto,
  createNexusCreatorStudio
} from './nexus-creator-studio';
import {
  PlayerSaveCloudApiError,
  type CloudPlayerSaveSnapshot,
  type CloudPlayerSaveWriteResult
} from './player-save-cloud';
import { syncNexusWorldSystemAreasToCloud, type NexusWorldSystemCloudClient } from './nexus-world-systems-cloud-sync';
import { createWorldseedGarden, WORLDSEED_SPECIES, WORLDSEED_STARTER_SPECIES_IDS } from './nexus-worldseed';
import { createDefaultPlayerSave, parsePlayerSave } from '../storage/player-save';

const NOW = '2027-01-02T12:00:00.000Z';

function createCloud(initial: CloudPlayerSaveSnapshot<unknown> = {
  save: null, version: 0, updatedAt: null
}) {
  let snapshot = structuredClone(initial);
  const get = vi.fn(async () => structuredClone(snapshot));
  const put = vi.fn(async (expectedVersion: number, document: import('../storage/player-save').PlayerSaveDocument): Promise<CloudPlayerSaveWriteResult> => {
    if (expectedVersion !== snapshot.version) {
      throw new PlayerSaveCloudApiError('Version conflict', 409, 'VERSION_CONFLICT', snapshot.version);
    }
    snapshot = { save: document, version: expectedVersion + 1, updatedAt: NOW };
    return { ok: true, version: snapshot.version, updatedAt: NOW };
  });
  const client: NexusWorldSystemCloudClient = { get, put };
  return {
    client, get, put,
    get snapshot() { return structuredClone(snapshot); },
    force(next: CloudPlayerSaveSnapshot<unknown>) { snapshot = structuredClone(next); }
  };
}

function localWithGardenProgress() {
  const save = createDefaultPlayerSave(new Date(NOW));
  const garden = createWorldseedGarden(Object.keys(save.worldSystems.worldseedGarden.plots));
  const starterSpecies = new Set<string>(WORLDSEED_STARTER_SPECIES_IDS);
  const extraSpecies = WORLDSEED_SPECIES.find((species) => !starterSpecies.has(species.id));
  save.worldSystems.worldseedGarden = extraSpecies
    ? { ...garden, unlockedSpecies: [...garden.unlockedSpecies, extraSpecies.id] }
    : garden;
  return save;
}

function localWithCreatorPhoto() {
  const save = createDefaultPlayerSave(new Date(NOW));
  save.worldSystems.creatorStudio = addNexusPhoto(createNexusCreatorStudio(), {
    id: 'memory-cloud-sync-01',
    worldId: 'astrix-multiverse-lobby',
    sceneId: 'city-building-artisan-guild-12',
    capturedAt: NOW,
    poseId: 'standing',
    outfitId: 'current-look',
    caption: 'A quiet moment',
    visibility: 'private'
  });
  return save;
}

describe('Nexus World Systems selective cloud sync', () => {
  it('syncs Garden and journal as one area while preserving newer cloud creator and player data', async () => {
    const cloudSave = createDefaultPlayerSave(new Date(NOW));
    cloudSave.estate.coins = 845;
    cloudSave.worldSystems.creatorStudio = localWithCreatorPhoto().worldSystems.creatorStudio;
    const cloud = createCloud({ save: cloudSave, version: 4, updatedAt: NOW });
    const local = localWithGardenProgress();
    local.estate.coins = 3;
    local.worldSystems.creatorStudio = createNexusCreatorStudio();

    const result = await syncNexusWorldSystemAreasToCloud(cloud.client, local, ['garden'], NOW);
    const saved = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
    expect(result).toEqual({ version: 5, updatedAt: NOW, areas: ['garden'] });
    expect(saved.estate.coins).toBe(845);
    expect(saved.worldSystems.worldseedGarden.unlockedSpecies).toEqual(local.worldSystems.worldseedGarden.unlockedSpecies);
    expect(saved.worldSystems.creatorStudio.photos.map((photo) => photo.id)).toEqual(['memory-cloud-sync-01']);
  });

  it('syncs Creator Studio metadata without overwriting cloud Garden progress', async () => {
    const cloudSave = localWithGardenProgress();
    cloudSave.estate.coins = 712;
    const cloud = createCloud({ save: cloudSave, version: 3, updatedAt: NOW });
    const local = localWithCreatorPhoto();
    local.estate.coins = 1;
    local.worldSystems.worldseedGarden = createWorldseedGarden(Object.keys(cloudSave.worldSystems.worldseedGarden.plots));

    await syncNexusWorldSystemAreasToCloud(cloud.client, local, ['creator-studio'], NOW);
    const saved = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
    expect(saved.estate.coins).toBe(712);
    expect(saved.worldSystems.worldseedGarden.unlockedSpecies).toEqual(cloudSave.worldSystems.worldseedGarden.unlockedSpecies);
    expect(saved.worldSystems.creatorStudio.photos.map((photo) => photo.id)).toEqual(['memory-cloud-sync-01']);
  });

  it('re-reads after a version conflict and preserves concurrent cloud changes outside the selected area', async () => {
    const cloudSave = createDefaultPlayerSave(new Date(NOW));
    cloudSave.estate.coins = 500;
    const cloud = createCloud({ save: cloudSave, version: 2, updatedAt: NOW });
    let injectConflict = true;
    cloud.put.mockImplementation(async (expectedVersion, document) => {
      if (injectConflict) {
        injectConflict = false;
        const concurrent = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
        concurrent.estate.coins = 950;
        concurrent.worldSystems.creatorStudio = localWithCreatorPhoto().worldSystems.creatorStudio;
        cloud.force({ save: concurrent, version: 3, updatedAt: NOW });
        throw new PlayerSaveCloudApiError('Version conflict', 409, 'VERSION_CONFLICT', 3);
      }
      const latest = cloud.snapshot;
      if (expectedVersion !== latest.version) {
        throw new PlayerSaveCloudApiError('Version conflict', 409, 'VERSION_CONFLICT', latest.version);
      }
      cloud.force({ save: document, version: expectedVersion + 1, updatedAt: NOW });
      return { ok: true, version: expectedVersion + 1, updatedAt: NOW };
    });

    const result = await syncNexusWorldSystemAreasToCloud(
      cloud.client, localWithGardenProgress(), ['garden'], NOW
    );
    const saved = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
    expect(result.version).toBe(4);
    expect(cloud.get).toHaveBeenCalledTimes(2);
    expect(saved.estate.coins).toBe(950);
    expect(saved.worldSystems.creatorStudio.photos.map((photo) => photo.id)).toEqual(['memory-cloud-sync-01']);
  });

  it('rejects empty, duplicate, unsupported areas and invalid timestamps before cloud access', async () => {
    const cloud = createCloud();
    const local = createDefaultPlayerSave(new Date(NOW));
    await expect(syncNexusWorldSystemAreasToCloud(cloud.client, local, [], NOW)).rejects.toThrow();
    await expect(syncNexusWorldSystemAreasToCloud(cloud.client, local, ['garden', 'garden'], NOW)).rejects.toThrow();
    await expect(syncNexusWorldSystemAreasToCloud(cloud.client, local, ['museum'] as never, NOW)).rejects.toThrow();
    await expect(syncNexusWorldSystemAreasToCloud(cloud.client, local, ['garden'], 'not-a-date')).rejects.toThrow();
    expect(cloud.get).not.toHaveBeenCalled();
  });

  it('initializes an empty cloud from the local Player Save without dropping either selected section', async () => {
    const local = localWithCreatorPhoto();
    local.worldSystems.worldseedGarden = localWithGardenProgress().worldSystems.worldseedGarden;
    const cloud = createCloud();
    const result = await syncNexusWorldSystemAreasToCloud(
      cloud.client, local, ['garden', 'creator-studio'], NOW
    );
    const saved = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
    expect(result.version).toBe(1);
    expect(saved.worldSystems.creatorStudio.photos).toHaveLength(1);
    expect(saved.worldSystems.worldseedGarden.unlockedSpecies).toEqual(local.worldSystems.worldseedGarden.unlockedSpecies);
  });
});
