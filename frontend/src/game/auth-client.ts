import { createAuthClient } from "@neon/auth";
import { BetterAuthVanillaAdapter } from "@neon/auth/vanilla/adapters";
import { CloudWorldsClient } from "./cloud-worlds";
import { PlayerAssetsClient } from "./player-assets";
import { PlayerSaveCloudClient } from "./player-save-cloud";
import { PlayerSafetyClient } from "./player-safety";
import { AstrixMuseumBridgeClient, AstrixMuseumPublicClient } from "./astrix-museum-bridge";
import { AstrixArcadeWebClient } from "./astrix-arcade-bridge";
import { parseSocialAuthProviders, type SocialAuthProvider } from "./auth-providers";

// Online identity and cloud storage are opt-in deployment settings. Never let
// an unconfigured production build silently send new players to a shared test
// backend. Local/offline play remains available when these values are empty.
const authUrl = String(import.meta.env.VITE_NEON_AUTH_URL ?? "").trim();
const cloudApiUrl = String(import.meta.env.VITE_CLOUD_API_URL ?? "").trim();
const configuredSocialProviders = parseSocialAuthProviders(String(import.meta.env.VITE_AUTH_SOCIAL_PROVIDERS ?? ""));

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
let playerSaveCloudClient: PlayerSaveCloudClient | null = null;
let playerSafetyClient: PlayerSafetyClient | null = null;
let astrixMuseumBridgeClient: AstrixMuseumBridgeClient | null = null;
let astrixMuseumPublicClient: AstrixMuseumPublicClient | null = null;
let astrixArcadeWebClient: AstrixArcadeWebClient | null = null;

export function getAuthClient(): ManagedAuthClient {
  if (!authClient) authClient = createManagedAuthClient();
  return authClient;
}

type ManagedSocialAuthProvider = Parameters<ManagedAuthClient["signIn"]["social"]>[0]["provider"];

export function isAuthConfigured(): boolean { return Boolean(authUrl); }
export function getConfiguredSocialProviders(): SocialAuthProvider[] { return [...configuredSocialProviders]; }
export function isSocialProviderConfigured(provider: SocialAuthProvider): boolean {
  return configuredSocialProviders.includes(provider);
}

export async function signInWithSocialProvider(provider: SocialAuthProvider): Promise<void> {
  if (!isAuthConfigured()) throw new Error("Online sign-in is not configured for this build.");
  if (!isSocialProviderConfigured(provider)) throw new Error("This social sign-in provider is not enabled for this deployment.");
  const auth = getAuthClient();
  const callbackURL = new URL(window.location.pathname, window.location.origin).toString();
  const result = await auth.signIn.social({ provider: provider as ManagedSocialAuthProvider, callbackURL });
  if (result.error) throw result.error;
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

export function getPlayerSaveCloudClient(): PlayerSaveCloudClient {
  if (!cloudApiUrl) {
    throw new Error("Cloud Player Save is not configured for this build.");
  }
  if (!playerSaveCloudClient) {
    playerSaveCloudClient = new PlayerSaveCloudClient(cloudApiUrl, getFreshAccessToken);
  }
  return playerSaveCloudClient;
}

export function getPlayerSafetyClient(): PlayerSafetyClient {
  if (!cloudApiUrl) {
    throw new Error("Player safety services are not configured for this build.");
  }
  if (!playerSafetyClient) {
    playerSafetyClient = new PlayerSafetyClient(cloudApiUrl, getFreshAccessToken);
  }
  return playerSafetyClient;
}

/** Return a Museum client that sends a short-lived Managed Auth token only to the Pocket Worlds API. */
export function getAstrixArcadeWebClient(): AstrixArcadeWebClient {
  if (!cloudApiUrl) {
    throw new Error("ASTRIX Arcade browser sessions are not configured for this build.");
  }
  if (!astrixArcadeWebClient) {
    astrixArcadeWebClient = new AstrixArcadeWebClient(cloudApiUrl, getFreshAccessToken);
  }
  return astrixArcadeWebClient;
}

export function getAstrixMuseumPublicClient(): AstrixMuseumPublicClient {
  if (!cloudApiUrl) {
    throw new Error("The ASTRIX Museum visitor service is not configured for this build.");
  }
  if (!astrixMuseumPublicClient) {
    astrixMuseumPublicClient = new AstrixMuseumPublicClient(cloudApiUrl, (url, init) =>
      fetch(url, { ...init, credentials: "omit" }));
  }
  return astrixMuseumPublicClient;
}

export function getAstrixMuseumBridgeClient(): AstrixMuseumBridgeClient {
  if (!cloudApiUrl) {
    throw new Error("The ASTRIX Museum bridge is not configured for this build.");
  }
  if (!astrixMuseumBridgeClient) {
    astrixMuseumBridgeClient = new AstrixMuseumBridgeClient(cloudApiUrl, async (url, init) => {
      const token = await getFreshAccessToken();
      if (!token) throw new Error("Sign in to Pocket Worlds before connecting the ASTRIX Museum.");
      return fetch(url, {
        ...init,
        credentials: "omit",
        headers: {
          ...init?.headers,
          authorization: "Bearer " + token
        }
      });
    });
  }
  return astrixMuseumBridgeClient;
}

/** Attach the Discord provider identity to the current Pocket Worlds account. */
export async function linkDiscordAccount(): Promise<void> {
  if (!isAuthConfigured()) {
    throw new Error("Pocket Worlds account sign-in is not configured for this deployment.");
  }
  const auth = getAuthClient();
  const result = await auth.linkSocial({
    provider: "discord" as ManagedSocialAuthProvider,
    callbackURL: new URL(window.location.pathname + window.location.search, window.location.origin).toString()
  });
  if (result.error) throw result.error;
}

export async function unlinkDiscordAccount(): Promise<void> {
  if (!isAuthConfigured()) {
    throw new Error("Pocket Worlds account sign-in is not configured for this deployment.");
  }
  const auth = getAuthClient();
  const accounts = await auth.listAccounts();
  if (accounts.error) throw accounts.error;
  const discord = accounts.data?.find((account) => account.providerId === "discord");
  if (!discord) return;
  const result = await auth.unlinkAccount({ accountId: discord.id });
  if (result.error) throw result.error;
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
