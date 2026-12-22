export const SOCIAL_AUTH_PROVIDER_OPTIONS = [
  { id: "discord", label: "Discord", translationKey: "Continue with Discord" },
  { id: "google", label: "Google", translationKey: "Continue with Google" },
  { id: "github", label: "GitHub", translationKey: "Continue with GitHub" },
  { id: "microsoft", label: "Microsoft", translationKey: "Continue with Microsoft" },
  { id: "apple", label: "Apple", translationKey: "Continue with Apple" },
  { id: "vercel", label: "Vercel", translationKey: "Continue with Vercel" }
] as const;

export type SocialAuthProvider = (typeof SOCIAL_AUTH_PROVIDER_OPTIONS)[number]["id"];

const SUPPORTED_PROVIDERS = new Set<string>(
  SOCIAL_AUTH_PROVIDER_OPTIONS.map((provider) => provider.id)
);

export function parseSocialAuthProviders(value: string | null | undefined): SocialAuthProvider[] {
  const requested = new Set(
    String(value ?? "")
      .split(/[\s,;]+/)
      .map((provider) => provider.trim().toLowerCase())
      .filter((provider) => provider.length > 0 && SUPPORTED_PROVIDERS.has(provider))
  );
  return SOCIAL_AUTH_PROVIDER_OPTIONS.filter((provider) => requested.has(provider.id)).map((provider) => provider.id);
}

export function isSocialAuthProvider(value: string): value is SocialAuthProvider {
  return SUPPORTED_PROVIDERS.has(value);
}
