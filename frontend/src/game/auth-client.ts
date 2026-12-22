import { createAuthClient } from "@neon/auth";
import { CloudWorldsClient } from "./cloud-worlds";

const authUrl = String(import.meta.env.VITE_NEON_AUTH_URL ?? "").trim();
const cloudApiUrl = String(import.meta.env.VITE_CLOUD_API_URL ?? "").trim();

let authClient: ReturnType<typeof createAuthClient> | null = null;
let cloudClient: CloudWorldsClient | null = null;

export function getAuthClient(): ReturnType<typeof createAuthClient> {
  if (!authUrl) {
    throw new Error("Neon Auth is not configured for this build.");
  }
  if (!authClient) authClient = createAuthClient(authUrl);
  return authClient;
}

export async function getFreshAccessToken(): Promise<string | null> {
  const auth = getAuthClient();
  const result = await auth.token();
  if (result.error) throw result.error;
  return result.data?.token ?? null;
}

export function getCloudWorldsClient(): CloudWorldsClient {
  if (!cloudApiUrl) {
    throw new Error("Cloud world storage is not configured for this build.");
  }
  if (!cloudClient) cloudClient = new CloudWorldsClient(cloudApiUrl, getFreshAccessToken);
  return cloudClient;
}

export function isOnlineAccountConfigured(): boolean {
  return Boolean(authUrl && cloudApiUrl);
}
