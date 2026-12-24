# Quality gates and staged delivery

This project is intentionally developed as small vertical slices. A later phase must not hide an earlier failure.

## Gate 0 — Repository foundation

- [x] Dedicated repository, separate from the Discord bot and player-data repository.
- [x] Feature changes are merged through reviewed feature branches; latest release-hardening changes merged through PR #32; release-status documentation reconciled through PR #33.
- [x] Frontend dependency tree pinned in `package-lock.json`.
- [x] CI uses `npm ci` with read-only repository permissions.
- [x] TypeScript strict check passes.
- [x] Historical baseline `main` commit `bc270a068f6b7211b277b42f86aae05b85d02f08` passed CI run `51298540847` on 23 Dec 2026; all four jobs passed.
- [x] Latest reconciled `main` commit `2f1300be53b70c79729626bda24046edc4be6336` passed GitHub Actions run `51364042050` on 23 Dec 2026; all four jobs passed (Cloudflare Durable Objects, frontend/typecheck/browser smoke, Neon Function API and Voice). PR #49 hardened moderation DB grants; PR #50 reconciled production deployment and gate documentation.
- [x] 24 Dec 2026: PR #55 merged read-only Production smoke tests at `1bf60913810d610ecbe5054d648a9fb309d7b3bd`; post-merge CI run #1554 passed all four jobs. The new live checks validate Cloudflare Worker `/health` and root game shell, Neon Function health/readiness, canonical CORS, rejection of localhost/untrusted origins, and invalid-JWT guards for Player Save, Assets, Blocks and Moderation.
- [x] 24 Dec 2026: the deployed Nexus City Preview was exercised by Playwright on desktop and mobile in run #1552 (2/2 passed). The 50-case local desktop/mobile suite was 48 passed and 2 intentionally skipped (mobile drag and mobile MODNet). See [Preview testing](PREVIEW_TESTING.md) and [Recovery runbook](RECOVERY_RUNBOOK.md).
- [x] PR #46 code merge commit `24179517c57a25ae0679105094dea6c63e5abd1a` passed all four PR checks in run `51351061637`; the post-merge `main` run `51357615575` also passed all four jobs.
- [x] Frontend typecheck, unit tests, production build and actual pinned MODNet Node CPU inference passed.
- [x] Desktop/mobile Playwright browser suite: 48 passed, 2 intentionally skipped (mobile drag and mobile MODNet).
- [x] Cloudflare Durable Objects tests, asset-builder tests, Wrangler dry-runs from both supported repository roots, Neon Function API health/readiness/JWT/CORS checks, and Voice Signalling tests all passed in the same production CI run.
- [x] Merged PRs #44–#46: API v1, audited moderation review queue and private Lobby invitation source. The latest functional `main` baseline `2f1300be53b70c79729626bda24046edc4be6336` passed all four jobs in CI run `51364042050`. Neon Production `worldapi` is deployment #17 (configuration-only redeploy of code from #16); migrations `0005_player_safety.sql` and `0006_moderation_review.sql` are applied. This proves the Neon API rollout, not the matching Cloudflare Worker rollout. The last independently confirmed Production Worker version remains `38a25346-9b9b-4764-a50a-12ec6d3e0810`; deployment of the merged frontend/realtime code on current `main` remains unverified. Do not treat Wrangler dry-runs or branch Previews as Production Worker evidence.

## Repository governance

- [x] A repository ruleset named `Protect main pocket` is active and targets only `refs/heads/main`. It blocks branch deletion and non-fast-forward updates, requires pull requests, and allows squash merges only.
- [ ] Complete main governance: the active ruleset has an empty `required_status_checks` list, so CI is not currently required before merge. Its required approval count is 0 and it has an integration bypass actor configured as `always`; review that bypass actor and set all four CI jobs as required checks. The branch-protection endpoint itself returns HTTP 403 for this integration, but the ruleset endpoint is readable.
- [ ] Keep production deployment restricted to an approved GitHub Environment with required reviewers and deployment-branch restrictions; the workflows use the `production` environment, but its protection rules have not been independently verified.
- [ ] Add `POCKET_WORLDS_CF_BUILDS_READ_TOKEN` to the GitHub Actions `production` environment with account-level Workers Builds read access; the corrected diagnostic workflow requires manual dispatch with the exact failing Build UUID and fails closed when the token or log output is missing.
- [ ] Add `POCKET_WORLDS_CF_API_TOKEN` with Workers Scripts edit access before running the manual `Deploy Pocket Worlds realtime` workflow; this is separate from the automatic Cloudflare Workers Builds integration.

## Player Save

- [x] Dedicated versioned `player-save:v3` document, separate from world/workspace documents.
- [x] Consolidated player profile, per-world positions, NPC bonds/quests, Storybook progress and NPC conversation memory.
- [x] Backward-compatible migration from player-save v1 and v2 and all former standalone player-data keys; v2 profile, bonds, Storybook and NPC chat history are retained.
- [x] Corrupt-save recovery snapshot, existing-backup collision protection, quota-failure preservation, 512 KB limit and schema-version validation tests.
- [x] Player inventory v1 is stored inside the separate player-save v3 document: six localized materials, 24 stack slots, 99 items per stack, 512-entry harvest ledger, bounded quantities and duplicate-harvest protection. It is not stored in world documents.
- [x] Cloud Player Save API and explicit account sync UI are implemented. Neon migration `0004_player_saves.sql` is applied to production `main`; `worldapi` deployment #17 is active on Node.js 24 (configuration-only redeploy of #16) (23 Dec 2026) and retains Player Save alongside private assets, API v1 and Player Safety. Server ownership is derived from the verified JWT subject; first insert is conflict-safe, updates require the current version, and stale saves return 409.
- [ ] Complete an authenticated `/api/player-save` upload/download round-trip with two real browser sessions/devices, including version-conflict handling. GitHub CI currently verifies the deployed Function's `/health`, `/health/ready`, canonical-origin CORS preflight and invalid-token `401` guard, but does not exercise signed-in Player Save data operations.

## Gate 1 — Game Core

- [x] Phaser boots into a responsive editor canvas.
- [x] Pointer input maps screen coordinates through the active camera into world cells.
- [x] Terrain and basic decoration placement are supported.
- [x] Select, paint and erase tools are wired to the editor shell.
- [x] Undo / redo is bounded and tested.
- [x] World JSON is schema-versioned and validated before import.
- [x] Browser smoke test on desktop and mobile layouts (4/4 Playwright checks passed).

## Gate 2 — World Editor

- [x] Multi-world list and lifecycle in the local workspace (create, select, rename, duplicate, delete; maximum 20 worlds).
- [x] Object select, move, rotate, scale, duplicate, delete and lock/unlock.
- [x] Single-object drag-and-drop with grid snapping and collision/bounds validation.
- [x] Autosave after every world/object mutation; recovery from the new workspace schema and migration from the previous single-world draft.
- [x] Versioned workspace import validation, per-world JSON export and complete-workspace backup/restore.
- [x] Undo / redo covers object transforms, duplication, deletion and lock changes.
- [x] Browser E2E tests cover multi-world lifecycle, full workspace backup/restore, object transforms, desktop drag/drop and undo, plus mobile touch placement/controls. Latest run: 9 passed, 1 intentionally skipped (mobile drag).

## Gate 3 — Character Studio

- [x] Source-image import validates PNG/JPEG/WebP file signatures, MIME consistency, decoded dimensions, 8 MB per-file limit, 4096 px edge limit and 16 MP pixel limit.
- [x] Local Character Library stores up to 20 source images / 64 MB in IndexedDB, with preview, removal and reload persistence.
- [x] Manual client-side background cleanup: erase/restore brush, transparent PNG export, derived edit persistence and full reset to the untouched source image. Automatic subject detection remains a later Image Companion task.
- [x] Image Companion first slice: offline image inspection for existing transparency, visible bounds and edge-color uniformity hints.
- [x] Connected-color Magic erase: 4-connected RGB tolerance fill, bounded to 4 MP per operation, with manual brush fallback; source image remains non-destructive. This is not AI segmentation or subject recognition.
- [x] Conservative Auto edge erase: estimates a dominant perimeter color and removes only matching edge-connected pixels; uncertain/mixed edges are a no-op, uniform images are protected, and the source remains untouched.
- [x] Optional Xenova/MODNet portrait-matting integration: pinned model revision, Transformers.js 3.8.1 model/processor compatibility verified, explicit user activation, Web Worker execution, WebGPU with inference-time WASM fallback, 4 MP working limit, soft-alpha resampling, non-destructive preview and unit tests for source-alpha preservation/bounds.
- [x] CI executed the pinned MODNet model on the Node CPU backend and validated a non-uniform RGBA matte (128×128; 116 alpha levels). WebGPU adapter detection and WASM fallback are unit-tested; actual real-browser WebGPU/WASM performance and visual quality on representative devices remain a release gate.
- [ ] Real-device/browser evaluation on photographs and representative character artwork, including WebGPU and WASM, cold/warm cache, peak memory, duration and quality measurements.
- [ ] Puppet editor and manual rig adjustments.
- [ ] Animated Sprite workflow with clear source-image limitations.

## Gate 4 — First playable world mode

- [x] Switch between Build Mode and Play Mode without losing the active local world.
- [x] Player spawn avoids occupied decoration cells when a free cell exists.
- [x] Keyboard movement (WASD / arrow keys) and mobile D-pad movement.
- [x] Movement is bounded by world dimensions and cannot pass through placed decorations.
- [x] Context interaction finds the nearest decoration within one Manhattan cell and returns type-specific feedback.
- [x] Exit to Build Mode by button or Escape; world edits remain intact.
- [x] Unit and desktop/mobile browser tests cover spawn, movement, collision, interaction and scene switching.
- [x] Select an imported Character Studio image as the player avatar; image data remains in the local Character Library and only its record ID is stored in the player profile.
- [x] Save a validated local player name and last safe position separately for each world; invalid or occupied saved positions fall back to a safe spawn.
- [ ] Add richer object-specific interaction behaviors, avatar animation and NPC behavior.
- [x] Add an optional local WebGPU NPC text-generation path using the pinned Qwen2.5 0.5B MLC model, six-language persona prompts, bounded context and offline fallback. Model files download on first use; the model is not an included small offline asset and actual WebGPU browser/device quality is not yet verified.
- [ ] Add NPC text-to-speech playback and a safe way to broadcast generated NPC audio to opted-in nearby players. Current NPC AI produces text; WebRTC Voice carries player microphone audio only. Do not claim NPC voices are shared until generated audio tracks, permissions, mute controls and cross-device tests exist.

## Gate 5 — Persistence and identity

- [x] Neon Managed Better Auth JWT verification, issuer/audience/expiry checks and server-derived account subject; frontend has no implicit test-project fallback, and Worker deploy now binds its JWKS/issuer to the selected Neon Auth project. The canonical Worker origin and Neon Function CORS origin are configured; custom production SMTP/email verification and a real browser sign-in round-trip remain pending.
- [x] Cloud world Owner/Editor/Visitor authorization, owner-controlled sharing and permanent owner-only deletion; regression tests cover visitor denial and editor visibility restrictions. A richer co-owner/builder/interactor role matrix is not implemented.
- [x] WorldDocument v1 and WorkspaceDocument v1 schema validation on the server, including bounds, tile/decorations, active world and size limits.
- [x] Neon schema migration exists and was applied to the project branch; API saves and restores write immutable revisions atomically and retain the latest 50 snapshots per world.
- [x] PR #44 adds the backward-compatible `/api/v1/*` route prefix, OpenAPI 3.1 contract, route/auth/CORS tests, and a read-only CI migration sequence/transaction verifier. Neon Production `worldapi` deployment #17 serves v1 (the code was first deployed in #16); the old `/api/*` routes remain compatibility aliases. GitHub Actions run `51341191826` verified live v1 CORS preflight, version header and auth guard.
- [x] Verified the PR #44 Neon Function source can be packaged and deployed as `worldapi` deployment #1 on an isolated Neon branch with migration 0005. The temporary branch was deleted afterward; no Production Function or database was changed. Direct HTTP `/health` and `/health/ready` smoke checks could not be completed because DNS resolution for the Neon endpoint is unavailable from this execution environment.
- [x] PR #44 adds privacy-safe public player IDs, account-owned block/unblock, report submission with duplicate protection and a five-per-day limit, six-language Lobby/Voice controls, and Durable Object block-list enforcement. Player Safety migration `0005` remains applied on Production; Function #17 now serves the merged API v1 (same source code as #16), Player Safety and moderator queue source. User-facing realtime controls and block enforcement remain subject to Cloudflare Worker Production verification.
- [x] Apply `0005_player_safety.sql` on a disposable Neon branch and verify all three tables, constraints/indexes and `pocket_worlds_api` grants. The temporary branch was discarded after the test.
- [x] Apply `0005_player_safety.sql` to Neon Production `main` after the user's explicit approval. Verify all three tables and role grants; deploy `worldapi` #16 on Node.js 24; run live health/readiness, v1 version/CORS and Player Safety auth-guard checks in CI.
- [x] PR #45 (merge commit `495ea24eafcc24bbe557d6a3ac5f5c65971954e0`) adds the permission-restricted moderator review queue, monotonic status transitions and atomic audit writes. Migration `0006_moderation_review.sql` is now applied to Neon Production `main`; the audit table, review columns and indexes are present. `pocket_worlds_api` has only SELECT/INSERT on the audit table, and report UPDATE is restricted to `status`, `reviewed_by_user_id` and `reviewed_at`. `worldapi` deployment #17 is active on Node.js 24 (same source code as #16, updated CORS config) (2 GiB, concurrency 128). Still required: configure the verified `MODERATOR_USER_IDS` Function secret and run live moderator/non-moderator HTTP checks; without the secret the queue correctly fails closed.
- [ ] Complete real-account block/report E2E and audit/retention policy review. Player Safety migration `0005`, moderation review migration `0006` and API deployment #17 is live in Neon; Cloudflare client/realtime Production version is still unverified.
- [ ] Configure and verify edge rate limits for the public Neon Function origin and authenticated write endpoints. The native Function hostname is directly reachable, and the API deployment guide explicitly leaves origin-level rate limiting as a release-hardening task; test abuse limits without blocking healthy cloud saves or sign-ins.
- [x] Remove `http://localhost:5173` from Production Neon Function `ALLOWED_ORIGINS`. Config-only deployment #17 (24 Dec 2026) removed localhost and retained only the two HTTPS Worker origins; Neon Auth already had `allow_localhost=false`. The Function's active config and Auth trusted-origin list are now aligned.
- [x] Perform a non-finalizing Neon restore drill. On 24 Dec 2026, snapshot `pre-public-readiness-2026-12-23` was restored into isolated branch `restore-drill-2026-12-24`; expected application tables, 120 constraints, Player Save columns and least-privilege grants matched Production. Application/Auth tables were empty on both branches, so this validates schema/permission recovery, not populated player data. The restore branch's Better Auth integration and private `player-assets` bucket have since been re-provisioned; Discord provider metadata/trusted origins match Production but OAuth and signed asset CRUD have not been tested. The `worldapi` Function remains absent on the restore branch. See [Recovery runbook](RECOVERY_RUNBOOK.md) and [read-only SQL checks](RECOVERY_CHECK.sql).
- [x] Authenticated private player asset endpoints (`GET/POST /api/assets`, `GET/DELETE /api/assets/:id`), server-side PNG/JPEG/WebP validation, 8 MiB per-file and 20-image/64 MiB per-account quotas, owner-scoped access, private Neon S3 SigV4 access and Character Studio backup/list/download/delete UI are deployed. Upload lifecycle is `uploading` → `ready`, or recoverable `pending` after ambiguous failure, with `deleting` retry state and a 20-minute stale-upload lease.
- [x] Apply `0002_player_assets.sql` to the production Neon branch: `public.pocket_player_assets` and the private `player-assets` bucket are present in Neon project `astrix-pocket-worlds` (main branch).
- [x] Deploy updated Neon Function: live `worldapi` deployment #17 is completed and active on Node.js 24; its only change from #16 is the Production CORS origin list (23 Dec 2026); Player Safety, moderation review routes, API v1, private asset endpoints and authenticated Player Save endpoints are included. Existing object-storage secrets/config were preserved.
- [ ] Complete signed-in upload/list/download/delete browser E2E against the production Worker and live Neon bucket.

## Gate 6 — Multiplayer social hub (Lobby + Voice; no shared-world editing in this milestone)

- [x] Authenticated room/session presence protocol in Cloudflare Durable Objects: JWT-bound identity, room/channel isolation, two sessions per account, 10-second unauthenticated timeout and automatic socket expiry at JWT expiry.
- [x] Per-socket payload/rate limits, room/channel connection caps, participant caps, input validation and slow-consumer backpressure (disconnect above 256 KiB buffered output), with protocol regression tests.
- [x] Bounded authenticated load-test client exists and measures delivery/latency using distinct JWT subjects.
- [ ] Verify Lobby presence reconnect/resynchronization and Voice recovery under live network faults; capped reconnect and ICE restart are implemented, but live network-fault recovery is not yet proven.
- [x] PR #46 adds private Lobby invitation ACLs (merge commit `24179517c57a25ae0679105094dea6c63e5abd1a`): 256-bit invite codes, SHA-256-only persistence, 24-hour expiry, bounded use count/storage, server-derived account grants, owner-only create/revoke/public actions and six-language UI. PR CI run `51351061637` passed 4/4. This is merged source, not yet verified on Cloudflare Production; live 4/8/16/32-client tests and browser-to-browser invite/revoke smoke tests remain pending.
- [ ] Run deployed load tests with distinct signed-in accounts at 4/8/16/32 clients and record delivery/latency thresholds; the current Worker Production version has not been verified to contain PR #46. Treat the 32-player room cap as an application limit, not a Free-tier capacity guarantee: Cloudflare Workers Free has 100,000 Worker requests/day, while Durable Objects Free has 100,000 billed requests/day and 13,000 GB-s/day; exceeding a DO free limit makes further operations fail. Neon Free currently includes 100 CU-hours/month, 1 GB Postgres storage, 5 GB public egress, a six-hour restore history and one manual snapshot. Recheck live usage and quotas before public promotions or load spikes. See [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [Neon plans](https://neon.com/docs/introduction/plans).

## Gate 7 — Distribution

- [x] Responsive desktop/mobile editor and Play Mode touch controls; current Chromium mobile smoke coverage exists.
- [x] Configure Discord social OAuth in Neon Auth with the project's own Client ID/Secret; the production frontend build defaults to the `discord` provider allowlist.
- [ ] Verify browser OAuth redirect, session restoration, sign-out and protected API call with a real Discord account.
- [x] Neon Auth trusted origins and Neon Function `ALLOWED_ORIGINS` both allow only the canonical Cloudflare Worker origin and the previous realtime origin for compatibility. Production Neon Auth `allow_localhost=false`; `http://localhost:5173` has been removed from both lists.
- [x] PR #52 Nexus City visual upgrade (current head `259674b2d79d7e764ad41cba5dd738cbdf49137e`) passed all four CI jobs in run `51490649365`. Its direct `/?preview=city` route was tested against the deployed Cloudflare Preview with Playwright in run #1552: desktop keyboard and mobile D-pad movement, HUD, editor-panel hiding, Back to Build and no uncaught page errors passed 2/2. The tested deployment was `https://d7dbcc5a-astrix-pocket-worlds.chillchill1825.workers.dev`. Cloudflare later showed Preview `https://b301c60c-astrix-pocket-worlds.chillchill1825.workers.dev` at commit `16ba51c`; intervening commits only changed test/docs files. Non-main builds keep Auth/API/Lobby/Voice endpoints blank, so this is an offline-only visual/gameplay Preview. PR #52 remains open and unmerged.
- [x] Production Neon Function CORS preflight allows the canonical Worker origin and rejects an untrusted origin in CI.
- [ ] Verify real Discord browser OAuth, session restore and protected API access against the deployed Worker.
- [ ] Add Discord Embedded App SDK initialization and Activity lifecycle.
- [ ] Real device/browser compatibility evaluation, including low-memory phones and WebGPU/WASM fallback behavior.
- [x] Production Worker read-only smoke: post-merge CI #1554 confirms `/health` and root game shell HTTP 200. This does not confirm the current application commit is deployed; the last independently identified Production Worker Version ID remains `38a25346-9b9b-4764-a50a-12ec6d3e0810`.
- [ ] Deploy/verify the matching current `main` Worker version and complete a Production rollback drill.
- [ ] Complete full-service restore, including Auth, private Object Storage, Neon Function and Cloudflare Durable Object recovery; database-only restore was tested but attached services were not restored.

## Gate 8 — Cloud worlds and localization follow-up

- [x] Cloud UI distinguishes new cloud copies, saving an owned/shared world and private full-workspace backup; includes visibility, member roles, delete, public discovery, revisions and restore.
- [x] Neon API enforces world/workspace v1 schemas, optimistic concurrency, same-transaction revision writes, a 50-revision retention cap, 100 active worlds per owner and streaming request-size limits.
- [x] API adapter executes production reads/writes under the restricted `pocket_worlds_api` database role; restore rechecks editor access inside the SQL update.
- [x] Localize all current Storybook chapter text, questions and choices in the six app languages; preserve canonical English source data.
- [x] Add authenticated load-test client setup that uses distinct short-lived JWTs, measures broadcast delivery/latency and cleans up sockets.
- [ ] Run authenticated Lobby presence load tests against a deployed Worker with distinct test accounts at 4/8/16/32 clients; this milestone tests meeting-room presence and voice, not collaborative editing.
- [x] Register the canonical Cloudflare Worker origin in Neon Auth and Neon Function CORS.
- [ ] Configure custom production SMTP/email verification; run signed-in account CRUD/share/restore against the live API.
- [ ] Before inviting the general public, publish a reviewed Privacy Policy, Terms of Service and Community/Safety Guidelines covering account data, uploaded images, player reports, moderation, retention/deletion, third-party services and voice. No such legal-policy files/pages were found in the current repository tree. The GitHub repository is public but has no `LICENSE`; choose and add an explicit source-code license before inviting reuse or accepting outside contributions. Do not invent legal commitments; have the actual operator policy reviewed.
- [x] Implement signed-in player asset upload/download/delete source code and UI, with owner checks and quota tests.
- [x] Apply migrations `0002_player_assets.sql` and `0003_player_asset_upload_lease.sql`; active `worldapi` deployment #17 (same application source as #16) supports the upload lease, safe delete transition, Player Save API, versioned API and Player Safety.
- [ ] Verify real signed-in storage upload/list/download/delete operations against the production branch.
- [x] Apply `0004_player_saves.sql` on production Neon `main`; verified the table, five required columns, API-role permissions and zero existing save rows.
- [x] Add explicit Player Save cloud controls (refresh, upload this device, download cloud save), confirmation before replacement, strict response/version checks, 409 conflict handling and a local recovery snapshot before downloading.
- [ ] Complete two-device Player Save round-trip using real signed-in sessions and confirm conflict behavior against the active production Function.
- [ ] Configure Cloudflare TURN key secrets and complete real-device voice testing with `iceTransportPolicy: 'relay'`, ICE restart/recovery and cross-network connectivity.

## Definition of done

A gate is complete only when its checklist is satisfied, the tests are reproducible from a clean checkout, CI is green, and the relevant behavior has been manually smoke-tested. Features that need external credentials or infrastructure remain clearly marked as not integrated until those dependencies are configured and verified.
