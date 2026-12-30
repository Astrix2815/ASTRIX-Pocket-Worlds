# ASTRIX Pocket Worlds — Nexus City map scale and composition

## Canonical world scale

- Full Nexus City gameplay map: **120 × 120 tiles** (schema v1, within the existing 128 × 128 world limit).
- Native art grid: **16 × 16 source pixels per tile**, rendered at an exact **2×** scale into the existing **32 × 32 px** world cell. Every world renderer shares the fixed 32-colour ASTRIX palette.
- Runtime navigation and collision grid: **32 × 32 px per cell**. Keep existing saved coordinates and collision semantics; do not migrate them to 64 px.
- Camera framing: prioritize readable nearby world detail over fitting the entire city into one screen. Nexus City uses **1.2× on desktop and 0.7× on phone widths (<560 CSS px)** so characters and landmarks remain legible; at phone zoom, a 32px navigation cell occupies 22.4 CSS px. Use the minimap/overview for city-wide navigation. Keep player centering and safe isometric bounds aligned to the actual viewport width.
- Resident art source/runtime (PR #156 head): all 80 canonical residents retain the shared **128 × 128 px, 26-frame rig contract** and bottom-foot pivot **(64,116)**. Thirty-five exact/review-cleared source rigs render at **0.5517×**, matching the 64 px display-height contract of the 16 × 32 native identity renderer at 2×. The other 45 residents stay on native fallback artwork: 13 hand-authored identity redraws and 32 deterministic roster-derived styles. Five flagged identities (Bram, Puddle, Wisp, Berry and Sprout) and 40 provisional source mappings are not auto-assigned. Keep stable resident IDs, 32 px collision cells and saved anchors unchanged.
- Raster sprite layers use palette reduction, nearest-neighbour display and two-pixel anchor snapping. Non-prebuilt NPC crops align to the shared `(64,116)` foot pivot; do not position cropped bodies relative to row 32. Procedural terrain and fixture details use the same limited palette and pixel-step drawing helpers; some small fixture shapes still use Phaser Graphics primitives, so do not describe the whole renderer as hand-redrawn sprite art. Keep large silhouettes and high-contrast details readable at actual gameplay zoom.
- Standard house reference: **4 × 4 tiles** (64 × 64 source pixels, rendered to 128 × 128 world pixels). Larger authored footprints remain 5×6, 5×5, 5×4, 6×5 and 7×7 tiles as specified by building family.
- Multiplayer lobby capacity: **32 players**, with **8 voice participants**.

The older **48 × 36** Nexus City preview composition is a framing/mockup reference, not a replacement for the current 120 × 120 gameplay world. Preserve the visual hierarchy and proportions of the approved illustrated concept while laying out the larger playable city.

All map artwork now uses a shared 16px source-pixel grammar, exact 2× nearest-neighbour display, fixed 32-colour palette and a common foot anchor. The current gameplay layout keeps the central spawn at (65,65) but brings four large raster landmarks into its camera neighborhood. The plaza's continuous stone disk is intentionally smaller than the earlier draft; planted approaches, narrower curved avenues and district landscaping now frame the square. The six district footprints, 80 resident anchors, gateways and estate plots remain fixed. Only Observatory Hill receives a compact two-tier rise around the orrery, using 12px per level (24px maximum); the other five districts share a flat meadow plane.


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

- The live outdoor renderer is hybrid: Phaser pixel painters draw terrain, gateways and many fixtures, while Play Mode registers selected reviewed cells from the Magnific building atlas and generated nature/path atlases. The selected source cells are cropped, background-cleaned where required and quantized to the shared 2 px pixel grid before display; unreviewed cells remain references.
- All 20 stable building IDs have blueprint fallback coverage and 20 selected Magnific building-cell assignments are cropped into live pixel textures when source loading succeeds. A failed/missing crop falls back to the stable blueprint renderer; keep the ID, footprint and ground anchor unchanged.
- All nine gateway IDs render from the hand-authored Phaser pixel gateway painter. The old six-gate and supplementary gateway atlases are references only.
- Terrain and district ground motifs use the isometric tile painter; most fixtures use drawWorldDecoration/drawCityFixture, with selected live raster cells for trees, props, bridges and waterfalls. The reviewed nature sheet currently contributes seven tree silhouettes and fifteen prop cells; the paths sheet contributes the complete bridge/waterfall cells. Other atlas regions remain reference-only until reviewed.
- The current map defines twenty-four stable visual-only tree fixture IDs, distributed across all six districts. Seven reviewed source-tree cells are assigned deterministically across those IDs; ordinary tree display scale is 1.38× and the Woods scale is 1.52×. These are display-only and do not change collision/navigation. Legacy city-tree-* records remain in old saves and are suppressed only by Nexus City rendering.
- The 20 original ASTRIX NPC sheets remain identity references, not complete runtime sprite sheets. Keep the 128×128/26-frame rig and shared (64,116) foot pivot; Nexus City uses 35 exact/review-cleared source rigs at 0.5517× and 45 native identity fallbacks (13 hand-authored plus 32 roster-derived). Five flagged and 40 provisional source mappings remain unassigned. The generated build report also records incomplete authored emotion/action frames on the 20 Magnific-production sheets; deterministic same-identity fallback frames are safe placeholders, not finished animation approvals.
- The visual design and safety requirements above remain unchanged: six connected districts, nine gateways, four estate plots, 80 stable resident identities, 120×120 world, 32px walkability/collision and no save/world schema mutation.


## 2026-12-29 district ground dressing and seasonal tree pass

The next art pass adds deterministic, display-only motifs to existing grass cells rather than adding props or moving fixtures:
- Meadow Homes gets clover/seed details, Market Street warm leaf and herb flecks, Central Atrium restrained indigo/cyan mineral glints, Observatory Hill star-like light accents, Riverside reeds only beside existing water, and Whispering Woods moss/understory marks.
- All motifs use the existing 2px pixel step and are suppressed beside hard-surface edges; they are not WorldDocument decorations, fixtures, collision or navigation blockers.
- Adjacent water-edge bands receive small raster corner joins so the 12px shoreline lip no longer stops as isolated stair-step strips.
- The same eight tree species receive spring/summer/autumn/winter canopy palettes. Frost and falling leaves are sparse and do not change tree shape or bounds.

Tests cover the six district regions, deterministic motif coverage, four shoreline corner masks and seasonal tree recolouring with invariant silhouette bounds. The 120×120 map, 24 tree fixture IDs/positions, all other fixtures, 80 resident anchors, nine gateways, four estate plots, collision and save data remain unchanged.


### District ground motifs and foliage readability

The six district signatures are painted as low-frequency display-only plant clusters on existing grass diamonds. At normal camera zoom, Meadow Homes reads through clover, Market Street through warm herb leaves, Central Atrium through restrained violet/cyan mineral glints, Observatory Hill through small star marks, Riverside through reeds beside existing water, and Whispering Woods through darker moss and mushroom understory. Keep ordinary winter leaves in sage greens; reserve near-white pixels for sparse frost drifts. Meadow silhouettes should use short irregular stepped blades rather than long horizontal bars. These accents never create decorations, fixtures, blockers or navigation changes.


Winter flower clusters use muted rose and ochre rather than near-white petals, and their frequency remains lower than spring/summer meadow blooms so the frost layer does not visually merge with ground decoration.


Riverside shoreline width is intentionally asymmetric: 12px on the land side for a soft bank and 4px on the water side for a thin inner accent. Corner joins must contract on water tiles to match the narrower inner lip.


Keep static winter frost and snow very sparse: the primary drift and small frost patch use 1-in-2048 deterministic cell frequency, and the secondary drift uses 1-in-4096. The moving seasonal ambience anchors provide the visible snow-life signal; do not replace them with a dense static white-fleck field.


### Rich environmental dressing and source/runtime separation

Use small clustered pixels to add visual stories inside existing props: stitched stall valances and hanging signs in Market Street; ceramic planter rims, layered leaves and varied flower-bed stems in Meadow Homes and the civic gardens; mossy mineral seams on rocks and more natural reed heads along Riverside; staggered planks and iron pegs on the existing bridges; stepped splash foam below existing waterfalls. Water surfaces may receive sparse lily pads and small fish silhouettes, but only on existing water cells. These are renderer details, not new fixtures or blockers.

The generated six-district composition board is a reference image under `source-atlases/generated-20261229`, not a runtime atlas. Play Mode registers the selected building/nature/path source cells described above; nine gateways and the remaining unselected fixture details use the hand-authored pixel renderer. The source manifest and runtime crop assignments must stay in sync with `NEXUS_CITY_ATLAS_SOURCES` and the corresponding registration code.


Meadow detailing should read as plant clusters at gameplay zoom, not as confetti. Use deterministic, mutually exclusive 2px-cluster types on about 7% of existing grass tiles: broad meadow tufts, fern fans, moss islands and connected three-head wildflower beds. Avoid isolated single-petal and two-pixel leaf marks. The thirty-six existing legacy flower decorations stay at their authored coordinates and should read as small planted islands with a connected leaf base.


## 2026-12-29 exact-head visual review — approval not granted

The latest PR #156 CI artifact (run 52557425723, exact head 085ca754cd656cc82a87c15d538b5b4d88ccc64b) contains separate 1440 × 960 gameplay captures for all six districts and mobile captures. The automated run is green, but the images do not pass visual review:

- Central Atrium is dominated by open grass and isolated gateway structures; the plaza does not yet read as a complete civic heart around the player arrival point.
- Market Street lacks a continuous storefront rhythm and a convincing pedestrian shopping corridor at the tested camera frame; fixture/NPC clusters are separated by large grass gaps.
- Meadow Homes reads as a sparse field in the captured viewport rather than a lived-in residential garden street.
- Riverside has a readable water mass, but the shore, path and waterside destinations do not yet form a sufficiently coherent promenade.
- Observatory Hill's raised area is difficult to read as a strong vertical landmark from the gameplay screenshot.
- Whispering Woods contains trees, but the forest-edge density and understory do not create a sufficiently distinct enclosed woodland experience at gameplay zoom.
- Some large tree silhouettes occupy too much of their local viewport. Their ground pivot and full visual bounds must be reviewed together; simply shrinking all trees would break the landmark hierarchy.

Treat these captures as a baseline, not approval. The next art pass must improve the connected composition at real gameplay zoom without changing the 120 × 120 world, schema v1, 32 px movement/collision grid, spawn, resident anchors, gateway IDs or estate plot IDs. Use district-specific density gradients and recognizable street frontage, not random prop spam or a uniformly filled map. Re-test both desktop and mobile after each visual slice.
