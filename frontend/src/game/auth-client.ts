import { createAuthClient } from "@neon/auth";
import { BetterAuthVanillaAdapter } from "@neon/auth/vanilla/adapters";
import { CloudWorldsClient } from "./cloud-worlds";
import { PlayerAssetsClient } from "./player-assets";
import { PlayerSaveCloudClient } from "./player-save-cloud";
import { PlayerSafetyClient } from "./player-safety";
import { AstrixMuseumBridgeClient, parseAstrixMuseumPublicShare, type AstrixMuseumPublicShare } from "./astrix-museum-bridge";
import { AstrixArcadeWebClient } from "./astrix-arcade-web";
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

/** Return the browser Arcade adapter; the Neon Function keeps the Bot bridge secret server-side. */
export function getAstrixArcadeWebClient(): AstrixArcadeWebClient {
  if (!cloudApiUrl) {
    throw new Error("The ASTRIX Arcade bridge is not configured for this build.");
  }
  if (!astrixArcadeWebClient) {
    astrixArcadeWebClient = new AstrixArcadeWebClient(cloudApiUrl, getFreshAccessToken);
  }
  return astrixArcadeWebClient;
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

/** Revoke public Museum links before unlinking; retain another login method. */
export async function unlinkDiscordAccount(): Promise<number> {
  const auth = getAuthClient();
  const accountsResult = await auth.listAccounts();
  if (accountsResult.error) throw accountsResult.error;
  const accounts = accountsResult.data ?? [];
  const discord = accounts.find((account) => account.providerId === "discord");
  if (!discord) return 0;
  if (!accounts.some((account) => account.providerId !== "discord")) {
    throw new Error("Add another sign-in method before unlinking Discord so you do not lose access to Pocket Worlds.");
  }
  const revokedCount = await getAstrixMuseumBridgeClient().revokeAllPublicShares();
  const result = await auth.unlinkAccount({ accountId: discord.id });
  if (result.error) {
    throw new Error("Public Museum links were revoked, but the Discord account could not be unlinked: " + result.error.message);
  }
  return revokedCount;
}

/** Public visitor pages use a bearer URL only; no Pocket Worlds or Discord identity is sent. */
export async function getAstrixMuseumPublicVisitorShare(token: string): Promise<AstrixMuseumPublicShare> {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new TypeError("Museum visitor link is invalid.");
  if (!cloudApiUrl) throw new Error("The ASTRIX Museum bridge is not configured for this build.");
  let response: Response;
  try {
    const visitorEndpoint = new URL("/api/pocket-worlds/museum/visitor", cloudApiUrl).toString();
    response = await fetch(visitorEndpoint, {
      method: "GET",
      headers: { accept: "application/json", authorization: "Bearer " + token },
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer"
    });
  } catch {
    throw new Error("The public ASTRIX Museum could not be reached.");
  }
  if (!response.ok) {
    if (response.status === 404) throw new Error("This Museum visitor link has expired or was revoked.");
    throw new Error("The public ASTRIX Museum could not be loaded.");
  }
  return parseAstrixMuseumPublicShare(await response.json());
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
