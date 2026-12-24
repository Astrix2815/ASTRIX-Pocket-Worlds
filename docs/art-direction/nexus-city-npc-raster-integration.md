# Nexus City NPC raster-art integration

## Source provenance

- The 20 ID-named JPEG sheets are preserved under `images/npc-character-sheets/` and served to the game through the matching `frontend/public/images/npc-character-sheets/` paths.
- Their IDs, names, palettes and body archetypes come from the source manifest. Five sheets were flagged for design corrections (`npc_bram`, `npc_puddle`, `npc_wisp`, `npc_berry`, `npc_sprout`) and remain reference-only.
- Fifteen unflagged preview sheets are cropped at runtime into transparent 128×128 rig textures. The crop uses the front-facing full-body panel, border-connected paper removal, a preserved aspect ratio and the shared foot pivot (64,116).
- The 72 larger production sheets are tracked separately in the NPC production-sheet catalog PR. Only the first three are confirmed by visible headings; the others remain unmapped until their canonical identities are reviewed. They are not used as runtime sprites by filename order.

## Runtime behavior

- Only NPC IDs present in the active world are loaded.
- NPC identity, dialogue, schedule, coordinates, walkability and save IDs are unchanged.
- Mapped residents use their raster preview for idle display and horizontal mirroring; movement, depth, labels, bubbles and routines continue through the existing PlayScene containers.
- Unmapped or flagged residents keep the existing renderer. A failed image load or crop also falls back safely.
- Original JPEG/PNG reference files are never overwritten. No new generated art or paid image credits are used.

## Current coverage

Fifteen named raster previews are runtime-eligible out of the 80-resident city roster. Five named previews require art correction, and the remaining production sheets still require canonical identity review before assigning them to the other residents.
