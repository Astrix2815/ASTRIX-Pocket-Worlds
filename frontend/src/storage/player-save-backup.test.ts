import { describe, expect, it } from "vitest";
import {
  backupPlayerSaveBeforeCloudReplace,
  PLAYER_SAVE_CLOUD_BACKUP_LIMIT,
  PLAYER_SAVE_CLOUD_BACKUP_PREFIX
} from "./player-save-backup";

class MemoryStorage {
  private readonly values = new Map<string, string>();
  get length(): number { return this.values.size; }
  key(index: number): string | null { return [...this.values.keys()][index] ?? null; }
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, String(value)); }
  removeItem(key: string): void { this.values.delete(key); }
  snapshot(): Record<string, string> { return Object.fromEntries(this.values); }
}

describe("player save cloud backups", () => {
  it("stores a snapshot before replacement and retains only the five newest copies", () => {
    const storage = new MemoryStorage();
    const keys: string[] = [];
    for (let index = 0; index < PLAYER_SAVE_CLOUD_BACKUP_LIMIT + 2; index += 1) {
      keys.push(backupPlayerSaveBeforeCloudReplace(
        storage,
        "save-" + index,
        new Date(1_800_000_000_000 + index)
      ));
    }
    expect(storage.length).toBe(PLAYER_SAVE_CLOUD_BACKUP_LIMIT);
    expect(storage.getItem(keys[0])).toBeNull();
    expect(storage.getItem(keys[1])).toBeNull();
    expect(storage.getItem(keys.at(-1)!)).toBe("save-6");
    expect(Object.keys(storage.snapshot()).every((key) => key.startsWith(PLAYER_SAVE_CLOUD_BACKUP_PREFIX))).toBe(true);
  });

  it("uses distinct keys when two backups happen within the same millisecond", () => {
    const storage = new MemoryStorage();
    const time = new Date(1_800_000_000_000);
    const first = backupPlayerSaveBeforeCloudReplace(storage, "first", time);
    const second = backupPlayerSaveBeforeCloudReplace(storage, "second", time);
    expect(first).not.toBe(second);
    expect(storage.getItem(first)).toBe("first");
    expect(storage.getItem(second)).toBe("second");
  });

  it("fails closed when storage cannot commit a backup", () => {
    const storage = new MemoryStorage();
    const originalSet = storage.setItem.bind(storage);
    storage.setItem = () => { throw new Error("quota exceeded"); };
    expect(() => backupPlayerSaveBeforeCloudReplace(storage, "local-save", new Date())).toThrow(/quota/);
    expect(storage.length).toBe(0);
    storage.setItem = originalSet;
  });

  it("rejects empty snapshots", () => {
    expect(() => backupPlayerSaveBeforeCloudReplace(new MemoryStorage(), "")).toThrow(/empty/);
  });
});
