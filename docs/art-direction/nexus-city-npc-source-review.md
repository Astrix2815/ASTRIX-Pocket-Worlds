# Nexus City NPC source-to-roster visual review

This audit preserves all existing NPC IDs, save keys, home positions, schedules and dialogue. It does not silently assign artwork to a different resident.

## Owner review required

| Stable NPC ID | Current source sheet | Visible motif | Roster role | Status |
|---|---|---|---|---|
| npc_aster | `npc_sheet_49_input_file_48.png` | Harvest basket and gathered produce | Rooftop astronomer | Confirm source prompt |
| npc_velvet | `npc_sheet_50_input_file_49.png` | Masonry/stoneworking tools and blocks | Velvet-cloak tailor | Confirm source prompt |
| npc_saffron | `npc_sheet_51_input_file_50.png` | Flute-playing musician | Spice-garden keeper | Confirm source prompt |
| npc_orbit | `npc_sheet_54_input_file_53.png` | Drink/barrel market worker | Observatory mechanic | Confirm source prompt |
| npc_thistle | `npc_sheet_56_input_file_55.png` | Shoreline and seashell props | Forest herbalist | Confirm source prompt |
| npc_cinder | `npc_sheet_57_input_file_56.png` | Green field explorer and travel tools | Kiln/pottery artist | Confirm source prompt |
| npc_postmark | `npc_sheet_58_input_file_57.png` | Gardening and watering props | Keeper of lost letters | Confirm source prompt |
| npc_echo | `npc_sheet_59_input_file_58.png` | Needlework/textile props | Plaza sound collector | Confirm source prompt |
| npc_fennel | `npc_sheet_60_input_file_59.png` | Rain/umbrella motif | Bakery gardener | Confirm source prompt |

These are visible mismatches, not proof that a source belongs to another NPC. Keep the IDs and current source references stable until the original character prompts or owner-approved mapping is available.

## Runtime source tiers

- 64 production PNG sheets are required to contain all eight authored expression cells and eight authored action cells.
- 16 older named JPEGs remain legacy review-reference sheets. The build report records any missing authored cells per NPC.
- Empty runtime slots are populated only from that same NPC's front-view head crop, an authored expression already present, an authored action, or that same NPC's front/full-body view.
- The report keeps `missingEmotionFrames` and `missingActionFrames` separate from `fallbackEmotionFrames` and `fallbackActionFrames`. A populated fallback is not counted as original authored art.

## Acceptance

- Do not change stable NPC IDs or player data to fix art-source mistakes.
- Do not borrow another character's face, body, prop or outfit.
- Preserve the shared 32-colour palette, 2px source-pixel alignment, transparent background and common 128px foot-pivot rig.
- Reconcile the nine flagged mappings against their original prompts before marking them confirmed.


## Visual re-review of the 20 older Magnific NPC sheets — 2026-12-28

All twenty 1024px review sheets were opened and inspected, rather than relying only on filenames or manifest metadata. The collection has a consistent polished chibi/anime character-sheet language and strong canonical identity cues, but it is not itself a pixel-art runtime sprite atlas. It remains a design reference for the existing 2px/32-colour game rigs.

| Character | Visual review |
|---|---|
| Mira | Strong front/side/back identity and recognizable violet guide outfit; keep as the visual anchor for Mira only. |
| Pip | Clear tinkerer silhouette, goggles, mint work coat and tool props; preserve these details in the rig. |
| Mochi | Clear baker identity, pink apron, brown hair and food props; preserve the petite proportions. |
| Lumi | Strong stargazer identity, blue hooded star cloak and telescope/star accessories. |
| Fern | Strong garden-keeper identity, green hair and layered leaf/green outfit; watering/plant props fit the role. |
| Bram | Rust-red long coat and dark hair are clear, but the turnaround does not read distinctly taller than standard residents; retain the tall archetype and correct the rig proportion, not the ID. |
| Nori | Clear river courier identity with teal coat, blue hair, bag and water accessories. |
| Tofu | Clear cloud-dreamer identity with silver hair, cream/blue outfit and cloud motif; preserve petite scale. |
| Kiko | Strong fox-like forest scout silhouette, orange coat and tail; keep the same species cues across every animation. |
| Puddle | Confirmed severe mismatch: top-row turnaround is a humanoid green-haired pond sprite, while lower action panels switch to a frog-like creature. The canonical humanoid turnaround should anchor every action pose unless the owner later specifies otherwise. |
| Wisp | Confirmed expression/identity drift: some lower-row panels change face/hair treatment and one panel diverges in costume. Lock every expression to the pale lavender-haired night-light identity. |
| Sunny | Clear yellow/orange gardener design with watering can and plant basket; good role readability. |
| Biscuit | Clear sleepy dog-like café helper with bread and apron; preserve animal ears/muzzle and sleepy face. |
| Pebble | Clear petite geologist with grey hair, magnifier and crystal/mineral props; good role readability. |
| Berry | Berry basket and magenta palette identify the role, but the hairstyle/accessory silhouette overlaps the dark-haired violet/gold visual family used by Mira. Increase berry-picker costume cues without changing Berry's canonical face or identity. |
| Clover | Clear green wanderer silhouette, leaf-pattern coat and travel backpack; keep distinct from Fern and Sprout. |
| Miso | Clear noodle-chef identity with tied-up hair, orange cook jacket, apron, bowls and utensils. |
| Button | Clear tailor identity with violet hair, lilac dress/apron and sewing tools; preserve the simple silhouette. |
| Sprout | Confirmed extra-character defect: one action panel contains a second character. Every panel must contain exactly one Sprout. |
| Bubbles | Clear bath-time inventor identity with lavender hair, goggles, aqua lab coat and bubble/soap props. |

### Correction queue and generation limit

- Puddle, Sprout and Wisp require corrected sheets anchored to their own original reference.
- Bram needs a clearer tall-body turnaround; the logical rig remains 128×128 with the same foot pivot, but the character's body proportions can be adjusted within that rig.
- Berry needs stronger berry-picker silhouette cues while preserving face, hair colour family and stable identity.
- A Magnific correction batch was attempted on 2026-12-28 using the original five sheets as references. Magnific rejected it before generation because today's free Auto text-to-image allowance is exhausted (zero uses remain until 00:00 UTC); no credits were charged and no retry was made. Keep the five original review sheets unchanged until the free allowance resets or another explicitly available model is approved.

Do not mark any of these five as corrected or owner-approved yet.


## Frame-level NPC safety pass — 29 December 2026

The latest generated build report (schema v8) was inspected from the downloadable CI build rather than inferred from the 26-frame atlas count. It contains 80 rigs, but only 60 source grids provide all 8 authored expressions and 8 authored actions; overall the current 80-sheet library yields 516/640 authored expressions and 550/640 authored actions. Missing slots are filled only from the same resident's own face/front/action frame and remain marked as fallback.

The lower-row panel classifier has now been corrected for three identity-risk sheets:

- **Puddle**: preserve the humanoid pond-sprite turnaround as the body identity. Exclude the frog-like lower-row panels from actor/action and accessory discovery; retain the small umbrella close-up as a detail. Action slots now fall back to Puddle's own front-view humanoid instead of switching species.
- **Wisp**: retain only lower panels 0 and 3 as the visually consistent pale lavender-haired night-light poses. Exclude panels 1, 2 and 4 because their face/costume treatment drifts from the canonical sheet.
- **Sprout**: retain four single-character action panels and exclude panel 1, which contains two characters.

Browser QA now asserts the exact ignored-panel lists and authored action counts from the generated build report. This does **not** claim that the original source sheets have been corrected: the five Magnific sheets remain owner-review items, and no AI image-generation call was made. The source originals and stable NPC IDs remain unchanged.


## Role-guided native rescue portraits — 29 December 2026

Nine numbered source pairings visibly conflict with canonical occupation: Aster (harvest basket vs astronomer), Velvet (masonry vs tailor), Saffron (musician vs spice gardener), Orbit (market drink seller vs observatory mechanic), Thistle (shoreline shells vs herbalist), Cinder (field explorer vs potter), Postmark (watering props vs letter keeper), Echo (needlework props vs sound collector), and Fennel (rain/umbrella motif vs bakery gardener).

These nine residents now receive distinct hand-authored native pixel identities from the canonical roster palette and role: star-chart mantle, tailor kit, herb sprig/apron, brass observatory gear, pressed-herb cloak, terracotta kiln apron, letter satchel, sound recorder/tuning bell, and bakery-herb basket respectively. Their numbered source images remain unchanged and archived as provisional references. They are **not** promoted into the 35 source-rig allow-list, and the production source mapping is not rewritten.

This is a runtime identity rescue, not an owner-approved correction to the original source sheets. A future art-source replacement should still preserve the canonical face, palette, costume silhouette and all 26 rig frames.
