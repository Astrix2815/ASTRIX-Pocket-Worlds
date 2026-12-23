import { describe, expect, it, vi } from "vitest";
import {
  PlayerSafetyApiError,
  PlayerSafetyClient
} from "./player-safety";

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

describe("PlayerSafetyClient", () => {
  it("requires HTTPS outside localhost", () => {
    expect(() => new PlayerSafetyClient("http://safety.example", async () => "token"))
      .toThrow(/HTTPS/);
    expect(() => new PlayerSafetyClient("not-a-url", async () => "token"))
      .toThrow(/invalid/);
    expect(() => new PlayerSafetyClient("http://localhost:8787", async () => "token"))
      .not.toThrow();
  });

  it("lists only validated blocked account IDs with the signed access token", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      blockedUserIds: ["blocked-1", "blocked-2", "blocked-1"]
    }));
    const client = new PlayerSafetyClient("https://api.example/", async () => "fresh-neon-jwt", fetcher);
    await expect(client.listBlockedUsers()).resolves.toEqual(["blocked-1", "blocked-2"]);
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.example/api/v1/moderation/blocks",
      expect.objectContaining({
        method: "GET",
        cache: "no-store",
        headers: expect.any(Headers)
      })
    );
    const options = fetcher.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(options.headers).get("authorization")).toBe("Bearer fresh-neon-jwt");
  });

  it("blocks and unblocks a selected account without sending owner IDs", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ ok: true, blocked: true }))
      .mockResolvedValueOnce(response({ ok: true, unblocked: true }));
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", fetcher);
    await expect(client.blockUser("remote-user")).resolves.toEqual({
      ok: true,
      blocked: true
    });
    await expect(client.unblockUser("remote-user")).resolves.toBe(true);
    const blockBody = JSON.parse((fetcher.mock.calls[0]?.[1] as RequestInit).body as string);
    expect(blockBody).toEqual({ userId: "remote-user" });
    expect(blockBody.ownerId).toBeUndefined();
    expect(fetcher.mock.calls[1]?.[0]).toBe("https://api.example/api/v1/moderation/blocks?userId=remote-user");
  });

  it("submits a report using one of the supported reasons", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      ok: true,
      submitted: true,
      duplicate: false,
      reportId: "report-123"
    }, 201));
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", fetcher);
    await expect(client.reportUser("remote-user", "harassment", "Please review the chat."))
      .resolves.toEqual({ ok: true, duplicate: false, reportId: "report-123" });
    const body = JSON.parse((fetcher.mock.calls[0]?.[1] as RequestInit).body as string);
    expect(body).toEqual({
      userId: "remote-user",
      reason: "harassment",
      details: "Please review the chat."
    });
  });

  it("surfaces duplicate and rate-limited report responses", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ ok: true, duplicate: true, code: "DUPLICATE_REPORT" }, 202))
      .mockResolvedValueOnce(response({
        error: "Daily report limit reached.",
        code: "REPORT_RATE_LIMITED"
      }, 429));
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", fetcher);
    await expect(client.reportUser("remote-user", "spam")).resolves.toEqual({
      ok: true,
      duplicate: true
    });
    await expect(client.reportUser("remote-user", "spam")).rejects.toMatchObject({
      status: 429,
      code: "REPORT_RATE_LIMITED"
    });
  });

  it("rejects invalid responses, IDs and reason codes", async () => {
    const invalidResponse = new PlayerSafetyClient(
      "https://api.example",
      async () => "jwt",
      vi.fn().mockResolvedValue(response({ blockedUserIds: new Array(501).fill("u") }))
    );
    await expect(invalidResponse.listBlockedUsers()).rejects.toMatchObject({
      status: 502,
      code: "INVALID_RESPONSE"
    });
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", vi.fn());
    await expect(client.blockUser("")).rejects.toThrow(/account ID/);
    await expect(client.reportUser("remote", "not-a-reason" as never)).rejects.toThrow(/report reason/);
    await expect(client.reportUser("remote", "other", "x".repeat(1001))).rejects.toThrow(/1,000/);
  });

  it("requires a usable signed-in access token", async () => {
    const noToken = new PlayerSafetyClient("https://api.example", async () => null, vi.fn());
    await expect(noToken.listBlockedUsers()).rejects.toMatchObject({
      status: 401,
      code: "AUTH_REQUIRED"
    });
    const brokenSession = new PlayerSafetyClient("https://api.example", async () => {
      throw new Error("session unavailable");
    }, vi.fn());
    await expect(brokenSession.blockUser("remote")).rejects.toBeInstanceOf(PlayerSafetyApiError);
  });

  it("reports network and timeout errors without hiding their status", async () => {
    const networkError = new PlayerSafetyClient("https://api.example", async () => "jwt", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(networkError.listBlockedUsers()).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });
});
