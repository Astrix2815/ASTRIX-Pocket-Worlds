# Nexus City visual overhaul — 25 December 2026

## Current audit

The CI #1902 visual preview exposed four concrete problems in the playable map:
- oversized sand and stone fields made districts read as hard color blocks instead of a planted town;
- several avenue and loop layers overlapped into broad paved bands;
- tree crowns were made from smooth overlapping ovals, so woodland read as repeated circles;
- every NPC carried an always-visible nameplate, competing with the actual characters and scenery;
- raster buildings sat on large, empty grey top planes that read as floating display bases.

## Locked world contract

- Keep the 120×120 logical world, 32px collision/navigation grid, schema version 1, and spawn (65,65).
- Keep the 64×32 projected ground diamond, 2px integer pixel step, existing elevation field and water-at-ground rule.
- Preserve all 80 canonical NPC IDs, their source art, schedules, dialogue, home/work/social anchors, 9 gateway IDs and four estate plot IDs.
- Keep the main world palette meadow-first: green grass, warm earth, stone paths, timber and water. Lavender/cyan/gold are accents for portals, celestial objects and the observatory only.
- Roads are narrow one-cell paths; plazas are compact courts. Gardens, trees and flowers occupy the visual space between routes.
- All buildings must visually touch the ground plane. Foundations use natural grass/stone layers and a small entrance step, not a blank grey slab.
- Whispering Woods now uses 24 separately depth-sorted tree sprites extracted from the seven nature-atlas silhouettes. Their positions form four staggered rows around the clearing; small procedural tree art remains a safe fallback if a source texture is unavailable.
- NPC labels appear only around the player; social interaction selection prefers a nearby NPC over nearby furniture.

## Source atlas inventory and handling

- The existing eight PixAI source atlases remain the authoritative building sources. The current renderer now maps all 20 stable building IDs to runtime-generated raster textures: 11 selected quadrants from the four completed PixAI sheets and nine role-matched cells from the Magnific building atlas. No procedural specialty fallback is registered. The source-to-ID mapping has been visually audited against the source atlases; crop edges, palette and ground-anchor quality still require the generated contact sheet and gameplay close-up review.
- Two user-provided Gemini PNGs from the root-level upload commit are preserved byte-for-byte under `frontend/public/images/nexus-city/source-atlases/` as supplemental source files.
- Gemini atlas 01 is visually audited and runtime-cropped as seasonal ambient VFX. Gemini atlas 02 is a UI/icon reference sheet and stays out of terrain/NPC rendering until individual UI glyphs are selected and checked.
- The 80 canonical NPC sprite sheets and their compiled runtime sprite atlases are not replaced by generic atlas characters.

## Runtime validation

The current city preview E2E checks 17 runtime source-atlas responses, all 80 unique NPC sprite responses, all six districts, pixel-rendering behavior, building/NPC coverage, and the 12 social actions. The 20 NPC Magnific sheets are source inputs; missing expression/action cells are reported separately from same-character fallbacks. Unit tests additionally enforce the grass-dominant layout and district reachability.


## Building atlas reassignment

The building source assignment has now been checked against the actual atlas imagery. The current 20 runtime sprites use 11 PixAI quadrants and nine distinct Magnific building cells; repeated or role-mismatched source assignments are rejected by unit tests and the desktop Preview exports `nexus-city-building-contact-sheet.png`. Magnific cells provide the distinct dome observatory, clocktower, inn, curved cottage, A-frame, herbalist cabin, sunroom and woodland-cottage silhouettes, while the PixAI sheets retain the larger facades and civic landmarks. This is still runtime atlas extraction, not 20 committed standalone PNG files.


## Added woodland and walkable interiors

- Whispering Woods now places 24 large tree fixtures in four staggered rows. Their atlas textures are keyed deterministically across all seven available nature variants, anchored at ground contact, depth-sorted against actors and camera-culled using the full canopy height. The fixtures remain visual-only; no collision cells or saved world decorations are added.
- House interaction now opens a walkable interior mode over the matched room-atlas image. The player can move with WASD/arrow keys or the mobile D-pad inside a bounded room floor. The room actor uses the player's custom avatar when available, otherwise the common ASTRIX character rig. E/Interact, Escape or the close control returns to Nexus City.
- Interior coordinates are transient and do not change the 120×120 city position or player save document. E2E checks movement in both desktop and mobile projects, confirms bounds, and verifies the city position is identical after exiting.
