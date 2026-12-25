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
- Tree crowns use stepped multi-layer pixel silhouettes with visible trunks, not smooth circles.
- NPC labels appear only around the player; social interaction selection prefers a nearby NPC over nearby furniture.

## Source atlas inventory and handling

- The existing eight PixAI source atlases remain the authoritative building sources. The 16 complete raster building assignments and four named procedural specialties are unchanged by this pass.
- Two user-provided Gemini PNGs from the root-level upload commit are preserved byte-for-byte under `frontend/public/images/nexus-city/source-atlases/` as supplemental source files.
- They are intentionally classified as supplemental and not auto-cropped or used as runtime sprites until their contents have been visually reviewed. This avoids misclassifying UI, weather or scene concepts as building/NPC sprites.
- The 80 canonical NPC sprite sheets and their compiled runtime sprite atlases are not replaced by generic atlas characters.

## Runtime validation

The city preview E2E still checks all eight source atlas responses, all 80 runtime NPC sprite responses, all six districts, image-rendering pixelation, and the 12 social actions. Unit tests additionally enforce the grass-dominant layout and district reachability.
