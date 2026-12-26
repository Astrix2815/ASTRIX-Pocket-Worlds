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
