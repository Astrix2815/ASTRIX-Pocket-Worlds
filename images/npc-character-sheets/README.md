# NPC Character Sheets — Production Source Library

This folder is a preserved design-reference and QA source library for the canonical 80 ASTRIX residents. Source images and compiled 26-frame rigs are not used by Nexus City Play Mode; every visible city resident is rendered by the native Phaser code renderer. The runtime keeps existing resident IDs, dialogue, schedules, home/work anchors and save data. Use these images only to study identity, costume, silhouette and role props when improving the code-drawn profiles.

## Source inventory

- **72 numbered PNG sheets** are preserved as the original production source library.
- **Eight dedicated named PNG sheets** (Marsh, Tinsel, Ginger, Peko, Sol, Mistral, Peri and Emberly) override their provisional numbered-sheet matches and bind to those existing NPC IDs.
- **Sixteen named JPEG review sheets** are retained as legacy visual references for the remaining residents. Berry, Bram, Puddle, Sprout and Wisp keep explicit approximation/review notes.
- **Twenty-two separate Magnific NPC sheets** live in `images/npc-magnific-sheets/`. They use their own multi-view/action-expression extraction path; they are not treated as another set of 20 NPC records.

## Numbered-sheet mapping

- Sheets 01–09 and 14–20 are mapped to the first sixteen canonical identities. Sheets 10–13 remain unassigned alternates.
- Sheets 21–60 are provisionally paired in roster order with Kiwi through Emberly. This is a role/name near-match, not a verified likeness mapping.
- The eight dedicated named PNG files replace provisional numbered-sheet matches for the eight residents listed above.
- Sheets 61–72 remain unassigned alternates. Do not attach them to a resident by sequence guess.

The seven remaining explicit identity-mapping review IDs are `npc_velvet`, `npc_saffron`, `npc_orbit`, `npc_thistle`, `npc_cinder`, `npc_echo` and `npc_fennel`. Aster and Postmark have role-aligned primary and supplemental boards; supplemental boards are parsed only into vacant expression/action slots, and runtime remains blocked until exact-head CI proves all 8/8 authored expressions and 8/8 authored actions for each.

## Runtime art contract

- Every canonical resident has a registered **128×128 WebP runtime rig** with **26 frames** and a shared bottom-foot pivot at **(64,116)**.
- The rig uses the shared ASTRIX pixel palette and two-pixel source-art grammar. Pixelated runtime copies are built from source images; uploaded originals remain unchanged.
- Directional views, expression overlays, action poses and detail panels occupy stable frame slots. Missing authored slots are filled with a same-character fallback and recorded in the generated `npc-art-build-report.json`; a fallback must never be reported as a unique source pose.
- The actor is rendered using the common foot anchor and pixel-snapped Phaser placement. The visual scale is an in-game tuning value, not a change to the 32×32 navigation/collision cell.

## Verification and review

The production build checks source dimensions, background removal, transparent bounds, palette reduction and foot alignment. The desktop/mobile Preview also checks that all **80 unique NPC sprite URLs** load and saves a contact sheet comparing the showcase, front-view and action frames. CI reports authored expression/action counts and lists incomplete source frames separately.

Before sign-off, review `nexus-city-npc-source-contact-sheet.png` against `frontend/src/game/world-characters.ts` and the individual source sheets. Review `nexus-city-npc-unassigned-alternates-contact-sheet.png` separately; those 16 files are alternates, not unassigned residents. Verify face/hair/outfit, species, height archetype, action identity and that no pose contains a second character or detached prop. Do not claim 80/80 likeness verification from the URL coverage check alone.

See `production-source-manifest.json`, `frontend/src/game/npc-character-art.ts` and `docs/art-direction/nexus-city-npc-raster-integration.md` for source-to-ID mapping and review status.


## Magnific multi-view extraction safeguards

Magnific sheets use per-sheet lower-row and supplemental-board detection. Supplemental boards now support independent 6- or 8-column grids and can fill only vacant expression/action slots, while the primary source keeps ownership of the five-view turnaround. Portrait panels feed the emotion lane; action slots require a tall full-character silhouette and a successful foot-rig validation. Missing or ambiguous source panels are recorded as same-character fallbacks rather than accepted as unique animation frames. Review the CI artifact nexus-city-magnific-26-frame-audit.png with npc-art-build-report.json before approving all 20 Magnific sheets.
