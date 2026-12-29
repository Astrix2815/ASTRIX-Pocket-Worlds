# Nexus City artwork batch — 29 December 2026

## Art direction

Use a cozy, hand-authored 2.5D pixel-art language: warm timber and stone, calm green meadows, distinct foliage silhouettes, readable water edges, clear foreground/background separation, and locally varied interiors. The Stardew Valley reference is its natural, unhurried sense of place and the way paths, plants, water, buildings and seasonal touches form one lived-in environment—not copied sprites or a copied map. Eric Barone described the intended feel as natural and rooted in the Pacific Northwest countryside in a 2025 interview.

Reference principles:
- Every district should have a distinct natural identity and a readable path network.
- Prefer grouped plants and material variation over random single-pixel noise.
- Keep each room's fixtures aligned to its interaction positions and walkable floor plan.
- Preserve the same pixel-step, light direction, character scale and visual hierarchy between rooms and outdoor scenes.

## Implemented in this batch

- Added a native, deterministic 256×192 pixel-art room painter with a unique palette, wall/floor treatment, architectural motif and furniture arrangement for each of the 20 stable building IDs.
- The room painter reads each existing Nexus interior layout and paints the three authored interaction props in their existing positions. The exit remains aligned to the existing (128,176) exit anchor.
- Replaced the shared 13-plate room-atlas mapping with 20 unique runtime texture keys. The old general-store interior image remains archived as a visual reference; Play Mode no longer loads the shared painterly plate.
- Increased the deterministic meadow detail masks: tufts appear in roughly one cell in ten after the mutually exclusive fern/moss/flower masks, fern and moss patches each use 1/32 masks, and flower beds use a 1/64 mask. These overlays do not edit terrain, path, collision or navigation data.

## Deliberately unchanged

- World size remains 120×120; the 32px logical grid, collision, navigation, paths, building footprints and gateway anchors are unchanged.
- The Heartroot fixture and resident positions/IDs/schedules remain unchanged.
- No player-save schema, account data, Neon schema, Cloudflare Worker protocol or multiplayer behavior is changed.
- No unreviewed NPC source sheet is auto-approved. The current 35 source-rig/45 native-fallback policy remains in place.

## Remaining artwork review

This is a substantial runtime artwork pass, not a claim that every artwork item is finished. The next visual review must inspect the actual Heartroot camera view at desktop and mobile scales, verify canopy clearance and the complete root/waterfall silhouette, then review the role identity of the flagged resident source sheets. The six-district screenshots should also be checked for tree overlap, path readability, visual clutter and room-object placement before merge or deployment.

## Validation expected

Run TypeScript, unit tests, art-manifest validation, production build, desktop/mobile browser smoke tests and Cloudflare/Neon/Voice bundle checks on this exact commit. Review newly generated desktop and mobile screenshots, not screenshots from the prior commit. Keep PR #144 Draft until visual approval; no Production deployment is part of this batch.


## NPC artwork audit correction — 29 December 2026

The source repository already contains a design source for every canonical resident. The 45/80 city-native fallback count must not be described as 45 missing character artworks. The build pipeline compiles 80/80 128×128, 26-frame source-derived rigs, while the city intentionally loads only 35 identities whose source pairing/quality is sufficiently reviewed. The other 45 stay on their native renderer until matching and frame quality are audited. The numbered source library also contains 16 unassigned alternate sheets (10–13 and 61–72); these are candidate alternatives, not missing NPC designs.

This batch keeps all 80 existing source mappings and all 16 alternates intact. CI now exports a 16-sheet alternate contact sheet next to the 80-character source and compiled-rig contact sheets. No image-generation call is made for this audit.


## District identity density pass — 29 December 2026

Desktop/mobile QA showed that several regions still read as broad generic lawns even though their props were distinct. The district ground accents are now more visible at gameplay zoom: Meadow clover and Observatory stars use one-in-sixteen masks, Market leaf details use one-in-sixteen, Central Atrium crystals stay one-in-thirty-two to keep the plaza clear, Riverside reeds remain limited to water edges, and Whispering Woods moss increases to one-in-eight. This keeps the six palettes/ground motifs distinct without adding decorative sprites to walkable or collision data. Ordinary tree silhouettes now use a ground-anchored 1.38× scale and Whispering Woods uses 1.52×; the code-drawn tree graphics as well as any future raster tree textures receive the same scale. Their camera-culling bounds expand to match the canopy.


## Whispering Woods canopy extension — 29 December 2026

Desktop QA on the 120×120 preview showed that the original eight-tree woods grove read as two isolated edge trees at the resident camera zoom. Added two 2px-pixel canopy fixtures at the northern shoulders of the clearing (x92/108, y90), outside cabin footprints and main path cells, bringing the stable district tree fixtures from 22 to 24. They are visual-only, use the existing reviewed seven-silhouette renderer and stay north of the woods social station; no NPC home/work/social coordinates, collision, pathing, tile or save data is changed. Browser tests assert 24/24 current fixture coverage and unique fixture coordinates.


## Pixel wildlife and bespoke interaction props — 29 December 2026

- Replaced smooth ellipse/stroke wildlife renderers with strictly stepped 2px pixel-block silhouettes for songbird, butterfly, rabbit, squirrel, pond fish, bird nest and firefly cluster. Existing fixture IDs and gentle idle-motion profiles are unchanged.
- Added dedicated interior object art families for seed box, watering can, drying rack/herb bundles, star chart, tide chart, reading desk, dough table, mortar and keepsake display. These match the existing room interaction IDs and render at the existing interaction coordinates; no blocked tile, hitbox, exit or save data changed.
- Unit coverage asserts the seven wildlife sprites only call the pixel-rectangle API and stay on the 2px grid, plus all eleven bespoke interior interaction IDs resolve to their intended art family.


## Heartroot canopy and lookout-cabin detail pass — 29 December 2026

- Rebuilt the Heartroot canopy silhouette from stepped, irregular 4px foliage rows with a second shadow rim, upper canopy highlights and placed leaf clusters. This replaces the repeated oval clumps while preserving the existing landmark footprint, trunk, root arch, waterfall anchors and camera bounds.
- Enlarged both canopy cabins into legible timber lookout huts with roof tiers, lit windows, doorways, balcony rails and support posts; the elevated branch walkway and lantern anchors remain unchanged.
- A dedicated renderer test now checks canopy density, cabin pixels, palette variety and 2px grid alignment.
- No fixture position, collision, navigation, NPC anchor or player-save data changed.


## District wildlife expansion — 29 December 2026

- Added six small habitat-specific animals: hedgehog at the Meadow edge, cat at the Market edge, duck and dragonfly along the Riverside bank, owl in the Observatory tree line, and fox in the woodland clearing.
- Each uses a hand-authored 2px pixel-block silhouette and a short bounded idle motion. All six positions are verified against the actual grass tile grid, unique fixture coordinates, and a minimum four-cell Manhattan separation from every resident spawn. They remain render-only and do not enter the saved WorldDocument decoration list or alter collision/navigation.
- No image-generation request or generation credit was used.


## Room lived-in detail pass — 29 December 2026

Desktop/mobile visual review showed the twenty unique rooms still had large empty corners. Each room now receives two wall sconces, one resident-specific framed keepsake and four secondary pixel-art side-aisle props (plant stand, book stack, lamp table or storage basket). Decor slots are computed from the canonical room's existing interaction positions and exit anchor, and unit tests verify that all remain at least 38px away from the three interactive stations and door. No interaction, blocked tile, navigation point or save datum is added or moved.


## Renderer architecture correction — 29 December 2026

A visual audit of exact-head browser captures found that resident bodies occupied roughly 3.5–4 logical navigation cells in height and that large groups of terrain cliffs shared one Graphics depth. These choices exaggerated actors and prevented cliff edges from being ordered independently against the player.

The follow-up correction:
- Normalizes the 35 approved source rigs to the same 52/56/64 world-pixel body heights as the 45 native fallback residents (petite/standard/tall).
- Renders the native resident canvas at 2× without the previous 1.5× horizontal expansion. The movement grid and canonical foot pivot are unchanged.
- Reduces desktop camera zoom to 1.0× and phone zoom to 0.65× to reveal more of each district at gameplay scale.
- Gives each exposed raised-terrain face its own diagonal depth value. Ground-top chunks remain batched; only raised faces that need actor occlusion are independent render objects.

This correction does not claim visual approval. The next exact-head desktop/mobile captures must be checked for source/native actor parity, player-to-NPC scale, cliff occlusion from both sides, Heartroot framing, and readability across all six districts.


## District topography rebuild — 29 December 2026

The first exact screenshots showed that a two-tier, 12px Observatory rise was too shallow to read as a hill at gameplay scale. The projection-only topography now uses three connected 16px terraces (48px maximum) around the orrery, with a low outer apron. Meadow, Market, Riverside and Woods keep lower quarter-level mounds (20px, 16px, 24px and 24px peaks). Water remains at level zero. These changes affect rendered elevation and bounds only; the 120×120 tile grid, collision, walkability, navigation and saved positions remain unchanged.
