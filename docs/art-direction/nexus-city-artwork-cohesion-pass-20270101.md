# Nexus City artwork cohesion pass — 2027-01-01

## Scope of this pass

This pass tightens the shared presentation rules across all twenty building exteriors, all twenty generated interior plates, outdoor terrain, district fixtures and NPC native fallbacks. It is a compatibility-safe renderer pass, not a claim that all source artwork has been redrawn or owner-approved.

## Enforced runtime rules

- Preserve the cozy ASTRIX 32-colour palette in `pixel-art-palette.json`.
- Outdoor grass, water, stone and sand ramps now use exact colours from that palette.
- All twenty procedural interior rooms quantize every painted material to the same palette.
- Interior geometry snaps to the shared two-source-pixel cluster grid; image smoothing remains disabled.
- Terrain regression coverage now exercises grass, water, stone and sand against mixed neighbour boundaries, checking that every rendered fill stays in the 32-colour palette and every pixel rectangle stays on the 2px grid.
- NPC fallback crops now downsample with nearest-neighbour sampling before palette quantization, avoiding softened edges.
- All twenty building exteriors now use distinct hand-authored Phaser blueprints on the shared 2px source grid and quantized ASTRIX palette. All sixteen generated building renders are archived references, not runtime art.
- Six district-specific accent signatures now distinguish Meadow Homes, Market Street, Central Atrium, Riverside, Observatory Hill and Whispering Woods while staying inside the shared palette across seasonal fixture rendering.
- All 38 enterable secondary street frontages now keep their existing architectural template, footprint, entrance and interior while receiving deterministic per-ID façade ornaments (planters, shutters, awnings, lanterns and window trim) on the same 2px palette-locked painter. Repeated template houses no longer render as exact clones.
- The shared foot-anchored actor contract is enlarged from 104px to 110px, desktop camera zoom from 1.20 to 1.24 and mobile camera zoom from 0.78 to 0.82, with the 2.5D projection metadata kept in sync so residents and players read more clearly on narrow screens without changing logical movement cells or saved coordinates.

## What remains visibly incomplete

- Market Hall, Clockwork Workshop and Village Bakery no longer load their generated sign lettering. Their live code-drawn storefronts use deterministic ASTRIX 2px bitmap labels with exact wording: MARKET HALL, CLOCKWORK / WORKSHOP and VILLAGE / BAKERY.
- All twenty buildings use distinct hand-authored, palette-quantized Phaser blueprints. This removes the remaining raster-versus-code style split across the building set; the generated renders remain archived as reference material only.
- The 80-resident source manifest and sprite-build mappings are checked for complete unique IDs, names, archetypes and existing source files. All procedural outdoor ecosystem fixture colours are now quantized to the same 32-colour ASTRIX palette across spring, summer, autumn and winter. This is an inventory/build-integrity gate, not visual sign-off: 49 mappings carry source-to-roster QA with owner sign-off pending, three residents remain blocked from unverified source-rig loading but now have hand-authored native-pixel fallback identities with role-specific props (Aster's star chart/telescope, Orbit's observatory tool kit, and Postmark's letter satchel). The full 80-person crop/pose contact sheet still needs identity-by-identity visual review.
- Outdoor tree, flower, bridge, fixture and district transition assets still need screenshot-based review at desktop and mobile gameplay zoom. The 2027-01-01 infill pass adds staggered planting pockets and compact public groves across the six districts; final visual acceptance still depends on fresh gameplay captures. The code-drawn renderer uses the common pixel-step language; visual acceptance of every placement and transition is still pending.
- All six district panoramas and the minimap need side-by-side visual review for palette balance, density, landmarks and route readability.

## Acceptance gate before calling the art overhaul complete

1. Every resident keeps its canonical ID and recognizable source identity.
2. Every building keeps its stable ID, footprint, entrance and interior.
3. Terrain, buildings, trees, props, residents and interiors use the same limited palette and two-pixel source grammar.
4. No magenta/solid-key backgrounds, accidental crop edges, generated gibberish lettering, blurry resampling or detached shadows remain.
5. Desktop and mobile screenshots are inspected at actual gameplay zoom for all six districts and all twenty interiors.
6. The minimap, paths, bridge approaches, entrances and resident silhouettes remain readable.
7. No save schema, world coordinate, collision, resident schedule, production database or deployment is changed by artwork work.

PR #216 remains Draft. No merge or production deployment is part of this pass.
