import { describe, expect, it } from "vitest";
import { isSocialAuthProvider, parseSocialAuthProviders, SOCIAL_AUTH_PROVIDER_OPTIONS } from "./auth-providers";

describe("social authentication provider configuration", () => {
  it("keeps social sign-in disabled when no provider has been configured", () => {
    expect(parseSocialAuthProviders(undefined)).toEqual([]);
    expect(parseSocialAuthProviders("")).toEqual([]);
    expect(parseSocialAuthProviders("   ")).toEqual([]);
  });
  it("parses the Discord-first allowlist and removes duplicates", () => {
    expect(parseSocialAuthProviders("google,discord,discord")).toEqual(["discord", "google"]);
    expect(parseSocialAuthProviders(" GITHUB ; DISCORD ")).toEqual(["discord", "github"]);
  });
  it("ignores providers that Managed Auth does not support", () => {
    expect(parseSocialAuthProviders("discord,steam,twitch,oidc")).toEqual(["discord"]);
    expect(isSocialAuthProvider("discord")).toBe(true);
    expect(isSocialAuthProvider("oidc")).toBe(false);
  });
  it("keeps a stable display order for future provider expansion", () => {
    expect(parseSocialAuthProviders("vercel,apple,microsoft,github,google,discord"))
      .toEqual(["discord", "google", "github", "microsoft", "apple", "vercel"]);
    expect(SOCIAL_AUTH_PROVIDER_OPTIONS.map((provider) => provider.id))
      .toEqual(["discord", "google", "github", "microsoft", "apple", "vercel"]);
  });
});
