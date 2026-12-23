export type CloudWorldVisibility = "private" | "unlisted" | "public";
export type CloudWorldRole = "owner" | "editor" | "visitor";

export interface CloudWorldSummary {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  visibility: CloudWorldVisibility;
  version: number;
  role: CloudWorldRole | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface CloudWorld<TDocument = unknown> extends CloudWorldSummary {
  document: TDocument;
}

export interface CloudWorldRevision {
  version: number;
  created_by: string;
  created_at: string;
}

export interface CloudWorldMember {
  user_id: string;
  role: CloudWorldRole;
  added_by: string;
  created_at: string;
}

export interface CreateCloudWorldInput<TDocument> {
  name: string;
  description?: string;
  visibility?: CloudWorldVisibility;
  document: TDocument;
}

export interface SaveCloudWorldInput<TDocument> {
  baseVersion: number;
  document: TDocument;
  name?: string;
  description?: string;
  visibility?: CloudWorldVisibility;
}

export class CloudWorldApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly currentVersion?: number;

  constructor(message: string, status: number, code?: string, currentVersion?: number) {
    super(message);
    this.name = "CloudWorldApiError";
    this.status = status;
    this.code = code;
    this.currentVersion = currentVersion;
  }
}

export type CloudFetch = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

export class CloudWorldsClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => Promise<string | null>;
  private readonly fetcher: CloudFetch;

  constructor(
    baseUrl: string,
    getAccessToken: () => Promise<string | null>,
    fetcher: CloudFetch = fetch
  ) {
    const raw = String(baseUrl ?? "").trim();
    if (!raw) throw new Error("Cloud API is not configured.");
    let parsed: URL;
    try { parsed = new URL(raw); }
    catch { throw new Error("Cloud API URL is invalid."); }
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      throw new Error("Cloud API must use HTTPS outside localhost.");
    }
    this.baseUrl = parsed.toString().replace(/\/+$/, "");
    this.getAccessToken = getAccessToken;
    this.fetcher = fetcher;
  }

  async list(): Promise<CloudWorldSummary[]> {
    const result = await this.request<{ worlds: CloudWorldSummary[] }>("/api/v1/worlds");
    return result.worlds;
  }

  async listPublic(): Promise<Array<Pick<CloudWorldSummary, "id" | "name" | "description" | "updatedAt" | "version">>> {
    const result = await this.request<{ worlds: Array<Pick<CloudWorldSummary, "id" | "name" | "description" | "updatedAt" | "version">> }>("/api/v1/worlds/public");
    return result.worlds;
  }

  async create<TDocument>(input: CreateCloudWorldInput<TDocument>): Promise<CloudWorld<TDocument>> {
    const result = await this.request<{ world: CloudWorld<TDocument> }>("/api/v1/worlds", {
      method: "POST",
      body: input
    });
    return result.world;
  }

  async get<TDocument = unknown>(id: string): Promise<CloudWorld<TDocument>> {
    const result = await this.request<{ world: CloudWorld<TDocument> }>(this.worldPath(id));
    return result.world;
  }

  async save<TDocument>(id: string, input: SaveCloudWorldInput<TDocument>): Promise<CloudWorld<TDocument>> {
    const result = await this.request<{ world: CloudWorld<TDocument> }>(this.worldPath(id), {
      method: "PUT",
      body: input
    });
    return result.world;
  }

  async revisions(id: string): Promise<CloudWorldRevision[]> {
    const result = await this.request<{ revisions: CloudWorldRevision[] }>(this.worldPath(id, "revisions"));
    return result.revisions;
  }

  async restore<TDocument>(id: string, baseVersion: number, targetVersion: number): Promise<CloudWorld<TDocument>> {
    const result = await this.request<{ world: CloudWorld<TDocument> }>(this.worldPath(id, "restore"), {
      method: "POST",
      body: { baseVersion, targetVersion }
    });
    return result.world;
  }

  async members(id: string): Promise<CloudWorldMember[]> {
    const result = await this.request<{ members: CloudWorldMember[] }>(this.worldPath(id, "members"));
    return result.members;
  }

  async share(id: string, userId: string, role: "editor" | "visitor"): Promise<void> {
    await this.request(this.worldPath(id, "members"), {
      method: "POST",
      body: { userId, role }
    });
  }

  async removeMember(id: string, userId: string): Promise<void> {
    await this.request(this.worldPath(id, "members") + "?userId=" + encodeURIComponent(userId), {
      method: "DELETE"
    });
  }

  async delete(id: string): Promise<void> {
    await this.request(this.worldPath(id), { method: "DELETE" });
  }

  private worldPath(id: string, action?: string): string {
    const normalized = String(id ?? "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(normalized)) {
      throw new Error("Cloud world ID is invalid.");
    }
    return "/api/v1/worlds/" + encodeURIComponent(normalized) + (action ? "/" + action : "");
  }

  private async request<T = { ok: boolean }>(
    path: string,
    options: { method?: string; body?: unknown } = {}
  ): Promise<T> {
    const token = await this.getAccessToken();
    if (!token || !token.trim()) {
      throw new CloudWorldApiError("Sign in to your ASTRIX account before using cloud worlds.", 401, "AUTH_REQUIRED");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const headers = new Headers({
        authorization: "Bearer " + token,
        accept: "application/json"
      });
      if (options.body !== undefined) headers.set("content-type", "application/json");
      const response = await this.fetcher(this.baseUrl + path, {
        method: options.method ?? "GET",
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
        cache: "no-store"
      });

      let payload: Record<string, unknown> = {};
      try {
        const value = await response.json();
        if (value && typeof value === "object" && !Array.isArray(value)) payload = value as Record<string, unknown>;
      } catch {
        // The status below is still reported even if a proxy returns a non-JSON error.
      }

      if (!response.ok) {
        const message = typeof payload.error === "string" ? payload.error : "Cloud world request failed.";
        throw new CloudWorldApiError(
          message,
          response.status,
          typeof payload.code === "string" ? payload.code : undefined,
          Number.isInteger(payload.currentVersion) ? payload.currentVersion as number : undefined
        );
      }
      return payload as T;
    } catch (error) {
      if (error instanceof CloudWorldApiError) throw error;
      if (controller.signal.aborted) {
        throw new CloudWorldApiError("Cloud world request timed out. Your local world is still safe.", 408, "REQUEST_TIMEOUT");
      }
      throw new CloudWorldApiError(
        "Could not reach cloud storage. Your local world is still available.",
        0,
        "NETWORK_ERROR"
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}
