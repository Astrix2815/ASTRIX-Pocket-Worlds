# Pocket Worlds authentication

## Identity model
Pocket Worlds uses **Neon Managed Better Auth** as the canonical account system.
The app and API use the Neon Auth user subject (`sub`) as the stable player ID.
Discord is the first social provider; email/password remains a fallback. Google,
GitHub, Microsoft, Apple and Vercel are supported by the same provider-neutral
client interface and can be enabled later without changing world ownership,
cloud-save records or the realtime JWT verifier.

This is social-provider expansion inside one identity system. A completely
different identity service in the future would require an explicit API token
issuer/JWKS and account-ID migration; it is not enabled by adding an arbitrary
provider name to the frontend.

## Configure Discord
1. Create an OAuth2 application in the
   [Discord Developer Portal](https://discord.com/developers/applications).
2. Under OAuth2, copy its Client ID and Client Secret. Do not put the secret in
   frontend variables, GitHub variables, source code or the repository.
3. Add this exact redirect URI to the Discord application's OAuth2 Redirects:

   `https://ep-lucky-frog-bic4q1rn.neonauth.c-5.ap-southeast-1.aws.neon.tech/pocket_worlds/auth/callback/discord`

   The pattern is `{NEON_AUTH_BASE_URL}/callback/discord`; use the current
   active branch's exact Neon Auth base URL if the project is moved or branched.
4. In the Neon project `astrix-pocket-worlds`, default branch `main`, add the
   Discord social provider to Neon Auth using the Discord Client ID and Client
   Secret. The Neon Console or Neon CLI can do this; with Neon CLI 9.5.0+ the
   command is:

   ```sh
   neon neon-auth oauth-provider add \
     --provider-id discord \
     --oauth-client-id YOUR_DISCORD_CLIENT_ID \
     --oauth-client-secret-file /secure/path/discord-client-secret.txt
   ```

   Store the secret file securely and delete it when no longer needed. Never
   commit it. Discord must return a verified email address; accounts without
   an email or with an unverified email cannot complete the expected account
   linking flow.
5. Add `discord` to the GitHub Actions repository variable
   `AUTH_SOCIAL_PROVIDERS`. The Cloudflare deployment workflow passes this
   non-secret allowlist into `VITE_AUTH_SOCIAL_PROVIDERS` at build time.
   For local development, set `VITE_AUTH_SOCIAL_PROVIDERS=discord` in an
   untracked `frontend/.env.local`.
6. Add the final frontend origin (scheme + host, no path) to Neon Auth trusted
   origins and to the Neon Function `ALLOWED_ORIGINS` / Cloudflare Worker
   `GAME_ORIGINS`. The live Neon Auth configuration was checked directly on
   23 Dec 2026: `allow_localhost=false`; only the canonical game Worker
   origin `https://astrix-pocket-worlds.chillchill1825.workers.dev` and the
   legacy realtime Worker origin are trusted. The same two HTTPS origins are
   present in the Neon Function CORS allowlist. GitHub Actions run
   `51364042050` passed all four jobs for the latest functional `main`
   baseline `2f1300be53b70c79729626bda24046edc4be6336`. The last independently
   confirmed Production Worker version remains
   `38a25346-9b9b-4764-a50a-12ec6d3e0810`; a newer Cloudflare Production
   deployment has not been verified. The real Discord browser redirect,
   session restoration and protected API call still need verification with an
   actual player account.

## Adding another provider
Set the allowlist to a comma-separated list, for example:

```text
AUTH_SOCIAL_PROVIDERS=discord,google,github
```

Then add each provider's OAuth client credentials in Neon Auth. The current
Managed Auth integration supports Discord, Google, GitHub, Microsoft, Apple
and Vercel. The UI only displays Discord by default; other providers appear
when explicitly allowlisted. Provider secrets remain in Neon Auth. The
frontend receives only provider IDs, which are not secrets.

The Managed Auth client uses `signIn.social({ provider, callbackURL })`.
After OAuth, Neon Auth issues the same kind of signed session JWT used by
email/password login. The API does not trust a client-provided provider name or
player ID; it verifies the JWT and derives ownership from its signed subject.

## Verification checklist

Before public release of Discord sign-in:

- Discord OAuth2 callback URI exactly matches the active Neon Auth callback.
- Discord is present in Neon Auth's configured social provider list.
- The actual frontend origin is trusted by Neon Auth.
- The frontend build includes `VITE_AUTH_SOCIAL_PROVIDERS=discord`.
- New Discord sign-in succeeds, the browser session survives reload, sign-out
  clears the local session, and an authenticated cloud API call succeeds.
- Existing email/password accounts are tested separately. Account linking must
  be verified with a Discord account whose email is marked verified by Discord.
- The Worker and Neon Function are configured for the same Neon Auth issuer
  and JWKS URL.

The Discord provider is configured with the project's own Client ID and
Client Secret in Neon Auth. The frontend allowlist is `discord` in the production
build configuration. Email/password remains available as the fallback.
Production currently uses Neon's shared sender `auth@mail.myneon.app`;
email verification on signup/sign-in is disabled and `require_email_verification`
is false. This is a testing configuration, not a production email setup:
configure a verified custom SMTP provider and enable/verify the intended
email-verification policy before broad public signup. The actual Discord
browser redirect, session restore and protected API round-trip must still be
tested before public release; no OAuth secret is stored in Git.
