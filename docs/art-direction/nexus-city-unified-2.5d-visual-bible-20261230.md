# Nexus City — Unified 2.5D Visual Bible and Shared AI Work Plan
**Created:** 2026-12-30  
**Status:** Working standard for review; not visual approval and not production sign-off.

## 1. Purpose

Nexus City should read as one coherent, hand-crafted, cozy 2.5D world at every camera distance and screen size. The target is not a collection of individually attractive assets: the map, buildings, residents, interiors, vegetation, weather, lighting and animation must look as though they belong to the same place.

Use external game screenshots and online art only as high-level composition references (depth, density, silhouette, colour hierarchy and readability). Never copy their assets, characters, maps, UI, logos or distinctive designs. Preserve the existing ASTRIX style and all stable world data.

## 2. Non-negotiable project contracts

Keep these unchanged unless a separately reviewed migration is explicitly approved:
- World: 120×120 gameplay tiles.
- Navigation/collision: 32×32 logical cells.
- Projection: isometric 2:1 ground diamond, 64×32 rendered pixels.
- Pixel language: shared 32-colour ASTRIX palette and 2px pixel step.
- Existing stable resident/building/gateway/fixture IDs, coordinates, footprints, anchors and player-home/save identities.
- Resident rig: 128×128 logical atlas, 26-frame contract, bottom-foot pivot (64,116).
- Existing save schemas, world generation, collision, navigation, multiplayer and six production languages.
- Visual dressing remains visual-only; never turn decorative props, seasonal effects, parallax or particles into collision/navigation/save state.

## 3. Unified camera, projection and depth

### 3.1 One projection grammar
- All walkable ground uses the same 64×32 diamond orientation and 2:1 slope.
- All building front/side faces, roofs, platforms, bridges, stair/terrace edges and furniture footprints must agree with that projection. Avoid mixing top-down, 3/4 perspective and different isometric angles in one scene.
- A sprite's ground-contact anchor—not its visual centre or top edge—is its depth-sort reference. Residents must pass naturally behind and in front of trees, stalls, fences, bridges and building foregrounds.
- Elevated landmarks may have visual height, but their ground footprint and interaction/collision footprint remain explicit and independent.

### 3.2 Three visual depth bands
1. **Far scenery:** distant skyline, hills, far canopy, clouds and low-contrast environmental silhouettes. These may use camera parallax only when purely decorative.
2. **Playable middle plane:** ground, roads, water edges, buildings, NPCs, entrances, garden plots and all interactive content. Keep the same world projection and camera transform.
3. **Near foreground/occlusion:** selected canopy, leaves, bridge rails, arch edges and foreground props that can briefly overlap the player. Their occlusion must be driven by stable depth/anchor rules, never by arbitrary screen layering that breaks navigation.

Parallax is a presentation effect, not a substitute for a real 2.5D layout. Never apply parallax scroll factors to physics or interactive world objects. Phaser documents scrollFactor as camera-relative rendering and warns it does not move physics bodies with the rendered object.

### 3.3 Pixel stability
- Snap pixel-art texture positions and camera movement to whole output pixels where appropriate; avoid fractional transforms that cause shimmer.
- Use nearest-neighbour texture filtering for pixel-art textures. Phaser's official docs state that `pixelArt` enables nearest-neighbour filtering and rounds texture rendering to whole pixels. Graphics primitives need their own coordinate snapping: Phaser's pixel-art setting does not automatically pixel-round Graphics objects.
- Keep camera zoom changes deliberate; use tested discrete scale ranges on desktop and mobile rather than arbitrary smoothing that produces unstable pixel sizes.
- Maintain generous safe framing around the player and important entrances. The minimap/overview, not an unreadable zoomed-out play camera, should communicate the full 120×120 city.

## 4. Shared material, palette and lighting language

### 4.1 Material rules
Every asset should be recognisable by material before decoration:
- **Wood:** visible grain/board direction, stepped edge highlights, darker underside and restrained warm hue shifts.
- **Stone:** grouped large pavers and clear mortar seams; avoid noisy checkerboard texture or repeated identical tile marks.
- **Grass/soil:** broad calm base colour plus clustered details; flowers and pebbles are accents, not evenly distributed static noise.
- **Water:** consistent waterline, depth gradient, shoreline transition, specular/highlight language and flow direction. Never use abrupt rectangular edges where a soft bank, reeds, rocks or foam would make the boundary coherent.
- **Foliage:** readable species silhouettes, canopy tiers and distinct leaf masses; no random identical circles that erase district identity.
- **Glass/metal/crystal:** controlled highlight bands and a small number of bright pixels; preserve the shared palette's value hierarchy.

### 4.2 Lighting contract
- The global key light is upper-left, with the existing stepped-pixel shadow direction offset down/right.
- Roofs, tree crowns, props, people, interior furniture and ground details must agree on the same light direction.
- Separate ambient light from material identity: dawn/dusk, rain and winter may shift the scene's ambient palette, but a wood roof must still read as wood and water must still read as water.
- Use a small value hierarchy: base colour, shadow family and highlight family per material. Reserve the brightest accents for landmarks, entrances, warm windows, event props and interaction points.
- Interiors should have a believable source: windows, lamps, ovens, workshop glow or celestial devices. Light pools should sit on the floor and nearby objects without turning every room into a uniformly bright flat rectangle.

## 5. Six district identities inside one world

The districts must share camera, palette discipline, pixel scale, outline/anchor and lighting rules, while each has a distinct silhouette, material mix, landmark and prop language.

| District | Primary visual identity | Signature silhouettes/materials | Avoid |
|---|---|---|---|
| Meadow Homes | warm, lived-in residential garden | layered cottages, porches, herb beds, fences, soft lawns, small paths | empty lawns and identical cottage repetition |
| Market Street | busy social/commercial hub | varied rooflines, awnings, stalls, signs, warm timber, grouped paving | one large grey plaza, repeated stalls or clutter blocking paths |
| Central Atrium | civic heart and gathering space | Heartroot scale landmark, open plaza, benches, lanterns, strong radial/leading paths | giant landmark swallowing residents or entrances |
| Riverside | calm, flowing waterside quarter | continuous shoreline, readable river depth, stepped terraces, willow/reeds, bridges and waterfalls | abrupt water edges, disconnected road/bridge joins |
| Observatory Hill | quiet celestial knowledge district | observatory dome/tower, telescope silhouettes, stone terraces, star maps, cool accents | making every building dark or using glow everywhere |
| Whispering Woods | layered woodland and discovery | varied tree species, deep canopy tiers, moss, mushrooms, logs, clearings and wildlife | dense tree walls that hide paths/NPCs or repeated lollipop crowns |

Each district needs a unique hero landmark silhouette, at least two secondary silhouette families, a controlled accent palette, signature ground/prop motifs and one recognisable view from the central approach. Avoid making colour alone carry the distinction.

## 6. Asset-family acceptance criteria

### 6.1 Residents — all 80 stable NPC IDs
- Every canonical ID maps to exactly one intended identity source or a documented identity-safe native fallback; no borrowed face/outfit or silent ID substitution.
- Report separately: canonical residents, confirmed source-to-ID mappings, supplemental/reference sheets, unmapped input files, fallback-only residents, blocked/provisional residents and owner-review flags. An unmapped source image is not automatically a missing resident.
- Validate each resident's face, hairstyle, outfit, role props, body archetype, silhouette, outline weight, palette, 26-frame continuity, foot anchor and direction views.
- All residents need comparable perceived scale at actual gameplay zoom; compensate for body archetypes without altering the shared foot line or navigation cell.
- Contact sheets must include all 80 IDs, not only the first production-ready subset.

### 6.2 Twenty exterior buildings
- Every stable building ID has an individually selected source/design, unique readable silhouette and valid footprint/ground anchor.
- Doors, windows, roof, side wall, foundation and shadow should be legible at gameplay zoom.
- Different buildings should not collapse into one repeated roof/body silhouette when viewed from the district camera.
- Verify transparent boundaries, crop edges, source aspect, alpha fringe, palette quantisation and texture fallback. A manifest entry proves a mapping was declared, not that the resulting in-game crop looks good.

### 6.3 Twenty interiors
- Every building ID resolves to one distinct room identity, not just a palette swap.
- Layout should establish a clear entrance, walkable floor, furniture zones, foreground occlusion and interaction spaces.
- Required furniture sets must match the room's purpose (home, inn, bakery, shop, workshop, guild, archive, greenhouse, observatory, river/boat, woods/herbal/garden and other actual room roles).
- Show warm/cool lighting sources, wall/floor material, readable furniture silhouettes, wall dressing and small lived-in details.
- Audit screenshot evidence for every room; a procedural spec list alone is not a finished interior art pass.

### 6.4 Player homes and estates
- Inspect exterior and interior as one property: front/side elevations, doors/windows, roof, porch, path connection, yard boundaries and garden.
- Cover each currently implemented upgrade state with a visible, stable visual progression.
- Furniture must have consistent scale, placement, occlusion, interaction clearance and room-specific identity.
- Preserve plot IDs, placement data, crop data, save fields and navigation. Seasonal dressing must be removable without changing saved identity.

### 6.5 Nature, props and wildlife
- Tree species need recognisable crown/branch/trunk silhouettes and a consistent foot/ground anchor.
- Mix canopy height and width while preserving traversal sightlines.
- Use prop clusters with a clear focal item and secondary support items; avoid evenly tiled decoration.
- Wildlife should have distinct silhouettes, plausible habitat/route, idle/movement states and low visual noise. Do not claim animation exists from a static sprite or code fixture.

### 6.6 Weather, seasons and events
- Separate the environment state from visual overlays. Seasonal palettes and weather must not mutate map, collision, resident identity or player saves.
- Spring: blossom/soft growth; summer: saturated greenery and warm light; autumn: leaf colour and harvest; winter: restrained snow/frost and cool ambient light.
- Rain: directional streaks, damp material response, puddle/ripple highlights and sheltered zones; fog: depth falloff without hiding navigation; snow: accumulation on upper surfaces and path-safe footprints; wind: selective foliage/particle response.
- Bloomlight, Starfall, Harvest and Snowglow need distinct props, lighting accents and activity dressing, while still using the common material and projection rules.
- A screenshot of a recoloured asset does not prove weather animation; record separately static palette variants, animated overlays and interactive event behavior.

## 7. Visual quality gates (evidence required)

A feature is not visually complete until all applicable evidence exists:
1. **Asset contact sheets:** all 80 NPC identities; all 20 exteriors; all 20 interiors; home/estate variants; all district props and event/weather families.
2. **World screenshots:** one common camera framing for each of the six districts; one connected full-city overview; approach views that show how neighbouring districts transition.
3. **Depth screenshots:** player behind/in front of a tree, building, stall, bridge rail and foreground canopy; near/far layers at the same camera position.
4. **Season/weather matrix:** clear daylight, dusk/night, rain, fog and snow where supported, with spring/summer/autumn/winter and each festival shown only when truly implemented.
5. **Desktop and mobile:** screenshots at representative desktop and <560px phone widths, the same focal locations, readable NPCs, visible interaction prompts and no HUD/world overlap.
6. **Runtime evidence:** loaded texture counts, failed asset/fallback list, stable ID-to-asset manifest check, console errors and render-performance sample.
7. **Human visual review:** review actual gameplay screenshots at 1× intended play zoom; concept art, generated atlases, a successful build or unit tests alone do not pass this gate.

Recommended minimum review set: 6 district hero screenshots × desktop/mobile; 20 exterior thumbnails; 20 interior screenshots; 80-NPC contact sheet; 4 season overviews; each implemented weather state; home exterior/interior per upgrade tier. Do not invent images for states that do not exist yet—mark them missing.

## 8. Priority order for the next art passes

**P0 — Establish truth and eliminate visual mismatch**
- Reconcile canonical 80-ID roster with source manifests and fallback state.
- Produce contact sheets and identify the real identity/scale problems before remapping.
- Verify the latest six-district screenshots and exact PR head.
- Check the common projection, pixel step, palette, lighting and ground-anchor rules.

**P1 — Make the world read as one coherent 2.5D scene**
- Fix mixed projection, inconsistent scale, depth sorting, pixel shimmer and road/bridge/water joins.
- Establish far/middle/foreground depth bands and camera compositions without changing navigation.
- Bring the six district hero silhouettes and landscape transitions up to the same visual quality bar.

**P2 — Finish the asset families**
- Complete/approve all 80 resident rigs.
- Improve uniqueness and detail of 20 exterior buildings.
- Finish distinct, furnished interiors and all implemented home/estate states.
- Complete the wildlife, water, weather and seasonal/event visual families.

**P3 — Polish and optimise**
- Check frame pacing, texture memory, culling and batched drawing.
- Remove repetitive patterns and decorative noise; protect walkability and points of interest.
- Re-run the complete desktop/mobile visual matrix after code/asset changes.

## 9. Coordinated AI roles and handoff rules

This is one shared visual target, with non-overlapping responsibilities:

- **Manus — art and asset reviewer:** inspect source images, contact sheets, real gameplay screenshots and all visual families; report exact ID/file gaps, image evidence and proposed art corrections. Do not change renderer code.
- **OpenHands Cloud — renderer and pipeline engineer:** inspect only assigned Phaser/rendering/script/test code; fix proven code defects with regression tests in a separate branch/PR. Do not regenerate or edit image assets.
- **ChatGPT — visual technical director and integrator:** maintain this shared visual standard, compare each report with the code/manifest/screenshots, check the actual PR head and CI, catch mismatched IDs and contradictory assumptions, and update the acceptance matrix. Do not claim an external agent ran without its actual task/session evidence.

Only add another agent when its task surface is actually connected and a non-overlapping task can be verified. Do not treat an owner-authored GitHub comment, OAuth login, or an unacknowledged issue as a dispatched task. Keep all external work within the user's already available free/included limits; stop before any paid credit/API.

### Task boundaries
- Manus: artwork, image sources, visual comparisons, mood/composition, missing art families and visual acceptance.
- OpenHands: projection, camera, renderer, crop/build pipeline, asset validation, performance and regression tests.
- ChatGPT: shared standards, research synthesis, repository/PR audit, integration verification, acceptance checklist and review of each submitted result.

A handoff is complete only after the agent provides a real session/task URL, evidence, scope and result. A submitted PR is not verified until its current head, exact changed paths, CI, tests and visual result are independently checked.

## 10. Technical research references

Checked 2026-12-30; the repository pins Phaser 4.3.0, so Phaser 4 docs take precedence over Phaser 3 examples.

- Phaser cameras: `roundPixels` affects whole-pixel rendering; `startFollow` can change the setting unless explicitly configured. https://www.phaser.io/oss/docs/phaser/concepts/cameras
- Phaser core configuration: `pixelArt` uses nearest-neighbour texture filtering and enables pixel rounding; `smoothPixelArt` is a different WebGL option and should not be applied blindly to the project-wide pixel style. https://www.phaser.io/oss/docs/api-documentation/constant/core
- Phaser Game Objects: `scrollFactor` creates camera-relative/parallax rendering; physics bodies do not follow that visual offset, so it is for decoration, not world/physics objects. https://www.phaser.io/oss/docs/phaser/concepts/gameobjects

### Visual composition references (inspiration only)
- Gourdlets cozy town scene: layered houses, tree masses, readable road line and river-side activity. https://indiegamesplus.com/gourdlets-preview/
- Isometric village composition example: clear separation between building silhouettes, paths, props and water. https://www.fiverr.com/kaylatadams/create-isometric-game-asset-tileset-unity-assets-2d-tileset-design
- Enchanted village composition example: foreground canopy, midground buildings and a readable central path. https://www.jabali.ai/game/140bb09c-8ba7-4b4b-ac60-1daa15f39134/adventure-rpg/secrets-of-the-forgotten-realm/

These links are not approved asset sources. Use them only to discuss composition and depth. All final assets remain original ASTRIX work or approved repository sources.

## 11. Current known baseline (do not infer completeness)

At the time this document was authored, branch `art/nexus-riverside-terrace-visual-pass-20261230` was at `c56f7ba6c641687ae1414971e2bd3e64e3b58947`, with exact-head CI run #52695675315 successful. PR #177 was still Draft and stacked on `fix/nexus-heartroot-plaza-composition`.

Repository manifests currently declare:
- 80 canonical resident source records; 64 primary confirmed mappings, 16 unmapped input filenames, and 16 supplemental Magnific mappings. These are different categories and must not be added/subtracted as if they were a count of missing residents.
- 20 exterior building IDs mapped to 20 distinct source atlas cells.
- 20 interior art specifications with 20 unique building IDs.

These counts prove declared metadata only. They do not prove that every source file exists, every crop is visually correct, every room is complete, all 80 NPC rigs are approved, or all six districts/weather/events pass screenshot review.

## 12. Change log
- 2026-12-30: initial shared visual standard, visual evidence gates, public Phaser 4 rendering references and separate Manus/OpenHands/ChatGPT work boundaries.
