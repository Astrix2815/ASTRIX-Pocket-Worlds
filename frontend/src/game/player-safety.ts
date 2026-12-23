export type PlayerReportReason =
  | "harassment"
  | "spam"
  | "inappropriate_content"
  | "impersonation"
  | "cheating"
  | "other";

export interface PlayerSafetyWriteResult {
  ok: true;
  blocked: true;
  alreadyBlocked?: boolean;
}

export interface PlayerSafetyReportResult {
  ok: true;
  duplicate: boolean;
  reportId?: string;
}

export type PlayerSafetyFetch = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

export class PlayerSafetyApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "PlayerSafetyApiError";
    this.status = status;
    this.code = code;
  }
}

const MAX_BLOCKED_USERS = 500;
const ALLOWED_REPORT_REASONS = new Set<PlayerReportReason>([
  "harassment",
  "spam",
  "inappropriate_content",
  "impersonation",
  "cheating",
  "other"
]);

function normalizeUserId(value: string): string {
  const normalized = String(value ?? "").trim();
  if (!normalized || normalized.length > 200) {
    throw new RangeError("A valid player account ID is required.");
  }
  return normalized;
}

export class PlayerSafetyClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => Promise<string | null>;
  private readonly fetcher: PlayerSafetyFetch;

  constructor(
    baseUrl: string,
    getAccessToken: () => Promise<string | null>,
    fetcher: PlayerSafetyFetch = fetch
  ) {
    const raw = String(baseUrl ?? "").trim();
    if (!raw) throw new Error("Player safety services are not configured.");
    let parsed: URL;
    try { parsed = new URL(raw); }
    catch { throw new Error("Player safety API URL is invalid."); }
    if (parsed.protocol !== "https:" &&
        parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      throw new Error("Player safety API must use HTTPS outside localhost.");
    }
    this.baseUrl = parsed.toString().replace(/\/+$/, "");
    this.getAccessToken = getAccessToken;
    this.fetcher = fetcher;
  }

  async listBlockedUsers(): Promise<string[]> {
    const payload = await this.request("GET", "/api/v1/moderation/blocks");
    if (!Array.isArray(payload.blockedUserIds) ||
        payload.blockedUserIds.length > MAX_BLOCKED_USERS ||
        !payload.blockedUserIds.every((id) =>
          typeof id === "string" && id.length >= 1 && id.length <= 200)) {
      throw new PlayerSafetyApiError(
        "Player safety returned an invalid block list.",
        502,
        "INVALID_RESPONSE"
      );
    }
    return [...new Set(payload.blockedUserIds)];
  }

  async blockUser(userId: string): Promise<PlayerSafetyWriteResult> {
    const target = normalizeUserId(userId);
    const payload = await this.request("POST", "/api/v1/moderation/blocks", { userId: target });
    if (payload.ok !== true || payload.blocked !== true) {
      throw new PlayerSafetyApiError("Player safety returned an invalid block confirmation.", 502, "INVALID_RESPONSE");
    }
    return {
      ok: true,
      blocked: true,
      ...(payload.alreadyBlocked === true ? { alreadyBlocked: true } : {})
    };
  }

  async unblockUser(userId: string): Promise<boolean> {
    const target = normalizeUserId(userId);
    const payload = await this.request(
      "DELETE",
      "/api/v1/moderation/blocks?userId=" + encodeURIComponent(target)
    );
    if (payload.ok !== true || typeof payload.unblocked !== "boolean") {
      throw new PlayerSafetyApiError("Player safety returned an invalid unblock confirmation.", 502, "INVALID_RESPONSE");
    }
    return payload.unblocked;
  }

  async reportUser(
    userId: string,
    reason: PlayerReportReason,
    details = ""
  ): Promise<PlayerSafetyReportResult> {
    const target = normalizeUserId(userId);
    if (!ALLOWED_REPORT_REASONS.has(reason)) throw new RangeError("A valid report reason is required.");
    if (typeof details !== "string" || details.length > 1000) {
      throw new RangeError("Report details must be 1,000 characters or fewer.");
    }
    const payload = await this.request("POST", "/api/v1/moderation/reports", {
      userId: target,
      reason,
      details
    });
    if (payload.ok !== true || typeof payload.duplicate !== "boolean" ||
        (!payload.duplicate && (typeof payload.reportId !== "string" || !payload.reportId))) {
      throw new PlayerSafetyApiError("Player safety returned an invalid report confirmation.", 502, "INVALID_RESPONSE");
    }
    return {
      ok: true,
      duplicate: payload.duplicate,
      ...(typeof payload.reportId === "string" ? { reportId: payload.reportId } : {})
    };
  }

  private async request(method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<Record<string, unknown>> {
    let token: string | null;
    try { token = await this.getAccessToken(); }
    catch {
      throw new PlayerSafetyApiError("Could not verify your ASTRIX account session.", 401, "AUTH_REQUIRED");
    }
    if (!token || !token.trim()) {
      throw new PlayerSafetyApiError("Sign in before changing player safety settings.", 401, "AUTH_REQUIRED");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const headers = new Headers({
        authorization: "Bearer " + token,
        accept: "application/json"
      });
      if (body !== undefined) headers.set("content-type", "application/json");
      const response = await this.fetcher(this.baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store"
      });

      let payload: Record<string, unknown> = {};
      try {
        const value = await response.json();
        if (value && typeof value === "object" && !Array.isArray(value)) {
          payload = value as Record<string, unknown>;
        }
      } catch {
        // Preserve the HTTP status even when a proxy returns non-JSON content.
      }

      if (!response.ok) {
        throw new PlayerSafetyApiError(
          typeof payload.error === "string" ? payload.error : "Player safety request failed.",
          response.status,
          typeof payload.code === "string" ? payload.code : undefined
        );
      }
      return payload;
    } catch (error) {
      if (error instanceof PlayerSafetyApiError) throw error;
      if (controller.signal.aborted) {
        throw new PlayerSafetyApiError("Player safety request timed out.", 408, "REQUEST_TIMEOUT");
      }
      throw new PlayerSafetyApiError("Could not reach player safety services.", 0, "NETWORK_ERROR");
    } finally {
      clearTimeout(timeout);
    }
  }
}
