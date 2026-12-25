# ASTRIX Pocket Worlds — Nexus City map scale and composition

## Canonical world scale

- Full Nexus City gameplay map: **120 × 120 tiles** (schema v1, within the existing 128 × 128 world limit).
- Native art grid: **16 × 16 source pixels per tile**, rendered at an exact **2×** scale into the existing **32 × 32 px** world cell. Every world renderer shares the fixed 32-colour ASTRIX palette.
- Runtime navigation and collision grid: **32 × 32 px per cell**. Keep existing saved coordinates and collision semantics; do not migrate them to 64 px.
- Camera framing: prioritize readable nearby world detail over fitting the entire city into one screen. Pixel-art Play Mode uses **1.0× native camera zoom** on all devices; sprite zoom is exactly **2×**, breathing uses integer-pixel bob only, and all sprite ground pivots snap to the two-pixel grid. Use the minimap/overview for city-wide navigation. Desktop and mobile retain a centered player and safe camera bounds without fractional texture scaling.
- Resident sprite source: **16 × 32 px**, foot pivot **(8,31)**, rendered at an exact **2×** into a **32 × 64 px** world sprite. All 80 NPCs and the player use this same pixel grid; the existing 32 px movement/collision cells and stable foot anchor remain unchanged.
- Every visible art layer uses hard-edged nearest-neighbour sampling and snapped 2px screen blocks. NPC source images and finished building art are reduced to the same fixed 32-colour palette. Terrain, trees, props, estate houses and the 20 landmark renderers use block-based geometry only; native antialiased ellipses, rounded rectangles and vector strokes are not used.
- Standard house reference: **4 × 4 tiles** (64 × 64 source pixels, rendered to 128 × 128 world pixels). Larger authored footprints remain 5×6, 5×5, 5×4, 6×5 and 7×7 tiles as specified by building family.
- Multiplayer lobby capacity: **32 players**, with **8 voice participants**.

The older **48 × 36** Nexus City preview composition is a framing/mockup reference, not a replacement for the current 120 × 120 gameplay world. Preserve the visual hierarchy and proportions of the approved illustrated concept while laying out the larger playable city.

All map artwork now uses a shared 16px source-pixel grammar, exact 2× nearest-neighbour display, fixed 32-colour palette and a common foot anchor. The current gameplay layout keeps the central spawn at (65,65) but brings four large raster landmarks into its camera neighborhood. The plaza's continuous stone disk is intentionally smaller than the earlier draft; planted approaches, narrower curved avenues and district landscaping now frame the square. The six district footprints, 80 resident anchors, gateways and estate plots remain fixed.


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

Use an original cozy 16-bit top-down pixel-art environment inspired by the readability and scale discipline of Stardew Valley. Keep tiles, NPCs, trees, props and buildings on one 16px source-pixel grammar, rendered with integer nearest-neighbour scaling. Ground uses stepped meadow clusters, block-shaped cobbles, tiled water highlights and warm dirt paths; avoid airbrush gradients and antialiased capsule pavers. Trees and shrubs use clustered stepped foliage with a single top-left light direction. NPCs have 16×32 source sprites, compact silhouettes, dark coloured outlines and limited palettes. Buildings retain their individual 20 silhouettes but read as pixel sprites: stepped roof planes, blocky windows, timber/stone courses, readable doors and warm window pixels. ASTRIX indigo/violet/cyan remain small accents, not a global tint. Stardew Valley is a broad readability and pixel-grid reference only; all maps, residents and architecture remain original.

## Safety and acceptance requirements

- Keep the map at 120 × 120 and preserve schema v1.
- Keep the 32 px movement/collision grid and exact 2× pixel scaling.
- Keep the central spawn at (65,65), all 80 existing NPC IDs/anchors, nine gateway IDs and four existing estate plot IDs.
- Never paint water over an NPC spawn, player spawn, bridge approach or essential route.
- All residents and the player spawn must remain walkable; every district must remain reachable.
- Do not change player-save documents, estate ownership, inventory, backend schemas or multiplayer room/voice caps as part of a map-art pass.
- Verify desktop and phone at actual gameplay zoom, minimap readability, depth sorting, camera bounds and path accessibility.
- Do not merge or deploy Production until visual review and explicit owner approval.
