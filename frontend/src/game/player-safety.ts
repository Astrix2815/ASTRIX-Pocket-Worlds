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
const PUBLIC_ACCOUNT_ID_PATTERN = /^pw_[0-9a-f]{32}$/;
const ALLOWED_REPORT_REASONS = new Set<PlayerReportReason>([
  "harassment",
  "spam",
  "inappropriate_content",
  "impersonation",
  "cheating",
  "other"
]);

function normalizePublicAccountId(value: string): string {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (!PUBLIC_ACCOUNT_ID_PATTERN.test(normalized)) {
    throw new RangeError("A valid public player account ID is required.");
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

  async getOwnerAdminRole(): Promise<{ role: "owner"; capabilities: string[] }> {
    const payload = await this.request("GET", "/api/v1/moderation/admin/owner");
    if (payload.role !== "owner" || payload.isOwner !== true ||
        !Array.isArray(payload.capabilities) ||
        !payload.capabilities.every((item) => typeof item === "string")) {
      throw new PlayerSafetyApiError("The server returned an invalid Owner role.", 502, "INVALID_RESPONSE");
    }
    return { role: "owner", capabilities: [...payload.capabilities] as string[] };
  }

  async getPublicAccountId(): Promise<string> {
    const payload = await this.request("GET", "/api/v1/moderation/identity");
    if (typeof payload.accountId !== "string" ||
        !PUBLIC_ACCOUNT_ID_PATTERN.test(payload.accountId)) {
      throw new PlayerSafetyApiError(
        "Player safety returned an invalid public account ID.",
        502,
        "INVALID_RESPONSE"
      );
    }
    return payload.accountId;
  }

  async listBlockedUsers(): Promise<string[]> {
    const payload = await this.request("GET", "/api/v1/moderation/blocks");
    if (!Array.isArray(payload.blockedAccountIds) ||
        payload.blockedAccountIds.length > MAX_BLOCKED_USERS ||
        !payload.blockedAccountIds.every((id) =>
          typeof id === "string" && PUBLIC_ACCOUNT_ID_PATTERN.test(id))) {
      throw new PlayerSafetyApiError(
        "Player safety returned an invalid block list.",
        502,
        "INVALID_RESPONSE"
      );
    }
    return [...new Set(payload.blockedAccountIds)];
  }

  async blockUser(accountId: string): Promise<PlayerSafetyWriteResult> {
    const target = normalizePublicAccountId(accountId);
    const payload = await this.request("POST", "/api/v1/moderation/blocks", { accountId: target });
    if (payload.ok !== true || payload.blocked !== true) {
      throw new PlayerSafetyApiError("Player safety returned an invalid block confirmation.", 502, "INVALID_RESPONSE");
    }
    return {
      ok: true,
      blocked: true,
      ...(payload.alreadyBlocked === true ? { alreadyBlocked: true } : {})
    };
  }

  async unblockUser(accountId: string): Promise<boolean> {
    const target = normalizePublicAccountId(accountId);
    const payload = await this.request(
      "DELETE",
      "/api/v1/moderation/blocks?accountId=" + encodeURIComponent(target)
    );
    if (payload.ok !== true || typeof payload.unblocked !== "boolean") {
      throw new PlayerSafetyApiError("Player safety returned an invalid unblock confirmation.", 502, "INVALID_RESPONSE");
    }
    return payload.unblocked;
  }

  async reportUser(
    accountId: string,
    reason: PlayerReportReason,
    details = ""
  ): Promise<PlayerSafetyReportResult> {
    const target = normalizePublicAccountId(accountId);
    if (!ALLOWED_REPORT_REASONS.has(reason)) throw new RangeError("A valid report reason is required.");
    if (typeof details !== "string" || details.length > 1000) {
      throw new RangeError("Report details must be 1,000 characters or fewer.");
    }
    const payload = await this.request("POST", "/api/v1/moderation/reports", {
      accountId: target,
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

  private async request(
    method: "GET" | "POST" | "DELETE",
    path: string,
    body?: unknown
  ): Promise<Record<string, unknown>> {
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
