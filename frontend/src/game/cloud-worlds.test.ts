import { describe, expect, it, vi } from "vitest";
import { CloudWorldApiError, CloudWorldsClient } from "./cloud-worlds";

const world = {
  id: "a2a9a4bf-88bf-4b94-904b-03b6fe2737ca",
  ownerId: "user-1",
  name: "Little Meadow",
  description: "",
  visibility: "private" as const,
  version: 2,
  role: "owner" as const,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  publishedAt: null,
  document: { schemaVersion: 1, worlds: [] }
};

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

describe("CloudWorldsClient", () => {
  it("requires HTTPS for non-local cloud endpoints", () => {
    expect(() => new CloudWorldsClient("http://cloud.example", async () => "token"))
      .toThrow(/HTTPS/);
    expect(() => new CloudWorldsClient("not a URL", async () => "token"))
      .toThrow(/invalid/);
    expect(() => new CloudWorldsClient("", async () => "token"))
      .toThrow(/not configured/);
  });

  it("does not send requests without a signed-in token", async () => {
    const fetcher = vi.fn<(...args: Parameters<typeof fetch>) => Promise<Response>>();
    const client = new CloudWorldsClient("https://cloud.example/", async () => null, fetcher);
    await expect(client.list()).rejects.toMatchObject({
      status: 401,
      code: "AUTH_REQUIRED"
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends bearer auth and creates a workspace document", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-jwt");
      expect(init?.method).toBe("POST");
      return response({ world });
    });
    const client = new CloudWorldsClient("https://cloud.example/", async () => "test-jwt", fetcher);
    const created = await client.create({
      name: "Little Meadow",
      visibility: "private",
      document: { schemaVersion: 1, worlds: [] }
    });
    expect(created.id).toBe(world.id);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://cloud.example/api/v1/worlds");
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
      name: "Little Meadow",
      visibility: "private"
    });
  });

  it("surfaces version conflicts without silently retrying or overwriting", async () => {
    const fetcher = vi.fn(async () => response({
      error: "The world was updated by someone else.",
      code: "VERSION_CONFLICT",
      currentVersion: 4
    }, 409));
    const client = new CloudWorldsClient("https://cloud.example", async () => "test-jwt", fetcher);
    let caught: unknown;
    try {
      await client.save(world.id, { baseVersion: 2, document: world.document });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CloudWorldApiError);
    expect(caught).toMatchObject({ status: 409, code: "VERSION_CONFLICT", currentVersion: 4 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("validates IDs before placing them into URL paths", async () => {
    const fetcher = vi.fn(async () => response({ world }));
    const client = new CloudWorldsClient("https://cloud.example", async () => "test-jwt", fetcher);
    await expect(client.get("../../other-user-world")).rejects.toThrow(/ID is invalid/);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("encodes a member ID in the removal query", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => response({ ok: true }));
    const client = new CloudWorldsClient("https://cloud.example", async () => "test-jwt", fetcher);
    await client.removeMember(world.id, "user@example.com");
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      "https://cloud.example/api/v1/worlds/" + world.id + "/members?userId=user%40example.com"
    );
  });
});
