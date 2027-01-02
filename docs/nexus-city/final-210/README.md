# Nexus City reconstruction and verification

This work continues PR 210 on its existing base. The city retains its 120 × 120 grid, projection, canonical building and resident IDs, and saved coordinates.

## Implementation

- Six functional neighborhoods share a district plan with curved boundaries, distinct courts and connected avenues, alleys and greenways. Public groves and benches give the larger grass parcels a use.
- All 20 canonical buildings and 38 secondary street fronts have solid footprints, connected doorsteps and enterable rooms. Secondary rooms reuse approved canonical templates and retain distinct frontage IDs. Two entrances use the east facade.
- Projected foundations and thresholds align with footprints. Foreground trees and buildings fade when they obscure the local actor. The player remains visible above the faded scenery.
- Rain and mist follow the viewport independently of seasonal scenery. Evening lamps have grounded light pools.
- Resident schedules use stable character IDs. Full-grid pathfinding, destination reservations and staggered updates support all 80 residents.
- Discontinuous remote-player updates snap to the new location. Local collision and saved positions remain independent of remote visuals.
- The map toggle no longer covers inventory controls in narrow custom-world layouts.

## Verification

The Windows environment used the Node entry points for the package scripts because npm was unavailable on PATH.

- `node node_modules/typescript/bin/tsc --noEmit` passed.
- `node node_modules/vitest/vitest.mjs run --config vitest.config.ts` passed, 735 tests in 86 files.
- `node scripts/build-npc-sprites.mjs`, `node scripts/validate-art-assets.mjs` and `node node_modules/vite/bin/vite.js build` passed. Asset validation reports 21 of 80 residents with fallback frames. Vite reports large chunks.
- Full Playwright suite against the production preview, using Chrome desktop and mobile projects, passed 91 tests with 3 skipped in 5.4 minutes. The local configuration starts the preview separately because the Windows npm web-server command is unavailable. Skips cover desktop-only pointer drag, one cold model inference per worker and a desktop-only blueprint comparison.
- The browser tests traverse all six districts, enter and return from the canonical interiors across daytime and evening, and check player visibility and responsive controls.
- Unit tests check every building footprint and doorway, all 80 resident identities and schedule routes, interior actions and exits, save versions 2–8, foreground occlusion and discontinuous remote movement.

## Fresh production screenshots

Captured from the final production build in Chrome with a fixed town time. Contact sheets preserve the original views.

- [Desktop city overview and districts](desktop-city.jpg)
- [Desktop exploration and NPC interaction](desktop-play.jpg)
- [Representative interiors](interiors.jpg)
- [Mobile overview and districts](mobile.jpg)

## Requirement checklist

| Requirement | Status | Evidence |
| --- | --- | --- |
| Six connected districts and navigation | Verified | District connectivity tests and desktop/mobile traversal |
| Distinct architecture, landmarks and activities | Verified | District plan, existing approved building families and screenshots |
| Meaningful use of open areas | Verified | Connected greenways, planted groves and benches |
| Canonical entrances, collision and interiors | Verified | 20 footprints and layouts, browser entry/return checks |
| Secondary buildings | Verified | 38 distinct frontages, connected doors and reusable rooms |
| Projection, foundations, depth and occlusion | Verified | Projection and occlusion tests, production captures |
| NPC identity, dialogue and routes | Verified | 80 stable IDs and routes tested against collision |
| Fully authored NPC animation and emotion art | Incomplete | 21 residents still have fallback frames |
| Nature, day/night, seasons and weather | Verified | Landscape and weather tests and production rendering |
| Desktop and mobile controls | Verified | Both Playwright projects |
| Save compatibility and gameplay | Verified | Save versions 2–8 and connected-system tests |
| Multiplayer movement | Verified | Simulated lobby and remote-motion regression tests |
| Live multi-client service session | Blocked | No live service session was available locally |
| Full build and automated suites | Verified | Results above |

## Remaining limitations

Aster, Postmark and Orbit retain their existing mapping-review status. The approved source art does not provide complete authored action and emotion frames for 21 residents. Automated route and dialogue-data checks cover all 80 residents, while browser interaction and visual review cover representative residents. Secondary interiors reuse canonical room templates. A live multi-client session remains unverified.
