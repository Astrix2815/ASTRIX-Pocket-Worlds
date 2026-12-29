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
`worldapi` deployment #15 is active and serves the API v1 routes. Migration
`0005_player_safety.sql` is applied to Production `main`; Player Safety routes
are live. GitHub Actions run `51341191826` verified health/readiness, v1 CORS
preflight and version headers, invalid-session guards on worlds and Player
Safety, and rejection of an untrusted origin. PR #44 is merged to `main`;
the matching Cloudflare frontend/realtime Worker Production version remains
unverified and is tracked as a release gate.

PR #45 adds an audited moderator review queue to source. Those routes are not
part of active Production deployment #15. The queue is fail-closed until
`MODERATOR_USER_IDS` is explicitly configured as a Neon Function secret, and
migration `0006_moderation_review.sql` is not applied to Production. See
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

### Player Save v5 through v8 (Draft feature branches)

Player Save v5 adds Farm v1, v6 adds the deterministic UTC+07:00 WorldClock,
and v7 adds up to three private player-owned characters. Player Save v8 is an
additive envelope containing the validated `worldSystems` section. It preserves
the existing profile, Friend Adventure v4, Storybook, NPC chat, inventory,
estate, Farm v1, WorldClock and Player Character collection.

The v8 `worldSystems` section stores:
- daily activity progress keyed to the simulated town date;
- six Worldseed plots, unlocked species and a bounded harvest journal;
- Creator Studio metadata (photo/album/clip storyboard/lookbook references,
  not uploaded binary images or rendered video);
- up to eight account-bound ASTRIX Curio Museum gallery layouts.

The Neon Function validates the complete v8 document and the nested Friend
Adventure v4 state. Online inventory, coins, estate, Farm and WorldClock remain
server-managed; a generic save upload cannot mint rewards or rewrite economy.
The world systems section is capped at 384 KiB and the complete Player Save at
512 KiB. Existing cloud sync remains an explicit upload/download flow with
optimistic version checks; it is not automatic background sync.

All Player Save v5-v8 features in the current stack are still draft source/CI
branches. The v8 envelope does not require a new Neon table or migration because
the existing `pocket_player_saves.document` column stores the validated JSONB.

### ASTRIX Museum and Astral Arcade bridge (Draft feature branch)

The Museum owner API uses `GET /api/v1/pocket-worlds/museum/snapshot` to load
a signed Curio-only Bot snapshot. Public visitor links are created with
`POST /api/v1/pocket-worlds/museum/share`, listed with
`GET /api/v1/pocket-worlds/museum/shares`, revoked individually with
`DELETE /api/v1/pocket-worlds/museum/shares/{shareId}`, or revoked together
with `POST /api/v1/pocket-worlds/museum/shares/revoke-all`. A visitor opens
`GET /api/v1/pocket-worlds/museum/visitor/{token}` without an account session.
Tokens are random 256-bit values; only SHA-256 hashes are stored. Links expire
after seven days and each owner may hold at most five active links.

The Arcade browser adapter proxies to the existing ASTRIX Python game engine:
`POST|GET /api/v1/pocket-worlds/arcade/session` creates/resumes a run and
`POST /api/v1/pocket-worlds/arcade/action` forwards a validated control or
modal submission. Neon Managed Auth resolves the linked Discord provider ID
server-side. Pocket Worlds never accepts a client-supplied score or grants Bot
AP/items. A pending modal is process-memory state in the Bot adapter and may
need reopening after a Bot restart.

Both bridges require the Bot PR #482 release, shared server-only
`POCKET_WORLDS_BRIDGE_TOKEN`, private HTTPS `ASTRIX_BOT_INTERNAL_URL`,
and reviewed migrations `0008_astrix_museum_identity.sql` and
`0009_museum_public_shares.sql`. These production migrations/secrets have
not been applied/configured by this feature work.
- `GET /api/v1/moderation/identity` (register/retrieve the authenticated player's opaque public ID)
- `GET|POST|DELETE /api/v1/moderation/blocks`
- `POST /api/v1/moderation/reports`

The live function deployment:

```text
https://br-rough-cloud-biqpzwcx-worldapi.compute.c-5.ap-southeast-1.aws.neon.tech/
```

Deployment #15 is active (23 Dec 2026) on Node.js 24. Production migration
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
port, no path). The live config permits localhost for development plus the
canonical production Worker origin and the previous Worker origin for
backwards-compatible clients.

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
bucket exists, and the Function's active deployment #15 has the restricted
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
