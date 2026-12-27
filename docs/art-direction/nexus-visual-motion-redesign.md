# Nexus City — Visual and Motion Redesign Brief

**Status:** Design proposal only. This document does not replace runtime code or change production assets.
**Parent baseline:** PR #58 head `624fe61315eb735ecb27d16b2e5dc1b91583af23`.
**Design intent:** Move from enlarged coarse pixel clusters to a more polished, fine-detail chibi world while preserving the readable 32 px world grid and the lightweight browser runtime.

## 1. Creative direction

### Target: Fine-voxel 2.5D chibi

Use a hybrid visual language:
- Character models are designed as small stylized 3D / fine-voxel sculptures with clear volume, layered hair, clothing folds, accessories and soft toon shading.
- Render those models offline into directional sprite sheets. The browser draws the sprite sheet; it does not simulate 64 full 3D rigs every frame.
- World buildings remain layered 2.5D sprites with real architectural depth: roof thickness, wall planes, eaves, foundations, porch depth and contact shadows.
- Keep the ASTRIX multiverse identity (indigo, violet, cyan) as an accent language, not as a tint applied to every object. The residential town itself should feel warm, lived-in and inviting.

This is not a request to copy Stardew Valley or Silver Wolf. Use Stardew Valley as a reference for readable cozy architecture, warm value grouping and environmental storytelling; use the Silver Wolf LV.999 showcase as a reference for polished anime-model presentation, material separation, silhouette, lighting and animation quality. All character designs, outfits, architecture and iconography must remain original to ASTRIX.

### Reference reading

- HoYoverse, [Silver Wolf character showcase](https://www.hoyolab.com/article/4946106): character identity is carried by silhouette, hair, outfit and signature accessories—not palette alone.
- HoYoverse, [Silver Wolf LV.999 Character Preview](https://www.youtube.com/watch?v=2vBqwjl5KPs) and [Character Trailer](https://www.youtube.com/watch?v=va-4BypzDQo): quality target for model polish, readable materials, expressive movement and coherent lighting. These are presentation references, not assets to reproduce.
- [Stardew Valley farmhouse visual reference](https://www.gamesradar.com/in-a-genuinely-massive-change-stardew-valley-is-getting-a-whole-new-farm-type-that-comes-with-2-chickens-and-chewy-blue-grass-that-animals-love/): use the way the facade, roof, path, fence, crops and small props work together to make a home feel inhabited.
- [Cider Mill Studio — building a barn with pixel-art material and shading](https://cidermillstudio.com/2023/11/12/seedling-four-trees-and-a-barn/): useful discussion of material texture, tonal layers and why flat blocks alone do not communicate wood or stone convincingly.
- [Detailed cottage composition reference](https://www.deviantart.com/disclored/art/Cottage-Habbo-894748263): roof layers, porch, windows, vines, stone base and garden give a small building a strong silhouette.
- [MagicaVoxel VOX / Blender import notes](https://extensions.blender.org/add-ons/blender-magicavoxel/): reference for voxel dimensions, palette/material handling and predictable model scale.
- [Aseprite sprite structure](https://aseprite.org/docs/sprite): reference for keeping sprite dimensions, layers, frame durations and animation cels organized.
- [Phaser camera guide](https://phaser.io/oss/docs/phaser/concepts/cameras) and [game-render configuration guide](https://www.phaser.io/oss/docs/phaser/concepts/game): camera rounding, filtering and antialiasing must be chosen deliberately for the actual rendering style.
- [Godot jitter/stutter guide](https://docs.godotengine.org/en/latest/tutorials/rendering/jitter_stutter.html): engine-independent explanation of motion jitter, stutter and the need to separate simulation and rendered transforms.

## 2. Character art system

### Why the current renderer does not meet the target

The current renderer authors a 28×44 logical character and scales its rectangles by 1.5 to display at 42×66. The character becomes larger, but the original large clusters remain large. The renderer also shares one basic face/body construction across the resident cast and derives only six generic hair-shape branches from the character ID. This creates palette variation without enough individual character identity.

### New character specification

- **On-screen target:** approximately 56×84 to 64×96 world pixels, anchored at the feet. Keep the same scale for player, NPCs and remote players.
- **Source render:** render at 2× or 4× the final sprite-sheet resolution, then downsample offline with a controlled filter. Do not enlarge the old 28×44 artwork.
- **Block scale:** use small voxel units for hair edges, eyes, cuffs, seams and accessories; larger connected forms for the head, torso and major clothing shapes. Do not make every voxel equally tiny or the silhouette will become noisy.
- **Proportion:** approximately 2.5–3 stylized head-heights overall; a large expressive face but enough torso and leg length for outfits to read. Feet must stay visible and grounded.
- **Face:** layered eye whites, iris, pupil, catchlight, upper lash, eyebrow, blush and mouth. Preserve facial contrast at normal camera zoom.
- **Hair:** separate back hair, side locks, fringe, highlights and distinctive accessories. Hair should have a recognizable outer contour before internal strands are added.
- **Clothing:** separate jacket/coat, inner layer, sleeves, cuffs, trim, belt/strap, skirt/shorts/trousers, socks and shoes. Give each material a base, shadow and restrained highlight.
- **Identity:** do not use palette-only differentiation. Every named character needs at least two unique visual identity cues (for example hair silhouette + accessory, or coat shape + footwear).
- **Signature accents:** allow small ASTRIX violet/cyan details, but do not force all characters into the same uniform.

### Asset and animation deliverables

For each character:
- 8 movement directions where the design supports it (front, back, left, right and diagonals), with mirrored left/right only when the design is genuinely symmetrical.
- 6–8 walk frames per direction, with foot planting, body bob, arm counter-swing and readable accessory motion.
- 4-frame idle loop with breathing/blinking; optional distinct idle for signature characters.
- Interaction, wave and emote poses as separate action clips.
- A shadow/ground-contact pass that does not move independently from the feet.

For the 64 resident cast, use a small set of compatible base rigs only as a production aid. Preserve bespoke silhouettes, hair, face details and outfits per character; do not let procedural palette swaps substitute for final art direction.

## 3. Architecture and house art

### Why current houses need a redesign

The current house renderer enlarges the same base facade by 1.45× and adds a few style-specific accessories. The result has more pixels but still reads like one basic house with color and ornament variations. The next pass must change the silhouette and the construction, not just the palette.

### House scale and construction

- Preserve the 32 px navigation grid and existing six-by-six homestead lots.
- Design a normal home around a 4×3 or 4×4 tile ground footprint; allow the roof and chimney to extend visually while keeping the collision footprint explicit.
- Target roughly 128–176 px visual width and 112–160 px visual height, adjusted per silhouette. Never let visual overhang silently change the walkable footprint.
- Build the house from separate layers: ground shadow, foundation, back wall, side wall, windows/doors, porch/steps, roof-back, roof-front/eaves, chimney, signs and foreground garden props.
- Roofs need readable planes, a ridge, eaves, tile/shingle rhythm, highlights and cast shadows. Avoid one flat polygon or a single large rectangle.
- Walls need timber/stone/plaster material changes, corner posts, trim, sill depth, lintels and warm window interiors.
- Doors need frames, panels, handles, thresholds and steps. Windows need frames, mullions, glass tint and a small specular highlight.
- Add lived-in details: flower boxes, hanging signs, lamps, mailbox, stacked firewood, pots, vines, fences, doormats, roof vents and seasonal decoration.
- Ground shadows and occlusion must anchor the building to the world. Props should not look like they float.

### Original architecture families

1. **Meadow cottage:** asymmetrical pitched roof, warm plaster, timber trim, flower boxes and a small covered porch.
2. **Townhouse:** taller two-level silhouette, dormers or bay window, balcony rail and a narrower frontage.
3. **Astral observatory:** domed or faceted roof, star-glass window, brass/indigo trim and a subtle cyan light source.
4. **Forest cabin:** timber/log wall rhythm, offset chimney, deep eaves, stone base and climbing greenery.
5. **Garden house:** greenhouse side wing, pergola, flower beds, vine-covered trellis and broad windows.

A family is defined by its silhouette and construction. Palette changes alone do not count as a new house style.

## 4. World materials and environment

- Keep the existing top-down-with-depth-sorted camera and 32 px world grid for navigation.
- Make grass, water, stone and sand feel like materials rather than flat tile colors: use controlled clusters, edge transitions, small value changes and occasional highlights.
- Reserve the brightest colors for focal points (windows, flowers, portal energy and interactable objects).
- Add environmental storytelling in small groups: paths leading to doors, benches facing water, planters beside homes, market crates near stalls and lamps at path intersections.
- Use restrained foliage silhouettes with multiple leaf masses and distinct light/shadow sides. Avoid repetitive identical tree crowns.
- The city should have calm negative space. More detail does not mean filling every tile.

## 5. Movement and animation redesign

### Likely sources of the current visible glitch

These are code-level risks found in the current branch, not yet a confirmed diagnosis from a live device recording:
- The local avatar advances with frame delta, while the frame artwork changes on a separate 135 ms timer. The avatar and camera are positioned with continuous floating-point coordinates while the artwork is made from rounded pixel rectangles; mixed rounding can create visible shimmer.
- Remote players currently have their active tween killed and replaced with a new 110 ms tween for every received position. Frequent network updates can repeatedly interrupt the motion before it completes.
- NPC artwork and NPC name labels are animated by separate tweens and are snapped to their final positions only at completion. They can become visually out of sync if a move is interrupted or another movement is scheduled.
- Player position persistence and network position emission happen when the player crosses a tile. These side effects should not run as part of the render-only path.

### Required movement architecture

1. **One authoritative simulation transform:** maintain precise world-space coordinates for movement and collision. Do not round the physics position.
2. **Fixed-step simulation:** use a 1/60 s accumulator for collision and movement, with a bounded catch-up policy. Rendering may run at the display refresh rate.
3. **Render interpolation:** interpolate a visual transform between the last two simulation states. Camera follows that visual transform, not a second independently updated position.
4. **Single actor container:** sprite, name label, shadow and interaction marker share one parent transform and one depth anchor.
5. **Stable local input:** keyboard and touch controls both update a held-input state. Clear held directions on key-up, pointer-up, pointer-cancel, window blur and scene shutdown. Diagonal speed is normalized.
6. **Buffered remote snapshots:** attach monotonically increasing sequence numbers and server timestamps to movement snapshots. Interpolate between buffered snapshots with a small fixed render delay. Ignore stale/out-of-order snapshots. Do not kill/restart a tween for every packet.
7. **Teleport handling:** snap only for explicit spawn/teleport or a large validated discontinuity. Normal movement must never reverse simply because a late packet arrived.
8. **Animation state from velocity:** derive direction and walk/idle state from the same movement state. Footfall cadence must follow travel distance or speed, not an unrelated timer.
9. **Throttled persistence:** persist durable tile/position changes at controlled intervals and on lifecycle boundaries. Do not synchronously write save data every render frame.
10. **Explicit render policy:** decide whether the new sprite pipeline is smooth 2.5D or strict pixel art. Configure Phaser texture filtering, antialiasing and camera rounding consistently; never mix fractional camera motion with accidentally enlarged pixel clusters.

## 6. Acceptance criteria

### Character art
- At normal desktop and mobile camera zoom, facial features, hairstyle silhouette, outfit layers and signature accessories are distinguishable without zooming in.
- Player, NPC and remote-player dimensions match exactly.
- No resident is identified only by color; every character has at least two visible identity cues.
- All frames maintain stable body proportions, foot position and shadow anchor.

### Houses and environment
- All five architecture families are distinguishable in silhouette when shown in monochrome.
- Doors, windows, roof planes, foundation and porch remain readable at normal gameplay zoom.
- Each house stays within its intended homestead visual budget and does not cover adjacent walk paths or interaction targets.
- Contact shadows remain attached; no floating props or roof/wall layer popping.

### Movement
- Test 30, 60, 90 and 120 Hz rendering; hold each direction for 5 seconds and repeat for diagonal movement.
- Test repeated direction changes, simultaneous keys, quick taps, touch drag-off, pointer cancellation, focus loss and scene re-entry.
- Test remote players with 5, 10 and 20 position updates per second, simulated 50–250 ms latency, jitter and out-of-order packets.
- No visible reversal, repeated tween restart, multi-frame freeze, wall penetration or stuck-direction state.
- Player, NPC, label, shadow and camera remain aligned. Confirm no regression to save restoration, collision, minimap or mobile controls.

## 7. Suggested implementation order

1. **Motion foundation first:** fix local movement timing, camera/render interpolation, touch cancellation and remote snapshot buffering; add deterministic tests before changing art.
2. **One vertical-slice character:** build one original ASTRIX character to final quality with all directions and walk/idle frames. Review at actual gameplay zoom before producing the whole cast.
3. **One vertical-slice house:** finish one meadow cottage with all layers and materials; place it on a 6×6 lot and verify collision, depth sorting and camera readability.
4. **Style approval:** compare character and cottage on desktop and phone screenshots at normal zoom. Only then expand to 64 characters and the remaining four house families.
5. **Asset pipeline:** add source models, render scripts, sprite atlases, naming/metadata validation, atlas-size checks and reproducible asset generation. Keep runtime asset loading deterministic.
6. **Regression and performance:** run full CI, real desktop/mobile browser tests and stress tests with many NPCs and remote players. Keep 60 FPS as the target on mid-range devices.

## 8. Non-goals and safeguards

- Do not copy Stardew Valley maps, sprites, house designs or exact palette.
- Do not copy Silver Wolf's face, outfit, weapon, accessories or animation frames. Use the reference for quality and presentation only.
- Do not replace the world grid, Player Save schema or per-player estate ownership as a side effect of an art pass.
- Do not deploy to Production or merge feature branches as part of this design-only step.
- Do not introduce paid runtime services or require real-time 3D rendering for every NPC.
