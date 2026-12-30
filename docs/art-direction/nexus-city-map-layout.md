# ASTRIX Pocket Worlds — Nexus City map scale and composition

## Canonical world scale

- Full Nexus City gameplay map: **120 × 120 tiles** (schema v1, within the existing 128 × 128 world limit).
- Native art grid: **16 × 16 source pixels per tile**, rendered at an exact **2×** scale into the existing **32 × 32 px** world cell. Every world renderer shares the fixed 32-colour ASTRIX palette.
- Runtime navigation and collision grid: **32 × 32 px per cell**. Keep existing saved coordinates and collision semantics; do not migrate them to 64 px.
- Camera framing: prioritize readable nearby world detail over fitting the entire city into one screen. Nexus City uses **1.2× on desktop and 0.7× on phone widths (<560 CSS px)** so characters and landmarks remain legible; at phone zoom, a 32px navigation cell occupies 22.4 CSS px. Use the minimap/overview for city-wide navigation. Keep player centering and safe isometric bounds aligned to the actual viewport width.
- Resident art source/runtime: the 80 canonical NPCs compile into a shared **128 × 128 px, 26-frame WebP rig** with bottom-foot pivot **(64,116)**. Nexus City source rigs render at **1.12×**; 45 identity-safe native fallback residents use a 24 × 26–30 px horizontal/vertical display canvas at **4.32×** with the same foot line and two-pixel palette snapping. The optional width expansion applies only to those Nexus City fallback renders; player and interior portraits retain the 16 × 32 authored canvas. Keep the 32 × 32 px navigation/collision cell, stable resident IDs and anchors unchanged.
- Raster sprite layers use palette reduction, nearest-neighbour display and two-pixel anchor snapping. Non-prebuilt NPC crops align to the shared `(64,116)` foot pivot; do not position cropped bodies relative to row 32. Procedural terrain and fixture details use the same limited palette and pixel-step drawing helpers; some small fixture shapes still use Phaser Graphics primitives, so do not describe the whole renderer as hand-redrawn sprite art. Keep large silhouettes and high-contrast details readable at actual gameplay zoom.
- Standard house reference: **4 × 4 tiles** (64 × 64 source pixels, rendered to 128 × 128 world pixels). Larger authored footprints remain 5×6, 5×5, 5×4, 6×5 and 7×7 tiles as specified by building family.
- Multiplayer lobby capacity: **32 players**, with **8 voice participants**.

The older **48 × 36** Nexus City preview composition is a framing/mockup reference, not a replacement for the current 120 × 120 gameplay world. Preserve the visual hierarchy and proportions of the approved illustrated concept while laying out the larger playable city.

All map artwork now uses a shared 16px source-pixel grammar, exact 2× nearest-neighbour display, fixed 32-colour palette and a common foot anchor. The current gameplay layout keeps the central spawn at (65,65) and frames the six district landmarks through separate camera neighborhoods. The plaza's continuous stone disk is intentionally smaller than the earlier draft; planted approaches, narrower curved avenues and district landscaping now frame the square. The six district footprints, 80 resident anchors, gateways and estate plots remain fixed. The renderer currently defines six display-only terrain terraces (Meadow Homes, Market Street, Central Atrium, Observatory Hill, Whispering Woods and the Riverside bluff), with two elevation levels at 20px per level (40px maximum). Water remains at level zero. This is the current implementation; the older Observatory-only 12px proposal is superseded.


## Approved city composition

1. **Central Atrium / Plaza** — the visual anchor, central fountain, four-sided seating, ASTRIX identity and gateways.
2. **Market Street** — stalls, workshops, guild access, clear pedestrian lanes and warm storefront lighting.
3. **Meadow Homes** — cozy homes, greenhouse, gardens and player-owned plots.
4. **Riverside District** — inn, reflecting pool, promenades and waterside social space.
5. **Observatory Hill** — observatory silhouettes, telescope, stone approach and open sky-facing space.
6. **Whispering Woods** — cabins, garden house, winding trails and dense but readable tree clusters.

The approved illustration's central plaza, ASTRIX gate, houses, gardens, lake and functional zones remain the composition reference. Districts should read clearly from the minimap without filling every tile with props.

The expanded layout uses gently winding one-cell avenues, organic district clearings and planted buffer gardens rather than rigid rectangular color blocks. Ordinary sand paths use a 12×6px centre lozenge joined by 5px ribbons, with slimmer links at turns and junctions. The Riverside courtyard is reduced to a 4.8×2.8-cell ellipse; only the pond lip remains a broader shore surface. Each district has a distinct ground treatment and signature props, with a visual hierarchy from the central atrium out to the homes, market, observatory, river promenade and woods. Add benches and warm lanterns at buffer-garden rest points so the districts feel connected and spacious, while keeping resident anchors and building footprints unobstructed. The 120 × 120 canvas is the complete city footprint for this pass. Keep the world footprint and movement grid fixed; make the city feel larger through clearer camera framing, larger readable character silhouettes, richer ground landmarks and distinct building profiles—not by changing saved coordinates or collision.

## Visual direction

Use one original cozy 2.5D pixel-art language across terrain, roads, bridges, trees, buildings, gateways, props and residents. Keep the 64×32 isometric ground diamond, two-pixel source step, hard pixel clusters, consistent upper-left light, contact shadows and a restrained shared palette. Ground must read as a living meadow in every season: winter may add frost/snow accents, but grass, warm earth, stone and water must remain visually distinct. Roads use one-cell ribbons with organic turns and small planted verges; never let repeated atlas tiles create giant checkerboard or orange blocks. Trees use clean individual canopies and visible trunks, with no overlapping legacy clusters. Buildings need coherent pixel edges and a grounded silhouette; avoid mixing smooth painterly 3D renders with coarse pixel sprites. NPCs use original identity-preserving art redrawn from the supplied character atlas references; do not crop atlas images into finished character sprites. ASTRIX indigo/violet/cyan remain small accents, not a global tint. All maps, residents and architecture remain original.

## Safety and acceptance requirements

- Keep the map at 120 × 120 and preserve schema v1.
- Keep the 32 px movement/collision grid and exact 2× pixel scaling.
- Keep the central spawn at (65,65), all 80 existing NPC IDs/anchors, nine gateway IDs and four existing estate plot IDs.
- Never paint water over an NPC spawn, player spawn, bridge approach or essential route.
- All residents and the player spawn must remain walkable; every district must remain reachable.
- Do not change player-save documents, estate ownership, inventory, backend schemas or multiplayer room/voice caps as part of a map-art pass.
- Verify desktop and phone at actual gameplay zoom, minimap readability, depth sorting, camera bounds and path accessibility.
- Do not merge or deploy Production until visual review and explicit owner approval.


## Current runtime asset audit (2026-12-28)

- Current Nexus Play Mode registers three existing city art atlases (buildings, generated nature and generated paths/bridges) in addition to the separately registered interior preview source. The actual source list is defined by `NEXUS_CITY_ATLAS_SOURCES`; a repository source file is not automatically evidence that it is used in runtime.
- The 20 stable outdoor building IDs currently have unique assigned Magnific raster source crops and matching `NexusBuildingBlueprint` definitions. PlayScene prefers each raster texture when available and falls back to its code blueprint if the crop is unavailable. This source-crop route currently mixes painterly raster building silhouettes with the stricter 2px pixel-art terrain/fixtures. That is a style-consistency issue, not an approved final look. A query-gated `buildingArt=blueprint` runtime experiment has been added to compare the existing 2px code silhouettes without changing the default renderer. Do not select a winner from source sheets alone; inspect six-district gameplay captures at exact head.
- All nine gateway IDs render through the hand-authored Phaser pixel gateway painter; gateway source sheets are not the current runtime output.
- Terrain, paths, selected nature/prop cells and fixtures use the existing atlas registration path plus 2px code drawing. Verify actual resource fetches and visible crops rather than describing all outdoor content as exclusively code-drawn or exclusively atlas-driven.
- The current district tree fixture map contains 24 stable tree fixture IDs and maps them deterministically to existing nature source cells. Legacy `city-tree-*` records remain compatibility data and are suppressed only in Nexus City rendering.
- The 20 original ASTRIX NPC sheets remain identity references, not runtime sprite sheets. Keep the 128×128/26-frame rig and shared (64,116) foot pivot; Nexus City uses 35 reviewed source rigs at 1.12× and 45 native-rendered residents. The five flagged identities (Bram, Puddle, Wisp, Berry and Sprout) remain under review.
- The visual design and safety requirements above remain unchanged: six connected districts, nine gateways, four estate plots, 80 stable resident identities, 120×120 world, 32px walkability/collision and no save/world schema mutation.


## 2026-12-29 district ground dressing and seasonal tree pass

The next art pass adds deterministic, display-only motifs to existing grass cells rather than adding props or moving fixtures:
- Meadow Homes gets clover/seed details, Market Street warm leaf and herb flecks, Central Atrium restrained indigo/cyan mineral glints, Observatory Hill star-like light accents, Riverside reeds only beside existing water, and Whispering Woods moss/understory marks.
- All motifs use the existing 2px pixel step and are suppressed beside hard-surface edges; they are not WorldDocument decorations, fixtures, collision or navigation blockers.
- Adjacent water-edge bands receive small raster corner joins so the 12px shoreline lip no longer stops as isolated stair-step strips.
- The same eight tree species receive spring/summer/autumn/winter canopy palettes. Frost and falling leaves are sparse and do not change tree shape or bounds.

Tests cover the six district regions, deterministic motif coverage, four shoreline corner masks and seasonal tree recolouring with invariant silhouette bounds. The 120×120 map, 18 tree fixture IDs/positions, all other fixtures, 80 resident anchors, nine gateways, four estate plots, collision and save data remain unchanged.


### District ground motifs and foliage readability

The six district signatures are painted as low-frequency display-only plant clusters on existing grass diamonds. At normal camera zoom, Meadow Homes reads through clover, Market Street through warm herb leaves, Central Atrium through restrained violet/cyan mineral glints, Observatory Hill through small star marks, Riverside through reeds beside existing water, and Whispering Woods through darker moss and mushroom understory. Keep ordinary winter leaves in sage greens; reserve near-white pixels for sparse frost drifts. Meadow silhouettes should use short irregular stepped blades rather than long horizontal bars. These accents never create decorations, fixtures, blockers or navigation changes.


Winter flower clusters use muted rose and ochre rather than near-white petals, and their frequency remains lower than spring/summer meadow blooms so the frost layer does not visually merge with ground decoration.


Riverside shoreline width is intentionally asymmetric: 12px on the land side for a soft bank and 4px on the water side for a thin inner accent. Corner joins must contract on water tiles to match the narrower inner lip.


Keep static winter frost and snow very sparse: the primary drift and small frost patch use 1-in-2048 deterministic cell frequency, and the secondary drift uses 1-in-4096. The moving seasonal ambience anchors provide the visible snow-life signal; do not replace them with a dense static white-fleck field.


### Rich environmental dressing and source/runtime separation

Use small clustered pixels to add visual stories inside existing props: stitched stall valances and hanging signs in Market Street; ceramic planter rims, layered leaves and varied flower-bed stems in Meadow Homes and the civic gardens; mossy mineral seams on rocks and more natural reed heads along Riverside; staggered planks and iron pegs on the existing bridges; stepped splash foam below existing waterfalls. Water surfaces may receive sparse lily pads and small fish silhouettes, but only on existing water cells. These are renderer details, not new fixtures or blockers.

The generated six-district composition board under `source-atlases/generated-20261229` is a review reference, not a runtime atlas. Current Nexus Play Mode registers the three entries in `NEXUS_CITY_ATLAS_SOURCES` (Magnific building source, generated nature, and generated paths/bridges) plus the separate interior-preview renderer. The 20 stable building IDs use assigned source crops when those crops load, with the authored blueprint renderer as fallback; the crops are downsampled, quantized to the existing 32-colour palette and displayed in 2px blocks. Selected tree fixtures use deterministic generated-nature source cells; gateways, many fixtures, terrain and path geometry are code-drawn. Do not infer that every cell of a loaded atlas is visible at runtime: maintain the per-asset assignments and verify exact visible output in gameplay screenshots.


Meadow detailing should read as plant clusters at gameplay zoom, not as confetti. Use deterministic, mutually exclusive 2px-cluster types on about 7% of existing grass tiles: broad meadow tufts, fern fans, moss islands and connected three-head wildflower beds. Avoid isolated single-petal and two-pixel leaf marks. The thirty-six existing legacy flower decorations stay at their authored coordinates and should read as small planted islands with a connected leaf base.


## 2026-12-30 verified runtime reconciliation

The current art branch has been audited against implementation and exact-head browser evidence. This section supersedes conflicting older numeric/runtime statements above where explicitly noted; it does not change the logical world or saved data.

- **Camera:** desktop zoom is 1.2×; phone widths below 560 CSS px use 0.7×. The 32×32 navigation cell is unchanged. A previous 1.45×/0.90× note is obsolete.
- **Terrain height:** the renderer defines six district elevation masks, two levels maximum, at 20px per level (40px maximum); water is always level zero. The prior 12px/16px and Observatory-only/flat-other descriptions are obsolete.
- **Building style comparison:** the default Play renderer draws assigned raster crops for 20 stable buildings, with code-blueprint fallback. The `?preview=city&buildingArt=blueprint` path is an opt-in comparison that forces the existing 2px blueprint renderer for those 20 buildings. It is an experiment, not a default switch or visual approval.
- **Mobile framing:** prior exact-head screenshots showed the city playfield taking too little vertical space on a 390×844 mobile viewport. The art branch now explicitly assigns the preview workspace a flexible grid row and adds an E2E minimum-height assertion (65% of viewport). Do not mark fixed until the current Playwright job and screenshot artifacts pass inspection.
- **Six-district composition:** previous exact-head screenshots showed oversized open grass fields, several clipped building silhouettes, weak Heartroot prominence in the Atrium frame and no clearly readable Observatory building silhouette in its frame. New camera points must be chosen for composition without moving any saved building, fixture, resident or spawn anchor.
- **NPC art:** runtime evidence distinguishes 35 source rigs loaded from 45 native fallback residents. Mapping confirmation, frame completeness and owner visual approval are separate metrics; none may be inferred from the existence of 80 rig outputs.
- **Interior proof:** twenty unique room canvases/layout definitions exist, but one captured interior is not evidence for all twenty. PR #202 adds a navigation-driven runtime capture/interaction test for every house; this must pass before the interior set is visually signed off.

No change in this reconciliation modifies the 120×120 world, 32px navigation/collision grid, map/save schemas, stable IDs, positions, footprints, collision, resident schedules, four estate plots, gateways, or backend/multiplayer contracts.
