# Nexus City — hand-authored code-art pass (2026-12-28)

This pass deliberately avoids new image-generation jobs and paid image services. It converts the most visibly repeated map elements to deterministic Phaser pixel art while keeping the existing 120×120 world and saved records intact.

## Live runtime rendering changes

- **20 buildings:** the live Nexus City house path now falls through to `drawNexusBuilding`, which selects one of the twenty authored building blueprints in `nexus-building-art.ts`. Each blueprint has its own family silhouette, palette, roofline and signature details. The generated building atlas remains archived as a reference and is no longer allowed to replace those code-authored landmarks at runtime.
- **9 gateways:** the live portal path now uses `drawWorldDecoration` and its hand-authored Phaser pixel drawing. Destination-specific architectural accents distinguish Genshin, HSR, ZZZ, Wuthering Waves, Endfield, Storybook, Community, Voice and Creator. The existing portal IDs, portal anchors and world coordinates are unchanged.
- **Roads:** the repeated generated road-top atlas is no longer overlaid on every path tile. Sand/stone surfaces remain on the existing 64×32 isometric ground diamonds; packed-earth wear, sparse pebbles and small grass-edge intrusions are drawn deterministically in `drawNexusIsoTileTop`. This avoids the stamped brick-ribbon appearance while preserving tile type, collision and navigation.
- **Existing props and trees:** the reviewed 16-prop atlas and six independently cropped nature sprites remain available; no new image generation is required for this pass.
- **NPCs:** existing canonical character sheets and the 26-frame runtime rigs remain untouched. The six-character static concept atlas is not used as an animation replacement.

## Compatibility invariants

- Preserve the 120×120 world, schema v1, 32px navigation/collision grid and 64×32 isometric projection.
- Preserve all 80 resident IDs, positions, homes, schedules and animation rig contracts.
- Preserve all nine gateway IDs/anchors, 20 building IDs/footprints, four estate plot IDs, player saves and multiplayer state.
- No production deployment, merge, save migration, database mutation or secret change is part of this art pass.

## Validation

- Unit assertions were updated so road atlas overlays and gateway atlas silhouettes are not selected as live runtime art.
- The 20 building blueprints remain covered by the existing building-art unit tests.
- The exact-head GitHub Actions result must be checked after the final commit. A green result from an earlier head is not evidence for this pass.
- Desktop and mobile screenshots still require visual review for roof/facade readability, gateway framing, road edge softness, NPC/building overlap and HUD bounds.
