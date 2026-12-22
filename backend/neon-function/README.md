# ASTRIX Pocket Worlds API — Neon Function

The world-save REST API runs in Neon Functions in the same Singapore region as
the Pocket Worlds Postgres database. It is separate from the Cloudflare
Durable Objects realtime plane.

## Routes

- `GET /health`
- `GET /api/worlds`
- `GET /api/worlds/public`
- `POST /api/worlds`
- `GET /api/worlds/:id`
- `PUT /api/worlds/:id`
- `DELETE /api/worlds/:id`
- `GET|POST|DELETE /api/worlds/:id/members`
- `GET /api/worlds/:id/revisions`
- `POST /api/worlds/:id/restore`

The live function deployment:

```text
https://br-rough-cloud-biqpzwcx-worldapi.compute.c-5.ap-southeast-1.aws.neon.tech/
```

The current function's `/health` endpoint is deployed. Direct HTTP verification
from the current tooling session was unavailable, so this URL must still be
checked from a browser or the eventual frontend host before launch.

Every `/api` route requires a signed Neon Managed Better Auth EdDSA JWT. The
function verifies the signature against Neon Auth JWKS, issuer, expiry, nbf,
subject and authenticated role. It uses only the verified JWT subject as the
player identity and ignores client-supplied owner IDs.

## Runtime configuration

Neon injects `DATABASE_URL`, `NEON_AUTH_BASE_URL` and
`NEON_AUTH_JWKS_URL`. `ALLOWED_ORIGINS` is a readable Function config value
containing exact comma-separated browser origins (scheme + host + optional
port, no path). It currently permits only `http://localhost:5173`.

The Neon Function runtime injects the branch database connection. The API does
not ship a second database password. Every API query is executed in a
transaction after `SET LOCAL ROLE pocket_worlds_api`; the role has CRUD access
only to the `public` schema and cannot read `neon_auth`. Multi-statement world
creation, save, restore and member changes keep the role switch and all writes
inside one database transaction.

The database role was verified independently with Postgres:
`current_user = pocket_worlds_api` after `SET LOCAL ROLE`, while access to
`neon_auth` is denied. This keeps account/session tables outside the world API.

## Provisioned resources

- Neon project: `astrix-pocket-worlds`
- Region: `aws-ap-southeast-1` (Singapore)
- Postgres 18; database: `pocket_worlds`
- Managed Better Auth app name: `ASTRIX Pocket Worlds`
- Function slug: `worldapi`; runtime: `nodejs24`
- Compute autoscaling: 0.25–2 CU; Free tier scale-to-zero remains enabled.
- Private object storage bucket: `player-assets` (signed upload/download
  endpoints are not wired yet).

The existing schema in `backend/migrations/0001_cloud_worlds.sql` has been
applied to this project's main branch:
`pocket_worlds`, `pocket_world_members`, `pocket_world_revisions` and
`pocket_world_visits`, with indexes and an update timestamp trigger.

## Quotas and scaling

Neon Functions scale on demand and run next to Postgres. The API is only for
explicit world create/load/save/share/revision operations. Do not send every
movement, presence update, emote or NPC chat token to Postgres. The realtime
plane shards by room ID in Cloudflare Durable Objects.

On the Free plan, the database compute can suspend after inactivity and needs
to wake on the next request. The user experience should preserve local play
while cloud requests wake/retry; do not send repeated autosave writes every
movement frame. Monitor compute-hours, egress, Function invocation and waiting
capacity as player population grows.

## Authentication and release hardening

- Neon Auth email/password signup is enabled; email verification is currently
  off for initial testing. Shared SMTP is development-only; configure custom
  SMTP and verify signup before public launch.
- Only localhost is presently trusted/configured. Add the final frontend origin
  to Neon Auth trusted domains and Function `ALLOWED_ORIGINS` before launch.
- Add the frontend sign-up/sign-in UI, session restore and protected route.
- Wire the frontend's typed `CloudWorldsClient` to create/load/save/share.
- Configure production origin rate limits at the edge. The native Function URL
  remains public; JWT and resource authorization are enforced inside the
  Function.
- Load-test save/load concurrency and monitor quota/egress before inviting
  many players.

## Test locally

```sh
npm install
npm test
node --check index.js
```

The CI workflow runs the JWT/API tests and checks the Function entrypoint.
