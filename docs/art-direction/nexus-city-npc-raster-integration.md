# Nexus City NPC raster-art integration

## Canonical roster and source provenance

- The canonical world roster remains **80 NPCs**. The eight recently supplied named PNGs are artwork for existing identities, not eight new NPC records: Marsh, Tinsel, Ginger, Peko, Sol, Mistral, Peri and Emberly.
- All 72 numbered source PNGs remain preserved unchanged in `images/`. Eight dedicated PNG sheets have also been copied into this PR branch at `images/npc_<name>-character-sheet.png` and are now the preferred source for their matching NPC IDs.
- The build uses 64 full-body production sheets: 56 of the numbered sheets plus the eight dedicated named sheets. The dedicated sheets replace provisional sequence-based matches for the eight characters above.
- Sixteen numbered sheets remain unassigned alternates: sheets 10–13 and 61–72. They are kept in the repository but are not guessed onto another character.
- The 16 named JPEG sheets remain preserved as source art for the other residents. They are compiled into their own transparent WebP runtime sprites; they are no longer cropped as JPEGs on the browser render thread. Five previews (Bram, Puddle, Wisp, Berry and Sprout) retain review notes as approximate references rather than guaranteed exact likenesses.

## Runtime behavior

- All **80 of 80** canonical residents have a registered, runtime-eligible WebP runtime sprite: 64 from the production PNG sheets plus 16 compiled from the named JPEG source sheets. Every resident now uses the same transparent 256×256 rig and `(128,232)` foot pivot.
- The build script removes only border-connected paper, isolates the large full-body hero component rather than taking a fixed multi-pose crop, and places each figure on the shared 256×256 rig with foot pivot `(128,232)`. It does not ship the multi-megabyte source sheets to the browser as runtime character art.
- Existing NPC IDs, positions, schedules, dialogue, walkability, save IDs and player-data formats remain unchanged. Only art-source selection changes.
- Desktop/mobile E2E coverage requests all 80 unique runtime art URLs and checks HTTP 200 responses plus the `80/80` loaded-art coverage marker.
- The 16 unused numbered sheets remain alternates; crop quality and likeness still require visual approval in the new desktop/mobile Preview. The five approximate JPEG-reference designs remain clearly marked for owner art review. No paid image generation is used.

## Nexus City building artwork status

- The city has 20 stable building identities with dedicated, distinct architectural blueprints and renderer geometry.
- 16 finished illustrations are extracted as runtime sprites from four completed-building atlas sheets. Four deliberately unmatched specialist silhouettes (Glasshouse Conservatory, Willow Cottage, Pinecrest A-Frame and Herbalist Cabin) remain on their own authored vector renderers rather than being replaced with an incorrect generic building.
- Four modular component atlases are preserved and registered as transparent runtime textures for reusable architectural parts.
- There are still no 20 separate exported per-building PNG files. The 20 IDs are represented by 16 atlas-derived raster sprites plus four unique procedural specialty renderers. Keep that distinction explicit in Preview approval and release notes.
