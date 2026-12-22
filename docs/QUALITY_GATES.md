# Quality gates and staged delivery

This project is intentionally developed as small vertical slices. A later phase must not hide an earlier failure.

## Gate 0 — Repository foundation

- [x] Dedicated repository, separate from the Discord bot and player-data repository.
- [x] Feature branch created; `main` left untouched.
- [x] Frontend dependency tree pinned in `package-lock.json`.
- [x] CI uses `npm ci` with read-only repository permissions.
- [x] TypeScript strict check passes.
- [x] Unit tests pass (15 tests after the follow-up regression cases).
- [x] Production bundle builds.
- [x] First CI run is green.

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
- [x] CI Node CPU inference smoke test executes the pinned MODNet model and validates a real non-uniform RGBA matte; browser WASM/WebGPU evaluation remains an explicit release gate.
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

## Gate 5 — Persistence and identity

- [ ] Authentication and ownership model.
- [ ] Versioned API contract.
- [ ] Database migrations and backup/restore test.
- [ ] Asset storage abstraction; uploads never go into Git.
- [ ] Permission tests for owner, co-owner, builder, interactor and visitor.

## Gate 6 — Multiplayer

- [ ] Authoritative room/session protocol.
- [ ] Deterministic edit events and conflict policy.
- [ ] Reconnect and resynchronization.
- [ ] Load test for 8–12 concurrent clients in one world.
- [ ] Abuse/rate-limit and authorization tests.

## Gate 7 — Distribution

- [ ] Responsive touch controls.
- [ ] Discord Embedded App SDK initialization and OAuth flow.
- [ ] Web and Discord origin/security configuration.
- [ ] Browser/device compatibility checks.
- [ ] Deployment rollback and data recovery drill.

## Gate 8 — Cloud worlds and localization follow-up

- [x] Add explicit cloud-world create vs save behavior and a complete local-workspace backup action.
- [x] Expose backend-supported private/unlisted/public visibility, owner-controlled member sharing, visitor/editor roles, revision listing/restoration and public-world discovery UI.
- [x] Localize all current Storybook chapter text, questions and choices in the six app languages; preserve canonical English source data.
- [x] Add authenticated load-test client setup that uses distinct short-lived JWTs, measures broadcast delivery/latency and cleans up sockets.
- [ ] Run authenticated multiplayer load tests against a deployed Worker with distinct test accounts at 4/8/16/32 clients.
- [ ] Configure real frontend origin, production email verification/SMTP, Cloudflare deployment secrets and test a real signed-in cloud-world create/save/load/share/restore flow.
- [ ] Add signed character-asset upload/download endpoints and verify storage authorization on the deployed backend.
- [ ] Complete real-device voice testing with a TURN relay provider and verify cross-network connectivity.

## Definition of done

A gate is complete only when its checklist is satisfied, the tests are reproducible from a clean checkout, CI is green, and the relevant behavior has been manually smoke-tested. Features that need external credentials or infrastructure remain clearly marked as not integrated until those dependencies are configured and verified.
