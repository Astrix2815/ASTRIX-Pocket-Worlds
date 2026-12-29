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
| PR #156 | Open, Draft; branch feat/nexus-realms-on-player-save-v8-20261229; head 085ca754cd656cc82a87c15d538b5b4d88ccc64b |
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

- **Central Atrium:** the portal structures read more strongly than the city square; the arriving player does not yet feel surrounded by the city's civic centre and Heartroot identity. Open grass and isolated props dominate the frame.
- **Market Street:** scattered NPCs and props do not yet form a convincing continuous shopping street. Storefront rhythm, awnings, stalls and pedestrian paths need to read as one place.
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

