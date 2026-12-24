# Nexus City NPC raster-art integration

## Source provenance

- All 72 uploaded NPC production sheets are preserved at `images/npc_sheet_01_input_file_0.png` through `images/npc_sheet_72_input_file_71.png`. They contain turnaround views, expressions, action poses and accessory callouts; they are design sheets, not runtime sprites.
- The first four sheets visibly identify themselves as Mira, Pip, Mochi and Lumi. Those four images are exposed to the frontend as `npc_mira-production-sheet.png`, `npc_pip-production-sheet.png`, `npc_mochi-production-sheet.png` and `npc_lumi-production-sheet.png`.
- The four confirmed production sheets replace the earlier JPEG preview for those same NPCs. Their large hero panel is cropped with the title band excluded, border-connected paper removal, preserved aspect ratio and the shared 128×128 foot pivot (64,116).
- The existing 20 ID-named JPEG sheets remain available for the first-20 residents. Five quality flags (`npc_bram`, `npc_puddle`, `npc_wisp`, `npc_berry`, `npc_sprout`) remain reference-only.
- The remaining 68 PNG sheets are preserved unchanged. Their canonical NPC mapping requires visual identity verification; upload sequence numbers are not NPC IDs and must not be assigned by filename order.

## Runtime behavior

- Only NPC IDs present in the active world are loaded.
- NPC identity, dialogue, schedule, coordinates, walkability and save IDs are unchanged.
- Confirmed raster art is cropped to the same 128×128 rig; movement, depth, labels, bubbles and routines continue through existing PlayScene containers.
- Unmapped or flagged residents keep the existing renderer. Failed image load/crop falls back safely.
- Original source files are never overwritten. No new generated art or paid image credits are used.

## Current coverage

- 15 of 80 residents have runtime-eligible named raster sheets; four now use the larger production-sheet source.
- Five first-20 preview sheets remain flagged for correction.
- All 72 new PNG sources are preserved on the feature branch; 68 still require canonical identity matching before runtime assignment.
