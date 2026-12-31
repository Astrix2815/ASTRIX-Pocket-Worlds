# Pocket Worlds — production recovery runbook

This runbook separates **database restoration** from **full application recovery**.
A green Neon restore does not mean Neon Auth, Object Storage, Neon Functions,
Cloudflare Worker code, TURN or Durable Object state has also been restored.

## Current verified baseline (24 Dec 2026)

- Neon organization plan: **Free**.
- Production branch: `main`, branch ID `br-rough-cloud-biqpzwcx`, default/root branch; Neon reports `protected=false` on the Free plan.
- One manual snapshot exists: `pre-public-readiness-2026-12-23`
  (`snap-quiet-rice-bi734bay`), created 23 Dec 2026 at 16:50:05 UTC.
- Automatic snapshot schedule: none.
- Neon Free permits one manual snapshot, a six-hour instant-restore history window,
  and does not include automated snapshot schedules. Do not try to create another
  manual snapshot while the existing one consumes the Free-plan slot. Snapshot
  storage is separately billed. See [Neon plan limits](https://neon.com/docs/introduction/plans)
  and [Backup & restore](https://neon.com/docs/guides/backup-restore).
- Production Neon Function: `worldapi`, active deployment #17, Node.js 24,
  2 GiB memory, concurrency 128.
- Production Object Storage: private bucket `player-assets`; it contained zero
  objects during this audit.
- Production Neon Auth: Better Auth; Discord OAuth configured; trusted origins
  are the canonical Worker and the previous realtime origin; localhost is off.
  Email/password sign-up is enabled, but email verification is not required and
  the shared Neon sender is still in use (no custom SMTP was verified).
- Production application tables and Neon Auth user/session tables contained
  zero rows during this audit. This means the restore drill verified schema and
  permissions, not recovery of real player data.
- The only Cloudflare Production Worker facts independently verified by CI are
  `GET /health` and the game shell `GET /`; its active Worker Version ID was
  not refreshed by this test. The last independently confirmed Worker Version ID
  remains `38a25346-9b9b-4764-a50a-12ec6d3e0810`.
- Cloudflare TURN secrets are not confirmed configured. The moderation queue
  remains fail-closed until the Function secret `MODERATOR_USER_IDS` is set.
- GitHub ruleset `Protect main pocket` requires pull requests and squash merges,
  but has **no required status checks**, requires zero approvals, and has an
  integration bypass actor with `always` bypass mode. GitHub Environment
  protection rules for `production` have not been independently verified.

## Restore drill performed

On 24 Dec 2026, the existing manual snapshot was restored with
`finalize=false` into a separate Neon branch:

- Temporary branch: `restore-drill-2026-12-24`
- Branch ID: `br-orange-cake-bi5ty83y` (deleted after inspection with the operator's approval on 24 Dec 2026; it never served traffic)
- Source snapshot: `snap-quiet-rice-bi734bay`
- Restored data point: 23 Dec 2026 16:49:56 UTC
- Neon reported `restore_status=restored`, and the branch reached `ready`.

Read-only checks passed on the restored branch:

- All expected World, Player Save, Player Assets and Player Safety/Moderation tables exist.
- Player Save has its expected five columns.
- 120 application constraints were present.
- The `pocket_worlds_api` role retained the least-privilege boundary:
  it cannot access `neon_auth`, cannot UPDATE/DELETE the moderation audit table,
  and can update only the three report-review columns.
- Aggregate row counts matched the source Production branch (all were zero at
  the time of this drill).

**Important recovery gap found and partially remediated:** immediately after
the database restore, the branch had no Neon Auth integration, no
`player-assets` bucket and no `worldapi` Function. On 24 Dec 2026, Neon Auth
Better Auth was provisioned on the restore branch and the private
`player-assets` bucket was recreated. The restore branch now reports the same
Discord provider ID/client ID, trusted Worker origins and
`allow_localhost=false` as Production. OAuth was not exercised end-to-end;
provider secrets remain redacted, so matching provider metadata is not proof
that Discord callback/login works. The bucket is empty and signed upload/list/
download/delete has not yet been tested on this branch. The `worldapi` Function
is still absent from the restored branch. An attempt to deploy it with an
explicit 128-concurrency setting was rejected because concurrency is not
available on the Free project; a subsequent source-package deploy did not
create a Function either. Therefore database, Auth metadata and private-bucket
re-provisioning have been rehearsed, but full API deployment and live OAuth/
asset recovery remain open gates. Snapshot restore alone does not recover all
application services.

The temporary restore drill branch was deleted on 24 Dec 2026 after inspection
and with the operator's approval. The source manual snapshot remains intact.
The branch was never routed to users or finalized over Production.

See [Encrypted off-site backups](OFFSITE_BACKUP.md) for the separate R2
backup workflow, encryption-key handling, configuration and restore procedure.
That workflow is not considered operational until its first encrypted upload
and a successful restore drill have both been verified.

## Recovery procedure

### 1. Protect the existing Production branch

1. Announce a maintenance window and stop or pause application writes.
2. Record the current main branch ID, current `worldapi` deployment, Worker
   version, Cloudflare secrets/vars inventory and snapshot ID.
3. Prefer a new restore branch. Use `finalize=false`; never replace the
   Production branch as the first recovery action.
4. Keep the current Production branch intact until the restored branch passes
   all backend, Auth, storage and game checks.

### 2. Restore and validate Postgres

1. In Neon Console, open **Backup & Restore** for the correct project.
2. Select the intended point-in-time or manual snapshot and restore it to a
   new branch.
3. Run [`docs/RECOVERY_CHECK.sql`](RECOVERY_CHECK.sql)
   against that new branch as the database owner.
4. Confirm required tables/columns exist; compare aggregate row counts with the
   source branch. Never validate by dumping player content into CI logs.
5. Confirm the `pocket_worlds_api` privilege checks all pass. Do not grant it
   access to `neon_auth`, broad UPDATE/DELETE on moderation audit, or broad
   report updates.
6. If any migration is missing, stop and reconcile the ordered SQL files in
   `backend/migrations/` with the restored schema before applying anything.
   Do not blindly replay every migration against an unknown state.

### 3. Re-provision Neon Auth on the restored branch

1. Enable **Neon Auth / Better Auth** for the restored branch and the
   `pocket_worlds` database.
2. Re-add trusted origins:
   - `https://astrix-pocket-worlds.chillchill1825.workers.dev`
   - `https://astrix-pocket-worlds-realtime.chillchill1825.workers.dev`
3. Reconfigure Discord OAuth using the project's own Client ID and Client
   Secret from the operator's password manager/secret vault. The stored OAuth
   secret is redacted by Neon and cannot be reconstructed from the database
   snapshot or this runbook.
4. Match the production email/password and email-verification policy. The
   current setting does **not** require email verification; do not silently
   change this during recovery.
5. Confirm `allow_localhost=false`, request a fresh test session on the
   restored branch, verify the issuer/JWKS URL and sign out. Do not copy
   production Auth signing keys into source control.

### 4. Re-provision private player storage

1. Create a private Neon Object Storage bucket named `player-assets` on the
   restored branch. Do not make it `public_read`.
2. Use the branch's own injected S3 credentials and endpoint. Do not copy
   Production branch credentials onto the restored branch.
3. Perform a disposable test image upload, list, download and delete; verify
   the bucket remains private and the corresponding metadata belongs only to
   the test account. Remove test data before any traffic switch.

### 5. Deploy the Neon Function on the restored branch

1. Deploy the `worldapi` source from `backend/neon-function/` to the restored
   branch using Node.js 24.
2. Set the exact allowed HTTPS Worker origins for the environment in
   `ALLOWED_ORIGINS`. Keep localhost and preview origins out of Production.
3. Rebind the function to the restored branch's database and Neon Auth
   integration. The branch's storage credentials must be used by the function.
4. Set any operational secrets separately, including `MODERATOR_USER_IDS`
   only after the real moderator account IDs have been confirmed.
5. Verify `/health`, `/health/ready`, canonical CORS, invalid-token rejection,
   and signed-in account-scoped Player Save and Assets operations.

### 6. Rebuild and deploy Cloudflare

1. Deploy the Worker from a reviewed Git commit using
   `.github/workflows/deploy-cloudflare-realtime.yml` only after the protected
   `production` Environment and its approval rules are verified.
2. Supply the dedicated `POCKET_WORLDS_CF_API_TOKEN` secret with Workers
   Scripts Edit access. This is separate from the Cloudflare Git Builds
   integration token.
3. Bind the matching Auth issuer/JWKS URL, Neon Function URL and HTTPS origin.
4. Reconfigure Worker secrets such as `TURN_KEY_ID` and
   `TURN_KEY_API_TOKEN` from the operator's secret vault. Never place them in
   `wrangler.toml`, repository files or browser variables.
5. Verify Worker `/health`, root game shell, authenticated Lobby/Voice joins,
   and a real `iceTransportPolicy: "relay"` connection before enabling players.

### 7. Account for Cloudflare Durable Object state

Neon snapshots do **not** include Cloudflare Durable Object SQLite state. Room
sessions are ephemeral and reconnect after a deployment/recovery. Private Lobby
invitation/room metadata is separate from Neon Postgres and may need to be
recreated by the room owner after a full Cloudflare recovery. Treat DO recovery
as a separate gate; do not promise that a Neon snapshot restored Lobby invites.

### 8. Cut over only after all verification passes

1. Test Discord sign-in/session restore, cloud-world CRUD, Player Save on two
   sessions/devices, Player Assets round-trip, block/report/moderator behavior,
   private Lobby invitations and cross-network Voice/TURN.
2. Verify rollback to the previous Worker build and Neon branch.
3. Only then request an explicit operator decision to finalize the restored
   branch or update the production routing. A successful restore drill is not
   approval to overwrite Production.
4. Keep the pre-recovery branch/snapshot until the operator confirms the new
   environment is stable.

## Unresolved release gates

- Neon Free has no automatic snapshot schedule and only one manual snapshot.
  The project cannot gain scheduled snapshots without changing plan; no plan
  upgrade was made. The six-hour Free instant-restore window is not a substitute
  for an off-site backup.
- An encrypted off-site backup workflow is being added in PR #57, but it is
  not active until the operator creates the private R2 bucket, configures the
  GitHub Actions variables/secrets, and enables it. The first successful backup
  and a restore drill on a disposable branch are still required. Do not put raw
  database dumps or player files in this public GitHub repository.
- The Neon restore test did not restore Auth integration, Storage bucket or
  Function deployment automatically; each must be re-provisioned and tested.
- The restore drill used empty application/Auth tables, so it does not prove
  recovery of a non-empty Player Save or asset library.
- Cloudflare Worker Production version, Durable Object state recovery and TURN
  relay have not been validated end to end.
- Real Discord OAuth, two-device Player Save, signed asset CRUD, authenticated
  multi-client load, live moderation, SMTP delivery, Legal/Privacy/Safety
  policies and a source-code LICENSE are still public-launch gates.
