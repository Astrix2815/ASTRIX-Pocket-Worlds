# ASTRIX Pocket Worlds / Nexus City — system-wide audit and upgrade roadmap

**Audit date:** 29 December 2026  
**Repository:** Astrix2815/ASTRIX-Pocket-Worlds  
**Baseline:** integrated Draft PR #156, exact head 085ca754cd656cc82a87c15d538b5b4d88ccc64b  
**Purpose:** the single current development reference for the product direction, verified implementation, gaps, research-derived design rules and safe upgrade order.

This document supersedes the older point-in-time summary where it conflicts with current source. It does not change the intended product vision or authorize a Production deployment.

## 1. Executive result

ASTRIX Pocket Worlds is intended to be a warm, lived-in social sandbox across connected universes. Players should have a home, familiar residents, meaningful everyday activities, personal memories, places to explore and a comfortable reason to return. It is not a combat lobby with a town skin.

The current feature branch has a substantial playable foundation: a 120 × 120 Nexus City, six districts, 80 stable residents, a 2.5D renderer, 20 building identities and interiors, seasonal/time systems, World Life and Daily Board progress, Worldseed Garden, a local editor, Player Save v8, six local realms, multiplayer presence/co-op check-ins, a Curio Museum bridge and an Astral Arcade adapter.

It is **not complete**. Two separate judgements must remain separate:

- **Automated code validation:** PR #156 exact-head CI run 52557425723 passed all four job groups: TypeScript/tests/build, Neon Function API, Cloudflare Durable Objects and Voice.
- **Experience approval:** the six-district gameplay captures are not visually approved. Large open grass areas, disconnected fixture clusters, weak storefront/civic composition and oversized local tree silhouettes remain visible at the actual gameplay frame.

No feature in this audit is called Production-ready unless a real deployed version and authenticated live behavior have been independently verified.

## 2. Source-of-truth rules

Use this document together with the current source branch, not an older README or an isolated contact sheet.

1. Preserve the 120 × 120 city, world schema v1, 32 px movement/collision grid, 64 × 32 display projection, stable map IDs, 80 resident IDs/anchors, nine gateway IDs and four estate-plot IDs unless a separately reviewed migration is approved.
2. Keep saved world coordinates and navigation independent of isometric display coordinates. The 64 × 32 diamond is a renderer projection; it is not a new save grid.
3. Preserve existing player progress. Every save change must have lossless migrations, validation, bounded payloads and rollback/recovery tests.
4. Distinguish data/logic in a feature branch from a merged default branch, a deployed service and a verified live account journey.
5. Use the existing repository artwork as the first source. Audit its identity, crop, palette, transparency, scale and runtime frame before considering new assets. Do not blindly split a contact sheet or auto-assign unresolved NPC identities.
6. Keep the production language set fixed at EN, VI, JA, ZH-CN, HI and KO. All visible UI, buttons, errors, schedules, activity prompts and dialogue need parity.
7. Reuse ASTRIX Museum ownership and the existing Python Arcade engine. Never duplicate those product systems or let the browser invent ownership, score, AP or rewards.
8. Keep feature work reviewable. The repository's AGENTS.md requires focused changes, branch/PR work, exact-head tests and no direct commits to main. Large scope is coordinated through one audit and dependency order, not one unsafe code mega-merge.

## 3. Repository and PR baseline

| Item | Verified state on 29 Dec 2026 |
|---|---|
| Default branch main | Head f36f1c275498e4f5b7061ffc858de272d13f791d; its README is an older product snapshot |
| PR #145 | Open, Draft; living-world systems + Museum/Arcade links. This is the upstream world-life branch under the save work. |
| PR #150 | Open, Draft; Player Save v8 for world-life systems; base is PR #145's branch. |
| PR #155 | Open, Draft; Character Studio concepts/live preview on Save v8; base is PR #150's branch. |
| PR #156 | Open, Draft; six internal realms; base is PR #155's branch; head 085ca754cd656cc82a87c15d538b5b4d88ccc64b |
| PR #156 CI | Run 52557425723; four of four jobs passed on the exact head |
| PR #144 | Open, Draft; head 405202c49fb3b5b0bdaee3e4d09b5bef2b85f4c0; separate artwork overhaul |
| PR #144 integration risk | Its branch history diverges from the PR #156 stack. PR #156 already contains the same 19 public artwork/manifest paths, so do not merge #144 wholesale. Review and transfer only a clearly needed, non-duplicated change. |
| PR #157 | Merged into the PR #156 feature branch. This did not merge the Pocket Worlds chain into main or deploy it. |
| ASTRIX Bot PR #482 | Open, Draft; required Bot-side Museum snapshot and Arcade web routes are not released. |
| Pocket Worlds PR #151 | Separate Draft for local Ollama Qwen/Gemma development-agent fallback; it is not the same as the in-game browser AI. |
| Issue #109 | Open backlog item for one canonical relationship model across Friend Adventure and NPC Chat. |

PR #156 does not modify Production secrets, Production data, deployed migrations or live services. Its successful CI proves the tested branch build and mocks, not external integration readiness.

## 4. Product and world invariants

### Nexus City

- World: 120 × 120 tiles, schema v1.
- Logic cell: 32 × 32 px.
- Display: 64 × 32 px isometric diamond, 2 px pixel step, fixed 32-colour ASTRIX palette.
- Actual camera contract: desktop 1.2×; mobile 0.7× below 560 CSS px.
- Spawn: (65,65).
- Districts: Central Atrium, Market Street, Meadow Homes, Riverside District, Observatory Hill and Whispering Woods.
- Residents: 80 stable IDs, homes/work/social/outdoor anchors, schedules and district assignments.
- Gateways: five universe gates plus Storybook, Community, Voice and Creator Gallery.
- Buildings: 20 stable building identities/footprints, 20 distinct interior layouts.
- Estate: four stable player plot IDs.

The map should feel connected and larger than the current camera view without growing its save footprint or moving stable gameplay anchors.

### NPC roster and identity art

The roster has 80 residents with role/personality, district placement, routines, relationship state and individual names. Current PR #156 source-art status is:

- Thirty-five exact/review-cleared 128 × 128 source rigs are enabled at 0.5517×, aligned to a 64 px display-height contract and the shared foot pivot (64,116).
- Forty-five identities stay on native fallback art: 13 hand-authored identity redraws and 32 deterministic roster-derived styles.
- Five identities (Bram, Puddle, Wisp, Berry and Sprout) have unresolved quality flags; forty source mappings remain provisional and are not auto-assigned.
- The generated build report records incomplete authored emotion/action frames for the twenty Magnific-production character sheets. Same-identity fallback frames prevent broken rendering; they are not a finished animation set.

Do not inflate sprites to hide differences in source quality. Normalize pixel density, ground shadow, body silhouette, foot pivot, outline weight, palette and action-frame coverage, while preserving the unique character design. Every mapping change needs a before/after 80-person contact sheet plus real gameplay inspection.

### Building, tree and prop asset pipeline

The runtime is hybrid, not simply “all code-drawn” and not “all atlas sprites”:

- Twenty selected Magnific building cells are cropped and pixel-quantized into live textures. Stable building blueprints remain the safe fallback if a crop is absent or invalid.
- Seven reviewed tree source cells are assigned deterministically across twenty-four stable tree fixture IDs. Normal tree display scale is 1.38×; the Woods variant is 1.52×.
- Fifteen reviewed nature/prop source cells cover selected existing fixture positions; two reviewed path cells cover the complete bridge and waterfall fixtures.
- The nine gateways use the hand-authored pixel gate renderer.
- Terrain and district motifs use the 2.5D tile renderer. Other props/fixtures use the shared pixel painters or selected reviewed raster textures.
- The 20 interiors are distinct room renderers; decorative furniture is not automatically an interactive gameplay station.

Only crop source cells after reviewing the source atlas at native size, identifying the ground edge, removing the source background, preserving silhouette and quantizing to the shared pixel grid. Keep source manifests, crop code, IDs and visual reports synchronized. An atlas contact sheet does not prove the in-game result.

## 5. Current implementation matrix

The following status labels are intentional: **implemented in branch**, **partial**, **not yet implemented**, **visual approval blocked**, or **Production not verified**.

| System | Current verified state | Remaining gap |
|---|---|---|
| Nexus City map | 120 × 120, six districts, 80 resident anchors, nine gates, four plots | Districts still read too empty in gameplay captures; rebuild visual composition without breaking IDs |
| 2.5D renderer | 64 × 32 projection, ground-depth sort, elevation, shadows and separate foreground tree graphics | Verify all tall buildings/trees/bridges/actors together; review clipping, occlusion and full sprite bounds |
| Buildings/interiors | 20 building identities and 20 interior layouts; selected raster source art plus blueprint fallback | Verify each building from actual camera angle, correct footprint, door/step connection, scale and occlusion |
| NPC lifecycle | 80 residents with routines, daily schedule, emotions, homes/work/social anchors and attendance overlays | Consistent authored art/action quality and richer natural reactions; not every furniture object is interactive |
| World Clock | UTC+7 town date, shared simulated instant and realm profile projections | Exercise DST-independent deterministic date logic, background pause/resume and save/load edge cases |
| Seasons/weather | Four seasons, five weather types and matching ground/lighting/ambience systems | Ensure district palette cohesion and weather-specific NPC reactions in real gameplay |
| Festivals/Heartroot | Four annual festivals, schedule overlays and seasonal Heartroot activities | Event art density, landmark composition and actual event task completion need visual/gameplay review |
| Social progression | Gifts, replies, hangouts, Friend Adventure and NPC Chat history exist; daily stamps are bounded | Two bond fields remain separate legacy values and are monotonically reconciled. Issue #109 remains open for one canonical per-NPC relationship entity and lossless migration |
| Daily Board/World Life | 40 optional activities, four concrete gameplay progress goals and separate bounded ledgers | Progress currently grants no AP, coins or items. Do not turn claims on until the server can verify the action |
| Farm / Worldseed Garden | Farm v1 server-side crop transaction path; six-plot Worldseed Garden saved in v8 | These are separate systems/contracts. Define any future bridge deliberately; do not double-grant seeds, crops or inventory |
| Economy/inventory | Existing inventory/estate transactions and Farm CAS checks remain protected from generic client save writes | Harvest/reward parity across offline/online requires explicit authority rules and tests |
| Player Character Studio | Up to three saved character concepts and active character selection in the current feature stack | Puppet/rig editor and complete animated-sprite export remain unfinished |
| Creator Studio/Gallery | Private notes, storyboard metadata and lookbook metadata in v8 | No binary image capture/upload, rendered clips or public social publishing yet |
| Player Save v8 | Bounded and validated worldSystems section (384 KiB cap inside 512 KiB document); migrations and legacy recovery | Explicit upload/download only; real signed-in multi-device round-trip and conflict recovery remain release gates |
| Six internal realms | Six local/offline 48 × 36 maps with stable document IDs, independent positions and return portals | No public online instances, complete realm quest chains, distinct realm reward economy or co-op in every realm |
| Multiplayer Lobby | Authenticated room isolation and up to 32 presence members | Presence is not shared-world editing or synchronized player inventory |
| Co-op activities | Up to eight authenticated participants, six activity types and three synchronized typed check-ins | A nearby check-in proves co-presence, not completion of the real gameplay action; it grants no reward |
| Voice | WebRTC peer-to-peer signalling, up to eight participants, mute/member controls | TURN secrets and real cross-NAT relay verification remain outstanding; NPC voice synthesis is not implemented |
| ASTRIX Museum | Curio-only owner layout and signed ownership snapshot; public visitor links are read-only, hashed, expiring and revocable | Bot PR #482, matching server-only secrets, reviewed migrations 0008/0009 and real account testing are still required |
| Astral Arcade | Embedded Pocket Worlds launcher forwards validated requests to the canonical Python Bot engine | Bot PR #482 and real authenticated sessions are pending; never add a parallel browser scoring/reward engine |
| In-game AI | Optional browser WebGPU Qwen2.5-0.5B MLC runtime with deterministic offline fallback | Hardware compatibility, latency, privacy and actual NPC dialogue quality need device testing; no TTS/voice broadcast |
| Developer AI | Qwen/Gemma local gateway code and task protocol exist in the separate Draft chain | No live local relay/model participation is claimed unless telemetry proves it actually ran |
| Localization | EN, VI, JA, ZH-CN, HI and KO exist in the current production scope | Audit every visible string, error, modal, banner, generated prompt and accessibility label for locale parity |

### Save and authority boundaries

Player Save v8 includes player-owned world-system state such as activity ledgers, garden state, Creator Studio metadata and Museum layouts. The v8 worldSystems payload is bounded and strictly validated. Farm v1 remains a distinct contract. Generic client Player Save uploads must not be able to mutate server-managed coins, inventory, estate, Farm or WorldClock fields.

The Garden harvest journal does not automatically mint Pocket Inventory items or coins. Daily Board and World Life progress does not mint AP or rewards. The co-op check-in system does not establish that the activity was completed. These are deliberate safety boundaries until a server-authoritative action/reward contract exists.

## 6. Visual audit of the latest CI evidence

The PR #156 run produced six separate desktop district screenshots at 1440 × 960, six responsive mobile captures, map/minimap previews, a building contact sheet, NPC source/compiled sheets, interior previews and system UI captures. The following is a review of the actual gameplay screenshots, not the atlas thumbnails:

- **Central Atrium:** the portal structures read more strongly than the city square; open grass and isolated props dominate the frame. The Heartroot fixture is at (40,80), while the normal Central Atrium preview is centered at (61,50); the dedicated Heartroot screenshot moves to (41,81). Thus the tree and portal plaza are currently separate gameplay camera views, not one coherent civic heart. This is a confirmed layout/composition gap, not a missing texture.
- **Market Street:** the four main building anchors are at (42,4), (74,4), (42,27) and (74,27), with the preview camera centered at (65,20). The screenshot still reads as a broad grass field with isolated NPCs and an over-dominant large structure/fixture rather than a continuous shopping street. The four market-stall fixtures at (48,8), (72,8), (48,34) and (72,34) also fail to read as one connected storefront corridor from the tested frame. Storefront scale, placement, awnings, stalls, path topology and camera framing must be redesigned together.
- **Meadow Homes:** the screenshot reads more like an open field than a lived-in residential lane with houses, fences, greenhouse, gardens and player lots.
- **Riverside:** water is visible, but the shore, bridge approaches and waterside destinations need a more coherent promenade and stronger contact transitions.
- **Observatory Hill:** the raised area and major telescope/observatory silhouette do not yet command the frame as a distinct high place.
- **Whispering Woods:** the trees exist, but the edge/understory/curving trail arrangement does not yet enclose the clearing as a woodland district.
- **Across the city:** repeated broad grass fields, low-frequency ground motifs and isolated props leave large visual gaps. A few large tree silhouettes dominate local viewports; compare their full visual bounds with the camera and resident scale before adjusting scale.

This is not a request to fill every tile. The goal is meaningful rhythm: dense civic/market nodes, comfortable residential yards, breathing space at riverside/observatory viewpoints and a more enclosed wooded edge. Roads, bridges, gates and buildings should lead the eye to the next district.

## 7. Research findings and how they apply

The external research below is used as design guidance, not as a license to copy another game's artwork or assets.

### Stardew Valley: intimate community and non-grindy incentives

In an Apple developer interview, Eric Barone described the desired fantasy as a small town where neighbors know one another and players have a place and purpose. He also described evaluating systems by whether they create a fun incentive or an aggravating/perverse incentive.

**Apply to Nexus:** prioritize resident recognition, recurring small rituals, memorable personal details and optional daily variety. Do not make a player repeat chores just to keep up a streak. No basic greeting, casual conversation or movement should be blocked behind friendship points. Daily rewards, when eventually introduced, must remain optional, bounded and server-verifiable.

Source: https://apps.apple.com/us/story/id1440669118

### Eastward: handcrafted density, layered structures and camera-aware navigation

Pixpil described Eastward as a 3D environment viewed through a 2D perspective, using lighting and shader systems for weather/time/fog. The creators separate building roofs and walls into layers, handcraft environmental detail, and warn that the fixed camera must not unintentionally obscure characters or conflict with navigation. They also point to verticality as one tool for creating a denser scene while managing foreground occlusion. Their earlier interview emphasizes strong colours, distinctive buildings/objects and unique characters that make exploration memorable.

**Apply to Nexus:** separate structure base/wall/roof/front trim where characters need to pass behind or under a building; keep the foot-ground anchor as the depth-order reference; use upper tree canopies and roof eaves as explicit foreground layers; design each district's silhouette and path shape before sprinkling decorative pixels. Add verticality sparingly and only with tested walkable stairs/ramps and occlusion masks.

Sources:
- https://www.gamedeveloper.com/art/eastward-s-creators-share-insights-on-making-pixel-art-adventures
- https://www.gamedeveloper.com/business/road-to-the-igf-pixpil-s-i-eastward-i-

### Phaser 4: depth sorting and Container boundaries

The current Phaser Game Objects guide states that greater depth renders in front, display-list ordering breaks ties, and sorting occurs before rendering. Crucially, children within a Container are drawn in the Container's child-list order rather than being independently depth-sorted; Layers do depth-sort their children.

**Apply to Nexus:** keep actors and tall scenery that must interleave on a common sortable display layer, or explicitly split and sort their foreground/background pieces. Do not put trees, NPCs, bridges and rooftops into one Container and assume each child's setDepth will solve occlusion. Retain the existing ground-contact depth formula and add regression screenshots before changing it.

Source: https://www.phaser.io/oss/docs/phaser/concepts/gameobjects#depth-and-render-order

## 8. Target world composition

All six districts should be different expressions of one connected town, with consistent pixel grammar, camera, lighting and navigation.

### Central Atrium

- Preserve spawn (65,65) and all nine gateway IDs.
- Rebuild a readable central arrival square with a visible fountain/Heartroot relationship, paving hierarchy, benches, lanterns, signs and legible routes to each district.
- Gateways need clear open/locked/coming-soon visual states. Avoid a field of unrelated upright gates without a coherent plaza.
- Ensure arrival UI and side controls do not obscure the landmark or occupy the whole mobile viewport.

### Market Street

- Build a connected pedestrian corridor: coherent storefront fronts, layered awnings, signs, display tables, carts, crates and a guild/workshop cluster.
- Give the main path clear endpoints and smaller side links; keep the busiest shop frontage off NPC collision anchors and door approaches.
- Use warm lamps and interior window glow to distinguish business hours.

### Meadow Homes

- Read as a residential lane with small house clusters, fences, gardens, greenhouse, community planter, visible four-lot boundaries and small rest areas.
- Keep garden density varied; do not use identical tree/fence spacing or repeated flower confetti.
- Make every plot and house entrance visibly reachable.

### Riverside District

- Treat riverbank, bridge, landing, promenade, inn and reed/water edge as one connected topological route.
- Give bridges visible approaches/railings and correct front/back occlusion; never hide the crossing or place collisionless artwork over walkable terrain.
- Use water reflections, small wildlife and shore vegetation as controlled layers.

### Observatory Hill

- Make the compact two-tier rise, stairs, railings and telescope/clock/archive silhouettes readable at the actual camera zoom.
- Keep the sky-facing observation space open; do not bury its landmark under large trees or HUD panels.
- Validate elevation on both movement and renderer projections.

### Whispering Woods

- Create a stronger forest-edge gradient, curved trails, layered canopies, cabins, mushroom/fern understory, a few clearings and a deliberate secret-space composition.
- Vary tree scale through species and camera-aware bounds, not indiscriminate global resizing.
- Keep the route to/from the rest of town readable.

## 9. Technical upgrade workstreams

### P0 — correctness and documentation drift

- Keep the canonical README and this audit synchronized with the feature chain, not old main snapshots.
- Keep map-layout metrics aligned with runtime: 24 tree IDs, seven reviewed tree cells, correct 35/45 NPC split, correct rig scale and live selected-atlas behavior.
- Keep the responsive camera metadata and actual camera helper values identical. The current small alignment fix changes the metadata to desktop 1.2× / mobile 0.7× and adds a test for parity.
- Add a branch-level “source vs Production” table to every release report.

### P1 — map composition and visual pipeline

- Create one district composition plan with camera-framed landmarks, building frontage, path topology, resident station coverage and no-go collision cells.
- Improve Central Atrium and Market Street first because both define the city's arrival and commerce loop. Then copy the tested design language—not copied tile layouts—through Meadow Homes, Riverside, Observatory Hill and Whispering Woods.
- Keep world grid and saved anchors stable. When moving only visual fixtures, preserve IDs and confirm resident routes, building doors, plots, gate paths and minimap alignment.
- Add a renderer audit for every tall object: source dimensions, ground pivot, shadow, full bounds, base layer, canopy/roof front layer, depth formula, camera culling bounds and mobile screenshot.
- Add view-level checks for all six districts and at least one representative tall building, tree, bridge, resident pass-behind moment and seasonal state.
- Quantize each selected source cell to the two-pixel pixel grid and common palette. Reject paper/checkerboard halos, off-grid micro-noise, wrong-side light, detached shadows, clipped roof peaks and source cells with mixed perspectives.
- Keep the 20 building source mappings and 7 tree source cells tied to stable fixture IDs. Do not randomly rotate silhouettes into a characteristically different district or reuse a unique landmark identity as an ordinary prop.

### P1 — 80 resident quality and life

- Maintain one manifest for stable NPC ID, name, district, role, source identity sheet, selected rig, body archetype, foot pivot, scale, palette, outfit silhouette, accessory and action coverage.
- Resolve the five owner-review flags and forty provisional mappings individually. Never assign one resident's face/outfit to another to fill coverage.
- Unify line weight, pixel density, palette, shadow footprint and movement cadence between reviewed source rigs and native fallback styles.
- Prioritize readable front/side/back/walk/idle/wave/sit/work/interact poses and expressions. The 26-frame rig schema alone does not prove every authored frame exists.
- Keep schedules deterministic against the shared WorldClock; add weather reactions and event attendance only when routes, collision, indoor state and save behavior are tested.
- Verify actual NPC-NPC and NPC-player interactions with distinct persona/memory, not just more floating labels.

### P1 — responsive UI and localization

- Maintain separate desktop and mobile hierarchy. Mobile should not be a compressed desktop HUD with every panel stacked over the map.
- On mobile, show only high-value contextual controls; use compact tabs/drawers and safe-area spacing, keep the player visible and preserve access to map/inventory/interactions.
- Audit every locale for key parity, pluralization, time/date, names, errors, modal labels, keyboard/screen-reader labels and small-screen clipping.
- Keep the map as the main visual surface. Do not cover the city with oversized persistent panels.

### P2 — coherent social progression

- Close issue #109 only after a lossless canonical per-NPC relationship model is designed.
- Reconcile Friend Adventure friendship and NPC Chat rapport without lowering the higher existing bond or losing gifts, quests, shared moments, dialogue history and daily stamps.
- Keep basic social interactions available at all friendship levels. Add optional milestones, personal memories and repeatable small tasks without grinding pressure.
- Use UTC+7 WorldClock date, never the PC wall clock, for daily cadence.
- Optional player-initiated affection/dating can be designed later as non-explicit and non-forced; do not make romance a prerequisite for ordinary town life.
- Do not enable AP/coin/item claims until the server verifies the action and enforces idempotency.

### P2 — garden, economy and world progression

- Preserve Farm v1's existing save/transaction contract and Worldseed Garden's six-plot system.
- Define whether their seeds, harvest journal and Pocket Inventory connect. Until an explicit canonical transaction is implemented, keep them separate and do not mint duplicate resources.
- Specify one economy ledger for coins/materials, server-authoritative price/quantity checks and anti-duplicate rules.
- Keep local/offline gameplay useful without pretending offline claims have already synchronized or become account-wide rewards.
- Make daily missions and festivals produce memories, unlocks or rewards only through verified transactions.

### P2 — Museum, Arcade and online play

- Museum remains Curio-only; verify current Bot ownership before rendering the owner's current collection, and keep public visitor snapshots restricted to selected Curios/positions.
- Keep public links short-lived, revocable, token-hash-at-rest, no-store and no account identity exposure.
- Arcade remains a server-side adapter to the single canonical Python engine. No client score, answer, checkpoint or AP is trusted.
- Release Bot PR #482 and Pocket Worlds chain together only after exact-head CI, migrations, secret configuration and authenticated end-to-end checks are approved.
- Define the distinction between Lobby presence, party/co-op activity, shared inventory and genuinely collaborative world editing. Current co-op check-ins do not equal shared-world editing.
- Test TURN relay from separate networks and devices; visible Lobby presence does not prove WebRTC media connectivity.

### P2 — six internal realms and story continuity

- Keep six destination world IDs, independent saved positions and safe return portals stable.
- Each realm needs an identifiable biome, landmark, local residents/activities, environmental palette, map layout and language coverage before it is visually approved.
- Add quest chains or rewards only with a coherent shared-world progression and save authority. Current six realms are local/offline exploration spaces, not fully featured online worlds.
- Connect Storybook, festivals, Curio exhibition and Arcade in ways that create memories, not a wall of unrelated menus.

### P3 — Creator and AI

- Character Studio's image library and Player Character Studio are distinct flows; preserve originals and avoid claiming a finished Puppet Editor/rig exporter.
- Creator Studio notes/storyboards/lookbooks are private metadata until actual image capture, asset storage, rendering and sharing have been implemented.
- In-game browser Qwen is distinct from developer Ollama Qwen/Gemma. Report model use only from measured task telemetry.
- Prefer local free-first Qwen implementation and independent Gemma QA when the user's local models and relay are actually running. No paid provider or background AI process without explicit approval.
- NPC speech/TTS and injecting generated NPC audio into multiplayer voice remain unimplemented.

## 10. Release acceptance checklist

### World and art
- [ ] All six districts have distinct visual identity at actual gameplay zoom and still read as one connected town.
- [ ] Each district screenshot shows intentional composition: a landmark, readable path network, distinct architecture/vegetation and a clear player route.
- [ ] All 20 building IDs render from reviewed source crop or blueprint fallback with correct foot anchors/door routes.
- [ ] All 24 tree IDs use reviewed source assignments with full visual bounds, shadows and camera culling validated.
- [ ] The 80-resident sheet confirms stable identity, consistent scale/foot pivots, and a documented fallback for every incomplete frame.
- [ ] Player/NPCs pass behind and in front of roofs, tree canopies, bridge railings and tall props without incorrect occlusion.
- [ ] Desktop and mobile screenshots are reviewed for all six districts, at least two phone widths, all four seasons and representative weather.
- [ ] No path, gate, spawn, resident station, building door or estate plot is blocked.

### Gameplay and data
- [ ] Player Save v2-v8 migration tests preserve all known player progress; v8 upload validation rejects forged server-managed fields.
- [ ] Explicit cloud upload/download, conflict handling and rollback are tested with two signed-in accounts/devices.
- [ ] UTC+7 daily resets, offline pause/resume and realm clock projection tests remain deterministic.
- [ ] Friend Adventure/NPC Chat relationship migration is lossless and idempotent.
- [ ] Daily Board/World Life and co-op actions do not issue rewards until the server verifies action completion.
- [ ] Farm v1 and Worldseed Garden cannot double-spend or double-mint resources.
- [ ] Six realms load, save separate positions, expose reachable return portals and preserve Nexus City state.

### Integrations and operations
- [ ] Museum owner snapshot uses fresh Bot-signed ownership; visitor links are read-only, scoped, expiring and revocable.
- [ ] Arcade sessions are created/resumed by the Bot engine; client cannot set score, answers, rewards or identity.
- [ ] Lobby reconnect, block/report behavior, eight-person co-op state and 32-person room capacity are load-tested.
- [ ] Voice is tested across NATs with real TURN relays and all eight participant slots.
- [ ] EN/VI/JA/ZH-CN/HI/KO have full UI/dialogue/error parity.
- [ ] Backup/restore drill, migrations/rollback, monitoring and deployment-environment protections are reviewed.
- [ ] Exact-head CI passes; real browser/device checks pass; visual approval is recorded by the owner before merge/deploy.

## 11. Safe implementation order

1. **Documentation/runtime truth** — this audit, README, map-layout metrics and the responsive camera metadata parity test.
2. **Visual slice A** — Central Atrium and Market Street composition, including paths, buildings, source cells, camera bounds and mobile HUD; retain all persistent IDs/coordinates.
3. **Visual slice B** — Meadow Homes, Riverside, Observatory Hill and Whispering Woods using the proven visual system; then all interiors and weather/seasons.
4. **Resident art and life** — complete the 80-person identity/action audit, then improve schedules, reactions and relationships without a speculative save migration.
5. **Data authority** — canonical social state, garden/economy rules, daily claims and world activity authority, each with lossless save and backend tests.
6. **Ecosystem links** — Bot #482 + Museum/Arcade authenticated E2E, then co-op and voice production verification.
7. **Real-device release** — desktop/mobile/language/accessibility, two-account saves, backup/restore, deployment and owner visual approval.

This order is deliberate. Do not combine renderer rewrites, social save migrations, Bot API releases and production secrets into one unreviewable PR. “All at once” means auditing the whole world and coordinating the full dependency graph now—not bypassing the repository's review and data-safety rules.

## 12. Sources used in the research

- Apple, “Betting the Farm” — Eric Barone on small-town belonging and meaningful incentives: https://apps.apple.com/us/story/id1440669118
- Game Developer, “Eastward's creators share insights on making pixel art adventures” — 2D perspective over 3D, weather/time lighting, layered roofs/walls, camera occlusion and navigation: https://www.gamedeveloper.com/art/eastward-s-creators-share-insights-on-making-pixel-art-adventures
- Game Developer, “Road to the IGF: Pixpil's Eastward” — distinctive buildings, environments and memorable character identities: https://www.gamedeveloper.com/business/road-to-the-igf-pixpil-s-i-eastward-i-
- Phaser 4 Game Objects guide — display-list depth, Layer and Container ordering: https://www.phaser.io/oss/docs/phaser/concepts/gameobjects#depth-and-render-order
- Repository evidence — PR #156 exact-head CI artifacts, six-district screenshots, NPC build report, source manifests, Player Save v8/world-life/integration docs and current renderer/camera source, all checked against the 29 Dec 2026 feature-chain head.


## 13. Full world catalogue — exact roster and feature inventory

This appendix preserves the detailed design inventory from the uploaded 1,727-line specification and cross-checks exact names/IDs against the PR #156 source snapshot. It is a catalogue, not a claim that every listed art frame, reward, gateway destination or Production integration is complete.

### 13.1 The 80 Nexus City residents

The source roster has 80 stable NPC IDs and role labels. The district membership below is taken from \`NEXUS_CITY_DISTRICTS\`; names/roles are read from \`WORLD_CHARACTERS\`. Preserve the ID, not only the display name, in saves and mappings.

**Central Atrium / Plaza — 15 residents**

| Resident | Role |
|---|---|
| Mira (`npc_mira`) | The little guide |
| Clover (`npc_clover`) | The lucky wanderer |
| Daisy (`npc_daisy`) | The flower musician |
| Socks (`npc_socks`) | The wandering cat |
| Tinsel (`npc_tinsel`) | The festival decorator |
| Sprinkles (`npc_sprinkles`) | The party planner |
| Fable (`npc_fable`) | The travelling librarian |
| Locket (`npc_locket`) | The memory collector |
| Echo (`npc_echo`) | The plaza sound collector |
| Postmark (`npc_postmark`) | The keeper of lost letters |
| Sol (`npc_sol`) | The lantern festival guide |
| Emberly (`npc_emberly`) | The travelling storyteller |
| Poppy (`npc_poppy`) | The cheerful mail carrier |
| Momo (`npc_momo`) | The red-panda postkeeper |
| Rocket (`npc_rocket`) | The backyard astronaut |

**Market Street — 20 residents**

| Resident | Role |
|---|---|
| Pip (`npc_pip`) | The curious tinkerer |
| Mochi (`npc_mochi`) | The sweet baker |
| Miso (`npc_miso`) | The noodle chef |
| Button (`npc_button`) | The tiny tailor |
| Bubbles (`npc_bubbles`) | The bath-time inventor |
| Marsh (`npc_marsh`) | The marshmallow maker |
| Ginger (`npc_ginger`) | The gingerbread builder |
| Soda (`npc_soda`) | The fizzy drink mixer |
| Oreo (`npc_oreo`) | The midnight baker |
| Rusty (`npc_rusty`) | The clockwork mechanic |
| Taffy (`npc_taffy`) | The candy artist |
| Mint (`npc_mint`) | The tea shop helper |
| Doodle (`npc_doodle`) | The sketchbook artist |
| Pancake (`npc_pancake`) | The breakfast champion |
| Waffle (`npc_waffle`) | The breakfast cart owner |
| Sushi (`npc_sushi`) | The picnic chef |
| Fizz (`npc_fizz`) | The bubble scientist |
| Cinder (`npc_cinder`) | The kiln and pottery artist |
| Fennel (`npc_fennel`) | The little bakery gardener |
| Velvet (`npc_velvet`) | The velvet-cloak tailor |

**Riverside District — 12 residents**

| Resident | Role |
|---|---|
| Nori (`npc_nori`) | The river courier |
| Puddle (`npc_puddle`) | The pond pal |
| Biscuit (`npc_biscuit`) | The sleepy café pup |
| Berry (`npc_berry`) | The berry picker |
| Peko (`npc_peko`) | The tiny bird watcher |
| Ripple (`npc_ripple`) | The pond researcher |
| Coral (`npc_coral`) | The reef keeper |
| Captain (`npc_captain`) | The paper boat sailor |
| Marina (`npc_marina`) | The lakeside boat keeper |
| Bloop (`npc_bloop`) | The pond’s axolotl pal |
| Mistral (`npc_mistral`) | The bridge and wind watcher |
| Cocoa (`npc_cocoa`) | The hot chocolate maker |

**Meadow Homes — 15 residents**

| Resident | Role |
|---|---|
| Fern (`npc_fern`) | The garden keeper |
| Bram (`npc_bram`) | The gentle helper |
| Sunny (`npc_sunny`) | The cheerful gardener |
| Pebble (`npc_pebble`) | The pocket-sized geologist |
| Sprout (`npc_sprout`) | The seedling sprite |
| Maple (`npc_maple`) | The autumn storyteller |
| Lilac (`npc_lilac`) | The dream gardener |
| Snowdrop (`npc_snowdrop`) | The winter explorer |
| Bean (`npc_bean`) | The tiny farm keeper |
| Sable (`npc_sable`) | The night garden watcher |
| Thistle (`npc_thistle`) | The forest herbalist |
| Iris (`npc_iris`) | The glasshouse botanist |
| Peri (`npc_peri`) | The mushroom grove caretaker |
| Acorn (`npc_acorn`) | The shy hedgehog |
| Tulip (`npc_tulip`) | The springtime poet |

**Observatory Hill — 8 residents**

| Resident | Role |
|---|---|
| Lumi (`npc_lumi`) | The stargazer |
| Tofu (`npc_tofu`) | The cloud dreamer |
| Wisp (`npc_wisp`) | The tiny night light |
| Comet (`npc_comet`) | The sky messenger |
| Moonie (`npc_moonie`) | The moon rabbit |
| Aster (`npc_aster`) | The rooftop astronomer |
| Orbit (`npc_orbit`) | The tiny observatory mechanic |
| Quill (`npc_quill`) | The wandering cartographer |

**Whispering Woods — 10 residents**

| Resident | Role |
|---|---|
| Kiko (`npc_kiko`) | The forest scout |
| Finch (`npc_finch`) | The little bird courier |
| Ember (`npc_ember`) | The campfire keeper |
| Mallow (`npc_mallow`) | The soft cloud collector |
| Zuzu (`npc_zuzu`) | The playful wind spirit |
| Peep (`npc_peep`) | The tiny chick explorer |
| Moth (`npc_moth`) | The lantern-wing artist |
| Kumo (`npc_kumo`) | The cloud-forest tanuki |
| Kiwi (`npc_kiwi`) | The forest fruit fan |
| Saffron (`npc_saffron`) | The spice-garden keeper |

### 13.2 Nine gateways and five universe previews

| Gateway ID | Current label | Grid coordinate |
|---|---|---:|
| \`genshin\` | Genshin Impact | (52,48) |
| \`hsr\` | Honkai: Star Rail | (60,48) |
| \`zzz\` | Zenless Zone Zero | (68,48) |
| \`wuwa\` | Wuthering Waves | (52,60) |
| \`endfield\` | Arknights: Endfield | (68,60) |
| \`storybook\` | Multiverse Storybook | (52,72) |
| \`community\` | Community Commons | (60,72) |
| \`voice\` | Voice Plaza | (68,72) |
| \`creator\` | Creator Gallery | (60,54) |

The five original destination previews in the uploaded design are Windward Isles (Genshin), Astral Transit Garden (HSR), Neon Echo District (ZZZ), Echoing Tide Reach (Wuthering Waves) and Frostglass Frontier (Endfield). These five game-universe previews must not be confused with the six newer local/offline Nexus realms delivered in PR #156; those are separate destination concepts and have different world IDs, maps and return flows. The six PR #156 local/offline realm destinations are:
- **Astral Garden** — \`astrix-nexus-realm-astral-garden\`
- **Urban Anomaly** — \`astrix-nexus-realm-urban-anomaly\`
- **Resonance Wilds** — \`astrix-nexus-realm-resonance-wilds\`
- **Industrial Enclave** — \`astrix-nexus-realm-industrial-enclave\`
- **Celestial Archive** — \`astrix-nexus-realm-celestial-archive\`
- **Dreaming Frontier** — \`astrix-nexus-realm-dreaming-frontier\`

Each is generated as a 48×36 local/offline WorldDocument with four resident characters and a return portal. Its independent saved position is keyed by the stable world document ID. These spaces reuse the resident catalogue and runtime renderer; the realm implementation does not supply six new original artwork packs.

### 13.3 Twenty buildings and room identities

| Stable building ID | Building | Footprint |
|---|---|---:|
| `city-building-cottage-01` | Meadow Cottage | 4×4 |
| `city-building-greenhouse-02` | Glasshouse Conservatory | 5×5 |
| `city-building-townhouse-03` | Meadow Rowhouse | 5×6 |
| `city-building-cottage-04` | Riverside Cottage | 4×4 |
| `city-building-market-workshop-05` | Market Hall | 5×4 |
| `city-building-market-workshop-06` | Clockwork Workshop | 5×4 |
| `city-building-market-workshop-07` | Village Bakery | 5×4 |
| `city-building-artisan-guild-08` | Artisan Guildhall | 5×5 |
| `city-building-observatory-09` | Astral Dome Observatory | 7×7 |
| `city-building-observatory-10` | Meridian Clocktower | 7×7 |
| `city-building-observatory-11` | Moon Archive | 7×7 |
| `city-building-artisan-guild-12` | Creator Gallery | 5×5 |
| `city-building-riverside-inn-13` | Willowbank Inn | 6×5 |
| `city-building-cottage-14` | Willow Cottage | 4×4 |
| `city-building-riverside-inn-15` | Harbour Boathouse | 6×5 |
| `city-building-townhouse-16` | Canal Corner House | 5×6 |
| `city-building-forest-cabin-17` | Pinecrest A-Frame | 4×4 |
| `city-building-forest-cabin-18` | Herbalist Cabin | 4×4 |
| `city-building-garden-house-19` | Sunroom Garden House | 5×5 |
| `city-building-cottage-20` | Whisperwood Cottage | 4×4 |

There are 20 unique interior layouts in the current system. The design canvases are 256×192, with a dedicated spawn/exit, palette, floor/wall treatment, furnishing motif and up to three primary interaction stations. Shop/workshop/bakery/cottage/greenhouse/inn/guild/observatory/clocktower/archive/gallery/boathouse/forest/herbalist/garden room types are deliberately distinct. Decorative furniture should not be presented as functional unless an interaction/action exists.

### 13.4 Storybook cross-universe cast

The current Storybook source contains 15 stories. It is a text/story feature and must not be interpreted as importing copyrighted game characters as 3D/2D NPCs into the city.

| Game | Story characters |
|---|---|
| Genshin Impact | Zhongli, Nahida, Furina, Yae Miko |
| Honkai: Star Rail | March 7th, Dan Heng, Himeko |
| Zenless Zone Zero | Anby Demara, Nicole Demara, Von Lycaon |
| Wuthering Waves | Jiyan, The Shorekeeper, Changli, Jinhsi |
| Arknights: Endfield | Perlica |

### 13.5 Friend Adventures

Eight gift definitions are present, and each costs two Friend Seeds:

| Gift | Cost |
|---|---:|
| Pressed-flower bookmark (`pressed-flower`) | 2 Friend Seeds |
| Cloudberry tart (`berry-tart`) | 2 Friend Seeds |
| Polished lucky stone (`polished-stone`) | 2 Friend Seeds |
| Tiny star charm (`star-charm`) | 2 Friend Seeds |
| Wind-up toy (`clockwork-toy`) | 2 Friend Seeds |
| Warm mint tea (`warm-tea`) | 2 Friend Seeds |
| Shimmering seashell (`sea-shell`) | 2 Friend Seeds |
| Cloud-soft plush (`soft-plush`) | 2 Friend Seeds |

The source defines 24 quest-giver residents: Mira, Pip, Mochi, Fern, Bram, Nori, Kiko, Puddle, Sunny, Biscuit, Clover, Miso, Button, Sprout, Rusty, Poppy, Momo, Peep, Rocket, Mint, Aster, Velvet, Saffron, Quill. The player starts with eight Friend Seeds in the current Friend Adventure default state. Keep the existing 20-point friendship ceiling, daily interaction limits, gift preferences, reply choices (listen/cheer/joke), and active/completed quest migration behavior. A new relationship design must preserve the historic quest IDs and the original stable character ordering.

### 13.6 Festivals and Heartroot

| Festival | Town date | Town hours | District |
|---|---:|---:|---|
| Bloomlight Gathering | 3/20 | 10–18 | meadow-homes |
| Starfall Observatory Night | 6/21 | 18–23 | observatory-hill |
| Harvest Market | 9/22 | 10–18 | market-street |
| Snowglow Evening | 12/20 | 17–22 | central-atrium |

The four festival activity families in the original specification are:
- Bloomlight: seed exchange, flower weaving and pollinator trail.
- Starfall: constellation sketchbook, wish lantern and meteor watch.
- Harvest: seasonal tasting, recipe exchange and pumpkin weigh-in.
- Snowglow: lantern crafting, warm-drink sharing and snow-sculpture walk.

Heartroot is the city's world-tree landmark. Its four recurring interaction IDs are Wish Ribbon, Seed Share, Canopy Birdwatch and Pressed Leaf Keepsake. Seasonal visual motifs in the uploaded specification: Spring jade leaves/yellow-rose flowers/ribbons; Summer emerald canopy/turquoise shade/birds/butterflies; Autumn amber/copper leaves and glowing nuts; Winter frost, warm lamps and paper stars. Keep the world-tree fixture identity and its interaction IDs stable.

### 13.7 Materials, plots, orders and garden

The current source has six resource materials and four 6×6 estate plots. The initial estate balance is 2,400 coins. Each plot is 450 coins. Five player house styles are supported: cottage, townhouse, observatory, forest-cabin and garden-house. The current build-cost copy requires 40 Wood, 10 Leaf, 5 Thread and 5 Glass Beads.

| Material | Buy price | Pack size | Sell-back policy |
|---|---:|---:|---|
| wood | 8 coins | 10 | Half the buy price |
| leaf | 3 coins | 10 | Half the buy price |
| petal | 4 coins | 10 | Half the buy price |
| seed | 2 coins | 10 | Half the buy price |
| thread | 12 coins | 5 | Half the buy price |
| glass_bead | 16 coins | 5 | Half the buy price |

| City order | Required materials | Reward |
|---|---|---:|
| Bakery Morning Batch | 4 Leaf + 2 Petal | 42 coins |
| Guildhall Supply Delivery | 8 Wood + 2 Thread | 90 coins |
| Clocktower Gear Repair | 5 Wood + 2 Glass Bead | 65 coins |
| Willowbank Evening Supper | 3 Leaf + 2 Petal | 38 coins |

The Sunroom Garden House has one planter: spend one Seed to plant, water it on two different town days, then harvest three Petals, two Leaves and one Seed. Farm v1 and the Worldseed Garden remain separate contracts until a deliberate, tested bridge is implemented; do not merge their journals or mint duplicate resources.

### 13.8 Natural life, fixtures and atmosphere

The original artwork/design inventory lists 13 wildlife families: songbird, butterfly, rabbit, squirrel, pond fish, bird nest, firefly cluster, fox, owl, hedgehog, cat, duck and dragonfly. These are ambience agents: small seasonal movement and sound/visual presence, not collision blockers or inventory authority.

The six-language production set is English, Vietnamese, Japanese, Simplified Chinese, Hindi and Korean. Keep all UI labels, generated prompts, NPC dialogue, festival notices, dates, error messages, accessibility labels and responsive controls in parity.

The uploaded design's town clock contract is UTC+7, one real second per simulated minute, with a 24-minute active game day starting at 08:00; it pauses when the game is hidden/closed and does not silently catch up offline. Confirm the current \`WorldClock\` implementation before changing any of these semantics; saved daily keys, birthdays, festivals and social cooldowns must all use the same town date.

### 13.9 World builder boundaries

The world document remains schema v1, maximum dimension 128×128, and maximum 4,096 decorations/objects. Nexus City at 120×120 is within that contract. The original design describes up to 20 local worlds in a workspace, autosave, undo/redo, JSON import/export, workspace backup/restore and validated import. Do not increase limits or change document shape just to make the central map appear larger; use the existing world budget and performance tests.

## 14. Research addendum — engineering and usability guardrails (29 Dec 2026)

### Phaser depth and occlusion

Phaser's current Game Objects documentation says the display list is drawn back-to-front by depth, but children of a Container are rendered in the Container's internal list order; a Layer has its own depth-sorted display list. Consequently, Nexus should not put a tree canopy, actor, bridge rail and roof-front into a single Container and assume each child \`setDepth\` will interleave. Keep world actors and height-bearing artwork on a common sortable Layer or explicit split foreground/background objects, all using the same ground-contact anchor. Sources: https://phaser.io/oss/docs/phaser/concepts/gameobjects and https://phaser.io/oss/docs/phaser/concepts/gameobjects/layer

### Eastward and handcrafted top-down composition

Pixpil described Eastward as a 3D environment seen from a 2D perspective, with lighting/weather/time layers and buildings split into roof and wall components. Its fixed camera makes occlusion and screen-direction navigation design problems, not polish tasks; controlled elevation can add density while retaining readable paths. Apply the method, not the game's art: https://www.gamedeveloper.com/art/eastward-s-creators-share-insights-on-making-pixel-art-adventures

### Stardew Valley and non-grindy life systems

In an App Store interview, Eric Barone described the appeal of a small town where neighbours know one another and each system should create a fun incentive rather than an aggravating or perverse incentive. Apply this as: friendly dialogue and town access are not gated behind streaks; daily tasks stay optional; rewards do not make one activity economically mandatory; missed days should not punish casual players. Source: https://apps.apple.com/ml/iphone/story/id1440669118

### Durable Objects / Lobby reconnect

Cloudflare's Durable Objects WebSocket guidance (updated 22 Dec 2026) recommends hibernatable WebSockets for idle connections, but warns that in-memory state is discarded during hibernation; reconnect logic should use backoff with jitter, restore session state from storage/attachments, and keep presence accurate with heartbeats and deadlines. Apply to Lobby/co-op: treat WebSocket connection presence as ephemeral, restore the canonical participant/session snapshot, expire abandoned members deterministically and make repeated check-ins idempotent. Source: https://developers.cloudflare.com/durable-objects/best-practices/websockets/

### WebRTC TURN reality

MDN's WebRTC protocols guide explains that STUN may discover a public address yet still fail under restrictive/symmetric NAT; TURN relays media through a server when direct peer connectivity is unavailable. Therefore, seeing peers in Lobby does not prove voice works. Verify ICE candidate selection, TURN credentials/expiry, reconnect and cross-network calls with real clients. Source: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Protocols

### Mobile accessibility / touch controls

WCAG 2.2 Success Criterion 2.5.8 (AA) sets a 24×24 CSS-pixel minimum target-size requirement, subject to stated spacing/equivalent/inline/user-agent/essential exceptions. For Pocket Worlds, map movement can be a single spatial target, but small toolbar buttons, inventory slots, dialogs and NPC action chips still need large enough hit areas or an equivalent accessible control. WCAG 2.2 also requires a single-pointer alternative to dragging unless dragging is essential (2.5.7). Source: https://www.w3.org/TR/WCAG22/

### Release interpretation

External design guides are not proof that a feature exists. Each researched recommendation has been translated into a testable rule in the workstream/acceptance sections above. Repository source, CI artifacts and real authenticated Production tests remain the authority for implementation status.


## 14. Implementation follow-up — 30 December 2026 (non-artwork)

This section records the non-artwork feature chain added after the 29 Dec baseline. These are Draft PRs stacked on the Player Save v8 feature branch; they are not merged into `main` and are not Production releases.

| PR | System | Current scope / verification |
|---|---|---|
| [#170](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/pull/170) | Canonical resident bonds | Friend Adventure friendship is canonical; NPC Chat rapport is a compatibility projection. CI run 3033 passed. |
| [#172](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/pull/172) | Skill mastery | Gardening, Foraging, Crafting and Community; bounded XP, 10 levels, online/offline paths and six-language HUD. Still requires stack/base reconciliation and exact-head CI. |
| [#174](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/pull/174) | Artisan Workshop | Four fixed server-authored recipes, skill gates, crafted inventory goods and fixed-value buyback. CI run 3047 passed. |
| [#175](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/pull/175) | Server WorldClock | UTC+7 server-stamped heartbeat, pause/resume/sleep and CAS. CI run 3059 passed. |
| [#176](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/pull/176) | Server resident actions | Gift/reply transactions, daily limits, server-derived gift affinity and canonical bond updates. Run 3089: Neon, Cloudflare and Voice passed; frontend browser smoke still running at last check. |

The following baseline gaps remain intentionally open and must not be marked complete by these PRs: server-verifiable Daily Board/World Life rewards; realm-specific quest chains and shared online realm instances; true shared-world multiplayer actions rather than co-presence check-ins; verified Museum/Arcade live Bot bridge; Creator Studio binary media/publishing; signed-in multi-device save round-trip/conflict recovery; cross-NAT voice relay; and real local Qwen/Gemma participation telemetry. The separate artwork branch is excluded from this implementation follow-up.


### Rebased gameplay stack — 30 Dec follow-up

To remove the divergent Skill Mastery base and keep the non-artwork implementation reviewable, a clean follow-up stack has been prepared:

- [PR #178](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/pull/178) rebases Skill Mastery onto the latest canonical resident-bond branch (#170); exact-head CI run 3093 passed 4/4.
- [PR #179](https://github.com/Astrix2815/ASTRIX-Pocket-Worlds/pull/179) integrates the Artisan Workshop, server WorldClock and authenticated resident gift/reply actions on top of #178; exact-head CI run 3100 passed 4/4. The first-save social-import regression was corrected; Neon, Cloudflare, Voice, typecheck, unit tests, production build and desktop/mobile smoke all passed.
- Both are Draft and require their own exact-head CI. The superseded #172 and #174–#176 PRs are closed to prevent duplicate implementations; do not merge both copies of the same systems.
- No artwork files are part of #178 or #179.
