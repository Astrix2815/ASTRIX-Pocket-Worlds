# Nexus City NPC and building raster-art integration

## Canonical resident roster and source provenance

- The canonical world roster remains **80 NPCs**. Named source images update artwork for existing identities; they do not add resident records.
- The 72 numbered PNGs, eight dedicated named PNGs, 16 named JPEG reference sheets and 20 separate Magnific NPC sheets remain preserved as their original source sets.
- The Magnific NPC sheets use their own turnaround/action-expression extraction path. They are not a second roster.
- Numbered-sheet-to-roster mappings remain provisional wherever there is no dedicated name/prompt match. Nine identity-role mismatches are explicitly marked for owner review; five legacy JPEG references also remain approximate.

## Runtime behavior

- All **80/80** canonical residents have registered 128×128 WebP runtime rigs, 26 frames and a shared bottom-foot pivot at **(64,116)**.
- Runtime art availability is separate from authored animation completeness. The build report records authored emotion/action frames and same-character fallbacks per resident.
- CI compiles and audits 80 unique source/rig pairs and saves contact sheets for original source sheets and compiled frames. Nexus City loads only its 23 approved NPC source rigs; other residents retain the native renderer until their mapping/art review is cleared.
- Original uploaded art is preserved. The build creates pixel-quantized runtime copies; it does not overwrite source images.
- Existing NPC IDs, schedules, dialogue, home/work/social anchors, player save data and collision rules are unchanged.

## Nexus City NPC source-rig rollout — 27 December 2026

- Nexus City now loads **23/80** prebuilt NPC WebP rigs: the 12 exact named/canonical source associations plus 11 supplemental Magnific sheets with no outstanding identity/art-review flag.
- The remaining **57/80** residents continue to use their native identity renderer: five supplemental sheets with known review notes, 12 numbered-sheet mappings not yet owner-verified, and 40 provisional order/role matches.
- The four earliest named Magnific rigs remain exact identity matches, but their source sheets do not contain every authored expression/action frame. Missing slots use the same resident's fallback frames; the build report continues to distinguish authored frames from fallbacks.
- No source is reassigned across NPC IDs. NPC names, IDs, species/profile flags, schedules, dialogue, home/work/social anchors, pathfinding, map coordinates and Player Save remain unchanged.
- The browser test checks that exactly 23 reviewed WebP rig URLs load successfully, that 57 residents remain on native fallback, and that the full roster still renders 80/80 on desktop and mobile.

### Nexus City source-rig display scale — 27 December 2026

- The 23 approved source rigs use a city-only display scale of **0.56**, with the existing foot pivot (64,116) preserved. The native reference-drawn resident silhouette is approximately 28px tall at 2× (56px); the source rig's authored hair-to-foot region is approximately 102px, which renders at about 57px at this scale.
- The source-rig head/emotion overlay is anchored using the same city scale (-64.96px from the foot pivot), so face overlays remain attached after resizing.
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
