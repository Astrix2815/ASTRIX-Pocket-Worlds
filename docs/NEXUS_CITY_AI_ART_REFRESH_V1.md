# Nexus City AI Art Refresh — v1

Generated with Magnific Auto on 2026-12-28. All four primary image-generation operations used the account's free Auto allocation and reported 0 credits; background removal also reported 0 credits.

## Included assets

- `nexus-city-concept.jpg`: 16:9 soft-isometric art-direction reference for the plaza, roads, vegetation, bridges, stalls and overall palette.
- `gate-atlas.png`: transparent-background 3×2 atlas of six original gateway concepts (flower arch, astral ring, neon transit gate, water shrine, crystal frontier gate and timber storybook gate).
- `terrain-atlas.png`: 4×4 raised tile/block concept atlas. Retained as a visual reference only; it is not a flat 2:1 ground texture atlas and must not be repeated over live path tiles.
- `npc-cast-atlas.png`: 3×2 static cast concept sheet of six original cozy-city residents. Retained as a visual reference only.

## Integration notes and limits

- These are original AI-generated Nexus City assets, not copied franchise characters or logos.
- The six-gateway atlas is cropped by the runtime and mapped to the existing destination IDs.
- The terrain and NPC cast sheets are not loaded into runtime: the generated terrain includes raised side faces, while the cast sheet contains still poses rather than animation rigs.
- The generated NPC cast sheet is a static design/reference sheet. It is **not** a 26-frame walking/animation rig and must not silently replace the existing animated NPC rigs. Use it as a visual direction and develop proper consistent per-resident rigs before replacing runtime identities.
- The current saved world grid, NPC IDs, player saves, navigation and destination IDs must remain unchanged.
- Validate gateway cell boundaries, transparent background removal and sprite anchoring in desktop and mobile browser tests before treating the runtime art as production-ready.
- A future road-art pass needs flat, continuous 2:1 diamond top surfaces with no vertical sides before runtime path-tile integration.
- This branch is based on the standalone Nexus City experiment PR #143 head `ce428ae86f07ce8e30210935c381cc1cc6340c85`; it is deliberately separate from concurrent feature branches. No merge or production deployment is performed here.
