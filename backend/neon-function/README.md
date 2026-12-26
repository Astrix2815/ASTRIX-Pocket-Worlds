# ASTRIX Pocket Worlds API — Neon Function

The world-save REST API runs in Neon Functions in the same Singapore region as
the Pocket Worlds Postgres database. It is separate from the Cloudflare
Durable Objects realtime plane.

## API versioning

The current source exposes the canonical REST API under `/api/v1`. Its complete
OpenAPI 3.1 contract is maintained in
[`openapi.v1.json`](./openapi.v1.json). Every data response exposes
`X-Astrix-API-Version: 1` to browsers. Unsupported explicit versions return
`404 UNSUPPORTED_API_VERSION`.

The unversioned `/api/*` routes remain compatibility aliases for v1 so existing
clients can continue working while older clients are upgraded. Neon Production
`worldapi` deployment #17 is active on Node.js 24 (2 GiB memory, concurrency
128) and serves API v1, Player Safety, private asset, Player Save and moderation
review routes. Migrations `0005_player_safety.sql` and
`0006_moderation_review.sql` are applied to Production `main`. GitHub Actions
has verified Function health/readiness, v1 CORS preflight and version headers,
invalid-session guards and rejection of an untrusted origin. PRs #44 and #45
are merged. The matching Cloudflare frontend/realtime Worker Production
version remains unverified and is a separate release gate.

PR #45's audited moderator review queue is included in active Production
Function deployment #17 (same application source as #16 with a CORS-only config update), and migration `0006_moderation_review.sql` is applied.
The queue intentionally fails closed until `MODERATOR_USER_IDS` is explicitly
configured as a Neon Function secret. Configure only verified moderator
subjects, then verify that an allowed moderator can list/review reports while
an authenticated non-moderator receives 403. See
[Moderation and report review](../../docs/MODERATION.md) before enabling it.

## Routes

- `GET /health` (Function process/runtime health)
- `GET /health/ready` (restricted-role Postgres readiness probe)
- `GET /api/v1/worlds`
- `GET /api/v1/worlds/public`
- `POST /api/v1/worlds`
- `GET /api/v1/worlds/:id`
- `PUT /api/v1/worlds/:id`
- `DELETE /api/v1/worlds/:id`
- `GET|POST|DELETE /api/v1/worlds/:id/members`
- `GET /api/v1/worlds/:id/revisions`

Each world retains its latest 50 immutable revisions. Save and restore add the
new snapshot and prune older history in the same SQL statement, so revision
storage stays bounded without creating a gap between the live world and its
history.
- `POST /api/v1/worlds/:id/restore`
- `GET /api/v1/assets` and `POST /api/v1/assets` (raw PNG/JPEG/WebP bytes)
- `GET /api/v1/assets/:id` and `DELETE /api/v1/assets/:id`
- `GET /api/v1/player-save` and `PUT /api/v1/player-save`
- `GET /api/v1/moderation/identity` (register/retrieve the authenticated player's opaque public ID)
- `GET|POST|DELETE /api/v1/moderation/blocks`
- `POST /api/v1/moderation/reports`

The live function deployment:

```text
https://br-rough-cloud-biqpzwcx-worldapi.compute.c-5.ap-southeast-1.aws.neon.tech/
```

Deployment #16 is active (23 Dec 2026) on Node.js 24. Production migration
`0005_player_safety.sql` is applied on branch `main`, creating
`pocket_player_public_ids`, `pocket_player_blocks` and
`pocket_player_reports`. The restricted `pocket_worlds_api` role has the
expected SELECT/INSERT/UPDATE/DELETE grants for these tables; the migration
was first verified on an isolated branch, then applied to Production. The
temporary verification branch was deleted.

GitHub Actions run `51341191826` verified the live `/health` response,
then called `/health/ready`, which opened Postgres and ran `SELECT 1` inside
a transaction using `pocket_worlds_api`. It also verified legacy CORS/auth
compatibility and the versioned API: `OPTIONS /api/v1/worlds` returned
`204`, exposed `X-Astrix-API-Version: 1`, and rejected an untrusted origin;
invalid bearer tokens to `/api/v1/worlds` and
`/api/v1/moderation/identity` returned `401 INVALID_SESSION`. These
checks do not write player data. A successful create/list/save using a real
player account still needs a dedicated signed-in end-to-end account test
before public launch.

Every `/api` route requires a signed Neon Managed Better Auth EdDSA JWT. The
function verifies the signature against Neon Auth JWKS, issuer, expiry, nbf,
subject and authenticated role. It uses only the verified JWT subject as the
player identity and ignores client-supplied owner IDs.

## Runtime configuration

Neon injects `DATABASE_URL`, `NEON_AUTH_BASE_URL` and
`NEON_AUTH_JWKS_URL`. `ALLOWED_ORIGINS` is a readable Function config value
containing exact comma-separated browser origins (scheme + host + optional
port, no path). The active Production config is deployment #17 and permits only these two
HTTPS origins: `https://astrix-pocket-worlds.chillchill1825.workers.dev` (canonical) and
`https://astrix-pocket-worlds-realtime.chillchill1825.workers.dev` (legacy compatibility).
`http://localhost:5173` was removed from Production CORS on 24 Dec 2026;
local development must use its own local/preview backend configuration.

The Neon Function runtime injects the branch database connection. The API does
not ship a second database password. The official, zero-runtime-dependency
`@neondatabase/serverless@1.2.2` ESM build is vendored under `vendor/` and
imported locally, so the Function does not need npm installation at boot.
Queries are created with Neon's tagged-template API so parameters remain bound
rather than interpolated into SQL. Every query is executed in a transaction
after `SET LOCAL ROLE pocket_worlds_api`; the role has CRUD access only to the
`public` schema and cannot read `neon_auth`. Multi-statement world creation,
save, restore and member changes keep the role switch and all writes inside
one database transaction.

The database role was verified independently with Postgres:
`current_user = pocket_worlds_api` after `SET LOCAL ROLE`, while access to
`neon_auth` is denied. This keeps account/session tables outside the world API.

## Provisioned resources

- Neon project: `astrix-pocket-worlds`
- Region: `aws-ap-southeast-1` (Singapore)
- Postgres 18; database: `pocket_worlds`
- Managed Better Auth app name: `ASTRIX Pocket Worlds`
- Function slug: `worldapi`; runtime: `nodejs24`; active deployment: `#15`
- Compute autoscaling: 0.25–2 CU; Free tier scale-to-zero remains enabled.
- Private object storage bucket: `player-assets`, with a branch-scoped
  `storage:read` / `storage:write` credential injected only into Function
  secrets as `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`; endpoint and
  region are readable Function config. That credential expires on
  2027-12-22 and must be rotated before expiry.
- The active Function deployment includes the signed asset routes. Real
  signed-in upload/list/download/delete browser E2E remains a release gate.

The existing schema in `backend/migrations/0001_cloud_worlds.sql` has been
applied to this project's main branch:
`pocket_worlds`, `pocket_world_members`, `pocket_world_revisions` and
`pocket_world_visits`, with indexes and an update timestamp trigger.

## Player asset storage

The private `player-assets` bucket is served only through the authenticated
Neon Function. Browser code never receives the branch's AWS/S3 credentials.
The current source adds:

- `GET /api/v1/assets`: list the signed-in account's uploading, pending, ready and deleting image records, allowing safe progress visibility and cleanup retries.
- `POST /api/v1/assets`: upload raw PNG/JPEG/WebP bytes; the Function enforces an
  8 MiB image limit, validates file signature and dimensions (4096 px per edge,
  16 MP total), and stores a server-generated UUID object key.
- `GET /api/v1/assets/:id`: download only after an owner-scoped metadata lookup.
- `DELETE /api/v1/assets/:id`: mark deleting, remove the private object and then
  remove its metadata record; failed deletes remain retryable.

Uploads are limited to 20 images and 64 MiB per account. Metadata is written as
`uploading` before object upload, then marked `ready` only after S3 returns
success. If the PUT or finalization result is ambiguous, the operation moves to
`pending` where possible so the owner can safely retry cleanup. An atomic row
lock prevents deleting an `uploading` object while its PUT is still in flight;
a 20-minute upload lease provides recovery if the Function cannot release the
state after a database failure. Deleting uses a `deleting` status so a
transient storage failure does not silently orphan an untracked object.
Uploading, pending and deleting rows remain visible to the owner.
The schema is introduced by `backend/migrations/0002_player_assets.sql` and
extended by `backend/migrations/0003_player_asset_upload_lease.sql`.

Migration 0002 is applied to the live `pocket_worlds` database, the private
bucket exists, and the Function's active deployment #17 has the restricted
storage credential, endpoint and region configured server-side. Never put the
storage credential into the frontend. The remaining verification is a real
signed-in browser upload/list/download/delete round-trip before using this
feature with player accounts. Never put `AWS_ACCESS_KEY_ID`,
`AWS_SECRET_ACCESS_KEY` or `AWS_ENDPOINT_URL_S3` into Vite variables or the
browser.

## Quotas and scaling

Each account may own up to 100 active cloud worlds. Creation serializes the
per-owner quota check with a transaction-scoped advisory lock and inserts the
world, initial revision and owner membership atomically. Deleting a world
permanently removes it; PostgreSQL cascades the delete to its membership,
revision and visit records, so removed worlds cannot evade the storage quota.

Neon Functions scale on demand and run next to Postgres. The API is only for
explicit world create/load/save/share/revision operations. Do not send every
movement, presence update, emote or NPC chat token to Postgres. The realtime
plane shards by room ID in Cloudflare Durable Objects.

Current Neon Free allowances are 100 CU-hours/project/month (autoscale
up to 2 CU), 1 GB Postgres, 5 GB public transfer, and 5 GB object storage.
Compute suspends after 5 minutes idle and cannot be configured as always-on.
Neon Functions on Free include 10 active Capacity-Hours, 400 waiting
Capacity-Hours and 1 million invocations per project/month. If the project uses
all 100 CU-hours or 5 GB transfer, compute/HTTP requests are suspended until
the period resets or the plan is upgraded. If Function limits are exceeded,
new requests can fail until allowances reset or billing is enabled.

This is intentionally a low-write data plane: save/load/share/revision actions
go through this Function; movement, presence, voice signalling and NPC chat do
not write to Postgres. Keep local autosave and local play available while the
cloud database wakes or is unavailable. Do not run a "keep alive" timer just to
prevent scale-to-zero; it wastes quota without providing a guaranteed uptime
SLA. Monitor compute-hours, egress, Function invocation/waiting capacity and
storage as the population grows.

For a database that must remain continuously online, Neon Launch permits
disabling scale-to-zero but charges $0.106 per CU-hour. Holding the smallest
0.25-CU compute continuously for a 730-hour month is about $19.35/month for
compute alone (before storage/transfer or any autoscaling above 0.25 CU).
Keep scale-to-zero enabled unless continuous database availability is an
explicit paid requirement.

The API rejects JSON request bodies above 5 MiB plus a small envelope allowance.
It enforces this while reading the request stream and cancels the stream as soon
as the limit is crossed, so missing or misleading Content-Length headers do not
cause the Function to buffer an unbounded request in memory.

## Authentication and release hardening

- Neon Auth email/password signup is enabled; email verification is currently
  off for initial testing. Shared SMTP is development-only; configure custom
  SMTP and verify signup before public launch.
- Neon Auth trusted origins and Function `ALLOWED_ORIGINS` include
  `https://astrix-pocket-worlds.chillchill1825.workers.dev`. The legacy
  `astrix-pocket-worlds-realtime` origin is retained temporarily for
  compatibility.
- The frontend includes email/password and Discord sign-in, session restore,
  sign-out, a cloud-world list, explicit save and load controls, and a typed
  `CloudWorldsClient`. Discord is configured in Neon Auth; a live signed-in
  account CRUD test is still outstanding.
- Configure production origin rate limits at the edge. The native Function URL
  remains public; JWT and resource authorization are enforced inside the
  Function.
- Load-test save/load concurrency and monitor quota/egress before inviting
  many players.

## Test locally

```sh
npm test
npm run check:migrations
node --check index.js
node --check src/auth.js
node --check src/worlds-api.js
node --check vendor/neon-serverless-1.2.2.mjs
```

The Function is self-contained and does not run `npm install` at boot. CI runs
JWT/API tests, checks every packaged module, and calls the live health and
invalid-token endpoints through a GitHub-hosted runner.

## Admin-only Nexus AI gateway (PR #81)

The API exposes `POST /api/v1/ai/tasks` (and the temporary unversioned
`/api/ai/tasks` alias) as a server-side proxy to the separate Nexus AI
Gateway. This route is intentionally unavailable until all of the following
Function variables are configured:

- `NEXUS_AI_GATEWAY_URL`: the Gateway origin, HTTPS only, with no credentials,
  query string or fragment.
- `NEXUS_AI_GATEWAY_TOKEN`: the same high-entropy bearer secret configured as
  `NEXUS_AI_API_TOKEN` on the Gateway. It is never sent to the browser.
- `NEXUS_AI_ADMIN_USER_IDS`: comma-separated Neon Auth JWT subject IDs for at
  most 20 explicitly trusted administrators. Do not use public player IDs or
  Discord display names; use the verified Neon Auth `sub` value.

Every task request must carry a valid Neon Managed Better Auth JWT. The
Function verifies it against the configured JWKS and issuer, then checks the
verified `sub` against the dedicated AI admin allowlist. Ordinary signed-in
players receive 403. The proxy accepts POST only, limits the JSON body to 32
KiB, validates task/context lengths, forwards only those two fields, and uses
the server-side Gateway token. Upstream redirects are rejected and the Gateway
must be HTTPS. AI task content is not written to Postgres or player saves.

The route does not grant GitHub access, edit files, deploy code, or mutate game
state. Keep the allowlist empty until the owner has verified the exact Neon
Auth subject ID. Do not add the local Ollama port to public ingress; if using
the local Qwen model from Railway, connect it only through a separately
authenticated HTTPS tunnel. The local machine and tunnel must remain online
for Qwen to be reachable; Gemini can be used independently when Qwen is offline.

This PR adds source and tests only. It does not change the active Neon
Production Function deployment or configure any Production secrets.
