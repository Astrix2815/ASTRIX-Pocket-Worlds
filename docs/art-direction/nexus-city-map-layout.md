# ASTRIX Pocket Worlds — Nexus City map scale and composition

## Canonical world scale

- Full Nexus City gameplay map: **120 × 120 tiles** (schema v1, within the existing 128 × 128 world limit).
- Source-art guideline: **64 × 64 px per tile**, rendered at **0.5×**.
- Runtime navigation and collision grid: **32 × 32 px per cell**. Keep existing saved coordinates and collision semantics; do not migrate them to 64 px.
- Camera framing: prioritize readable nearby world detail over fitting the entire city into one screen. Nexus Play Mode uses responsive zoom (**1.10× desktop, 1.02× medium, 0.92× phone**); use the minimap/overview for city-wide navigation. Desktop and mobile must both retain a centered player, safe camera bounds and unobstructed HUD.
- Character source canvas: **256 × 256 px**, anchored at foot pivot **(128,232)**. Keep the shared baseline at **0.36×**; Nexus City applies a **1.15× city-only visual multiplier** (about **0.41× effective**) so residents read clearly without changing other worlds, foot grounding or the existing 32 px movement/collision cells.
- Character textures and building illustrations use smooth high-quality image sampling, not pixel-art nearest-neighbour scaling. Stone paths use irregular, subtly shaded cobbles rather than repeated four-square tile patterns.
- Standard house reference: **4 × 4 tiles** (256 × 256 px at the 64 px source-art guideline). Larger authored footprints remain 5×6, 5×5, 5×4, 6×5 and 7×7 tiles as specified by building family.
- Multiplayer lobby capacity: **32 players**, with **8 voice participants**.

The older **48 × 36** Nexus City preview composition is a framing/mockup reference, not a replacement for the current 120 × 120 gameplay world. Preserve the visual hierarchy and proportions of the approved illustrated concept while laying out the larger playable city.

The current gameplay layout keeps the central spawn at (65,65) but brings four large raster landmarks into its camera neighborhood. The plaza's continuous stone disk is intentionally smaller than the earlier draft; planted approaches, narrower curved avenues and district landscaping now frame the square. The six district footprints, 80 resident anchors, gateways and estate plots remain fixed.


## Approved city composition

1. **Central Atrium / Plaza** — the visual anchor, central fountain, four-sided seating, ASTRIX identity and gateways.
2. **Market Street** — stalls, workshops, guild access, clear pedestrian lanes and warm storefront lighting.
3. **Meadow Homes** — cozy homes, greenhouse, gardens and player-owned plots.
4. **Riverside District** — inn, reflecting pool, promenades and waterside social space.
5. **Observatory Hill** — observatory silhouettes, telescope, stone approach and open sky-facing space.
6. **Whispering Woods** — cabins, garden house, winding trails and dense but readable tree clusters.

The approved illustration's central plaza, ASTRIX gate, houses, gardens, lake and functional zones remain the composition reference. Districts should read clearly from the minimap without filling every tile with props.

The expanded layout uses gently winding avenues, organic district clearings and planted buffer gardens rather than rigid rectangular color blocks. Each district has a distinct ground treatment and signature props, with a visual hierarchy from the central atrium out to the homes, market, observatory, river promenade and woods. Add benches and warm lanterns at buffer-garden rest points so the districts feel connected and spacious, while keeping resident anchors and building footprints unobstructed. The 120 × 120 canvas is the complete city footprint for this pass. Keep the world footprint and movement grid fixed; make the city feel larger through clearer camera framing, larger readable character silhouettes, richer ground landmarks and distinct building profiles—not by changing saved coordinates or collision.

## Visual direction

Use a polished cozy storybook 2.5D environment, not a pixel-art or block-sprite presentation. Ground must have layered meadow washes, organic shore/clearing edges, readable cobblestone paving, soft water reflections and restrained natural texture. Trees and shrubs use overlapping rounded foliage masses, varied silhouettes and contact shadows; flower beds, reeds, rocks, benches and lanterns add environmental storytelling. Buildings must have distinct silhouettes, deep roof eaves, varied roof planes, visible foundations, porches, glass, trim and warm windows; do not improve them by scale alone. ASTRIX indigo/violet/cyan are accents rather than a global tint. Use external games and art references only for general composition, readability, lighting and material craft; all map art and architecture must remain original.

## Safety and acceptance requirements

- Keep the map at 120 × 120 and preserve schema v1.
- Keep the 32 px movement/collision grid; 64 px is the source-art guideline only.
- Keep the central spawn at (65,65), all 80 existing NPC IDs/anchors, nine gateway IDs and four existing estate plot IDs.
- Never paint water over an NPC spawn, player spawn, bridge approach or essential route.
- All residents and the player spawn must remain walkable; every district must remain reachable.
- Do not change player-save documents, estate ownership, inventory, backend schemas or multiplayer room/voice caps as part of a map-art pass.
- Verify desktop and phone at actual gameplay zoom, minimap readability, depth sorting, camera bounds and path accessibility.
- Do not merge or deploy Production until visual review and explicit owner approval.
