import { describe, expect, it, vi } from 'vitest';
import { createDefaultPlayerSave, parsePlayerSave } from '../storage/player-save';
import {
  createAstrixMuseumGalleryState,
  type AstrixMuseumGalleryState
} from './astrix-museum-gallery';
import {
  PlayerSaveCloudApiError,
  type CloudPlayerSaveSnapshot,
  type CloudPlayerSaveWriteResult
} from './player-save-cloud';
import {
  syncAstrixMuseumGalleryLayoutToCloud,
  type MuseumPlayerSaveCloudClient
} from './nexus-museum-cloud-sync';

const ACCOUNT_A = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const ACCOUNT_B = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const NOW = '2027-01-02T10:00:00.000Z';

function layout(accountLinkId: string, snapshotId: string): AstrixMuseumGalleryState {
  return createAstrixMuseumGalleryState({
    accountLinkId,
    snapshotId
  } as never, NOW);
}

function createCloud(initial: CloudPlayerSaveSnapshot<unknown> = {
  save: null, version: 0, updatedAt: null
}) {
  let snapshot = structuredClone(initial);
  const get = vi.fn(async () => structuredClone(snapshot));
  const put = vi.fn(async (expectedVersion: number, document: import('../storage/player-save').PlayerSaveDocument): Promise<CloudPlayerSaveWriteResult> => {
    if (expectedVersion !== snapshot.version) {
      throw new PlayerSaveCloudApiError('Version conflict', 409, 'VERSION_CONFLICT', snapshot.version);
    }
    snapshot = {
      save: document,
      version: expectedVersion + 1,
      updatedAt: NOW
    };
    return { ok: true, version: snapshot.version, updatedAt: NOW };
  });
  const client: MuseumPlayerSaveCloudClient = { get, put };
  return {
    client,
    get snapshot() { return structuredClone(snapshot); },
    force(next: CloudPlayerSaveSnapshot<unknown>) { snapshot = structuredClone(next); },
    get,
    put
  };
}

describe('Museum Player Save cloud sync', () => {
  it('creates the first cloud Player Save with the local save and the selected Museum layout', async () => {
    const local = createDefaultPlayerSave(new Date(NOW));
    local.estate.coins = 321;
    const cloud = createCloud();

    const result = await syncAstrixMuseumGalleryLayoutToCloud(
      cloud.client, local, layout(ACCOUNT_A, 'snapshot-a'), NOW
    );

    const saved = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
    expect(result).toEqual({ version: 1, updatedAt: NOW });
    expect(saved.estate.coins).toBe(321);
    expect(saved.worldSystems.museumGalleryLayouts.map((entry) => entry.accountLinkId)).toEqual([ACCOUNT_A]);
  });

  it('changes only the selected account layout and preserves other cloud Player Save sections', async () => {
    const remote = createDefaultPlayerSave(new Date(NOW));
    remote.estate.coins = 987;
    remote.worldSystems.museumGalleryLayouts = [layout(ACCOUNT_A, 'old-a'), layout(ACCOUNT_B, 'other-b')];
    const cloud = createCloud({ save: remote, version: 4, updatedAt: NOW });
    const local = createDefaultPlayerSave(new Date(NOW));
    local.estate.coins = 1;

    await syncAstrixMuseumGalleryLayoutToCloud(
      cloud.client, local, layout(ACCOUNT_A, 'new-a'), NOW
    );

    const saved = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
    expect(saved.estate.coins).toBe(987);
    expect(saved.worldSystems.museumGalleryLayouts.map((entry) => [
      entry.accountLinkId, entry.snapshotId
    ])).toEqual([[ACCOUNT_A, 'new-a'], [ACCOUNT_B, 'other-b']]);
  });

  it('re-reads the cloud document after a version conflict before writing again', async () => {
    const remote = createDefaultPlayerSave(new Date(NOW));
    remote.estate.coins = 500;
    const cloud = createCloud({ save: remote, version: 2, updatedAt: NOW });
    let injectConflict = true;
    cloud.put.mockImplementation(async (expectedVersion, document) => {
      if (injectConflict) {
        injectConflict = false;
        const changed = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
        changed.estate.coins = 750;
        cloud.force({ save: changed, version: 3, updatedAt: NOW });
        throw new PlayerSaveCloudApiError('Version conflict', 409, 'VERSION_CONFLICT', 3);
      }
      const current = cloud.snapshot;
      if (expectedVersion !== current.version) {
        throw new PlayerSaveCloudApiError('Version conflict', 409, 'VERSION_CONFLICT', current.version);
      }
      cloud.force({ save: document, version: expectedVersion + 1, updatedAt: NOW });
      return { ok: true, version: expectedVersion + 1, updatedAt: NOW };
    });
    const local = createDefaultPlayerSave(new Date(NOW));
    const result = await syncAstrixMuseumGalleryLayoutToCloud(
      cloud.client, local, layout(ACCOUNT_A, 'latest-layout'), NOW
    );
    const saved = parsePlayerSave(JSON.stringify(cloud.snapshot.save));
    expect(result.version).toBe(4);
    expect(cloud.get).toHaveBeenCalledTimes(2);
    expect(saved.estate.coins).toBe(750);
    expect(saved.worldSystems.museumGalleryLayouts.map((entry) => entry.snapshotId)).toContain('latest-layout');
  });
});
