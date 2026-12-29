# Nexus City AI Art Refresh — v1

Generated with Magnific Auto on 2026-12-28. All six image-generation operations used the account's free Auto allocation and reported 0 credits. No paid image generation or background-removal request was used.

## Included assets

- `nexus-city-concept.jpg`: 16:9 soft-isometric art-direction reference for the plaza, roads, vegetation, bridges, stalls and overall palette.
- `gate-atlas.png`: transparent-background 3×2 atlas of six original gateway concepts (flower arch, astral ring, neon transit gate, water shrine, crystal frontier gate and timber storybook gate).
- `terrain-atlas.png`: 4×4 raised tile/block concept atlas. Retained as a visual reference only; it is not a flat 2:1 ground texture atlas and must not be repeated over live path tiles.
- `npc-cast-atlas.png`: 3×2 static cast concept sheet of six original cozy-city residents. Retained as a visual reference sheet only.
- `road-top-atlas.png`: transparent 2×2 atlas of four flat ground materials; each square diamond is converted to the city's 2:1 / 64×32 walkable top-surface ratio.
- `gateway-atlas-community-voice-creator.jpg`: four supplementary gate designs; the first three add unique Community, Voice and Creator gateways, and the fourth is retained as a seasonal reserve.

## Integration notes and limits

- These are original AI-generated Nexus City assets, not copied franchise characters or logos.
- The six-gateway atlas and supplementary Community/Voice/Creator atlas are cropped by the runtime and mapped to existing destination IDs.
- The flat road atlas is cropped, horizontally expanded to exact 2:1 and palette-quantized as 64×32 top-surface tiles on existing sand/stone cells; world grid, save schema and navigation are unchanged.
- The terrain and NPC cast sheets are not loaded into runtime: the generated terrain includes raised side faces, while the cast sheet contains still poses rather than animation rigs.
- The generated NPC cast sheet is a static design/reference sheet. It is **not** a 26-frame walking/animation rig and must not silently replace the existing animated NPC rigs. The existing build script compiles the canonical 80 individual source sheets into 128×128, 26-frame WebP rigs before the app starts.
- The current saved world grid, NPC IDs, player saves, navigation and destination IDs must remain unchanged.
- Validate gateway cell boundaries, transparent background removal and sprite anchoring in desktop and mobile browser tests before treating the runtime art as production-ready.
- The earlier raised-block terrain atlas remains reference-only. The separate flat 2:1 road atlas is the only generated terrain sheet used for live path overlays.
- This branch is based on the standalone Nexus City experiment PR #143 head `ce428ae86f07ce8e30210935c381cc1cc6340c85`; it is deliberately separate from concurrent feature branches. No merge or production deployment is performed here.

## Scenic fixture props — v2

- `city-props-atlas.jpg`: Magnific Auto 4×4 atlas with sixteen original city fixtures: fountain, bench, lantern, market stall, planter, flower bed, shrub, reeds, district sign, banner, café table, notice board, celestial orrery, astral crystal, star lantern and flower cart.
- The runtime crops sixteen individual cells with checkerboard-aware border-connected alpha extraction, trimming and shared-palette quantization. The 16 prop cells now cover all runtime fixture types, including cafe tables, a notice board and a flower cart.
- Four additive visual-only fixtures (two cafe tables, one notice board and one flower cart) fill the market/atrium districts. Existing fixture IDs and coordinates are preserved; no collision, navigation, save schema or player/world data changes.


## Resident readability and source-art expansion — v3

- Nexus City source-rig display scale is increased from 0.78× to 0.92×. Native identity-drawn residents and the player fallback are increased from 3× to 3.6×; name and life-bubble anchors move upward to remain clear. Other worlds retain their existing scale.
- Twelve numbered resident sheets (Comet, Maple, Cocoa, Daisy, Socks, Soda, Lilac, Oreo, Moonie, Rusty, Poppy and Sprinkles) were visually cross-checked against the canonical names, role-related props and primary palette. They are enabled for this preview only; owner sign-off remains pending.
- Nexus City now uses 35/80 source-rig residents; the remaining 45/80 keep identity-safe native rendering (40 provisional pairings and five sheets with unresolved art/identity notes remain disabled).
- All canonical NPC IDs, positions, navigation, routines, save data and the 26-frame animation contract are preserved.


## Grove and mobile readability correction — v4

- Replaced overlapping auto-detected nature-atlas strips with six isolated source crops from the six standalone first-row tree silhouettes. Each tree sprite is trimmed and alpha-keyed independently; the runtime reports all six tree variants loaded.
- Replaced the dense 24-tree block with eight well-spaced, visual-only perimeter trees around the woods clearing. Tree display size is reduced to 68×100px; no path, navigation, collision, saved decoration or resident position changes.
- Mobile Nexus City HUD width is capped at 170px and expanded content at 190px. Daily activity cards use tighter spacing and smaller secondary copy; the full suggestions remain scrollable. Browser E2E asserts the mobile HUD bounds and all six tree textures.


## Final city foliage and paving balance — v5

- The existing `city-tree-*` world-decoration IDs and positions are preserved. Fifteen dense/overlapping legacy tree anchors are now hidden only by the Nexus City renderer; the newer eight perimeter trees remain the visible forest framing. Remaining legacy tree sprites are smaller (60×90px).
- The Market Street stone forecourt is reduced from a 5.5×3.2 to a 4.1×2.35 tile ellipse. Stone base colours are clustered in 3×3 groups and each tile uses two lower-contrast paver faces instead of three bright/dark marks, reducing the grey checkerboard effect.
- Navigation, saved world decoration records, NPC IDs, gateway IDs and all player save fields remain unchanged.


## City visual overlap and street-material correction — v6

- Replaced the incomplete 15-coordinate tree suppression with a stable `city-tree-*` ID rule. Every legacy city tree record remains in world/save data but is no longer drawn in Nexus City; the eight spaced `woods-tree-*` fixture sprites remain as the only authored grove trees. Destination-world tree IDs are unaffected. Browser E2E asserts that legacy city tree art was suppressed.
- Market Street stone paths now use atlas cell 1 (warm limestone cobbles), not cell 2 (dark slate cobbles). This directly removes the large dark-grey block seen over the civic forecourt; the already reduced forecourt footprint and softened stone pavers remain in place.
- No building footprint, resident ID or position, gateway, navigation tile or player save field was changed.


## Landmark scale and Market Guildhall art correction — v7

- Desktop/mobile CI screenshots showed that the remaining dark foreground mass was not a tree cluster: Market Street was rendering the Gothic castle candidate assigned to Artisan Guildhall 08, while the Woods foreground was dominated by a large close-up cottage sprite. Legacy tree suppression remains a separate, data-preserving foliage cleanup.
- Artisan Guildhall 08 now uses the warmer workshop/building from Magnific Buildings cell 16 instead of the dark PixAI Gothic castle quadrant. The building's stable ID, 5×5 footprint, location, collisions and world/save records are unchanged.
- All Nexus City building raster sprites now render at 0.84× the previous fit scale. This reduces landmark overlap with paths and residents while keeping the enlarged city camera and character scale intact; no other world is affected.
- Added unit and browser assertions for the scale factor and synchronized the building manifest. This change still requires fresh desktop/mobile screenshot review on the new CI head.


### Source-cell verification follow-up — v7.1

- A full-size review of the Magnific contact sheet showed cell 16 is a water-wheel/machinery cluster rather than a civic hall. The Guildhall assignment was corrected to unused cell 33, a compact stone-and-timber two-storey building. No stable map or save data changed.
