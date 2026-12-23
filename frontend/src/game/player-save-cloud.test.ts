import { describe, expect, it, vi } from "vitest";
import { PlayerSaveCloudApiError, PlayerSaveCloudClient } from "./player-save-cloud";

const save = {
  schemaVersion: 3,
  updatedAt: "2026-12-23T10:00:00.000Z",
  profile: { displayName: "Mira" },
  friendAdventure: {},
  storybook: {},
  npcChat: {},
  inventory: { schemaVersion: 1, items: { wood: 3 }, harvestedNodes: [] }
};

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

describe("PlayerSaveCloudClient", () => {
  it("requires HTTPS and a valid cloud URL outside localhost", () => {
    expect(() => new PlayerSaveCloudClient("", async () => "token")).toThrow(/not configured/);
    expect(() => new PlayerSaveCloudClient("not a URL", async () => "token")).toThrow(/invalid/);
    expect(() => new PlayerSaveCloudClient("http://cloud.example", async () => "token")).toThrow(/HTTPS/);
    expect(() => new PlayerSaveCloudClient("http://localhost:8787", async () => "token")).not.toThrow();
  });

  it("never sends requests without a signed-in JWT", async () => {
    const fetcher = vi.fn<(...args: Parameters<typeof fetch>) => Promise<Response>>();
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => null, fetcher);
    await expect(client.get()).rejects.toMatchObject({ status: 401, code: "AUTH_REQUIRED" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reads an empty cloud account without inventing a local save", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://cloud.example/api/v1/player-save");
      expect(init?.method).toBe("GET");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer signed-jwt");
      expect(init?.cache).toBe("no-store");
      return response({ save: null, version: 0, updatedAt: null });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example/", async () => "signed-jwt", fetcher);
    await expect(client.get()).resolves.toEqual({ save: null, version: 0, updatedAt: null });
  });

  it("reads a versioned account save and validates its metadata", async () => {
    const fetcher = vi.fn(async () => response({
      save, version: 4, updatedAt: "2026-12-23T10:00:00.000Z"
    }));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    const result = await client.get<typeof save>();
    expect(result.version).toBe(4);
    expect(result.save?.inventory.items.wood).toBe(3);
  });

  it("uploads a complete player-save document with an explicit expected version", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe("PUT");
      expect(JSON.parse(String(init?.body))).toEqual({ expectedVersion: 4, document: save });
      return response({ ok: true, version: 5, updatedAt: "2026-12-23T11:00:00.000Z" });
    });
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.put(4, save)).resolves.toEqual({
      ok: true, version: 5, updatedAt: "2026-12-23T11:00:00.000Z"
    });
  });

  it("surfaces version conflicts without silently retrying", async () => {
    const fetcher = vi.fn(async () => response({
      error: "A newer player save already exists.",
      code: "VERSION_CONFLICT",
      currentVersion: 8
    }, 409));
    const client = new PlayerSaveCloudClient("https://cloud.example", async () => "token", fetcher);
    await expect(client.put(6, save)).rejects.toMatchObject({
      status: 409, code: "VERSION_CONFLICT", currentVersion: 8
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed server version responses and invalid local versions", async () => {
    const invalid = new PlayerSaveCloudClient("https://cloud.example", async () => "token",
      async () => response({ save: null, version: 2, updatedAt: null }));
    await expect(invalid.get()).rejects.toBeInstanceOf(PlayerSaveCloudApiError);
    await expect(invalid.put(-1, save)).rejects.toThrow(/version/);
  });
});
