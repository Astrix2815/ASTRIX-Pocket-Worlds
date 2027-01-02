import { describe, expect, it } from "vitest";
import { getMuseumCopy, getMuseumGalleryTitle, localizeMuseumError } from "./museum-localization";

const LANGUAGES = ["en", "vi", "ja", "zh-CN", "hi", "ko"] as const;
const GALLERIES = [
  "The Starbound Atlas",
  "Chronicles Beyond Time",
  "Relics of the Abyss",
  "Echoes of Eternity",
  "Genesis Remnants",
  "Heirlooms of the Firmament"
] as const;

describe("six-language ASTRIX Museum UI", () => {
  it("provides complete owner and visitor controls in all six supported languages", () => {
    for (const language of LANGUAGES) {
      const copy = getMuseumCopy(language);
      for (const value of [
        copy.title, copy.sync, copy.link, copy.share, copy.revoke, copy.unlink,
        copy.galleries, copy.owned, copy.exhibition, copy.ownerFootnote,
        copy.publicEyebrow, copy.publicSubtitle, copy.publicFootnote,
        copy.confirmUnlink, copy.unlinked, copy.expired, copy.noShares,
        copy.openCloudSync, copy.syncingLayout, copy.layoutSynced(3),
        copy.layoutSyncUnavailable, copy.layoutSyncFailed
      ]) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("translates the six canonical galleries while preserving unknown catalogue labels", () => {
    for (const language of LANGUAGES) {
      const titles = GALLERIES.map((title) => getMuseumGalleryTitle(language, title));
      expect(titles).toHaveLength(6);
      expect(new Set(titles).size).toBe(6);
      expect(getMuseumGalleryTitle(language, "New future gallery")).toBe("New future gallery");
      if (language !== "en") {
        expect(titles).not.toEqual([...GALLERIES]);
      }
    }
  });

  it("keeps pedestal positions, Curio IDs and expiry dates intact in localized copy", () => {
    for (const language of LANGUAGES) {
      const copy = getMuseumCopy(language);
      expect(copy.pedestal(3, "CUR-018")).toContain("3");
      expect(copy.pedestal(3, "CUR-018")).toContain("CUR-018");
      expect(copy.emptyPedestal(5)).toContain("5");
      expect(copy.linkedAccount("abcdef12")).toContain("abcdef12");
      expect(copy.synced(27)).toContain("27");
      expect(copy.shareCreated("30/12/2026")).toContain("30/12/2026");
      expect(copy.publicUpdated("30/12/2026")).toContain("30/12/2026");
    }
  });

  it("localizes sign-in, Discord link, cloud-sync and expired-link errors", () => {
    expect(localizeMuseumError("Sign in to Pocket Worlds before connecting the ASTRIX Museum.", "vi"))
      .toContain("đăng nhập");
    expect(localizeMuseumError("Link your ASTRIX Discord account to Pocket Worlds.", "ja"))
      .toContain("Discord");
    expect(localizeMuseumError("Sync your Player Save to the cloud before sharing.", "zh-CN"))
      .toContain("云端");
    expect(localizeMuseumError("Museum share was not found or has expired.", "ko"))
      .toContain("만료");
    expect(localizeMuseumError("A new server error", "en")).toBe("A new server error");
  });
});
