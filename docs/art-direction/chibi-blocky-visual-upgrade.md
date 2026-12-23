# ASTRIX Pocket Worlds — Chibi Blockscape Art Direction

## Direction
A light-weight **pastel voxel / chibi toybox** style: square silhouettes and stacked planes like a voxel game, but with a softer palette, oversized faces, tiny limbs and friendly highlights. The world remains a top-down 2D grid with faux depth. This is intentionally not a renderer or engine migration: Phaser 4, the 32px world grid, collision cells, multiplayer coordinates, world JSON and player-save schema remain unchanged.

## Visual rules
- Terrain: one 32×32 logical tile; bevel/highlight at the upper edge, shaded lower/right edge, and deterministic surface motifs. Water gets short glints, stone gets broad facets, sand gets tiny pebble flecks, and grass gets sprigs.
- Characters: approximately 20×34 px silhouette, large head/face, layered hair cap, expressive 2px eyes, tiny mouth, blush, compact torso and shoes. Resident palettes and signature accessories remain per character.
- Props: build readable block silhouettes from stacked rectangles/triangles, with one contact shadow and a consistent upper-left light source.
- Palette: meadow #86BD72, water #69B8C5, stone #AEB8BD, sand #E8CB8B; interface uses deep indigo #10111B / #191B2B with astral violet #9B7BFF and cyan #55C8E8.
- Avoid noisy texture, tiny text, high-frequency particles and heavy real-time lighting. Visual detail must stay readable at 1× on desktop and mobile.

## Implementation
`frontend/src/game/world-art.ts` is the shared source for terrain and prop drawing. `WorldScene` and `PlayScene` both use it; NPC and remote-player figures share the same character renderer. Tile variation is hash-based (not random), so saved maps remain visually stable across reloads and multiplayer clients.

## Asset and license policy
This first pass uses procedural Phaser vector/pixel-block shapes and the existing resident palettes. It introduces no third-party art, font, texture or sound files and therefore adds no external asset license obligations. Future external content must be recorded per file with its exact license and attribution; reject CC-BY-NC for any commercial distribution.

## Acceptance checks
- Existing world schema and player-save tests remain unchanged.
- Build and play render the same terrain and props.
- Identical tile coordinates always get the same surface variation.
- CI typecheck, unit tests and production Vite build pass.
- Verify 60 FPS on desktop and at least 30 FPS on the lowest supported mobile device after a real-device pass; CI alone cannot certify device performance.