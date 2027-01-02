## Superseded runtime note — 2027-01-02

This file is retained as historical source/build provenance only. Its references to Nexus City loading 35 source rigs are no longer current. Under the authoritative [code-only artwork policy](nexus-city-code-only-artwork-policy.md), all NPC source sheets and compiled rigs are reference/QA material only; Nexus City renders all 80 residents using the native Phaser code renderer. Aster, Orbit and Postmark use their bespoke native pixel identities.

---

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
- Nexus City loads the **35 exact/review-cleared source rigs** at a calculated **0.5517×** scale, matching the 64px foot-to-head height of the 16×32 native fallback at 2×. The other **45/80** residents remain on native rendering; no provisional source mapping is promoted.
- The 45 native residents comprise **13/80** hand-authored native identity redraws and **32/80** deterministic roster-derived styles. All 80 residents therefore share the same display-height contract while retaining approved source artwork where its identity match is verified.
- The remaining 45 source-to-NPC associations stay review-gated: five supplemental sheets have quality flags and 40 numbered-sheet pairings are provisional. Nine of those 40 have explicit role/motif mismatches recorded in `nexus-city-npc-source-review.md`; no provisional source is promoted by this rendering change.
- The original numbered PNG library contains 16 additional unassigned alternate sheets (10–13 and 61–72). They are not missing NPCs and must not be mapped by sequence guess. Desktop CI now exports a separate `nexus-city-npc-unassigned-alternates-contact-sheet.png` for visual matching.
- The 16 Magnific supplement sheets are separate named design references, not extra roster records. Five carry known quality flags (Puddle, Sprout, Wisp, Bram and Berry); eleven are currently eligible for the city source-rig preview.
- No source is reassigned across NPC IDs. NPC names, species, schedules, dialogue, home/work/social anchors, pathfinding, map coordinates and Player Save remain unchanged.
- The four earliest named Magnific rigs remain exact identity matches, but their source sheets do not contain every authored expression/action frame. Missing slots use the same resident's fallback frames; the build report continues to distinguish authored frames from fallbacks.
- No source is reassigned across NPC IDs. NPC names, IDs, species/profile flags, schedules, dialogue, home/work/social anchors, pathfinding, map coordinates and Player Save remain unchanged.
- The browser test checks that exactly 35 reviewed NPC rig URLs load, all 45 remaining residents stay on native fallback, source and native display heights are matched, and 80/80 resident coverage holds on desktop and mobile.

### Unified Nexus City NPC scale and renderer — 29 December 2026

- Native fallback actors use the shared 16×32 grid at **2×**. The 35 exact/review-cleared 128×128 source rigs use a calculated **0.5517×** scale so their 116px foot-pivot height matches the same 64px native actor height.
- The live renderer uses 35 reviewed source rigs plus 45 native fallbacks. The 45 fallback residents comprise 13 hand-authored identity redraws and 32 deterministic roster-derived styles. Original uploaded artwork remains unchanged.
- The five flagged supplemental sheets and forty provisional source mappings stay review-only; none are reassigned to another stable NPC ID. Other realms retain their existing sprite-sheet loading behavior and 0.78 source-art scale.
- Name labels and life bubbles are repositioned for the 2× actor height. Player saves, positions, routine schedules, dialogue, world coordinates and collision rules are unchanged.
- CI asserts 35 successful reviewed source-rig loads, 45/80 native fallback coverage, the calculated matching display scale, 80/80 resident coverage, and desktop/mobile screenshots.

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
