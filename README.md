# ASTRIX Pocket Worlds

A 2D pixel-art creative sandbox built with Phaser 4 and TypeScript.

The repository has a playable local editor/Play Mode, the 48×36 ASTRIX Nexus City prototype, 64 residents, six-language UI, Player Save v5 source (including a separate Farm v1 save section), estate construction, Character Studio, private-cloud source, lobby presence and peer-to-peer voice. These are not all production-enabled features. Main is currently `b1ff172bf2db030d42ee69da37f87c31b6e948f1`; its CI run #1559 passed all four jobs. PR #52 (Nexus City) remains open and is the prerequisite for PR #58 (larger character art, minimap, homesteads and Owner tools), which is still a Draft. PR #59 was closed as a duplicate of #58. PR #57 adds an encrypted off-site backup workflow but remains disabled until its R2 settings, first backup and restore drill are completed.

Neon Production `worldapi` is deployment #17 and still serves the existing Player Save v3 API. PR #58 contains a Player Save v4 migration and server-side estate transaction work, but this is feature-branch source only: it has not been merged, deployed to Neon Production or verified with signed-in accounts. Draft PR #107 now proposes a v4-to-v5 migration that moves existing garden-planter lifecycle markers into a separately validated Farm v1 section; it is stacked on Draft PR #106, not merged or deployed. The last independently confirmed Production Cloudflare Worker version remains `38a25346-9b9b-4764-a50a-12ec6d3e0810`; a branch Preview is isolated from production Auth, cloud saves, Lobby and Voice. Do not treat a Preview URL or branch CI as proof of a Production rollout.

This project is **not yet ready for an unrestricted public launch**. Remaining gates include a green final PR #58 CI run, correct PR #52 → #58 merge sequence, production-compatible v4 migration and rollback, authenticated/two-device Player Save and asset round-trips, verified Owner/moderator allowlists, SMTP/email verification, TURN relay, multiplayer load/reconnect and cross-device tests, backup/restore drills, real-device QA, deployment-environment protections and any required Discord Activity integration. Multiplayer currently shares Lobby presence and peer-to-peer voice; it does not provide collaborative world editing.

## Authentication

Pocket Worlds uses one canonical Neon Managed Better Auth identity for each
player. Discord is the primary planned social login; email/password remains
available, and Google, GitHub, Microsoft, Apple and Vercel can be enabled later
without changing the world ownership model. Provider buttons are enabled only
when the matching OAuth provider is configured in Neon Auth and explicitly
allowlisted in the frontend build. OAuth client secrets belong in Neon Auth,
never in browser variables, Git, or the frontend bundle.

See [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) for the configured Discord
application, exact Neon callback URL, trusted-origin requirements and adding
more providers. Discord credentials are configured in Neon Auth; real browser
sign-in and the protected API round-trip remain release checks.

Player block/report controls and privacy-safe account IDs are implemented in
source; the audited moderator report queue is being developed separately and
is disabled until a verified moderator allowlist is configured. See
[docs/MODERATION.md](docs/MODERATION.md) for its access model and release gates.

## Current milestone

**Local sandbox foundation + first playable exploration slice (in progress)**

- Phaser 4.3.0 + TypeScript + Vite.
- Responsive editor shell for desktop and narrow screens.
- Grid-based world model with terrain and simple decorations.
- Paint, select and erase tools.
- Undo / redo with bounded history.
- Multiple local worlds (up to 20), with create, select, rename, duplicate and delete.
- Object select, drag, rotate, scale, duplicate, lock/unlock and delete.
- Workspace autosave with migration from the original single-world local draft.
- Versioned workspace validation, per-world JSON import/export and complete-workspace backup/restore (`Backup all`).
- Unit tests for grid math, world mutations, history and document validation.
- Playwright browser smoke tests for desktop and mobile viewports.
- CI checks type safety, unit tests, production build and browser tests.
- Character Studio source-image import (PNG/JPEG/WebP) with signature validation and a local IndexedDB library (20 images / 64 MB).
- Local background cleanup with erase/restore brush, clicked-color Magic erase and conservative dominant-border Auto edge erase. Original source files remain unchanged.
- Optional on-device portrait matting in Character Studio, loaded only after an explicit action through a Web Worker. The pinned MODNet artifact is approximately 26 MB, runs with WebGPU when available and falls back to WASM, and preserves the original upload. It is designed for portraits, so results can vary on pixel art and highly stylized illustrations; manual tools remain available for refinement and larger images.
- Storybook chapter text, questions and choices are localized for all 15 current stories in English, Vietnamese, Japanese, Simplified Chinese, Hindi and Korean.
- Play Mode: enter a world, move with WASD/arrow keys or mobile D-pad, avoid placed decorations and interact with nearby objects. Choose an imported Character Studio image as the player avatar; a versioned `player-save:v5` document stores the player profile, per-world position, NPC bonds/quests, Storybook progress, NPC conversation memory, inventory, estate and a separately validated Farm v1 section. The v4-to-v5 migration preserves surviving planter progress while removing crop lifecycle markers from the bounded harvest-history list. Previous profile, friend-adventure, Storybook, NPC-chat, player-save v1 and v2 data migrate into one document; the migration preserves existing progress and removes only validated legacy keys after the new save is committed. The inventory is localized in all six languages, with 24 stack slots and 99 items per stack; gathering from a world object is one-time per object.
- A roster of 64 original pixel residents, with optional quests, individual personalities, free-form offline conversations, per-NPC memory, emotes, hangouts and an original cross-game Storybook.
- ASTRIX-style language selection for English, Vietnamese, Japanese, Simplified Chinese, Hindi and Korean. UI labels, NPC fallback dialogue, local-AI prompt rules and the player's language preference are localized.
- A 48 × 36 Multiverse Central Lobby prototype with a central atrium, fountain, garden edges and gateways for the five game universes, Storybook, community, voice and creator gallery. The optional `/lobby` WebSocket channel supports multiple independent room codes; **each room holds up to 32 players**, and a different code opens a separate room. Other personal worlds remain local.
- Authentication uses a provider-neutral Neon Managed Better Auth user ID. Discord-first social OAuth and future supported social providers share the same player/world identity; email/password remains the fallback. Discord OAuth credentials are already configured in the live Neon Auth project. The actual browser sign-in, session restoration and protected cloud-save round-trip remain production verification gates.
- Cloud-backed world copies use Neon Managed Auth + Neon Functions; the current API enforces authenticated owner/editor/visitor permissions, optimistic concurrency and up to 50 retained revisions. Player Save v5 is proposed on Draft PR #107 (stacked on #106) and migrates v4 planter progress into Farm v1 while retaining v2/v3 compatibility; this source is not merged or deployed. Neon Production remains on its existing v3 contract until the approved release sequence promotes the necessary save and Function changes. The cloud estate action endpoint and generic-upload economy guard are feature-branch code, not a live Production capability. For the current v4 feature branch, land/material/house transactions use server pricing and version checks; the proposed v5 branch adds server-authored Farm transitions and prevents generic uploads from editing farm progress. Neither v4 nor v5 feature-branch changes should be described as live Production capabilities. Resource harvesting is still local-only and must not be described as server-authoritative until a verified harvest endpoint exists. The player-save table is separate from world/workspace data. The account panel provides explicit upload/download actions, confirmation before replacing either copy, version-conflict protection and a local backup before a cloud download. Live real-account/two-device round-trip verification remains a release gate.
- The current multiplayer/voice service is the authenticated Cloudflare Worker in `server/cloudflare/`: Neon JWT verification, Durable Object room isolation, up to 32 Lobby players and 8 Voice participants per room, rate/payload/connection limits, capped reconnect, and peer-to-peer WebRTC audio. Voice TURN credential code is present, but relay is inactive until Cloudflare TURN secrets are configured and a deployed relay test passes. Lobby room codes are public join labels, not private invitations. Player block/report enforcement is implemented in PR #44 source but not production-deployed; admin report review and private invitation ACLs are in source but their live Production rollout is not verified. NPC local AI generates text only; it does not currently synthesize speech or inject NPC audio into other players' WebRTC voice streams.
- Character Studio now includes authenticated private cloud asset upload/list/download/delete source code and UI. The Neon `player-assets` bucket is private; migrations `0002_player_assets.sql` and `0003_player_asset_upload_lease.sql` are applied, and Neon Function `worldapi` deployment #15 is active with upload-lease recovery, atomic delete handling, authenticated Player Save and the versioned API v1/Player Safety routes. Real signed-in upload/list/download/delete browser E2E still needs verification. Local IndexedDB remains available independently. Multiplayer currently shares Lobby presence and peer-to-peer voice, not edits to player-created worlds.



The current feature branch adds a backward-compatible `/api/v1/*` REST prefix and an OpenAPI 3.1 contract for worlds, assets, Player Save and Player Safety. The unversioned `/api/*` routes remain aliases. Neon Production migration `0005_player_safety.sql` is applied, and `worldapi` deployment #15 exposes these routes. GitHub Actions run `51341191826` verified live `/api/v1` CORS preflight, API-version response headers, invalid-token auth guards for worlds and Player Safety, and rejected untrusted origins. The updated Cloudflare frontend/Worker remains on PR #44 until the PR is merged and the Production Worker rollout is confirmed.

## Character Studio — on-device AI background removal

The AI control is optional and separate from the regular editor bundle at runtime. The model is downloaded only when the player explicitly presses **AI remove background**. It runs in a dedicated browser Worker and does not upload the source artwork or mask.

- Model: [Xenova/modnet](https://huggingface.co/Xenova/modnet), an ONNX MODNet portrait-matting model.
- Immutable model revision: `7aaa8a27c987ae9452a60443a7afeb6b2a52843a`
- Artifact: `onnx/model.onnx`, approximately 25.9 MB (about 24.7 MiB).
- SHA-256: `07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9`
- License declared by the upstream model card: Apache-2.0.
- Runtime: Transformers.js `3.8.1`; the model and image processor are registered in this exact runtime. WebGPU is preferred, with WASM fallback for both initialization and inference.
- Working-image limit: 4,194,304 pixels. The original source is not resized, overwritten or uploaded.
- The editor extracts the soft alpha matte from Transformers.js' RGBA background-removal output, resamples it to the source grid, preserves original RGB pixels and caps generated alpha at the source alpha. MODNet is portrait-focused rather than anime/pixel-art-specific; review hair, thin accessories, flat-color boundaries and translucent effects before choosing **Save edit**.
- CI runs an actual pinned MODNet inference smoke test on the Node CPU backend. Real-browser WASM/WebGPU execution, device performance and visual quality remain separate release gates.

The manual Brush, Magic erase and Auto edge erase remain available for all supported source images, including images larger than the AI working limit. The AI preview is not an automatic rig or animation: Puppet Editor, rig adjustment and Animated Sprite export are separate outstanding features.

Before calling this feature production-ready, complete real-browser smoke tests on portrait photographs and representative stylized artwork, exercise WebGPU and WASM on supported desktop/mobile hardware, validate cold and warm cache behavior, measure peak memory and inference duration, and record false removals/edge artifacts. A green TypeScript or bundle check does not prove segmentation quality on actual artwork.

## Online accounts, cloud worlds and realtime deployment

The online services are deliberately configured per deployment. For local frontend development, set these variables in an untracked
`frontend/.env.local`:

- `VITE_NEON_AUTH_URL`: the Neon Managed Auth base URL for the target environment.
- `VITE_CLOUD_API_URL`: the matching Neon Function URL for that same environment.
- `VITE_MULTIPLAYER_URL`: the Cloudflare Worker WSS endpoint ending in `/lobby`.
- `VITE_VOICE_SIGNALING_URL`: the same Worker origin ending in `/voice`.

Production Worker deployments use the shared `server/cloudflare/build-assets.mjs`
builder and verified production defaults; no test-project fallback is present.
When the Neon variables are absent in a local development build, sign-in/cloud
controls report **NOT CONFIGURED**. The canonical Worker origin
`https://astrix-pocket-worlds.chillchill1825.workers.dev` is registered in Neon
Auth and Neon Function CORS. CI checks the production-origin CORS allowlist and
rejects untrusted origins. A Wrangler dry-run validates the Worker bundle but
does not confirm the Cloudflare Git Build or a production rollout. A real
Discord browser sign-in/session/API round-trip remains a release gate. See
[server/cloudflare/README.md](server/cloudflare/README.md) and
[backend/neon-function/README.md](backend/neon-function/README.md).

The production real-time service is the Cloudflare Worker in `server/cloudflare/`, serving the game shell and routing authenticated Lobby/Voice sockets to Durable Objects. The latest `main` commit remains `bc270a068f6b7211b277b42f86aae05b85d02f08`; its CI run `51298540847` completed successfully. PR #44 code head `c603ba286ae133ebf4f5297e66ebfd7f925bf397` passed all four jobs (`51335630164`) and Cloudflare deployed isolated Preview `https://c43aa3ff-astrix-pocket-worlds.chillchill1825.workers.dev`; this does not update Production. The additional PR head `7bf15c0f1621016ba8e56fa6499ad9c640dbcd1d` passed all four jobs (`51341191826`), including direct live Neon Function v1/Player Safety smoke checks. Neon `worldapi` deployment #15 is active, and migration `0005_player_safety.sql` is applied to Production. The last independently confirmed Production Worker version remains `38a25346-9b9b-4764-a50a-12ec6d3e0810`; the updated frontend/realtime Worker is not in Production until PR #44 is merged and Cloudflare's main-branch build is confirmed. Do not claim the latest frontend is live until a successful Production build/version is confirmed and `/health` plus `/` are verified. The older standalone Node service in `server/voice/` is an unauthenticated prototype kept for local protocol experiments only; **do not deploy it for public players**.

Lobby room codes are join labels, not private invitations. Account authentication is required by the current Cloudflare Worker. Migration `0005_player_safety.sql` and Neon Function deployment #15 now provide privacy-safe public player IDs, account-owned block/unblock and report submission with duplicate/rate protection. The PR #44 frontend and Durable Object code adds six-language block/report controls and realtime block enforcement; those user-facing changes become live when the matching Cloudflare Worker is deployed from `main`. An admin report-review queue and private invitation ACLs remain outstanding. Lobby presence does not synchronize player-created world edits, inventory or custom character portraits. Voice is peer-to-peer and capped at eight participants; TURN code is integrated but needs Cloudflare TURN secrets and real cross-network relay verification before restrictive-network connectivity can be claimed.

## Requirements

- Node.js 22.12 or newer (Node.js 24 is used in CI).
- A committed `package-lock.json` pins the exact dependency tree; use `npm ci` for clean, reproducible installs.
- npm 10 or newer.

## Run locally

```bash
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite.

## Quality checks

```bash
cd frontend
npm ci
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

The same checks run in GitHub Actions for pushes and pull requests.

## Repository layout

```
frontend/
  src/
    core/       # framework-independent world model and grid math
    game/       # Phaser build/play scenes and rendering
    main.ts     # editor UI wiring and Phaser bootstrap
    styles.css
  tests/        # deterministic unit tests
  e2e/          # desktop/mobile Playwright browser smoke tests
  index.html
  package.json
  tsconfig.json
  vite.config.ts
  vitest.config.ts
  playwright.config.ts
docs/
  QUALITY_GATES.md
.github/
  workflows/
```

## Development rules

- Never commit credentials, user uploads, world saves or generated private assets.
- Keep game rules and persistence schemas outside Phaser Scenes.
- Every feature must include tests for its core behavior.
- Work on a feature branch; do not develop directly on `main`.
- Do not add backend, paid APIs or new infrastructure until a concrete feature needs them and its cost/security implications are reviewed.
- Preserve world exports as a documented, versioned format.
