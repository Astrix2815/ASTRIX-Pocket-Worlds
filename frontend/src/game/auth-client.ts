import { createAuthClient } from "@neon/auth";
import { BetterAuthVanillaAdapter } from "@neon/auth/vanilla/adapters";
import { CloudWorldsClient } from "./cloud-worlds";
import { PlayerAssetsClient } from "./player-assets";

// Online identity and cloud storage are opt-in deployment settings. Never let
// an unconfigured production build silently send new players to a shared test
// backend. Local/offline play remains available when these values are empty.
const authUrl = String(import.meta.env.VITE_NEON_AUTH_URL ?? "").trim();
const cloudApiUrl = String(import.meta.env.VITE_CLOUD_API_URL ?? "").trim();

const createManagedAuthClient = () => {
  if (!authUrl) {
    throw new Error("Neon Auth is not configured for this build.");
  }
  return createAuthClient(authUrl, {
    adapter: BetterAuthVanillaAdapter()
  });
};

type ManagedAuthClient = ReturnType<typeof createManagedAuthClient>;
let authClient: ManagedAuthClient | null = null;
let cloudClient: CloudWorldsClient | null = null;
let playerAssetsClient: PlayerAssetsClient | null = null;

export function getAuthClient(): ManagedAuthClient {
  if (!authClient) authClient = createManagedAuthClient();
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

export function getPlayerAssetsClient(): PlayerAssetsClient {
  if (!cloudApiUrl) {
    throw new Error("Cloud image storage is not configured for this build.");
  }
  if (!playerAssetsClient) {
    playerAssetsClient = new PlayerAssetsClient(cloudApiUrl, getFreshAccessToken);
  }
  return playerAssetsClient;
}

export function isOnlineAccountConfigured(): boolean {
  return Boolean(authUrl && cloudApiUrl);
}
