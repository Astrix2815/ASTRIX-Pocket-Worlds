import { describe, expect, it, vi } from "vitest";
import {
  PlayerSafetyApiError,
  PlayerSafetyClient
} from "./player-safety";

const ownAccountId = "pw_" + "1".repeat(32);
const blockedAccountId = "pw_" + "2".repeat(32);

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

  it("gets the opaque public account ID without exposing the JWT subject", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({ accountId: ownAccountId }));
    const client = new PlayerSafetyClient("https://api.example/", async () => "fresh-neon-jwt", fetcher);
    await expect(client.getPublicAccountId()).resolves.toBe(ownAccountId);
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.example/api/v1/moderation/identity",
      expect.objectContaining({ method: "GET", cache: "no-store" })
    );
    const options = fetcher.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(options.headers).get("authorization")).toBe("Bearer fresh-neon-jwt");
  });

  it("lists validated blocked public account IDs and removes duplicates", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      blockedAccountIds: [blockedAccountId, ownAccountId, blockedAccountId]
    }));
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", fetcher);
    await expect(client.listBlockedUsers()).resolves.toEqual([blockedAccountId, ownAccountId]);
  });

  it("blocks and unblocks an opaque account ID, never a raw owner subject", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ ok: true, blocked: true }))
      .mockResolvedValueOnce(response({ ok: true, unblocked: true }));
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", fetcher);
    await expect(client.blockUser(blockedAccountId)).resolves.toEqual({
      ok: true,
      blocked: true
    });
    await expect(client.unblockUser(blockedAccountId)).resolves.toBe(true);
    const body = JSON.parse((fetcher.mock.calls[0]?.[1] as RequestInit).body as string);
    expect(body).toEqual({ accountId: blockedAccountId });
    expect(body.ownerId).toBeUndefined();
    expect(body.userId).toBeUndefined();
    expect(fetcher.mock.calls[1]?.[0]).toBe(
      "https://api.example/api/v1/moderation/blocks?accountId=" + blockedAccountId
    );
  });

  it("submits a report using a public account ID and supported reason", async () => {
    const fetcher = vi.fn().mockResolvedValue(response({
      ok: true,
      submitted: true,
      duplicate: false,
      reportId: "report-123"
    }, 201));
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", fetcher);
    await expect(client.reportUser(blockedAccountId, "harassment", "Please review the chat."))
      .resolves.toEqual({ ok: true, duplicate: false, reportId: "report-123" });
    const body = JSON.parse((fetcher.mock.calls[0]?.[1] as RequestInit).body as string);
    expect(body).toEqual({
      accountId: blockedAccountId,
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
    await expect(client.reportUser(blockedAccountId, "spam")).resolves.toEqual({
      ok: true,
      duplicate: true
    });
    await expect(client.reportUser(blockedAccountId, "spam")).rejects.toMatchObject({
      status: 429,
      code: "REPORT_RATE_LIMITED"
    });
  });

  it("rejects malformed public IDs, responses and reason codes", async () => {
    const invalidResponse = new PlayerSafetyClient(
      "https://api.example",
      async () => "jwt",
      vi.fn().mockResolvedValue(response({ blockedAccountIds: new Array(501).fill(blockedAccountId) }))
    );
    await expect(invalidResponse.listBlockedUsers()).rejects.toMatchObject({
      status: 502,
      code: "INVALID_RESPONSE"
    });
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", vi.fn());
    await expect(client.blockUser("raw-account-subject")).rejects.toThrow(/public player account ID/);
    await expect(client.reportUser("bad-id", "harassment")).rejects.toThrow(/public player account ID/);
    await expect(client.reportUser(blockedAccountId, "not-a-reason" as never)).rejects.toThrow(/report reason/);
    await expect(client.reportUser(blockedAccountId, "other", "x".repeat(1001))).rejects.toThrow(/1,000/);
  });

  it("loads authenticated moderation reports and sends review transitions with PATCH", async () => {
    const reportId = "b7a3e09a-63d2-4f2b-95bd-68a6ad7b9c5d";
    const report = {
      id: reportId,
      reporterAccountId: ownAccountId,
      reportedAccountId: blockedAccountId,
      reason: "harassment",
      details: "Repeated harassment",
      status: "pending",
      reportDay: "2026-12-24",
      createdAt: "2026-12-24T02:00:00.000Z",
      reviewedAt: null,
      reviewedByAccountId: null
    };
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ reports: [report], status: "pending", limit: 25, offset: 0 }))
      .mockResolvedValueOnce(response({
        ok: true, reportId, previousStatus: "pending", status: "resolved", auditId: "audit-1"
      }));
    const client = new PlayerSafetyClient("https://api.example", async () => "jwt", fetcher);
    await expect(client.listModerationReports("pending", 25, 0)).resolves.toEqual([report]);
    await expect(client.reviewModerationReport(reportId, "resolved", "Reviewed")).resolves.toEqual({
      previousStatus: "pending", status: "resolved"
    });
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      "https://api.example/api/v1/moderation/admin/reports?status=pending&limit=25&offset=0"
    );
    const options = fetcher.mock.calls[1]?.[1] as RequestInit;
    expect(options.method).toBe("PATCH");
    expect(JSON.parse(options.body as string)).toEqual({ status: "resolved", note: "Reviewed" });
  });

  it("rejects malformed moderation queue responses before rendering data", async () => {
    const client = new PlayerSafetyClient(
      "https://api.example", async () => "jwt",
      vi.fn().mockResolvedValue(response({ reports: [{ id: "not-a-report" }] }))
    );
    await expect(client.listModerationReports()).rejects.toMatchObject({
      status: 502, code: "INVALID_RESPONSE"
    });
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
    await expect(brokenSession.blockUser(blockedAccountId)).rejects.toBeInstanceOf(PlayerSafetyApiError);
  });

  it("reports network errors without hiding their status", async () => {
    const networkError = new PlayerSafetyClient(
      "https://api.example", async () => "jwt",
      vi.fn().mockRejectedValue(new Error("offline"))
    );
    await expect(networkError.listBlockedUsers()).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR"
    });
  });
});
