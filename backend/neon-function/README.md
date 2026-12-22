# ASTRIX Pocket Worlds API — Neon Function

The world-save API runs in Neon Functions in the same Singapore region as the
Pocket Worlds Postgres database. It is separate from the realtime WebSocket
plane, which is handled by Cloudflare Durable Objects.

## Routes

- GET /health
- GET /api/worlds
- GET /api/worlds/public
- POST /api/worlds
- GET /api/worlds/:id
- PUT /api/worlds/:id
- DELETE /api/worlds/:id
- GET|POST|DELETE /api/worlds/:id/members
- GET /api/worlds/:id/revisions
- POST /api/worlds/:id/restore

Every /api route requires a signed Neon Managed Better Auth EdDSA JWT. The
function verifies the signature against Neon Auth JWKS, issuer, expiry, nbf,
subject and authenticated role. It uses the verified subject as the player
identity and ignores client-supplied owner IDs.

## Runtime configuration

Neon injects DATABASE_URL, NEON_AUTH_BASE_URL and NEON_AUTH_JWKS_URL.
ALLOWED_ORIGINS is a readable Function config variable containing exact
comma-separated browser origins (scheme + host + optional port, no path).
Use a dedicated DB role scoped only to the public schema for DATABASE_URL.

## Deploy

The project is provisioned in aws-ap-southeast-1 (Singapore), a supported
Neon Functions region.

Function slug: worldapi

Runtime: nodejs24

The function uses the existing `backend/migrations/0001_cloud_worlds.sql`
schema already applied to the main branch. For a first deployment, package
this directory as a ZIP with package.json, index.js and src/, then deploy it
with the Neon Functions API or CLI.

## Quotas and scaling

Neon Functions scale on demand and run next to Postgres. The Free plan has
monthly invocation and active/waiting compute allowances and a default
account-wide concurrency cap. Keep the API on save/load/share operations;
do not send every movement, emote or chat token through Postgres.

Realtime rooms are sharded by room ID in Cloudflare Durable Objects. This
keeps WebSocket fan-out, presence and voice signaling separate from database
writes. Clients must reconnect with a fresh Auth token after network loss.

## Security and production follow-up

- Production origins must be added to Neon Auth trusted domains and this
  function's ALLOWED_ORIGINS.
- Shared SMTP is for development; configure production SMTP and verify signup.
- Neon Function's native URL is public. Authentication is enforced by the
  function itself; add Cloudflare edge rate limiting when routing the public
  API through a Worker custom domain.
- Add user-facing sign-in/session UI and the cloud save/load controls in the
  frontend before launch.
- Load-test save/load concurrency and monitor quota/egress before inviting
  many players.
