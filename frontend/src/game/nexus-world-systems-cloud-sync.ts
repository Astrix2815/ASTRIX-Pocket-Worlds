import {
  retryPlayerSaveVersionConflicts,
  type CloudPlayerSaveSnapshot,
  type CloudPlayerSaveWriteResult
} from './player-save-cloud';
import {
  parsePlayerSave,
  serializePlayerSave,
  type PlayerSaveDocument
} from '../storage/player-save';

export type NexusWorldSystemCloudArea = 'garden' | 'creator-studio';

export interface NexusWorldSystemCloudClient {
  get(): Promise<CloudPlayerSaveSnapshot<unknown>>;
  put(expectedVersion: number, document: PlayerSaveDocument): Promise<CloudPlayerSaveWriteResult>;
}

export interface NexusWorldSystemCloudSyncResult {
  version: number;
  updatedAt: string;
  areas: readonly NexusWorldSystemCloudArea[];
}

/**
 * Sync selected world-system areas without uploading stale profile, inventory,
 * NPC/social, estate or other creator/garden data from this device.
 *
 * Garden is one logical area: plot state and its harvest journal move together.
 * Creator Studio metadata moves independently; its local photo/video blobs are
 * still handled by the explicit private asset/media flows.
 */
export async function syncNexusWorldSystemAreasToCloud(
  client: NexusWorldSystemCloudClient,
  localSave: PlayerSaveDocument,
  requestedAreas: readonly NexusWorldSystemCloudArea[],
  now = new Date().toISOString()
): Promise<NexusWorldSystemCloudSyncResult> {
  if (!Array.isArray(requestedAreas) || requestedAreas.length < 1 ||
      requestedAreas.length > 2 ||
      requestedAreas.some((area) => area !== 'garden' && area !== 'creator-studio') ||
      new Set(requestedAreas).size !== requestedAreas.length) {
    throw new TypeError('Choose one or more supported Nexus world-system areas to sync.');
  }
  if (!Number.isFinite(Date.parse(now))) {
    throw new TypeError('Nexus world-system cloud sync timestamp is invalid.');
  }
  const areas = [...requestedAreas];

  return retryPlayerSaveVersionConflicts(async () => {
    const remote = await client.get();
    const base = remote.save === null
      ? localSave
      : parsePlayerSave(JSON.stringify(remote.save));
    const worldSystems = { ...base.worldSystems };

    if (areas.includes('garden')) {
      worldSystems.worldseedGarden = localSave.worldSystems.worldseedGarden;
      worldSystems.worldseedJournal = localSave.worldSystems.worldseedJournal;
    }
    if (areas.includes('creator-studio')) {
      worldSystems.creatorStudio = localSave.worldSystems.creatorStudio;
    }

    const merged = parsePlayerSave(serializePlayerSave({
      ...base,
      updatedAt: now,
      worldSystems
    }));
    const result = await client.put(remote.version, merged);
    return { version: result.version, updatedAt: result.updatedAt, areas };
  });
}
