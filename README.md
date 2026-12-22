# ASTRIX Pocket Worlds

A 2D pixel-art creative sandbox built with Phaser 4 and TypeScript.

The project is developed in small, verifiable increments. The local world-editing and exploration foundation is in place. A public Central Lobby presence prototype now synchronizes player display names, pixel avatars, positions and emotes. Account-backed identity, persistent shared worlds, multiplayer editing and Discord Activity integration remain separate milestones; voice signaling is implemented but is not deployed or enabled by default.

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
- Play Mode: enter a world, move with WASD/arrow keys or mobile D-pad, avoid placed decorations and interact with nearby objects. Choose an imported Character Studio image as the player avatar; a versioned `player-save:v2` document stores the player profile, per-world position, NPC bonds/quests, Storybook progress and NPC conversation memory together. Previous profile, friend-adventure, Storybook, NPC-chat and player-save v1 keys migrate into one document; legacy keys are removed only after the full new save is written successfully.
- A roster of 64 original pixel residents, with optional quests, individual personalities, free-form offline conversations, per-NPC memory, emotes, hangouts and an original cross-game Storybook.
- ASTRIX-style language selection for English, Vietnamese, Japanese, Simplified Chinese, Hindi and Korean. UI labels, NPC fallback dialogue, local-AI prompt rules and the player's language preference are localized.
- A 48 × 36 Multiverse Central Lobby prototype with a central atrium, fountain, garden edges and gateways for the five game universes, Storybook, community, voice and creator gallery. The optional `/lobby` WebSocket channel supports multiple independent room codes; **each room holds up to 32 players**, and a different code opens a separate room. Other personal worlds remain local.
- A separate WebRTC voice client and WebSocket signaling service. When deployed and configured, small groups can talk peer-to-peer in shared room codes; the signaling service does not relay or record audio. Lobby visitors receive a shared generic pixel-player avatar, but imported custom portrait images, private-world edits and inventory are not synchronized.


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

## Optional voice signaling service

The real-time service lives in `server/voice/` and can run independently from the frontend. It exposes `/lobby` for shared Central Lobby presence and `/voice` for WebRTC signaling. See [server/voice/README.md](server/voice/README.md) for local setup, container deployment and required environment variables.

To enable the online Central Lobby, build with `VITE_MULTIPLAYER_URL=wss://your-realtime-service.example/voice`; the client automatically uses `/lobby`. To enable Voice Plaza as well, set `VITE_VOICE_SIGNALING_URL=wss://your-realtime-service.example/voice`. Configure `VOICE_ALLOWED_ORIGINS` with the exact HTTPS origin of the frontend. Until a WSS endpoint is deployed and tested from two separate devices, the UI correctly reports that online presence/voice is not configured.

Lobby rooms are created automatically when the first player joins a room code; friends enter the same code to meet, and empty rooms are removed. Lobby membership is held in the realtime service's memory, so a restart clears presence and separate server replicas do not share rooms without a future shared pub/sub layer. A free host may impose its own CPU, memory and connection limits; 32 is a per-room cap, not a promise of unlimited total players.

The initial peer voice mesh is limited to eight participants per voice room. STUN-only connectivity is best effort; some networks require TURN. Lobby and voice room codes are public labels, not authentication or private invitations, so this prototype should not be used for private calls or sensitive spaces without account-bound authorization and moderation/report controls.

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
