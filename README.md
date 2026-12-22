# ASTRIX Pocket Worlds

A 2D pixel-art creative sandbox built with Phaser 4 and TypeScript.

The project is developed in small, verifiable increments. The first milestone is a reliable local world-editing core; accounts, cloud persistence, multiplayer and Discord Activity integration are intentionally not enabled until the client foundation passes its quality gates.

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
- Play Mode: enter a world, move with WASD/arrow keys or mobile D-pad, avoid placed decorations and interact with nearby objects. Choose an imported Character Studio image as the player avatar; the player name and last safe position are saved locally per world. Online multiplayer is not yet integrated.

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
