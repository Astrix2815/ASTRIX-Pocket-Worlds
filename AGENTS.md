# Engineering instructions

## Work style

- Make one small, reviewable change at a time.
- Inspect current branch, recent commits and CI before editing.
- Never commit directly to `main`; use focused branches and pull requests.
- Do not combine unrelated refactors with feature work.
- Do not claim a feature works until typecheck, tests and production build pass.

## Architecture

- `frontend/src/core` must stay framework-independent. It owns world schema, validation, grid math and deterministic editing behavior.
- `frontend/src/game` owns Phaser scenes, input and rendering. Scenes call the core model; they must not become the source of truth for world rules.
- `frontend/src/main.ts` owns DOM controls and bridges typed custom events to the active scene.
- Persisted data must be schema-versioned and validated on import.
- Keep untrusted uploads and player-generated assets out of Git.

## Phaser 4

- The pinned runtime is Phaser 4.3.0. Use Phaser 4 APIs only.
- Read the matching skill files in `node_modules/phaser/skills/` before working on a Phaser subsystem.
- Do not copy Phaser 3 APIs such as pipelines, preFX/postFX, BitmapMask or Geom.Point.
- Use event constants, remove external listeners on Scene shutdown, and guard WebGL-only features.

## Quality gates

For every pull request, run:
1. `npm run typecheck`
2. `npm test`
3. `npm run build`

Add regression tests for every bug fixed. Prefer pure core tests; add browser-level tests when behavior depends on DOM, rendering, input or storage.
