# Cloudflare Durable Objects realtime and cloud-world API

This Worker replaces the process-local room maps in `server/voice` and adds an
authenticated API backed by a dedicated Neon Postgres project.

## Architecture

- `GET /health`: service health.
- `WSS /lobby?roomId=<code>`: public Central Lobby presence, one Durable Object
  per lobby room.
- `WSS /voice?roomId=<code>`: WebRTC signaling, one Durable Object per voice
  room. Audio remains peer-to-peer.
- `GET /api/worlds`: list worlds owned by or shared with the signed-in player.
- `POST /api/worlds`: create a private world and initial revision.
- `GET /api/worlds/:id`: load an accessible world.
- `PUT /api/worlds/:id`: save with optimistic `baseVersion` concurrency; every
  successful save creates an immutable revision.
- `GET /api/worlds/:id/revisions` and `POST /api/worlds/:id/restore`: inspect
  or restore recent revisions.
- `GET|POST|DELETE /api/worlds/:id/members`: view membership, share by known
  user ID as editor/visitor, or remove a member. Only the owner changes
  membership.
- `DELETE /api/worlds/:id`: soft-delete an owned world.
- `GET /api/worlds/public`: list published worlds.

## Security model

The API rejects requests without a valid Neon Managed Better Auth JWT. The
Worker verifies the EdDSA signature against the project's HTTPS JWKS endpoint,
checks issuer, expiry, not-before, subject and the authenticated role, then
uses only the verified subject as owner/member identity. Client-supplied owner
IDs are never accepted. SQL values use parameterized statements. Private worlds
require owner/member access; editors may save but cannot change sharing;
visitors are read-only. Public and unlisted worlds are readable by signed-in
users with the world ID.

The existing database migration is
`backend/migrations/0001_cloud_worlds.sql`. Apply it to a dedicated Pocket
Worlds database before enabling `/api/worlds`. Use a pooled Neon connection
string and a dedicated restricted database role, not `neondb_owner`. Never put
credentials in browser variables or Git.

## Required Worker configuration

After creating a separate Neon project for Pocket Worlds and enabling Managed
Better Auth, configure:

- `DATABASE_URL`: pooled Postgres URL, Worker secret.
- `NEON_AUTH_JWKS_URL`: project HTTPS signing-key endpoint, Worker secret.
- `NEON_AUTH_BASE_URL`: exact Auth base URL from Neon Console.
- `NEON_AUTH_ISSUER`: optional explicit JWT issuer override.
- `NEON_AUTH_AUDIENCE`: only if the project's JWT includes a documented
  audience.
- `ALLOWED_ORIGINS`: comma-separated exact production HTTPS frontend origins.

The Worker returns HTTP 503 for cloud APIs until database and auth values are
configured. Requests from unlisted origins are rejected.

## Cloudflare setup

1. Create or choose a Cloudflare Workers account and enable the `workers.dev`
   development subdomain. A custom domain is optional for initial testing.
2. Run `npm install` and `npx wrangler login` in this directory.
3. Set Worker secrets with the dashboard or `npx wrangler secret put`. Never
   place secret values in `wrangler.toml`.
4. Run `npm run dry-run`, review the SQLite Durable Object migration, then
   `npm run deploy`.
5. Configure frontend build variables:
   - `VITE_MULTIPLAYER_URL=wss://<worker-subdomain>.workers.dev/lobby`
   - `VITE_VOICE_SIGNALING_URL=wss://<worker-subdomain>.workers.dev/voice`
   - `VITE_CLOUD_API_URL=https://<worker-subdomain>.workers.dev`
   - `VITE_NEON_AUTH_URL=<Neon Auth base URL>`
6. Test sign-up/sign-in, session restore, world create/load/save, two-user sharing,
   409 version conflicts, revision restore and two-device Lobby/Voice.

## Local checks

```sh
npm install
npm test
npm run dev
```

For local Worker development, use a local test JWT/JWKS and development
database; never copy production secrets into local env files. The dev script
allows only `http://localhost:5173`.

## Explicit realtime load test

After deployment, install this directory's dependencies and run a deliberately
small first pass:

```sh
npm run load-test -- --url wss://<worker-subdomain>.workers.dev/lobby \
  --origin https://<game-origin> --clients 4 --seconds 30 --hz 1
```

Increase gradually (4, 8, 16, then at most 32 clients in one lobby room).
The runner reports sent movement messages, received broadcasts, matched
broadcasts and p50/p95/max observed delivery latency. It uses a dedicated
`load-...` room ID by default and closes all sockets at the end. Set
`--room` only when intentionally testing a known room. Do not run a large or
long test against a production population without checking Cloudflare usage
and warning active players first. This is a measurement tool, not a pre-verified
capacity claim.

## Capacity and free-tier notes

Cloudflare Durable Objects Free currently include 100,000 billed
requests/day and 13,000 GB-s/day. Incoming WebSocket messages use a 20:1
request-billing ratio; outgoing messages and WebSocket protocol pings are not
billed as requests. For scale context, 32 clients each sending just one inbound
message every second for a full day produce about 138,240 billed request units
before ordinary HTTP/API traffic. The current 32-player room cap is therefore
not a promise that 32 players can all move continuously all day on the free
tier. Batch/coalesce movement, monitor usage and load-test before advertising
a population limit. Separate room objects scale horizontally by room, but
account quotas still apply.

Neon Free currently includes up to 60,000 monthly active auth users per project,
100 CU-hours of compute, 1 GB Postgres storage/project and 5 GB monthly public
network transfer/project. Compute suspends after five minutes of inactivity
and resumes on demand; the Free plan cannot disable scale-to-zero. Neon Object
Storage has a separate 5 GB Free allowance per project, but is not wired into
this project yet. These quotas are adequate for an early test, not an
unbounded production population.


## Frontend cloud client

The frontend contains a typed API wrapper at
`frontend/src/game/cloud-worlds.ts`. It adds bearer tokens per request, validates
world IDs before building URLs, uses a 15-second request timeout, preserves
local play when the network is unavailable, and surfaces HTTP 409 version
conflicts without automatically overwriting another player's changes.

Once Managed Better Auth is enabled, the vanilla Vite client can provide the
short-lived token:

```typescript
import { createAuthClient } from "@neon/auth";
import { CloudWorldsClient } from "./cloud-worlds";

const auth = createAuthClient(import.meta.env.VITE_NEON_AUTH_URL);
const cloud = new CloudWorldsClient(
  import.meta.env.VITE_CLOUD_API_URL,
  async () => {
    const { data, error } = await auth.token();
    if (error) throw error;
    return data?.token ?? null;
  }
);
```

Use the SDK's current `token()` method for a fresh short-lived JWT; do not
persist access tokens in localStorage. The app still needs its sign-in UI,
session restoration and cloud workspace actions wired to this client. Add
localhost and the final game origin to Managed Better Auth trusted domains in
the Neon Console before testing browser sign-in.

## Boundaries not solved by this PR

- Frontend Managed Better Auth sign-in UI and cloud-save controls still need
  wiring to these endpoints.
- Account-bound private invitations/email invitations are not implemented;
  this API shares by known Neon user ID.
- Character Studio art needs object storage plus access-controlled signed URLs.
- TURN credentials, moderation/reporting and human voice reconnect remain open.
- Load testing is required before claiming total population capacity.
- This code is not deployed. Cloudflare login, a separate Neon project, applying
  the migration and setting secrets are explicit setup steps.
