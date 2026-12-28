# Nexus City AI Art Refresh — v1

Generated with Magnific Auto on 2026-12-28. All four primary image-generation operations used the account's free Auto allocation and reported 0 credits; background removal also reported 0 credits.

## Included assets

- `nexus-city-concept.jpg`: 16:9 soft-isometric art-direction reference for the plaza, roads, vegetation, bridges, stalls and overall palette.
- `gate-atlas.png`: transparent-background 3×2 atlas of six original gateway concepts (flower arch, astral ring, neon transit gate, water shrine, crystal frontier gate and timber storybook gate).
- `terrain-atlas.png`: transparent-background 4×4 atlas of sixteen terrain, grass, road, paving and bridge tile concepts.
- `npc-cast-atlas.png`: transparent-background 3×2 static cast concept sheet of six original cozy-city residents.

## Integration notes and limits

- These are original AI-generated Nexus City assets, not copied franchise characters or logos.
- The atlas grids are intended to be cropped by the runtime's normal atlas registration pipeline.
- The generated NPC cast sheet is a static design/reference sheet. It is **not** a 26-frame walking/animation rig and must not silently replace the existing animated NPC rigs. Use it as a visual direction and develop proper consistent per-resident rigs before replacing runtime identities.
- The current saved world grid, NPC IDs, player saves, navigation and destination IDs must remain unchanged.
- Validate atlas cell boundaries and background-key removal in desktop and mobile browser tests before treating these assets as production-ready.
- This branch is based on the standalone Nexus City experiment PR #143 head `ce428ae86f07ce8e30210935c381cc1cc6340c85`; it is deliberately separate from concurrent feature branches. No merge or production deployment is performed here.
