# NPC Character Sheets — Production Source Library

The repository contains 72 original PNG character sheets and 16 named JPEG review sheets. The build pipeline now prepares all 64 mapped PNG sheets as transparent 256×256 WebP sprites; the 16 named JPEGs are also eligible runtime references, giving the complete 80-NPC roster an artwork source.

## Mapping

- Sheets 01–09 and 14–20: mapped numbered production sources for the first sixteen canonical identities. Sheets 10–13 remain unassigned alternates.
- Sheets 21–60: forty additional sources provisionally paired in roster order with Kiwi through Emberly, using the canonical names, roles and petite/standard/tall archetypes.
- Eight dedicated named PNGs (Marsh, Tinsel, Ginger, Peko, Sol, Mistral, Peri and Emberly) override their provisional numbered-sheet matches and are bound to those existing NPC IDs.
- Sheets 61–72 remain unassigned alternates; do not guess them onto another resident.
- The sixteen named JPEGs are the review-source set for the other residents. Five (Berry, Bram, Puddle, Sprout and Wisp) remain explicitly marked as approximate references in `frontend/src/game/npc-character-art.ts`.

The 21–60 sequence is a practical role/name near-match, not a claim that every likeness is fully owner-verified. Compare the complete runtime crops against the role and palette in `frontend/src/game/world-characters.ts` during Preview and refine any mismatch.

## Runtime art contract

- The in-game actor rig is 256×256 with bottom foot pivot at (128,232), displayed at 0.36× for roughly 75–86px character height.
- Transparent WebP sprites are built from the PNG sheets with border-connected paper removal and trimmed bounds.
- The named JPEG references are cropped to the same runtime rig at load time.
- NPC IDs, positions, dialogue, schedules, player saves and collision remain unchanged.

See `production-source-manifest.json` for exact source-to-NPC mapping and review status.
