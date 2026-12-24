# Nexus City NPC raster-art integration

## Source provenance

- All 72 uploaded character production sheets are preserved unchanged at `images/npc_sheet_01_input_file_0.png` through `images/npc_sheet_72_input_file_71.png`.
- Twenty production sheets have now been matched to canonical residents: Mira, Pip, Mochi and Lumi from the four titled sheets, plus Comet, Maple, Cocoa, Daisy, Socks, Marsh, Tinsel, Ginger, Peko, Soda, Lilac, Oreo, Moonie, Rusty, Poppy and Sprinkles from the next verified role-matched batch.
- The build pipeline crops the full-body hero panel, removes only border-connected paper, preserves the shared 128×128 rig and foot pivot (64,116), and exports transparent WebP sprites. The 20 production source PNGs are not shipped to the browser as multi-megabyte design sheets.
- The existing 20 ID-named JPEG previews remain available for the first-20 residents. Five preview designs (`npc_bram`, `npc_puddle`, `npc_wisp`, `npc_berry`, `npc_sprout`) remain reference-only pending art correction.
- The remaining 52 PNG sheets are preserved unchanged and require canonical identity review before runtime assignment. The last eight may be alternates/revisions; they are not assigned by upload sequence.

## Runtime behavior

- 31 of 80 residents currently have runtime-eligible raster art: 15 named JPEG previews plus 16 additional production sheets (the first four production sheets replace the same four JPEG previews).
- Only NPC IDs present in the active world are loaded. Existing NPC IDs, dialogue, schedule, positions, walkability, save IDs and player data formats are unchanged.
- Production sprites are generated during frontend dev/build, loaded as transparent 128×128 textures, and share the established foot anchor. The remaining mapped JPEGs keep the safe browser cropper.
- Unmapped or flagged residents keep the existing renderer. Failed image processing/load falls back safely.
- No new AI generation or paid image credits are used.
