# Nexus City — complete artwork and visual brief audit (2026-12-28)

## Scope and source inventory

This audit consolidates the user's previously approved direction, the existing artwork in the repository and Magnific project, and the new Magnific batch created on 2026-12-28. It is a development-branch record only; it does not authorize merge or production deployment.

### Existing character artwork — preserve and use as identity references

The Magnific project contains 20 older ASTRIX Pocket Worlds NPC character-sheet artworks, also exported as 1024px review previews under `images/npc-character-sheets/`:

| Stable character ID | Character | Role |
|---|---|---|
| npc_mira | Mira | The little guide |
| npc_pip | Pip | The curious tinkerer |
| npc_mochi | Mochi | The sweet baker |
| npc_lumi | Lumi | The stargazer |
| npc_fern | Fern | The garden keeper |
| npc_bram | Bram | The gentle helper |
| npc_nori | Nori | The river courier |
| npc_tofu | Tofu | The cloud dreamer |
| npc_kiko | Kiko | The forest scout |
| npc_puddle | Puddle | The pond pal |
| npc_wisp | Wisp | The tiny night light |
| npc_sunny | Sunny | The cheerful gardener |
| npc_biscuit | Biscuit | The sleepy café pup |
| npc_pebble | Pebble | The pocket-sized geologist |
| npc_berry | Berry | The berry picker |
| npc_clover | Clover | The lucky wanderer |
| npc_miso | Miso | The noodle chef |
| npc_button | Button | The tiny tailor |
| npc_sprout | Sprout | The seedling sprite |
| npc_bubbles | Bubbles | The bath-time inventor |

These are design sheets, not runtime sprite sheets. Use them as canonical identity/style references when redrawing or completing each resident's own rig; do not crop a whole sheet into an in-game character, borrow another NPC's face/outfit, or remap a stable resident ID. The 128×128 logical rig and foot pivot x=64,y=116 remain unchanged.

Owner-review flags from the existing source manifest remain open:
- Puddle: species/turnaround/action-pose identity mismatch.
- Sprout: one action panel appears to include an extra character.
- Wisp: expression identity drift.
- Bram: tall body archetype needs verification.
- Berry: face/costume uniqueness needs review.

The existing 20 previews are not proof that all 80 residents have finished, approved runtime artwork. Preserve the other 60 residents' identities and current fallback/rig behavior until their own approved source art is available.

### Existing building artwork — 20 stable IDs, one shared live style

The repository already has a Magnific 10×5 architecture atlas with 50 distinct source cells. The 20 live building identities now all select unique cells from that one atlas, instead of mixing in the painterly PixAI completed-building quadrant. The original PixAI source sheets remain preserved and the modular component atlases remain available as references.

The 20 stable building identities and footprints in `nexus-building-art.ts` are unchanged. Runtime crop logic, transparent background removal, 2px pixel quantization, bottom-ground anchoring, interior assignments and building world placement remain unchanged. The newly generated building atlas from 2026-12-28 is deliberately not the live source: it has visible cell dividers, repeated cottage-like silhouettes, incomplete requested coverage and an unreliable crop layout.

### New Magnific batch (2026-12-28)

- Entire connected town concept — six-district composition and visual target.
- Terrain atlas — material reference only; raised side faces do not match the live flat 64×32 ground plane.
- Paths/bridges atlas — useful design reference, but incomplete/cropped cells prevent blanket runtime use.
- Building atlas — reviewed and rejected as the live source for the reasons above.
- Nature/props atlas — useful source candidates, but cropped bottom-row silhouettes must be excluded until clean bounds are verified.

No atlas should be loaded as a full-screen map background or blindly cropped by assumed cell counts. Only verified complete sprites with measured bounds should enter runtime.

## User's complete city direction

### World structure and readability

- Preserve the 120×120 Nexus City world footprint and six readable, connected districts: central atrium/plaza, old-town market, meadow homes, elevated observatory, riverside and whispering woods.
- Keep the nine destination gateways distinct and legible, with the existing stable gateway IDs and portal anchors. The central gateway plaza should feel like a meaningful social hub, not a row of generic portals.
- Preserve four estate plots and the existing world/save/navigation records.
- Roads should be narrow, organic pedestrian routes with believable junctions and small planted verges. Avoid broad orange ribbons, hard grid-road patterns, oversized repeated blocks and checkerboard terrain.
- Give each district its own landmarks, plants, lighting and ground materials while retaining one consistent 2.5D isometric camera, 2:1 ground projection, 64×32 ground diamond, 32px logical tile, 2px source-pixel step and upper-left light.
- Make the map feel spacious and explorable: clear grass spaces, varied natural texture, trees with readable silhouettes, rivers with coherent banks and bridges, meaningful vertical elevation, and enough room for residents to move.

### Buildings, gates and environment

- Twenty authored buildings should have visibly distinct silhouettes, roofs, facades and purposes; do not let every house collapse into the same cottage sprite.
- Keep the observatory, archive, civic hall, market/workshop, inn, boathouse, greenhouse and woodland homes visually identifiable.
- Gateways should have distinct architecture and restrained astral accents; ordinary town buildings should use warm timber, sandstone, plaster, slate and terracotta rather than glowing fantasy effects everywhere.
- Nature art should provide multiple tree silhouettes, shrubs, flower beds, reeds, rocks, fences, benches, lanterns and town props with the same camera and scale.
- Interiors should match the exterior building identity and provide useful social/activity spaces.

### Residents and social-life gameplay

- The city is a cozy social-life world for up to 80 residents, not a combat arena. Keep the experience centered on everyday activities, discovery, interaction and relaxation.
- Residents need readable full-body presentation, clear silhouettes, recognizable outfits, expressive faces and a larger on-screen presence than the old tiny sprites. Preserve each character's identity, height archetype, home, schedule, dialogue and save key.
- Daily life should include routines and schedules, chatting, friendship, dating/romance where authored, visits, greetings, shared activities, errands, daily quests, gardening, fishing, cooking, crafting, shopping, music, decorating, collecting and relaxing.
- NPCs should use the city naturally: sit, read, water plants, tend gardens, fish, cook, sell goods, visit landmarks, use interiors and interact with other residents. Do not turn ordinary social interactions into combat loops.
- Preserve the 20 existing character sheets as identity references and fix the five flagged review issues before treating those designs as final.

### Time, weather and seasonal life

- Preserve the four-season direction and weather/time-of-day variations.
- Seasons and weather should alter lighting, foliage, ambient effects, water, flowers and resident routines without changing stable world geometry or saves.
- Seasonal events should add social activities and collectible experiences, not block ordinary city life.

### Interface and device experience

- Maintain separate desktop and mobile composition; do not force the desktop HUD onto phone layouts.
- Keep HUDs compact and readable, controls accessible, NPC names/interactions clear, and map/navigation information useful without covering the city.
- Validate camera framing, building scale, resident scale, text readability and touch controls on both desktop and mobile screenshots.

## Unified 2.5D actor volume pass — 2026-12-29

- All compiled NPC body, direction and action frames now receive a code-generated lower-right side plane on the same 2px pixel grid. The source face remains untouched; the foot pivot stays fixed at y=116. Portrait, emotion and accessory/detail frames are not extruded.
- The 45 native-fallback NPCs, local player, remote multiplayer characters and the ASTRIX player design use the same dark side-plane renderer behind their front plane. The extrusion is generated from each resident's own palette and pose; it does not borrow art or alter identity.
- Source rig display scale is now archetype-normalized: petite 100×1.12, standard 108×1.12, tall 116×1.19. These target the same visible height as native 26/28/32px bodies at 4.32× while retaining the common bottom/foot pivot.
- All actors continue to sort by the existing logical ground diagonal; the extra volume is visual-only and stays grouped with the actor's parent. No resident ID, frame index, schedule, tile, collision, navigation, multiplayer protocol or player save is changed.

## Runtime depth-layer follow-up — 2026-12-29

- Tree body and foreground bough use the same simulated world atmosphere; season changes repaint the whole tree consistently instead of mixing wall-clock and in-game time.

- District relief adds shallow projection-only mounds to Meadow, Market, Riverside and Whispering Woods while Observatory Hill stays tallest; the Central Atrium/spawn and all water cells stay level.
- Ordinary tree fixtures now have a separately rendered lower-canopy bough layer. The trunk/crown stay at the ground anchor; the small foreground foliage object gets its own depth just above the root anchor so nearby residents can pass behind or in front according to the isometric ground diagonal.
- The overlay reuses the same deterministic species ID and seasonal palette family as its parent tree. It adds no collider, tile, navigation rule, stable ID or saved-world field.

## Acceptance and safety constraints

- No changes to stable world IDs, player saves, NPC IDs, home coordinates, schedules, dialogue keys, navigation/collision grid or world dimensions as a side effect of artwork work.
- No unverified NPC-to-sheet remapping and no borrowing art between characters.
- No blind atlas slicing; measure actual image dimensions and crop bounds.
- Validate the rendered city at gameplay zoom on desktop and mobile before declaring visual approval.
- Keep changes on the current feature branch and PR. Do not merge or deploy without explicit user approval.


## Additional visual audit of current live gateway, road and prop atlases

The existing live files were also opened at full atlas scale:

- `gate-atlas.png`: six destinations are individually useful, but the family is visually mixed (flower-covered stone arch, cosmic dome, neon sci-fi doorway, waterfall arch, crystal-studded stone gate and timber shrine). This violates the one-world art grammar. Keep stable destination IDs and anchors, but replace the art as one coordinated six-gateway set after the generation allowance resets.
- `road-top-atlas.png`: its four flat 2:1 diamonds correctly fit the ground plane and are preferable to raised-block tiles, but only four materials are available. Expand into a coherent set with corners, T/four-way junctions, edge transitions and subtle wear/plant margins. Avoid widening the path footprint.
- `city-props-atlas.jpg`: the 4×4 sheet has baked checkerboard/cell separators and smoother 3D-like rendering than the pixel-art town direction. Existing border removal and palette quantization are transitional only; replace with clean, individually isolated pixel-art prop sprites.
- `nexus-city-concept.jpg`: useful composition inspiration (central water feature, market stalls, tree canopy, portal landmarks, river/bridge and generous open grass), but its painterly render is not a runtime sprite atlas.

The new full-town Magnific concept is a stronger pixel-art style target than the older painterly concept. The new terrain/path/building/nature sheets are not automatically production-ready: their cell counts, dividers, cropped edges and silhouette completeness must be measured before runtime use.

## Runtime implementation update — code-drawn outdoor artwork (2026-12-28)

The earlier atlas review above records what was loaded before the owner requested direct in-code artwork changes. The current feature branch now uses a different live renderer:

- Twenty landmark buildings are rendered from twenty distinct hand-authored blueprints in nexus-building-art.ts; archived Magnific building cells are no longer displayed.
- All nine gateways are drawn by the code pixel renderer with destination-specific architectural accents; mixed-style gateway atlases are archived.
- Grass, sand, stone, water and organic route surfaces are painted directly on the isometric ground diamonds. The repeated four-cell road atlas is no longer overlaid.
- Eight tree variants and all outdoor props/fixtures use drawWorldDecoration / drawCityFixture; the old smooth/checkerboard prop and nature atlases are no longer loaded.
- Only Gemini seasonal atmosphere and Magnific interior preview atlases are loaded in Play Mode. Other source atlases remain in the repository for provenance and contact-sheet review.
- Resident artwork is intentionally not blanket-replaced: the existing 20 character sheets remain identity references and the 26-frame rigs stay intact. 35 reviewed source rigs are enlarged to 1.12×; 45 residents retain native identity rendering. Puddle, Sprout, Wisp, Bram and Berry remain flagged rather than being silently remapped.
- The world, building/NPC/gateway IDs, footprints, positions, estate plots, player saves, navigation and multiplayer contracts remain unchanged. PR #144 remains Draft with no merge or production deployment.


## Runtime source-crop activation — 2026-12-29

The existing coherent 16-bit Magnific building atlas is now the primary visual source for all 20 stable city building IDs. The existing seven complete first-row tree cells from the generated nature atlas are live across the eighteen fixed district tree fixtures. Both are individually cropped, border-keyed and quantized through the existing 32-colour / 2px renderer. The incomplete nature props, mixed gateway sheets, and incompatible terrain/path atlases remain reference-only. Hand-authored building and tree renderers remain fallback paths. No stable IDs, positions, tile data, pathfinding, player saves or multiplayer contracts are changed.


## Furniture and district-prop activation — 2026-12-29

Fifteen complete cells from the reviewed 9×4 nature/props source sheet now provide individual 2px-grid runtime sprites for 98 existing visual-only furniture, market, garden, riverside and observatory fixtures. The seven existing tree variants still cover eighteen tree fixtures. Incomplete/composite cells and mixed terrain/gateway sheets remain archived. No world tile, walkability, fixture coordinate, building footprint, resident identity or save data is changed.


## Riverside bridge and waterfall activation — 2026-12-29

Two complete source crops from the reviewed 9×5 path sheet now render the two arched footbridges and two waterfall fixtures in Riverside. Cell 23 supplies the wooden bridge; cell 44 supplies the waterfall chute. No raised ground/path tile is used. The fixture images use the existing stable positions and render depth. The source sprites for trees/furniture/garden props are also slightly enlarged (without changing source proportions). Logical path, collision, map geometry and saves remain unchanged.


## 2026-12-29 runtime correction after CI #2547 visual review

The 2026-12-29 source-crop activation introduced a mixed outdoor visual language in the actual six-district screenshots. It is superseded by the unified code-drawn runtime: 20 hand-authored building blueprints, nine stable-ID gateway designs, eight tree variants across eighteen fixtures, and code-drawn outdoor props/bridges/waterfalls. Only the interiors atlas remains runtime-loaded. Source sheets and their crop mappings are retained for provenance/contact sheets but are not fetched by Play Mode. No tile, map, collision, pathfinding, resident identity, fixture position, stable ID or save data changes. This correction requires a new exact-HEAD desktop/mobile CI run and fresh six-district visual review; it is not an approval that the artwork is complete.


## 2026-12-29 visual-review pass 2 — targeted renderer corrections

CI #2623 passed its tests and generated desktop/mobile screenshots, but visual inspection did not meet the art-quality bar. The six districts still showed broad flat lawns, road joins looked segmented where per-tile ribbons overlapped the spline, Riverside water edges remained too abrupt, and native-renderer NPCs read noticeably narrower than the 35 reviewed source rigs.

This follow-up changes only display rendering:
- Narrow logical sand-road cells now stay as grass underlay; the existing 15 Catmull–Rom route ribbons are their single visible road layer. Open Riverside court/shore sand remains tile-rendered. Collision/navigation and the 120×120 tile map are unchanged.
- Water/land transition lips increase from 8px to 12px in display space; non-water seams stay at 4px.
- Grass detail is painted as deterministic 2px-grid clusters, with seasonal palettes and more legible small flower beds. The ground base remains one continuous seasonal meadow color to avoid checkerboard tiling.
- Native fallback characters get a broader torso and leg proportion while retaining their fixed foot pivot, authoring canvas, identity-specific native pixel designs, and action/emotion logic. No source-rig assignment, NPC identity, palette, save or resident position changes.

Unit tests now cover spline-only road painting, deterministic meadow-cluster density, 12px water transitions and a minimum native torso/head width ratio. Fresh desktop/mobile screenshots for all six districts are still required; this pass does not declare final visual acceptance.


## 2026-12-29 visual-review pass 3 — route continuity and native resident silhouette

CI #2640 passed all automated jobs and Preview deployment, but its screenshots still showed broken spline roads and overly rectangular fallback residents. The root cause was renderer-side, not world data: road samples were discarded on every grass tile even when the authored road route passed through it.

- Road spline samples now render over either grass or sand underlays and still stop at stone plazas, water and missing/out-of-bounds tiles. The river highlight remains water-only. The 15 stable road routes and collision/walkability map remain unchanged.
- Native pixel blocks are vertically segmented at shoulder, waist and hip boundaries before rasterization. This lets large coat/body blocks follow a stepped chibi silhouette instead of one fixed-width rectangle. Arms and legs remain separate profile classes; head shape, 16×32 authoring coordinates, foot pivot, height classes, identity palette, poses and the 35 reviewed source-rig mappings remain intact.
- Unit tests assert road-vs-river surface rules and a shoulder/waist/hip width relationship. Browser assertions expose the live route surface policy.
- No resident IDs, map tiles, fixture positions, collision/navigation, schedules, dialogue, player saves, schema, Neon, Voice or multiplayer contracts change.

The latest exact-HEAD desktop/mobile screenshots must still be visually reviewed for all six districts. This is not final art acceptance.


## 2026-12-29 CI #2644 correction — profile contract and fixed canvas bounds

The first segmented silhouette implementation exposed two constraints in CI: output tests caught the player sprite reaching 17px on one direction, and a raster-bin profile assertion was measuring mixed block edges rather than the intended waist. The renderer now clamps every mirrored/leaning rectangle to the exact 128-unit source canvas before mapping to the 16px footprint. Shoulder/waist/hip scale selection is exposed as a pure profile helper and tested for petite, standard and tall bodies. The shared 16×32 canvas and player-footprint assertion remain unchanged; no canvas size or character identity was altered.


## 2026-12-29 CI #2646 footprint fix

The exact 16px player-grid test caught the rear cyber clasp extending 2px beyond the shared canvas after the wider NPC silhouette pass. The clasp is now inset while preserving its cyan/violet design. The profile contract compares arm and leg multipliers on their different authored source widths; the original player 16×32 footprint assertion remains unchanged and strict.


## 2026-12-29 visual-review pass 4 — NPC visual width, monumental gateways and meadow density

CI #2647 passed, but its screenshots still showed the 45 native identity-safe residents much narrower than the 35 reviewed source rigs and the nine destination gateways reading as narrow signs. The latest render pass addresses those differences without changing logical world data:

- Native fallback rendering accepts an optional horizontal output multiplier. Nexus City alone uses 1.5× horizontal output (24px rendered canvas) at the unchanged 4.32× actor scale and unchanged y-height/foot pivot. Player characters, 16×32 interior portraits and every non-Nexus render keep the original width. All 80 resident IDs, poses, palettes and source mappings remain unchanged.
- Each of the nine destination gateways now receives a shared monumental forecourt, stepped plinth, buttress towers, capitals, lantern recesses and lintel behind its unique identity-specific silhouette. No gateway ID, anchor, map tile or collision footprint changes.
- Grass keeps its continuous seasonal base but larger grouped tufts appear more often; flower beds and small leaf clusters have modestly higher density to reduce empty lawns without adding new fixtures or changing walkability.
- Art-direction documentation now records the one-atlas Play Mode runtime and 4.32× native scale accurately.

Unit tests verify the optional fallback canvas expansion, a minimum 112px gateway envelope across all nine distinct designs, and the increased deterministic meadow detail. This is a renderer-only pass; fresh desktop/mobile CI screenshots across all six districts still require visual review.


## 2026-12-29 visual-review pass 5 — six-district ground art, joined banks and seasonal canopies

This renderer-only pass addresses remaining visual dead space without adding placed objects:
- Six district-specific ground motifs are drawn as deterministic pixel accents on existing grass surfaces: clover in Meadow Homes, leaf/seed details in Market Street, muted astral minerals in Central Atrium, starlight in Observatory Hill, reeds on existing water-adjacent Riverside grass, and moss/understory marks in Whispering Woods.
- Motifs are suppressed next to hard-surface borders. They are not WorldDocument decorations, fixtures, collision, navigation or save data.
- Shoreline transition ribbons are joined at adjacent water-corner pairs with small 2px-raster polygons, retaining the existing 12px lip.
- The same eight tree species are seasonally recoloured; winter frost and autumn leaf accents remain sparse and confined to the upper canopy. All 18 tree anchors and silhouette bounds stay fixed.

Unit tests assert six-district classification/motif coverage, four shoreline corner masks and seasonal tree palette changes with invariant geometry. No map dimensions, tile data, paths, collision, resident IDs/anchors, gateway IDs, estate plots, player saves, backend schemas or multiplayer contracts change.


## 2026-12-29 visual-review pass 6 — meadow silhouette cleanup and district identity

The fresh desktop/mobile previews across all six districts exposed overly regular horizontal grass bars, scattered pale winter leaf marks, and district motifs that were too rare to read at ordinary camera zoom. This renderer-only pass:
- Replaces the long grass-clump bars with two distinct stepped plant silhouettes; the previously shadowed/unreachable secondary tuft branch is now reachable.
- Moves ordinary foliage in winter to darker sage greens. Near-white tones are reserved for the existing low-frequency frost drifts and snow details.
- Reduces the fallback leaf-fleck frequency and reshapes individual leaf marks into small coherent clusters.
- Doubles the base frequency of Meadow Homes, Market Street, Central Atrium and Observatory Hill motifs; Riverside reeds and Woods understory marks also become more visible. Existing grass cells only are used.
- Enlarges and clarifies the clover, market herb, astral crystal, observatory star and woodland moss/mushroom pixel clusters without adding fixtures.

Unit tests cover the seasonal foliage contrast, deterministic grass silhouettes, and stronger six-district motif presence. No tile data, path samples, collision/navigation, world dimensions, fixture positions, resident IDs/anchors, gateway IDs, estate plots, saves, schemas or multiplayer contracts change. Fresh exact-HEAD desktop/mobile screenshots remain the final acceptance evidence; no merge or Production deployment is implied.


The screenshot review also showed that winter flower clusters were frequent enough to read as scattered pale particles. Both flower layers are now less frequent and use a warm muted rose/ochre winter palette; pale frost remains reserved for the intentionally sparse snow-drift pass.


A final Riverside refinement makes the shore transition asymmetric: the existing land tile paints the broad 12px muted bank, while a water tile paints only a 4px inner lip. Corner joins contract to the same water-side scale, preventing two full-width ribbons from stacking along one shoreline.


The exact-HEAD preview still showed too many pale surface specks in winter. Hash sampling measured roughly 298 snow/frost rectangles across the 120×120 map. The three static winter ground overlays now use 1-in-2048 (frost and main drift) and 1-in-4096 (secondary drift) deterministic cell frequencies, reducing the full-map estimate to about 67 rectangles. Three animated ambience anchors continue to provide seasonal movement; this change only reduces static ground noise.


## 2026-12-29 visual-review pass 7 — six-district prop richness and water life

The six-panel AI composition reference is stored under `source-atlases/generated-20261229` for art direction only. It is not a runtime atlas: it mixes high-resolution illustration with the game's 2px rendering grammar and is therefore used only to guide hand-authored Phaser redraws.

This batch enriches the existing, stable scene without introducing a new placed object or changing a tile:
- Market stalls gain a stitched awning valance, hanging enamel sign and individually shaded produce bins; café tables gain a tiny tea/pastry service.
- Existing planters, shrubs and flower beds gain ceramic rims, soil cuts, layered leaves, varied berries/petals, stem details and low edging.
- Existing rocks, reeds and waterfalls gain moss/lichen, reed seed-head variants and stepped splash/foam clusters.
- Existing bridge decks gain staggered plank grain and iron pegs, kept within their prior 64px visual envelope.
- Existing water cells can now host deterministic, low-frequency lily pads or tiny fish silhouettes, plus occasional shore foam. The effect is rendered only on water tiles.

A provenance correction records that the active Nexus Play Mode atlas preload currently includes only the general-store interior preview. All outdoor buildings, gateways, trees and 150 fixture positions are code-drawn; outdoor source atlases and the new six-district concept remain archived references. Automated tests cover deterministic water detail frequency, water-only placement, identity-driven prop variation and 2px-snapped fixture pixels.

No fixture IDs/coordinates, map dimensions, ground tiles, road/river routes, collision/navigation, gateway anchors, building footprints, resident IDs/positions, save data, estate plots, schemas or multiplayer contracts change.


## 2026-12-29 visual-review pass 8 — meadow ground clusters, not grass confetti

The exact-HEAD meadow screenshot showed that the previous 1/16 leaf marks and 1/64 petal clusters still read as tiny dots at the gameplay zoom. The ground layer now uses mutually exclusive, deterministic cluster types at a combined rate of roughly 7% of grass cells: meadow tufts (1/32), fern patches (1/64), moss islands (1/64), and connected three-head wildflower beds (1/128). Each occupies a larger 18–30px visual cluster made from stepped 2px blocks. The former isolated leaf flecks and tiny tile-top flower marks have been removed. The 36 existing legacy flower decorations are redrawn as planted islands with a connected leaf base and three larger blooms; their IDs and coordinates are unchanged.

This is a renderer-only change. No grass/sand/stone/water tile assignments, roads, navigation, resident anchors, estate plots, buildings, gateways, tree anchors or save data change.


## 2026-12-29 Heartroot World Tree and living-biome expansion

- Added the Heartroot as a distinct oversized landmark fixture at the southern edge of Central Atrium. Its wide root flare, carved trunk, five-tier canopy and restrained violet heartlight are code-drawn in the existing 2px pixel grid; it is not one of the twelve ordinary tree species.
- The World Tree reads the live Nexus season and switches canopy palettes for spring blossom, summer jade, autumn amber/copper and winter blue-green/frost.
- Added a small visual ecosystem around the landmark and across the districts: songbird, nest, butterflies, squirrel, rabbit, pond fish and firefly cluster. These are visual-only fixtures and do not alter collision, navigation or resident anchors.
- Added the four-season Heartroot lore and four community activities with collectible rewards: Wish Ribbon, Seed Share, Canopy Birdwatch and Pressed Leaf Keepsake.
- Generated and visually reviewed a 4×3 Magnific reference atlas covering the World Tree seasonal states, wildlife, botanical props, festival dressing and interior prop direction. It is stored in the repository as reference-only; no incomplete atlas cell is blindly sliced or loaded into runtime.
- Automated tests cover the new fixture renderers and Heartroot's four seasons/activity identities. This does not claim the wildlife is animated or that all indoor prop sets are complete; those remain follow-on runtime art tasks.

- Added a second reviewed Magnific reference atlas dedicated to twelve room-specific interior prop families (archive, cottage living room, kitchen, bakery, workshop, greenhouse, observatory, inn, gallery, herbalist, boathouse and café). It is archived as reference-only; no unverified cell crops are used in Play Mode.


## 2026-12-29 Heartroot monumental landmark scale pass

- Added a full-width 1280×720 hero environment concept for the Heartroot. It is the primary silhouette/material reference: massive multi-tier canopy, broad buttress roots, carved trunk, amber heart hollow, branch walkway, small dwellings and water at the roots.
- Rebuilt the in-game Heartroot as a dedicated 640×660 Phaser pixel-art landmark, more than nine ground-tile widths across and more than ten projected tile heights. The separate authored layers include a 620px crown, 520px root flare, twisting trunk and primary limbs, seasonal canopy clusters, 2px leaf highlights, draping vines, tiny branch cabins, lantern walkway, root sanctuary arch, steps, moss/flowers and paired falls.
- Kept the 2px native pixel grid, projected ground anchor, live season palette and existing fixture ID/coordinate. The full-scene Magnific concept remains reference-only because it is opaque environment art, not a transparent sprite or runtime atlas.
- Fixed the CI tree-source mapping contract: four stable district tree IDs were already in the 22-position fixture list but absent from the deterministic seven-silhouette lookup. All 22 now resolve through the same seven archived source candidates.
- No terrain, walkability, collision, navigation, resident anchors, gateway positions, map dimensions, save schema or player data changed.


## 2026-12-29 exact-head browser assertion correction

- The 22 stable ordinary district trees are now correctly reported as 22/22 by PlayScene's code-tree coverage metric. The mobile/desktop E2E expectations now assert 0/22 raster trees and 22/22 code-drawn trees, matching the current renderer and fixture registry.
- This corrects a stale 18-tree constant only; no fixture is added, moved or removed by this validation fix.


---

## 2026-12-29 current-state correction — source coverage vs runtime completion

This section supersedes earlier progress statements in this historical audit where they conflict with the exact current PR #144 implementation. Earlier sections are retained as dated history, not current acceptance claims.

### Current live runtime artwork

- Nexus Play Mode currently loads **zero generated source-atlas images**. The 35 atlas records remain in the repository as references/provenance. This is deliberate: the six-district live environment follows one code-drawn Phaser pixel-art grammar rather than mixing incomplete painterly/3D atlases with the 2px renderer.
- The 120×120 world keeps its established 64×32 isometric visual projection, 32px logical navigation/collision grid, route splines and stable fixture positions.
- Current authored city fixtures cover **51 distinct fixture types**, and every registered type has a drawing branch in `world-art.ts`; there are no known unhandled fixture types in the current registry. The registry includes the 24 ordinary district-tree fixtures, Heartroot, nine multiverse gateways, the four-season festival props and wildlife families.
- All 20 stable building IDs have distinct outdoor blueprint rendering and **20 unique 256×192 interiors**. The 2026-12-29 room-detail pass adds two wall sconces, one room-specific keepsake frame and up to four secondary props per room. Ambient props are filtered away from the three existing interaction anchors and exit; no new interactive station is introduced.
- Heartroot has its own large seasonal landmark renderer and camera framing. Its full canopy/trunk/root envelope is included in culling; desktop and mobile use a dedicated landmark frame while nearby, then return to the normal player-follow camera after leaving the landmark area.
- District flora uses deterministic connected ground-cover patches and identity-specific material motifs. Wildlife fixtures have ambient animation through the shared renderer; they remain visual-only.

### NPC source, rig and identity counts — do not conflate these

- The canonical roster contains **80 stable NPC identities**. The build produces an 80-entry set of 128×128, 26-frame WebP rigs. A generated rig is not proof that all 26 frames are unique hand-authored animation poses or that the source association has owner approval.
- The source build report records 60 numbered/dedicated production sheets with complete authored expression/action coverage, and 20 Magnific source sheets with same-resident fallback frames for gaps. Across the set, authored expressions/actions are incomplete in some slots; same-resident fallbacks are used rather than borrowing another character's face or costume.
- Nexus City enables **35 curated source rigs**. The other **45 residents do not lack portraits**: they use the identity-safe native renderer while source mapping or sheet quality remains under review.
- The 16 numbered alternate sheets (10–13 and 61–72) are unassigned alternate candidates, not extra NPCs. Sheets 65–68 are near-duplicate/variant alternatives to 61–64. They are never mapped by numeric sequence alone.
- Nine provisional numbered-sheet pairings have visible role/motif mismatch. They now have separate hand-authored native pixel-art rescue identities derived from each canonical roster palette and occupation. Their original images and provisional source mappings remain unchanged; the rescue art does **not** promote those sources to the 35-rig allow-list.
- Five original source sheets remain open owner-review items: Puddle, Sprout, Wisp, Bram and Berry. Runtime native-art refinements now strengthen Puddle's humanoid pond-sprite/lily identity, Sprout's stepped leaf wings, Wisp's tapered spirit wisps and star lantern, Bram's clearly tall body/tool silhouette, and Berry's fruit-picker strap/basket. These code-drawn corrections do not rewrite or approve the original Magnific sheets; source-panel exclusions for Puddle/Sprout/Wisp remain in force.
- NPC IDs, species, authored palettes, positions, homes, work/social/outing stations, schedules, dialogue and player-save identity remain unchanged.

### Other artwork and UI inventory

- The 20 room interiors now include four categories of secondary decor (plants, books, lamps and storage) and a resident-specific wall keepsake; no interaction or exit is blocked by these decorations.
- Existing ecosystem fixtures include 13 wildlife families, 21 botanical families and the four seasonal festival dressing sets. The code renderer is the production representation; the Magnific wildlife/interior atlases are references.
- The 16×16 pixel UI icon family (social, explore, cozy, event, birthday, festival) is integrated into the daily-activity board and town-calendar widgets. Both widgets retain localized EN/VI/JA/ZH-CN/HI/KO labels.
- All 51 current fixture kinds have renderer coverage. This does not imply every conceivable object/animation in the design brief exists; the remaining visual review queue is the five original NPC source sheets and any defects found in fresh exact-head screenshots/contact sheets.

### Art-generation and independent-review record

- No image-generation model was invoked in the current artwork batch. The team reused repository sources for reference, added code-drawn art and native identity rescue details, and preserved the archived originals. No generation credits were spent.
- This session did not have a live local Ollama/Qwen/Gemma relay or independent-model-review connector; no second model is claimed to have reviewed or approved the assets. The art direction was cross-checked against public pixel-art/game-art references and Stardew Valley's natural, lived-in environment principles, without copying sprites or maps.

### Release gate

PR #144 remains Draft. Do not merge or deploy Production until the exact current head's TypeScript, unit, production-build, Cloudflare, Neon, Voice and desktop/mobile browser checks complete successfully, and the exact-head screenshots/contact sheets have been visually checked. Source-art owner approval is still separate from automated build success.
