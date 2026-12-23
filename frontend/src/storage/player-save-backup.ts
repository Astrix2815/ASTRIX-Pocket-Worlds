export const PLAYER_SAVE_CLOUD_BACKUP_PREFIX = "astrix-pocket-worlds:player-save:cloud-backup:v1:";
export const PLAYER_SAVE_CLOUD_BACKUP_LIMIT = 5;

export type PlayerSaveBackupStorage = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;

export function backupPlayerSaveBeforeCloudReplace(
  storage: PlayerSaveBackupStorage,
  serializedSave: string,
  now = new Date()
): string {
  if (typeof serializedSave !== "string" || serializedSave.length === 0) {
    throw new Error("Cannot back up an empty player save.");
  }
  const prefix = PLAYER_SAVE_CLOUD_BACKUP_PREFIX;
  const timestamp = String(now.getTime()).padStart(13, "0");
  let key = prefix + timestamp;
  let suffix = 1;
  while (storage.getItem(key) !== null) {
    key = prefix + timestamp + "-" + suffix;
    suffix += 1;
  }

  // Commit the new snapshot before pruning older snapshots. If quota or
  // storage policy rejects this write, the caller must not replace the save.
  storage.setItem(key, serializedSave);

  const existing: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const candidate = storage.key(index);
    if (candidate?.startsWith(prefix)) existing.push(candidate);
  }
  existing.sort();
  const expired = existing.slice(0, Math.max(0, existing.length - PLAYER_SAVE_CLOUD_BACKUP_LIMIT));
  for (const staleKey of expired) {
    try { storage.removeItem(staleKey); } catch { /* A retained backup is safer than failing after commit. */ }
  }
  return key;
}
