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

- The eight PixAI source atlases remain preserved building sources: four full-building 2×2 sheets (16 candidate complete sprites) and four modular component sheets. The current runtime manifest maps all 20 stable building IDs to 20 unique cells in the Magnific 10×5 `buildings.jpg` atlas; the PixAI cells are not currently assigned to those IDs. Unique-cell coverage is verified, but semantic building-role approval remains pending for the eight rows listed in `nexus-city-runtime-art-assets.md`. Do not remap IDs or cells without source-prompt/owner review.
- Two user-provided Gemini PNGs from the root-level upload commit are preserved byte-for-byte under `frontend/public/images/nexus-city/source-atlases/` as supplemental source files.
- Gemini atlas 01 is visually audited and runtime-cropped as seasonal ambient VFX. Gemini atlas 02 is a UI/icon reference sheet and stays out of terrain/NPC rendering until individual UI glyphs are selected and checked.
- The 80 canonical NPC sprite sheets and their compiled runtime sprite atlases are not replaced by generic atlas characters.

## Runtime validation

The current city preview E2E checks 17 runtime source-atlas responses, 23 approved NPC source-rig responses (HTTP 200), 57 native-fallback residents, all six districts, pixel-rendering behavior, building/NPC coverage, and the 12 social actions. All 80 original NPC sheets and compiled 26-frame WebP rigs are preserved and audited in CI contact sheets; only 23 identities with exact or review-cleared source mappings are loaded into Nexus City. Five flagged sheets, 12 numbered mappings awaiting owner confirmation, and 40 provisional mappings remain on the native renderer. Missing authored expression/action cells remain distinct from same-character fallback frames.


## Building atlas reassignment

The current 20 runtime sprites use 20 unique Magnific building-atlas cells and are extracted at runtime, not committed as 20 standalone PNG files. CI exports `nexus-city-building-contact-sheet.png`, all 16 existing PixAI full-building quadrants, and all 50 Magnific source cells so semantic mapping can be checked side by side. The eight uncertain building roles remain explicitly marked for source-prompt/owner review; the catalog does not auto-approve or silently reassign any source.


## Added woodland and walkable interiors

- Whispering Woods now places 24 large tree fixtures in four staggered rows. Their atlas textures are keyed deterministically across all seven available nature variants, anchored at ground contact, depth-sorted against actors and camera-culled using the full canopy height. The fixtures remain visual-only; no collision cells or saved world decorations are added.
- House interaction now opens a walkable interior mode over the matched room-atlas image. The player can move with WASD/arrow keys or the mobile D-pad inside a bounded room floor. The room actor uses the player's custom avatar when available, otherwise the common ASTRIX character rig. E/Interact, Escape or the close control returns to Nexus City.
- Interior coordinates are transient and do not change the 120×120 city position or player save document. E2E checks movement in both desktop and mobile projects, confirms bounds, and verifies the city position is identical after exiting.
