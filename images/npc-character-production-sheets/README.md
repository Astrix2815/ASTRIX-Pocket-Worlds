# NPC production sheets (72 source images)

This directory preserves the 72 PNG character-production sheets uploaded in the `chillchill1825-png-patch-9` branch.

## What is included

- 72 high-resolution PNG character design sheets.
- Front / three-quarter / side / back views where present.
- Expression grids and action-pose panels (idle, walking, running, waving, and character-specific poses).
- A machine-readable manifest with file size, source blob SHA, roster coverage notes, and identity-review status.

## Integration status

These are **production reference sheets, not runtime sprites**. They contain paper/grid backgrounds, labels, multiple character views, expressions, and props. Do not point Phaser at the full sheets as in-world sprites.

The game roster contains 80 canonical NPC IDs. There are 72 source sheets (a numerical shortfall of eight), but the filenames are generic input-file indexes and do not establish canonical identity. The first three images visibly identify themselves as Mira, Pip, and Mochi. The remaining images must be matched against the actual NPC roster before any ID mapping is committed. Sheet 21 looks like a kiwi-gatherer design, but that visual clue alone is not sufficient to assign an ID.

## Runtime conversion contract

Keep the established character rig at 128×128 logical pixels with a foot pivot at (64,116). For each confirmed character:

1. Record per-sheet crop rectangles for the chosen idle/front, back, left/right, and action poses.
2. Remove the paper/grid background without erasing thin hair, accessories, props, or outlines.
3. Normalize the ground-contact point to the shared foot pivot; do not stretch characters to force a fit.
4. Export optimized transparent frames and register them against the canonical NPC ID.
5. Validate that all 80 residents retain their existing IDs, schedules, positions, dialogue, and save references.

No NPC IDs or game data are changed by this asset-library PR. No generated images or paid image credits are required.
