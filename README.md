# ASTRIX Pocket Worlds

A cozy, social, multi-universe sandbox built with Phaser 4, TypeScript and original pixel-art environments. The core experience is creating a home, exploring connected places, meeting residents, collecting memories, gardening, decorating and spending time with friends—not a combat-first loop.

> **Current development baseline — 29 December 2026.** This README follows the integrated feature branch behind Draft PR #156, not the older default-branch snapshot. PR #156 is still Draft and has not been merged or deployed. The exact head tested here is \`085ca754cd656cc82a87c15d538b5b4d88ccc64b\`. Its four CI groups passed; that does not constitute visual approval or Production verification.

## Current system snapshot

- **Nexus City:** a 120 × 120 world, 32 px movement/collision grid, 64 × 32 display diamonds, six connected districts, 80 stable residents, nine gateways, 20 building identities/interiors and four estate plots.
- **Six internal Nexus realms:** local/offline 48 × 36 destinations with stable world-document IDs, separate saved player positions, local clock/season projections and return portals. This slice does not claim public online realm instances or complete realm quest/reward systems.
- **Living world:** UTC+7 simulated town time, four seasons, weather, annual festivals, resident schedules and attendance, a catalogue of 40 optional daily-life activities, bounded progress ledgers, social hangouts and a six-plot Worldseed Garden.
- **Save and economy:** Player Save v8 is present in the feature chain. World systems are validated and bounded; Farm v1 remains a separate save contract and its crop transactions use server-side checks. Cloud Player Save transfer is still explicit user-controlled upload/download, not background auto-sync.
- **Building and creation:** local world editor, Play Mode, up to 20 local worlds, JSON import/export, backup/restore, Character Studio and private Creator Studio metadata. Creator notes/storyboards/lookbooks are not image/video uploads or a full Puppet Editor.
- **Online play:** authenticated Lobby presence supports up to 32 players per room; peer-to-peer voice is capped at eight participants. The co-op activity slice supports up to eight authenticated participants and synchronized check-ins, not shared-world editing and not reward claims.
- **ASTRIX Museum:** a Curio-only gallery using the canonical Bot ownership snapshot; characters and armaments remain outside the Museum. Public visitor links are read-only, time-limited and revocable.
- **ASTRIX Arcade:** an embedded browser adapter over the existing Python Bot game engine. Pocket Worlds does not calculate scores or mint AP/items.
- **Languages:** English, Vietnamese, Japanese, Simplified Chinese, Hindi and Korean are the production scope.
- **NPC art:** all 80 stable residents have runtime render paths. Thirty-five reviewed source rigs are enabled at a matched 0.5517× scale; 45 use native identity-safe fallback artwork while their source mapping is not approved. Fallback rendering is not a claim that all 80 finished art rigs are approved.

## GitHub status and release boundaries

| Area | Verified state |
|---|---|
| Integrated feature chain | Draft PR #156, head \`085ca754cd656cc82a87c15d538b5b4d88ccc64b\` |
| Exact-head CI for PR #156 | PASS — TypeScript/tests/build, Neon Function, Cloudflare Durable Objects and Voice |
| Nexus artwork branch | Draft PR #144, head \`405202c49fb3b5b0bdaee3e4d09b5bef2b85f4c0\`; it diverges from the #156 chain and must not be merged wholesale |
| Artwork source overlap | The #156 chain already contains the same 19 public artwork/manifest paths identified in #144; code and branch history still require selective review |
| Museum visitor-link hardening | PR #157 was merged into the #156 feature branch, not into default-branch Production |
| ASTRIX Bot bridge | ASTRIX PR #482 remains Draft; live Museum and Arcade calls are not yet proven |
| Developer local agents | Qwen/Gemma gateway work is separate Draft PR #151; no live Ollama/Gemma participation is claimed |
| Production | No Production migration, secret, Bot release or Pocket Worlds deployment is authorized by this development branch |

The latest six-district CI screenshots show that visual approval is **not yet passed**. The current gameplay views still read as broad grassy areas with isolated props and NPCs; key streets need stronger connected architecture and landmarks, and a few large tree silhouettes dominate their local camera views. Do not mark Nexus City artwork complete from a green CI run or a contact sheet.

## Canonical design and engineering documents

- [System-wide audit and upgrade roadmap](docs/NEXUS_CITY_ECOSYSTEM_AUDIT_AND_UPGRADE_PLAN_20261229.md)
- [Nexus City map scale and composition](docs/art-direction/nexus-city-map-layout.md)
- [Nexus City complete artwork audit (28 Dec snapshot)](docs/art-direction/nexus-city-complete-artwork-audit-20261228.md)
- [Player Save v8 world systems](docs/save-systems/PLAYER_SAVE_V8_WORLD_SYSTEMS.md)
- [Nexus World Life Systems v1](docs/world-systems/NEXUS_WORLD_LIFE_SYSTEMS_V1.md)
- [Museum and Arcade integration contract](docs/integrations/ASTRIX_MUSEUM_ARCADE_BRIDGE.md)
- [Authentication](docs/AUTHENTICATION.md)
- [Moderation and safety](docs/MODERATION.md)

## Current release gates

1. Finish the six-district visual composition and review actual desktop/mobile gameplay screenshots at real camera zoom.
2. Complete the 80-resident source-art identity review and unify native/source-rig proportions without changing resident IDs or saved anchors.
3. Consolidate the duplicated legacy resident relationship fields through a separately reviewed lossless migration; issue #109 remains open.
4. Verify server-authoritative activity/reward rules before enabling claims. Current Daily Board and World Life progress does not grant AP, coins or items.
5. Release ASTRIX Bot PR #482, configure server-only bridge credentials, apply reviewed Museum migrations and test Museum/Arcade against real authenticated accounts.
6. Verify sign-in, explicit Player Save upload/download, two-device conflict recovery, Lobby reconnect, cross-network TURN voice and backup/restore.
7. Keep six-language parity, mobile interaction and accessibility in the exact-head CI/release checklist.

A preview build, CI mock, branch URL or screenshot is not proof of a Production rollout. Only describe a feature as live after its exact deployed version and real authenticated behavior have been verified.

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

Pocket Worlds uses Neon Managed Better Auth for one canonical player identity. Discord is the primary planned social login; email/password remains available. OAuth client secrets and bridge credentials belong only in Neon Auth or server-side runtimes—never in browser variables, Git or the frontend bundle.

For local frontend development, set the following in an untracked \`frontend/.env.local\` file, using values from the same environment:

- \`VITE_NEON_AUTH_URL\`: Neon Managed Auth base URL.
- \`VITE_CLOUD_API_URL\`: matching Neon Function URL.
- \`VITE_MULTIPLAYER_URL\`: Cloudflare Worker WSS endpoint ending in \`/lobby\`.
- \`VITE_VOICE_SIGNALING_URL\`: the same Worker origin ending in \`/voice\`.

When the Neon variables are absent, sign-in and cloud controls should report **NOT CONFIGURED** rather than silently using a production or test-project fallback. See [server/cloudflare/README.md](server/cloudflare/README.md) and [backend/neon-function/README.md](backend/neon-function/README.md).

The current feature chain includes the Cloudflare Worker/Durable Object Lobby and Voice implementation, but Production rollout, cross-network TURN relay, signed-in browser sessions and two-device cloud-save round-trips are separate release checks. Lobby presence and co-op check-ins do not synchronize player-built world edits, and WebRTC voice does not synthesize NPC speech.

Museum and Arcade integration require ASTRIX Bot PR #482 to be released, matching high-entropy server-only \`POCKET_WORLDS_BRIDGE_TOKEN\` values in the Bot and Neon Function runtimes, the private HTTPS Bot URL, reviewed migrations \`0008_astrix_museum_identity.sql\` and \`0009_museum_public_shares.sql\`, and authenticated end-to-end verification. None of those Production changes is performed by a Pocket Worlds feature-branch CI run.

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
