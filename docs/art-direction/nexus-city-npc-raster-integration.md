# Nexus City NPC and building raster-art integration

## Canonical resident roster and source provenance

- The canonical world roster remains **80 NPCs**. Named source images update artwork for existing identities; they do not add resident records.
- The 72 numbered PNGs, eight dedicated named PNGs, 16 named JPEG reference sheets and 20 separate Magnific NPC sheets remain preserved as their original source sets.
- The Magnific NPC sheets use their own turnaround/action-expression extraction path. They are not a second roster.
- Numbered-sheet-to-roster mappings remain provisional wherever there is no dedicated name/prompt match. Nine identity-role mismatches are explicitly marked for owner review; five legacy JPEG references also remain approximate.

## Runtime behavior

- All **80/80** canonical residents have registered 128×128 WebP runtime rigs, 26 frames and a shared bottom-foot pivot at **(64,116)**.
- Runtime art availability is separate from authored animation completeness. The build report records authored emotion/action frames and same-character fallbacks per resident.
- CI compiles and audits 80 unique source/rig pairs and saves contact sheets for original source sheets and compiled frames. Nexus City currently loads 35/80 source rigs (12 exact named/canonical sources, 11 supplemental Magnific sheets without outstanding review flags, and 12 numbered sheets cross-checked against role/palette); the other 45 remain on the native identity renderer until mapping/art review is cleared.
- Original uploaded art is preserved. The build creates pixel-quantized runtime copies; it does not overwrite source images.
- Existing NPC IDs, schedules, dialogue, home/work/social anchors, player save data and collision rules are unchanged.

## Nexus City NPC source-rig rollout — 29 December 2026

- The repository contains a design source for every one of the **80 canonical NPCs**, and the build script compiles **80/80** source-to-ID rigs into 128×128, 26-frame WebP atlases. Those generated runtime WebPs are build outputs, not a second missing-art count.
- Nexus City deliberately loads **35/80** source rigs: 12 exact named/canonical associations (four Magnific identity sheets plus eight dedicated named PNGs), 11 supplemental Magnific sheets with no outstanding identity/art-review flag, and 12 numbered sheets visually cross-checked against their resident role, props and palette.
- The remaining **45/80** residents use the native identity renderer while source review is incomplete: five supplemental Magnific sheets carry quality flags, and 40 numbered-sheet pairings are still provisional. Nine of those 40 have explicit visible role/motif mismatches recorded in `nexus-city-npc-source-review.md`.
- The original numbered PNG library contains 16 additional unassigned alternate sheets (10–13 and 61–72). They are not missing NPCs and must not be mapped by sequence guess. Desktop CI now exports a separate `nexus-city-npc-unassigned-alternates-contact-sheet.png` for visual matching.
- The 16 Magnific supplement sheets are separate named design references, not extra roster records. Five carry known quality flags (Puddle, Sprout, Wisp, Bram and Berry); eleven are currently eligible for the city source-rig preview.
- No source is reassigned across NPC IDs. NPC names, species, schedules, dialogue, home/work/social anchors, pathfinding, map coordinates and Player Save remain unchanged.
- The four earliest named Magnific rigs remain exact identity matches, but their source sheets do not contain every authored expression/action frame. Missing slots use the same resident's fallback frames; the build report continues to distinguish authored frames from fallbacks.
- No source is reassigned across NPC IDs. NPC names, IDs, species/profile flags, schedules, dialogue, home/work/social anchors, pathfinding, map coordinates and Player Save remain unchanged.
- The browser test checks that exactly 35 reviewed WebP rig URLs load successfully, that 45 residents remain on native fallback, and that the full roster still renders 80/80 on desktop and mobile.

### Nexus City source-rig display scale — 27 December 2026

- The 35 currently enabled source rigs use a city-only display scale of **1.12**, with the existing foot pivot (64,116) preserved. The native fallback scale remains **4.32** for the 45 residents not yet cleared for source art.
- Head/emotion overlays use the same rig anchor only where an authored head crop has been explicitly mapped to a matching emotion. Residents without a verified head-only crop keep the mood-bubble fallback rather than a guessed expression frame.
- The general NPC source scale of 0.78 remains unchanged for player avatars and non-Nexus worlds. Native fallback characters, actor containers, name-label positions, world coordinates, and foot-contact anchors are not changed.
- CI asserts the city-specific scale and runs the full desktop/mobile Playwright suite. The latest validated scale commit passed all four CI jobs and the new district screenshots were visually reviewed.

## Nexus City building artwork status

- All **20 stable building IDs** now have runtime-generated raster textures: **11 selected PixAI quadrants + nine selected Magnific building-atlas cells**.
- The nine Magnific cells were selected for roles that the PixAI sheets did not depict well: glasshouse (28), dome observatory (6), clocktower (49), inn (39), curved-roof cottage (30), A-frame cabin (26), herbalist cabin (37), sunroom garden house (43) and woodland cottage (22).
- Four PixAI modular-component atlases remain registered as reusable transparent textures. The generic Magnific NPC-action sheet remains reference-only because its villagers do not match the ASTRIX resident identities.
- The 20 buildings are **runtime-generated Phaser textures extracted from source atlases**, not 20 standalone PNG files committed to the building folder.
- Unit tests enforce 20 unique source-cell assignments. Desktop Preview exports `nexus-city-building-contact-sheet.png` so each source cell can be reviewed next to its stable building ID. Ground-anchor, crop-edge and gameplay-scale appearance still require final visual sign-off.

## Preserved world contract

The 120×120 city, 32px collision/navigation grid, spawn (65,65), 80 NPC IDs, nine gateway IDs, four estate plots, save schema, estate ownership and inventory persistence are unchanged. No Production merge or deployment is included.


## Magnific source-panel extraction correction

- Magnific source sheets are not a fixed 10-panel lower grid. The builder now selects the best detected 5–8 panel layout for the lower row and records the chosen panel count on each resident.
- The old vertical split that divided real poses into ten fragments is removed. Head/bust panels are considered for transparent emotion overlays; a panel becomes an action only when its silhouette is sufficiently tall and the 128px rig validation retains the body/foot area.
- Ambiguous or portrait-only lower panels are not promoted into action frames. Missing slots continue to use the same character's own front/action frame and are reported as fallbacks.
- E2E stores npc-art-build-report.json and nexus-city-magnific-26-frame-audit.png alongside the city screenshots, allowing every compiled frame to be reviewed against the source-layout metadata.
