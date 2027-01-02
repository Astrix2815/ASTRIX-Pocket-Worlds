import {
  PlayerSaveCloudApiError,
  retryPlayerSaveVersionConflicts,
  type CloudPlayerSaveSnapshot,
  type CloudPlayerSaveWriteResult
} from './player-save-cloud';
import {
  parseAstrixMuseumGalleryState,
  type AstrixMuseumGalleryState
} from './astrix-museum-gallery';
import {
  parsePlayerSave,
  serializePlayerSave,
  type PlayerSaveDocument
} from '../storage/player-save';

export interface MuseumPlayerSaveCloudClient {
  get<TSave = unknown>(): Promise<CloudPlayerSaveSnapshot<TSave>>;
  put<TSave>(expectedVersion: number, document: TSave): Promise<CloudPlayerSaveWriteResult>;
}

export interface MuseumLayoutCloudSyncResult {
  version: number;
  updatedAt: string;
}

/**
 * Sync exactly one account's Museum layout into the versioned Player Save.
 * The latest cloud document is the merge base so unrelated local state cannot
 * overwrite newer cloud progress. Version conflicts re-read before retrying.
 */
export async function syncAstrixMuseumGalleryLayoutToCloud(
  client: MuseumPlayerSaveCloudClient,
  localSave: PlayerSaveDocument,
  rawLayout: AstrixMuseumGalleryState,
  now = new Date().toISOString()
): Promise<MuseumLayoutCloudSyncResult> {
  const layout = parseAstrixMuseumGalleryState(rawLayout);
  if (!Number.isFinite(Date.parse(now))) {
    throw new TypeError('Museum cloud sync timestamp is invalid.');
  }

  return retryPlayerSaveVersionConflicts(async () => {
    const remote = await client.get<unknown>();
    const base = remote.save === null
      ? localSave
      : parsePlayerSave(JSON.stringify(remote.save));
    const layouts = [...base.worldSystems.museumGalleryLayouts];
    const index = layouts.findIndex((entry) => entry.accountLinkId === layout.accountLinkId);
    if (index >= 0) {
      layouts[index] = layout;
    } else {
      if (layouts.length >= 8) {
        throw new RangeError('Too many linked ASTRIX Museum layouts in this Player Save.');
      }
      layouts.push(layout);
    }

    const merged = parsePlayerSave(serializePlayerSave({
      ...base,
      updatedAt: now,
      worldSystems: {
        ...base.worldSystems,
        museumGalleryLayouts: layouts
      }
    }));
    try {
      const result = await client.put(remote.version, merged);
      return { version: result.version, updatedAt: result.updatedAt };
    } catch (error) {
      if (error instanceof PlayerSaveCloudApiError) throw error;
      throw error;
    }
  });
}
