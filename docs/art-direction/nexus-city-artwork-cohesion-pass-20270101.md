# Nexus City artwork cohesion pass — 2027-01-01

## Scope of this pass

This pass tightens the shared presentation rules across the existing outdoor terrain, all twenty generated interior plates, and NPC fallback sprites. It is a compatibility-safe renderer pass, not a claim that all source artwork has been redrawn or owner-approved.

## Enforced runtime rules

- Preserve the cozy ASTRIX 32-colour palette in `pixel-art-palette.json`.
- Outdoor grass, water, stone and sand ramps now use exact colours from that palette.
- All twenty procedural interior rooms quantize every painted material to the same palette.
- Interior geometry snaps to the shared two-source-pixel cluster grid; image smoothing remains disabled.
- NPC fallback crops now downsample with nearest-neighbour sampling before palette quantization, avoiding softened edges.
- Thirteen generated building sprites use the common 64×32 ground projection, bottom-centre anchor, palette reduction, alpha trim, pixel snap and depth ordering; seven buildings use distinct code blueprints.

## What remains visibly incomplete

- Market Hall, Clockwork Workshop and Village Bakery no longer load their generated sign lettering. Their live code-drawn storefronts use deterministic ASTRIX 2px bitmap labels with exact wording: MARKET HALL, CLOCKWORK / WORKSHOP and VILLAGE / BAKERY.
- Seven buildings use distinct hand-authored, palette-quantized Phaser blueprints: Moon Archive, Willow Cottage, Pinecrest A-Frame, Whisperwood Cottage and the three corrected storefronts. Thirteen other buildings retain dedicated generated sprites.
- The 80-resident source manifest and sprite-build mappings are checked for complete unique IDs, names, archetypes and existing source files. All procedural outdoor ecosystem fixture colours are now quantized to the same 32-colour ASTRIX palette across spring, summer, autumn and winter. This is an inventory/build-integrity gate, not visual sign-off: 49 mappings carry source-to-roster QA with owner sign-off pending, three residents remain runtime-blocked, and the full 80-person crop/pose contact sheet still needs identity-by-identity visual review.
- Outdoor tree, flower, bridge, fixture and district transition assets still need screenshot-based review at desktop and mobile gameplay zoom. The code-drawn renderer uses the common pixel-step language; visual acceptance of every placement and transition is still pending.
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
