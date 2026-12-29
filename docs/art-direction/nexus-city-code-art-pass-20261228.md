# Nexus City — hand-authored code-art pass (2026-12-28)

The owner asked for existing artwork to be corrected directly in code rather than commissioning another Magnific/fal generation batch. This pass uses the original art repository as reference material and switches the complete outdoor runtime layer to deterministic Phaser pixel art.

## Live renderer

- **Buildings:** all 20 stable building IDs use their dedicated NexusBuildingBlueprint in nexus-building-art.ts. Every blueprint has a distinct family, silhouette, palette and four-plus signature details. The Magnific 10×5 cell mapping is retained only as source provenance; no building atlas texture is loaded or displayed.
- **Gateways:** all nine existing destinations are drawn by drawWorldDecoration using stable gateway IDs. The architecture accents distinguish Genshin, HSR, ZZZ, Wuthering Waves, Endfield, Storybook, Community, Voice and Creator. The atlas family is archived and never used as the runtime silhouette.
- **Terrain and roads:** drawNexusIsoTileTop paints grass, packed earth, stone and water directly on the 64×32 ground diamond. Organic one-cell routes, pebbles, small wear marks and soft grass verges are deterministic per world cell. No road atlas is repeated over the live map.
- **Trees:** drawWorldDecoration renders eight distinct, deterministic Woods species. Each has its own canopy silhouette/palette, trunk/branches, light and species accents. Legacy city-tree-* records remain saved but are suppressed in Nexus City only; the eight woods-tree-* fixtures are visual-only and do not add collision.
- **Props and bridges:** every NEXUS_CITY_FIXTURES item is drawn through drawCityFixture in the same 2px pixel grammar (fountains, benches, lamps, stalls, planters, flowers, reeds, signs, banners, café furniture, notice board, orrery, crystals, star lamps, flower cart, rocks, fences, bridges and waterfalls).
- **Only one atlas loads in Play Mode:** Magnific general-store interiors for interior preview plates. Gemini city atlas 01 remains archived because its cells combine stacked motifs that produced long diagonal bands when scaled; seasonal ambience is drawn as compact native pixel clusters. All PixAI/Magnific/Gemini outdoor source sheets and the new 2026-12-28 batch remain archived in the repo as review/contact-sheet references only.
- **Residents:** the 20 older character sheets remain identity references, not runtime sprites. Keep the 128×128/26-frame rig and pivot (64,116). Only 35 reviewed source rigs load at 1.12× in Nexus City; the remaining 45/80 stay on the native identity renderer. Puddle, Sprout, Wisp, Bram and Berry remain flagged for source-art review; no cross-character borrowing or silent remapping.

## Visual and world invariants

- Preserve the 120×120 world, schema v1, 32px navigation/collision grid, 64×32 isometric projection, fixed 32-colour palette and 2px pixel step.
- Preserve all 80 resident IDs/positions/homes/schedules/dialogue, nine gateway IDs/anchors, 20 building IDs/footprints, four estate plot IDs and all player saves/multiplayer state.
- The world remains a cozy social-life town with six readable districts, connected walkable paths, open green spaces, river/bridges, everyday resident activities and a useful compact minimap.
- No paid generation, new AI service, production deployment, merge, save migration, database mutation or secret change is part of this art pass.

## Validation state

- Unit coverage verifies 20 unique building blueprints, nine gateway IDs, eight different code-drawn tree silhouettes, atlas gating and the shared pixel grid.
- Play Mode loads only the declared interior atlas; all outdoor building/gateway/road/nature/prop/weather sheets remain archived and are not fetched by the runtime.
- E2E asserts 20/20 code-drawn buildings, 9/9 gateways, 8/8 tree variants, the code fixture renderer, 35/80 source rigs plus 45/80 native fallbacks, and desktop/mobile rendering.
- A green run from an earlier commit is not validation of the latest head. Check exact-head CI and fresh desktop/mobile screenshots before marking this work complete.
- PR #144 remains Draft. Do not merge or deploy production without the owner's explicit approval.


- **2026-12-28 display refinement:** rounded path joins widened modestly; Riverside courtyard sand and Observatory/Central Atrium stone edges now feather into grass as a render-only mask. World tiles, movement, collision and save data remain unchanged.


- **2026-12-28 shoreline and plaza pass:** Observatory and Central Atrium stone pads now retain smaller display-only cores with wider planted grass margins; Riverside's open sand court is reduced to a compact center. Water/land boundaries use an 8px muted pixel transition lip while other material seams remain 4px. Unit tests assert the display-only masks and original sand/stone map cells remain walkable; no map tile, movement, collision, save or resident data is edited.


- **Continuous route overlay pass:** 15 shared pedestrian route splines and the Riverside creek now use the same waypoint source for map rasterization and display rendering. The display renderer samples Catmull–Rom curves and splits strokes wherever the underlying tile is no longer sand/water, so paths cannot paint over stone courts or authored surfaces. Logical tile paths, bridges, collision and saves remain unchanged.


## 2026-12-29 source-art runtime integration

- Re-enabled the reviewed Magnific 10×5 architecture atlas for runtime crops: all 20 stable building IDs now load their own unique cell, not the generic procedural blueprint as the primary image. Border-connected warm paper is removed without keying enclosed pale masonry; each crop is quantized to the common 32-colour palette and 2px pixel grid.
- Re-enabled seven complete tree silhouettes from the reviewed 9×4 nature atlas. They are assigned deterministically to the existing eighteen tree fixture IDs across all six districts. Incomplete props, checkerboard source sheets and mixed-style gateways remain archived.
- Each building retains its hand-authored blueprint as a safe fallback if an atlas texture fails to register. Ground foundations and camera/depth anchors are preserved; fixture IDs, world geometry and player save data are unchanged.
- Browser checks assert 20/20 building source sprites and 18/18 tree sprites alongside route, resident, mobile and desktop coverage.


## 2026-12-29 furniture and district-prop source integration

- Activated fifteen complete, isolated prop cells from the already loaded 9×4 nature sheet: bench, tea table, lantern, market stall, cart, roofed sign, planter, shrub, rock garden, three reeds variants, star lantern and two crystal variants.
- These source crops are deterministically assigned to 98 existing visual-only fixture IDs. All fixture coordinates, tile types, collision, resident positions, gateway anchors and saved world data remain unchanged.
- Prop crops use the shared 32-colour palette and 2px pixel step; code-drawn versions remain the fallback when a source crop is missing.
- Desktop/mobile browser checks require all fifteen prop source crops and all ninety-eight mapped fixture images to be present.


## 2026-12-29 Riverside bridge and waterfall source art

- Activated only the two isolated, complete cells from the existing 9×5 paths/bridges atlas: cell 23 (wooden arched bridge) and cell 44 (stone waterfall chute).
- The two bridge fixtures and two waterfall fixtures use those transparent, individually cropped 2px-grid images. All other terrain/path cells remain archived because raised side faces do not match the live flat 64×32 ground grid.
- The two source cells do not change river tiles, navigation, collision, fixture positions or save data. Four existing Riverside visuals are now image-backed with the code painter retained as fallback.
- Source fixture scale is increased modestly across trees and props to make the existing art readable at the normal camera zoom.


## 2026-12-29 unified outdoor renderer — supersedes source-crop activation notes above

The CI #2547 six-district screenshots exposed a style mismatch after the 2026-12-29 source-crop activation: semi-3D raster buildings, generated tree/prop sprites and hand-authored gateway/fixture graphics were mixed in the same outdoor scene. The live Play Mode renderer is therefore restored to one coherent code-drawn outdoor art system:

- All 20 stable building IDs use their dedicated hand-authored `NexusBuildingBlueprint` through `drawNexusBuilding`; the Magnific 10×5 source-cell mapping remains provenance/contact-sheet metadata only.
- All nine gateway identities remain distinct and are drawn by the stable-ID-aware Phaser pixel renderer.
- All 18 fixed tree fixtures use the eight code-drawn tree silhouettes; all outdoor furniture, plants, signs, market props, crystals, bridge and waterfall fixtures use `drawCityFixture`.
- Grass, sand, stone, water, route ribbons, river highlights, shore transitions, elevation faces and seasonal ambience remain code-drawn on the existing 64×32 isometric projection and 2px palette grid.
- Only the Magnific interior preview atlas loads in Play Mode. The building, generated nature/props and paths/bridges atlases are kept in the repository but marked reference-only.
- NPC behavior is unchanged: 35 individually reviewed resident rigs stay mapped to their canonical identities; 45 residents retain their native identity renderer. The flagged source-sheet issues and provisional pairings are not auto-approved.

The 120×120 map, stable building/gateway/tree/fixture/NPC IDs, fixture/building coordinates, footprints, resident homes/schedules/dialogue, collision/navigation, save schema, player saves and multiplayer contracts are not modified by this renderer correction. This is a code-art consistency pass, not visual sign-off: fresh CI screenshots for all six districts on desktop and mobile must be reviewed before the PR can be considered complete.
