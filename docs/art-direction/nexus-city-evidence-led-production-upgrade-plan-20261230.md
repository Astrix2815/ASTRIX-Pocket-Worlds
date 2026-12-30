# Nexus City — Evidence-led production upgrade plan
**Date:** 2026-12-30  
**Target:** PR #177, `art/nexus-riverside-terrace-visual-pass-20261230`  
**Target HEAD audited:** `c56f7ba6c641687ae1414971e2bd3e64e3b58947`  
**Status:** Research and implementation backlog; not visual approval, not release approval.

## 1. Objective

Make Nexus City feel like one deliberately authored, warm, lived-in 2.5D world rather than a collection of renderers, procedural fixtures and asset manifests. The target is a beautiful, readable, coherent world on desktop and mobile, with identifiable places, believable architecture, residents whose art matches their identities, rooms that feel enterable, and seasons/weather that visibly change the environment.

This document turns the existing visual bible in PR #192 into an actionable, evidence-based backlog. PR #192 remains the shared style/acceptance standard; this plan records the current gaps and the order in which they must be fixed.

### Non-negotiable invariants

Do not change these while improving art:
- Nexus City remains 120×120 logical world tiles.
- Navigation/collision remains on the 32×32 logical grid.
- Shared outdoor display projection remains 64×32 (2:1) with the current ASTRIX 2px pixel language.
- Keep all stable world, resident, building, gateway, fixture, plot and interaction IDs.
- Keep building footprints, door/exit anchors, resident anchors, routines, world positions, map generation and collision/navigation semantics.
- Preserve Player Save schemas and migrations, player-owned content, estate/farm data, multiplayer contracts and six production languages.
- Art dressing, weather overlays, parallax, lighting and particles remain presentation-only unless a separate gameplay task explicitly changes the world model and is independently reviewed.
- Keep the five game-franchise gateways unavailable until each destination is genuinely complete. The six internal Nexus realms are a separate local/offline feature; do not describe them as public multiplayer destinations.
- Reuse existing repository artwork and the user's approved asset set. Do not scrape, copy, upload or bundle artwork from commercial games, and do not invoke image generation, model training, paid APIs, or new asset subscriptions.

## 2. Evidence baseline

### Repository/CI
- PR #177 is still Draft and targets `fix/nexus-heartroot-plaza-composition`; its current head is the exact SHA above.
- Exact-head Pocket Worlds CI run #52695675315 passed all four jobs: Voice signaling, Neon Function API, Typecheck/unit tests/MODNet CPU inference/build/desktop-mobile browser smoke, and Cloudflare Durable Objects/build checks.
- CI produced artifact `nexus-city-visual-preview-3136`, including six-district runtime captures, a home interior capture, a 20-building contact sheet, NPC source and compiled-rig contact sheets, and `npc-art-build-report.json`.
- CI green proves the covered checks pass. It does not establish owner visual approval or prove that every room, home, animation or weather state has been inspected.

### Current asset/runtime facts
- `production-source-manifest.json` reports 80 canonical source records and 64 confirmed mappings: 49 visual-QA-reviewed, 8 named dedicated sources, 4 Magnific-reviewed sources and 3 `provisional-runtime-blocked` mappings.
- The three blocked identities are Aster, Orbit and Postmark. Their current source sheets visibly conflict with the canonical character roles; they must remain blocked until a correct existing source or an explicitly approved native identity-safe solution is verified.
- Sixteen additional input files remain unmapped/supplemental. They are not evidence of 16 missing residents and must not be assigned by filename order.
- All 49 visual-QA-reviewed records still say owner sign-off pending. Distinguish source inspected, mapping reviewed, runtime enabled and owner-approved as separate states.
- The 26-frame rig contract compiles 80 character rigs, but the current build report identifies 20 Magnific-backed residents with 124 missing authored emotion frames and 100 missing authored action frames populated by fallback frames. The affected residents are Mira, Pip, Mochi, Lumi, Fern, Bram, Nori, Tofu, Kiko, Puddle, Wisp, Sunny, Biscuit, Pebble, Berry, Clover, Miso, Button, Sprout and Bubbles. A fallback frame is not an authored animation frame.
- Twenty unique exterior blueprints/atlas assignments and twenty interior layouts/art specs exist. The current runtime artifact is not a twenty-exterior/twenty-interior sign-off: a contact sheet is not an individual in-world validation, and only one home interior screenshot is present.
- Five player-home style options exist, but all five exterior + interior combinations and upgrade states have not been visually signed off.
- Current generic-world elevation helper raises non-city stone to level 1 and sand to 0.5; grass and water remain at level 0. The 64×32 transform alone is not a complete height/edge/occlusion model.
- The five game-universe gateway previews remain unavailable. This is an intentional release gate, not a defect to remove.

### Exact visual evidence reviewed
- The current-head review contact sheet.
- The current-head `nexus-city-home-interior.png`.
- The current-head 80-NPC source/compiled-rig contact sheets and build report.
- The current-head CI job list and artifact manifest.

The next iteration must attach new current-head captures; do not reuse older screenshots as proof for changed code.


### Specific visual read from the current-head contact sheet
The six current district camera captures are not just "a little sparse": they show broad green ground planes with small scattered fixtures and thin paths taking up much of the playable view. The buildings shown in the separate 20-cell contact sheet have distinct authored silhouettes, but those silhouettes are not yet demonstrated as a coherent, readable cluster in the corresponding live district shots. The Heartroot/large tree appears very large and is clipped at the edge of several district camera captures, so its footprint, display bounds and camera framing need to be reviewed together. The Whispering Woods does show more canopy clustering, but the other districts do not yet have similarly strong foreground/midground/background framing.

The one captured home room has a straight-on rectangular wall/floor panel with horizontal floor boards and frontal furniture arrangement. It is readable as a room illustration, but it does not prove the 2.5D room-space target in the visual bible. Room perspective, side-wall depth, furniture occlusion and actor ground anchoring need to be designed as one consistent system before calling the interior family finished.

This visual critique is based on the current-head artifact `nexus-city-visual-preview-3136` (CI #52695675315), especially `review-contact-sheet.jpg`, `nexus-city-central-atrium.png`, `nexus-city-market-street.png`, `nexus-city-meadow-homes.png`, `nexus-city-riverside.png`, `nexus-city-observatory-hill.png`, `nexus-city-whispering-woods.png`, `nexus-city-home-interior.png` and `nexus-city-building-contact-sheet.png`. This finding does not claim the contact-sheet art itself is low quality; it says the in-world compositions and evidence are insufficient.

## 3. Research synthesis — principles to apply, not assets to copy

### Composition and navigation
The *Season: A Letter to the Future* level-design interview describes the use of strong focal points, leading lines, contrasting colours/movement and distinctive landmark silhouettes to guide players. It also recommends designing each space with an explicit intention: lead a player to a location, frame a landmark or tell a small environmental story. Apply that principle to every district approach rather than scattering identical props to fill empty space.  
Reference: https://www.play-season.com/post/level-design-interview-april-2022

For Nexus City this means:
- Give each district one dominant, recognisable hero silhouette and two or more supporting silhouette families.
- Make every major path lead somewhere legible: a building entrance, bridge, plaza, garden, overlook, grove clearing or waterfront.
- Make the river, banks, bridges and road joins read as continuous geometry, not isolated decorative shapes.
- Use deliberate negative space around the player, entrances and social gathering points. Empty areas should frame a destination or create a calm gathering space, not look like unfinished grass.
- Use visual hierarchy: far skyline/canopy, playable middle plane, near foreground/occlusion. Avoid adding detail uniformly across the whole map.
- Judge at actual desktop and mobile camera scales. A full-town overview and a playable camera view solve different readability problems.

### Cozy-world identity
The *Washington Post* design overview of cozy life sims discusses consistent palette, relaxed player pacing and the value of spaces that feel like a believable, comfortable place. Translate this into ASTRIX's existing palette and world fiction; do not imitate another game's assets, layout, characters or UI.  
Reference: https://www.washingtonpost.com/video-games/2023/01/18/cozy-games-unpacking-stardew-valley-animal-crossing/

For this project:
- Keep one shared material/value hierarchy across the whole city: base, shade and highlight per material.
- Differentiate Meadow, Market, Atrium, Riverside, Observatory and Woods by silhouette/material/landmark, not colour alone.
- Create small lived-in moments with authored intent (a waterside seat, a market work area, a greenhouse bench, a star map in an observatory, a mushroom clearing) and retain walkable space around them.
- Avoid repetitive equal-sized prop clusters and visual noise. Use larger, calmer material masses with smaller detail accents.
- Warm interior light should have a visible source and believable floor/object response; ambient weather must not erase material identity.

### Phaser 4.3 technical implications
Official Phaser 4.3.0 documentation says `pixelArt` selects nearest-neighbour texture filtering and disables antialiasing while enabling round-pixel behaviour for texture-based objects. Its `roundPixels` description explicitly excludes Graphics objects, so Graphics-based ground/paths/shadows need their own pixel-snap validation. Camera rounding has caveats with zoom; test the actual responsive camera settings rather than turning rounding on blindly.  
References:
- https://phaser.io/oss/docs/api-documentation/constant/core
- https://phaser.io/oss/docs/phaser/concepts/cameras

Phaser's depth documentation states that changing depth queues a display-list sort, which is deferred until render time; if no depths change, that sort can be skipped. It also states that children inside a Container are drawn in container-list order and do not independently depth-sort. Use this to audit actor/building/foreground layering and avoid needless depth writes every frame. Do not replace stable anchors with screen-centre sorting.  
Reference: https://phaser.io/oss/docs/phaser/concepts/gameobjects/components


### Environmental art as a gameplay language
A GDC level-design roundtable recommends treating environmental art and level design as one language: geometry, lighting, contrast and landmarks should help players understand what an object is and where to go. It also recommends framing a major landmark with secondary forms and using controlled movement to lead the eye. Apply this to entrances, bridges, social hubs, shops and district transitions; decoration density must reinforce the route, not obscure it.
Reference: https://www.gamedeveloper.com/design/gdc-2018-level-design-workshop-an-expert-roundtable-q-a

### District planning, route hierarchy and landmarks
A recent isometric-city-art design article argues that routes, plazas, rivers and zoning are part of visual composition: main routes need a stronger hierarchy, neighborhood streets should feed into those routes, and plazas should make important destinations feel intentional. It also recommends differentiating zones through silhouette and density—not colour alone—and placing recognizable landmarks at composition anchors.
Reference: https://sunstrikestudios.com/en/blog/isometric-city-builder-art/

For this 120×120 city, the immediate application is:
- Define a readable civic spine from the Central Atrium to the districts; make each branch visibly terminate at a destination rather than disappearing into grass.
- Use different path widths/material treatment for main avenues, neighborhood lanes and garden paths, while retaining the current one-cell logical walkability contract.
- Build neighborhoods as coherent blocks around a small number of hero buildings; don't scatter unrelated houses at the edges of a camera view.
- Anchor each district with a landmark visible from its approach. Verify that camera framing includes the landmark and the entrance/route that leads to it.
- Let the central plaza, market forecourt, riverside bridge/landing, observatory terrace and woodland clearing each have a different spatial rhythm.
- Treat the river as a continuous town-shaping boundary: bridges, docks, walks and water-edge planting must align visually with existing walkable crossings.

### A living town needs readable resident activity
The official Gourdlets press kit describes residents entering buildings and doing everyday activities such as fishing, reading, camping and resting, alongside day/night and customizable weather. Those are useful product-level comparison points: residents should visibly belong to the spaces around them, not just be sprites scattered across grass. ASTRIX already has resident routines, social interactions and activity systems; the art pass must make those systems visible through workplace clusters, social seating, home approaches and habitat-specific wildlife. Do not copy Gourdlets characters, art, map or UI.
Reference: https://press.futurefriendsgames.com/gourdlets

### Modular architecture without visual repetition
A 2022 open-access study on modular game-environment architecture highlights consistent grid/measurements, planning modular kits early, and using asset variations plus level design to reduce art fatigue. For ASTRIX, use shared construction rules for wall/roof/foundation/door/window/trim interfaces, but keep each of the 20 buildings' silhouette and signature details individually authored. Modular standards should make pieces fit; they should not collapse the city into repeated buildings.
Reference: https://www.sciencedirect.com/science/article/pii/S1875952121000732

### Phaser 4.3 Graphics rendering — an important pixel-art check
The current `frontend/src/main.ts` game configuration explicitly sets `pixelArt: true`, `antialias: false` and `roundPixels: true`, but does not explicitly set `sdfShapes`. Phaser 4.3 changed WebGL rendering for several Graphics/Shape primitives to signed-distance fields: circles, ellipses, arcs, rounded rectangles, stroked rectangles, single lines and stroked paths can have smooth edges. The Core API documents `sdfShapes` (default true) and `pixelArt` separately; `roundPixels` applies to texture-backed Game Objects and is ignored by Graphics.
This is a **verification target, not an instruction to blindly turn SDF off**:
- Capture representative trees, oval shadows, lamps, rounded UI panels, path strokes and building outlines at desktop/mobile zoom.
- Compare the current configuration with an explicit `sdfShapes: false` experiment on a separate branch.
- Prefer 2px-rasterized Graphics helpers for pixel-art world surfaces; retain smooth SDF only where the art direction explicitly wants a smooth interface/shape.
- Check that Canvas and WebGL screenshots agree closely enough, and that pixel snapping does not cause shimmer at supported zoom levels.
References:
- https://www.phaser.io/oss/docs/api-documentation/constant/core
- https://www.phaser.io/oss/docs/phaser/concepts/gameobjects/graphics
- https://www.phaser.io/oss/docs/phaser/concepts/gameobjects/components

### Composition references to study, never copy
The public Gourdlets town and interior screenshots are useful for examining how a small number of distinct roof silhouettes, paths, platform edges, water crossings, gardens and separate functional room zones can make a compact town feel lived in. Walkscape's Granfiddich image is useful for studying a central civic landmark surrounded by varied shopfronts and planted edges. None of these images is approved source artwork; do not reproduce their layouts, sprites, characters, UI or distinctive designs.
- Gourdlets town: https://www.shacknews.com/article/139411/gourdlets-is-a-lovable-stress-relieving-city-builder
- Gourdlets interior editor: https://www.4gamer.net/games/828/G082866/20240816009/screenshot.html?num=006
- Granfiddich: https://wiki.walkscape.app/wiki/Granfiddich

### Character animation production
ACMI's sprite-production guide recommends building the idle pose first, then using that same base for movement/action poses; it suggests a four-frame walk-cycle starting point and keeping separate costumes/states organised in a sprite sheet. This is a useful minimum process reference, not a rule that overrides the repository's 26-frame contract.  
Reference: https://www.acmi.net.au/education/school-program-and-resources/videogame-sprites-creating-characters-and-objects/

For the current 26-frame NPC rigs:
- Verify each required semantic slot by frame content, not by whether the atlas cell is non-empty.
- Keep face/pose identity, body archetype, outfit and prop continuity across direction/action frames.
- Distinguish authored, approved reuse, generated fallback and missing frames in the build report.
- Never count copied neutral frames as authored walking, working, talking or emotion animation.
- Keep the shared (64,116) foot pivot and compare perceived body height at real gameplay zoom.

### Visual reference boards
The following public pages are useful for studying composition, readable density, town landmarks, canals/bridges, plant grouping and isometric room layout only. They are not sources for assets to copy:
- Gourdlets town-building screenshots: https://steamcommunity.com/app/2013730/
- Walkscape's Granfiddich town overview: https://wiki.walkscape.app/wiki/Granfiddich
- Walkscape's Salsfirth overview: https://wiki.walkscape.app/wiki/Salsfirth
- Isometric room composition example: https://artstyles.com/gallery/pixel-art

Record the design principle learned from each reference (silhouette rhythm, cluster scale, route continuity, focal hierarchy, or room zoning); never import its sprites, composition pixel-for-pixel or distinctive designs.

## 4. Prioritised implementation backlog

### P0 — identity and evidence correctness
1. **NPC source truth:** produce one audited row for each of the 80 stable NPC IDs with canonical name/role, chosen existing source file, source status, body archetype, runtime eligibility, owner approval, 26-frame authored coverage, pivot/scale check and unresolved notes. Keep the 16 unassigned inputs in a separate supplemental inventory.
2. **Resolve the three blocked identities:** search existing repository sources and compare contact sheets against the canonical roster. If there is no demonstrably correct existing source, keep the identity-safe native rendering and document the missing source; never force a bad mapping.
3. **Repair 20 incomplete animation rigs:** inspect source sheets individually, author only frames that can be derived from an approved source/rig without changing identity. Where an original frame truly does not exist, retain an explicit fallback status and report it as incomplete. Do not claim 80/80 animation completeness until frame evidence passes.
4. **20 exterior runtime captures:** for every stable building ID, capture its rendered in-world appearance at gameplay scale and a detail crop. Verify roof silhouette, front/side faces, door/window, ground-contact anchor, shadow, crop/alpha and nearby interaction/path clearance.
5. **20 interior runtime captures:** enter every building via its actual runtime interaction. Verify each room's purpose-specific layout, entrance/exit, walkable floor, furniture/interaction stations, foreground occlusion, lighting source and avatar scale. Replace flat/palette-only treatment where it does not meet the shared 2.5D room style.
6. **Five player-home pairs:** capture all five currently supported home styles as exterior + interior, and every implemented upgrade state; verify that style changes do not alter stable plot/home/save identity.

### P1 — city composition and terrain
7. **Six-district composition pass:** create annotated overview and playable-camera captures for Meadow Homes, Market Street, Central Atrium, Riverside, Observatory Hill and Whispering Woods. Fix confirmed empty/unbalanced areas using authored clusters and meaningful landmarks; do not fill space by random fixture spam.
8. **Central Atrium/Heartroot:** make the tree a strong but correctly scaled focal point, with a usable plaza, readable entrances and seating/meeting pockets. Keep its foot/root anchor, collision and interaction positions stable.
9. **Market Street:** vary roofline and storefront silhouettes, make stalls/awnings/shop entrances readable, give the street a clear pedestrian spine and small activity pockets, and prevent prop overlap with resident paths.
10. **Meadow Homes:** create a coherent neighbourhood rhythm of homes, porches, yards, gardens, fences and shortcuts. Avoid a uniform carpet of grass or repeated identical houses.
11. **Riverside:** continuous waterline, bank transitions, bridge joins, docks/landings, reeds and willow silhouettes. Verify every crossing is visually aligned with the existing walkable route.
12. **Observatory Hill:** a readable observatory hero silhouette, instrument silhouettes, stepped stone terraces and a restrained cool palette. Keep the district calm rather than uniformly glowing.
13. **Whispering Woods:** layered canopy edges, distinguishable tree species, visible clearings, mushrooms/logs/moss and wildlife pockets. Preserve sightlines to walkable paths and residents.
14. **Generic world heights:** define and test a bounded, deterministic presentation-height contract for each supported terrain/material transition. Include grass, sand, stone, water edges and exposed cliffs; keep authored logical tiles/save schema unchanged. Validate foundations and portals against their supporting ground.
15. **Depth/occlusion:** validate ground-contact sorting for players, residents, trees, bridges, buildings and foreground canopy. Ensure Container child order is handled explicitly; avoid depth changes that trigger full scene sorting every frame.

### P1 — environment life
16. **Seasons:** spring/summer/autumn/winter must affect environment dressing coherently without changing world state or NPC identity. Capture the same representative route/landmark in all four seasons.
17. **Weather:** separately test rain, fog, snow and wind. Record whether each effect is static art, palette response, shader/particle animation or gameplay interaction. Keep path visibility and touch controls clear on mobile.
18. **Events:** Bloomlight, Starfall, Harvest and Snowglow require distinct district decorations, lighting accents and any advertised activities. A static seasonal prop is not proof of an event loop.
19. **Wildlife:** each family needs a stable visual identity, habitat placement, scale/anchor and actual movement/idle states if described as animated. Preserve visual-only/collision separation.

### P2 — broader worlds and systems
20. **Six internal Nexus realms:** keep them clearly labelled as local/offline until their art, resident composition, environmental loop and return flow pass their own QA.
21. **Five franchise destinations:** keep Genshin, HSR, ZZZ, Wuthering Waves and Endfield gateways unavailable until each destination has its own approved full-size world/art/gameplay slice, not just a 64×48 prototype and shared isometric renderer.
22. **Global PlayScene projection:** validate every world family and player-created world independently; do not use one Nexus City mask or decoration palette in unrelated universes.
23. **Creator tools, gardening, living-world loops and multiplayer:** verify them against the current product roadmap and save/backend contracts. Artwork work must not silently change social/economy rewards, voice, authentication or world-save data.

## 5. Required evidence and release gates

A new CI artifact should contain a machine-readable manifest plus the following current-HEAD evidence:

| Evidence family | Required evidence |
|---|---|
| City overview | Full 120×120 overview; six district runtime views on desktop and mobile |
| Exteriors | 20 individually labelled runtime captures + detail crops + stable building IDs |
| Interiors | 20 individually labelled runtime captures + room ID, room kind and interaction/exit check |
| Player homes | Five exterior/interior pairs + every implemented upgrade state |
| NPCs | 80-ID source contact sheet, 80 compiled-rig contact sheet, per-ID 26-frame coverage report, blocked/unmapped lists |
| Terrain | Grass/sand/stone/water transitions, step/cliff/foundation/bridge test captures |
| Seasons/weather | Matched locations across four seasons and each implemented weather mode; static vs animated state labels |
| Events/wildlife | Per-event/per-species captures and actual animation-state evidence |
| Responsive | Same evidence at approved desktop and mobile layouts, no off-screen hero assets or clipped entrances |
| Integrity | Stable ID/map/save/navigation/collision regression suite and exact-head CI |

The build report must count authored frames separately from fallback frames. The artifact must identify the commit SHA that produced each screenshot and contact sheet.

### Acceptance rule
A requirement passes only when:
1. Its stable-ID/source manifest is correct;
2. Its runtime behaviour is exercised;
3. Its current-head visual evidence has been inspected at the target camera/device scale;
4. Its related unit/browser/production-build checks pass; and
5. Owner visual sign-off is explicitly recorded where the art is subjective.

A passing typecheck, renderer function, manifest count or contact sheet by itself is not visual approval. Do not merge PR #177, unlock the five destination gateways, or deploy a release based on partial evidence.

## 6. AI task ownership and coordination

Avoid parallel edits to the same files. Each agent must report an actual provider task/session ID before it is counted as dispatched.

| Role | Responsibility | Exclusive scope |
|---|---|---|
| Gemini / Nexus supervisor | Resolve the user's prior project requirements, sequence work, compare agent findings, review diffs/CI and produce the final synthesis. It must report actual provider/tool calls, not inferred participation. | Cross-repository coordination and independent integration review; no unreviewed merge/deploy |
| Manus | Art direction, source-image inspection, asset provenance, 80-NPC mapping matrix, contact sheets, exterior/interior/home/district visual critique, research and documentation fixes. | Existing images, source manifests, visual-review boards and art-direction docs; no renderer code |
| OpenHands Cloud | Confirmed code defects in projection/camera/depth sorting/interior rendering/texture pipeline and tests; add current-head desktop/mobile evidence automation. | Renderer/test code explicitly allowed by issue #191; no source image or manifest remapping |
| ChatGPT (this review) | Research, audit, write actionable acceptance criteria, inspect each returned artifact/diff, reconcile incompatible recommendations and verify exact-head PR/CI state. | Independent review and bounded repository changes; no production merge/deploy |

### Dispatch truth
- GitHub issues #188 (Manus) and #191 (OpenHands) currently exist, but owner-authored `@manus`/`@openhands` comments alone do not prove dispatch.
- The production Nexus AI Gateway currently has Gemini, Manus and OpenHands API configuration, but a successful complete multi-agent durable task must be proven by provider task IDs, provider completion reports and a persisted parent result.
- A prior parent task invoked Manus and OpenHands and received their reports, but Gemini's final synthesis failed with transient 503; this does not constitute a successful complete workflow.
- Railway's optional cloud-agent environment currently exposes Claude Sonnet 5.6 only. Its latest task record reports `402 Payment Required: Agent usage limit reached`; the autonomous development automation is disabled. Do not start another Railway cloud agent, enable the automation or raise limits without explicit budget approval.
- Never say Gemini, Manus, OpenHands, Qwen, Gemma, Devin, WorkBuddy or another AI participated unless its task/session ID and actual result are observable. Do not count a GitHub mention, OAuth sign-in, configured key or planned role as an invocation.

## 7. Research references

1. Season level-design interview — focal points, leading lines, contrasting colour/movement, distinctive silhouettes and intentional environmental composition: https://www.play-season.com/post/level-design-interview-april-2022
2. Phaser 4.3.0 Core API — pixelArt, nearest-neighbour filtering, antialiasing and roundPixels semantics: https://phaser.io/oss/docs/api-documentation/constant/core
3. Phaser cameras — camera rounding and zoom behaviour: https://phaser.io/oss/docs/phaser/concepts/cameras
4. Phaser Game Object Components — depth sort queue, Container child order and Layer behaviour: https://phaser.io/oss/docs/phaser/concepts/gameobjects/components
5. ACMI sprite-production guide — establishing idle, consistent movement poses and organised sprite-sheet states: https://www.acmi.net.au/education/school-program-and-resources/videogame-sprites-creating-characters-and-objects/
6. Washington Post cozy game design overview — palette consistency, low-stakes pacing and inviting everyday spaces: https://www.washingtonpost.com/video-games/2023/01/18/cozy-games-unpacking-stardew-valley-animal-crossing/
7. Public visual composition references (study only; do not reuse assets): https://steamcommunity.com/app/2013730/ ; https://wiki.walkscape.app/wiki/Granfiddich ; https://wiki.walkscape.app/wiki/Salsfirth ; https://artstyles.com/gallery/pixel-art

**Current decision:** continue development on feature branches and PRs. PR #177 remains Draft and visual sign-off remains open.

## Exact-head progress update — 30 December 2026, 20:xx ICT

- PR #177 head `fc7e5421c441955bc23c3a307602a073d5c05ec5` adds a query-gated comparison path for the existing 2px code-blueprint architecture and a six-district desktop screenshot test. The normal raster renderer remains the default.
- The same head adds a flexible mobile Preview workspace grid row and asserts that the mobile playfield uses at least 65% of the viewport height while preserving backing/display aspect ratio.
- The prior head `e005a095a84d2241f741435503f2d92c110aec40` passed its four CI groups. Current head CI run #52764744627 has completed Neon Function, Cloudflare Durable Objects and Voice jobs successfully; the frontend job is still in Playwright desktop/mobile smoke at the last check. Do not call current-head CI green until the run is completed and all jobs pass.
- Earlier screenshots from the prior head were visually reviewed. Meadow/Market/Woods remained too sparse; Riverside's shoreline/path read better; Central Atrium's camera target did not center Heartroot; Observatory's selected preview target did not make its architecture readable. Mobile playfield height was materially under-filled. Current head screenshots are required to judge the new fixes.
- The existing Magnific building raster source crops and authored 2px blueprints are being compared, not silently remapped. No art winner has been selected.
- No third-party AI agent is counted as newly dispatched in this update. GitHub issues #188/#191 and configured provider keys do not prove Manus/OpenHands execution; Railway cloud-agent quota previously returned 402. Provider participation requires a fresh task/session ID and returned deliverable.
