import { createAuthClient } from "@neon/auth";
import { BetterAuthVanillaAdapter } from "@neon/auth/vanilla/adapters";
import { CloudWorldsClient } from "./cloud-worlds";

// These public URLs point to the provisioned Singapore test backend.
 // Production builds should override them with their own VITE_* values once the
 // public frontend origin has been added to Neon Auth and Function CORS.
const DEFAULT_NEON_AUTH_URL =
  "https://ep-lucky-frog-bic4q1rn.neonauth.c-5.ap-southeast-1.aws.neon.tech/pocket_worlds/auth";
const DEFAULT_CLOUD_API_URL =
  "https://br-rough-cloud-biqpzwcx-worldapi.compute.c-5.ap-southeast-1.aws.neon.tech/";

const authUrl = String(import.meta.env.VITE_NEON_AUTH_URL ?? DEFAULT_NEON_AUTH_URL).trim();
const cloudApiUrl = String(import.meta.env.VITE_CLOUD_API_URL ?? DEFAULT_CLOUD_API_URL).trim();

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

export function isOnlineAccountConfigured(): boolean {
  return Boolean(authUrl && cloudApiUrl);
}
