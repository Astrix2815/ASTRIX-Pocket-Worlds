# NPC Character Sheets — Production Source Library

This library contains 72 original PNG character sheets. The runtime art pipeline prepares 64 as individual transparent 128×128 WebP sprites.

## Mapping

- Sheets 01–20: existing mapped character set (Mira, Pip, Mochi, Lumi, Comet through Sprinkles).
- Sheets 21–64: provisionally paired in roster order with Kiwi through Emberly (NPCs 37–80), using canonical names, role descriptions and petite/standard/tall body archetypes.
- Sheets 65–72: retained as unassigned alternate/reference material until their printed identity labels are reviewed.
- Five older named JPEG previews (Berry, Bram, Puddle, Sprout and Wisp) remain reference-only because their earlier review flags have not been cleared.

The 21–64 pairing is a practical near-match, not a claim of exact visual identity. Compare each rendered NPC against the role and palette in `frontend/src/game/world-characters.ts` during Preview and refine any mismatch.

## Runtime art contract

- The in-game actor rig remains 128×128.
- Transparent WebP sprites share the bottom foot pivot at (64,116).
- The sprite builder crops the hero panel, removes only border-connected paper, trims transparent bounds and preserves the full character silhouette.
- NPC IDs, positions, dialogue, schedules, player saves and collision remain unchanged.

See `production-source-manifest.json` for exact source-to-NPC mapping and review status.
