export interface PlayerCloudAsset {
  id: string;
  contentType: "image/png" | "image/jpeg" | "image/webp";
  byteSize: number;
  width: number;
  height: number;
  createdAt: string;
  status: "uploading" | "pending" | "ready" | "deleting";
}

export class PlayerAssetsApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "PlayerAssetsApiError";
    this.status = status;
    this.code = code;
  }
}

export type PlayerAssetsFetch = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const ASSET_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export class PlayerAssetsClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => Promise<string | null>;
  private readonly fetcher: PlayerAssetsFetch;

  constructor(
    baseUrl: string,
    getAccessToken: () => Promise<string | null>,
    fetcher: PlayerAssetsFetch = fetch
  ) {
    const raw = String(baseUrl ?? "").trim();
    if (!raw) throw new Error("Cloud API is not configured.");
    let parsed: URL;
    try { parsed = new URL(raw); }
    catch { throw new Error("Cloud API URL is invalid."); }
    if (parsed.protocol !== "https:" &&
        parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      throw new Error("Cloud API must use HTTPS outside localhost.");
    }
    this.baseUrl = parsed.toString().replace(/\/+$/, "");
    this.getAccessToken = getAccessToken;
    this.fetcher = fetcher;
  }

  async list(): Promise<PlayerCloudAsset[]> {
    const result = await this.requestJson<{ assets: PlayerCloudAsset[] }>("/api/v1/assets");
    return result.assets;
  }

  async upload(blob: Blob): Promise<PlayerCloudAsset> {
    if (!(blob instanceof Blob) || blob.size < 1 || blob.size > MAX_UPLOAD_BYTES) {
      throw new PlayerAssetsApiError("Images must be non-empty and 8 MB or smaller.", 400, "INVALID_UPLOAD");
    }
    const contentType = blob.type.toLowerCase();
    if (!ALLOWED_TYPES.has(contentType)) {
      throw new PlayerAssetsApiError("Only PNG, JPEG and WebP images are supported.", 415, "UNSUPPORTED_MEDIA_TYPE");
    }
    const result = await this.requestJson<{ asset: PlayerCloudAsset }>("/api/v1/assets", {
      method: "POST",
      headers: { "content-type": contentType },
      body: blob,
      timeoutMs: 60_000
    });
    return result.asset;
  }

  async download(id: string): Promise<Blob> {
    return this.request(this.assetPath(id), { method: "GET" }, async (response) => {
      const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
      if (!contentType || !ALLOWED_TYPES.has(contentType)) {
        throw new PlayerAssetsApiError("Cloud image has an unsupported content type.", 502, "INVALID_ASSET_RESPONSE");
      }
      const blob = await response.blob();
      if (blob.size < 1 || blob.size > MAX_UPLOAD_BYTES) {
        throw new PlayerAssetsApiError("Cloud image size is invalid.", 502, "INVALID_ASSET_RESPONSE");
      }
      return blob.type === contentType ? blob : new Blob([blob], { type: contentType });
    });
  }

  async delete(id: string): Promise<void> {
    await this.requestJson<{ ok: boolean }>(this.assetPath(id), { method: "DELETE" });
  }

  private assetPath(id: string): string {
    const normalized = String(id ?? "").trim();
    if (!ASSET_ID_PATTERN.test(normalized)) {
      throw new PlayerAssetsApiError("Cloud image ID is invalid.", 400, "INVALID_ASSET_ID");
    }
    return "/api/v1/assets/" + encodeURIComponent(normalized);
  }

  private async requestJson<T>(
    path: string,
    options: { method?: string; headers?: HeadersInit; body?: BodyInit; timeoutMs?: number } = {}
  ): Promise<T> {
    return this.request(path, options, async (response, signal) => {
      try {
        return await response.json() as T;
      } catch (error) {
        if (signal.aborted) throw error;
        throw new PlayerAssetsApiError("Cloud asset service returned an invalid response.", 502, "INVALID_RESPONSE");
      }
    });
  }

  private async request<T>(
    path: string,
    options: { method?: string; headers?: HeadersInit; body?: BodyInit; timeoutMs?: number } = {},
    consume: (response: Response, signal: AbortSignal) => Promise<T>
  ): Promise<T> {
    const token = await this.getAccessToken();
    if (!token || !token.trim()) {
      throw new PlayerAssetsApiError("Sign in before using cloud Character Library.", 401, "AUTH_REQUIRED");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
    try {
      const headers = new Headers(options.headers);
      headers.set("authorization", "Bearer " + token);
      headers.set("accept", "application/json, image/png, image/jpeg, image/webp");
      const response = await this.fetcher(this.baseUrl + path, {
        method: options.method ?? "GET",
        headers,
        ...(options.body === undefined ? {} : { body: options.body }),
        signal: controller.signal,
        cache: "no-store"
      });
      if (!response.ok) {
        let message = "Cloud image request failed.";
        let code: string | undefined;
        try {
          const payload = await response.json() as { error?: unknown; code?: unknown };
          if (typeof payload.error === "string") message = payload.error;
          if (typeof payload.code === "string") code = payload.code;
        } catch {
          if (controller.signal.aborted) throw new Error("Cloud image response timed out.");
          // Keep the HTTP status even if an upstream proxy returned plain text.
        }
        if (controller.signal.aborted) throw new Error("Cloud image response timed out.");
        throw new PlayerAssetsApiError(message, response.status, code);
      }
      return await consume(response, controller.signal);
    } catch (error) {
      if (error instanceof PlayerAssetsApiError) throw error;
      if (controller.signal.aborted) {
        throw new PlayerAssetsApiError("Cloud image request timed out. Your local image is still safe.", 408, "REQUEST_TIMEOUT");
      }
      throw new PlayerAssetsApiError("Could not reach cloud image storage. Your local image is still available.", 0, "NETWORK_ERROR");
    } finally {
      clearTimeout(timeout);
    }
  }
}
