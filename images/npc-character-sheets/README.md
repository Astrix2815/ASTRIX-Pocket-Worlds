# NPC Character Sheets — Production Source Library

The repository contains 72 original PNG character sheets and 16 named JPEG review sheets. The build pipeline now prepares all 64 mapped PNG sheets as transparent 256×256 WebP sprites; the 16 named JPEGs are also eligible runtime references, giving the complete 80-NPC roster an artwork source.

## Mapping

- Sheets 01–20: existing mapped character set (Mira, Pip, Mochi, Lumi, Comet through Sprinkles).
- Sheets 21–64: provisionally paired in roster order with Kiwi through Emberly (NPCs 37–80), using canonical names, role descriptions and petite/standard/tall body archetypes.
- Sheets 65–72: retained as unassigned alternate/reference material until their printed identity labels are reviewed.
- The five previously flagged named JPEGs (Berry, Bram, Puddle, Sprout and Wisp) are now enabled as approximate references, following the owner's acceptance of near-matches based on each NPC's role and description. Their review notes remain visible in `frontend/src/game/npc-character-art.ts`; replace or refine them if a later visual check shows a material mismatch.

The 21–64 pairing is a practical near-match, not a claim of exact visual identity. Compare rendered NPCs against the role and palette in `frontend/src/game/world-characters.ts` during Preview and refine any mismatch.

## Runtime art contract

- The in-game actor rig is 256×256 with bottom foot pivot at (128,232), displayed at 0.36× for roughly 75–86px character height.
- Transparent WebP sprites are built from the PNG sheets with border-connected paper removal and trimmed bounds.
- The named JPEG references are cropped to the same runtime rig at load time.
- NPC IDs, positions, dialogue, schedules, player saves and collision remain unchanged.

See `production-source-manifest.json` for exact source-to-NPC mapping and review status.
