# Player Save v8 — Nexus World Systems

Player Save v8 is an additive JSON envelope upgrade. It does not require a new Neon table or SQL migration because the existing cloud record stores the complete validated save document as JSONB. The nested Friend Adventure section is now schema v4; the outer save remains v8.

## New worldSystems section

`worldSystems` is versioned independently and contains:
- `activityProgress`: one bounded town-date ledger, or null before the first activity is recorded.
- `worldseedGarden`: six canonical Worldseed plots and the unlocked species list.
- `worldseedJournal`: at most 128 bounded harvest records.
- `creatorStudio`: bounded private memory/shot notes, albums, clip storyboards and lookbooks.
- `museumGalleryLayouts`: up to eight account-bound Curio gallery layouts, with canonical Curio IDs and unique gallery pedestal positions.

Museum layouts contain only pseudonymous linked-account IDs, canonical Curio IDs, gallery/pedestal positions and timestamps; a fresh signed Bot ownership snapshot is still required before an exhibit is rendered. The combined section is limited to 384 KiB. The complete player save retains its 512 KiB cap.

## Migration guarantees

- Existing v7 records keep profile, relationship/quest progress, Storybook, NPC conversations, inventory, estate, Farm v1, WorldClock and Player Character collection. Friend Adventure v1-v3 migrate losslessly to v4: seeds, active/completed quests, friendship bonds, reply history and gift totals are preserved, while a new per-town-day gift/reply ledger starts empty.
- v7 receives an empty Worldseed/Garden/Creator/Daily Life section. Existing v2-v6 records follow their existing migration path and then receive the same defaults.
- A legacy v7 local storage key is removed only after the v8 document has been serialized and stored successfully.
- A malformed current v8 save is preserved in the existing recovery key before any replacement is attempted.
- Old isolated activity, garden and Creator Studio localStorage values are imported only when the v8 sub-section is empty; Garden emptiness also checks unlocked species, not only planted plots or journal entries. A conflicting legacy Garden is retained as a recovery copy and is removed only when the committed v8 Garden is semantically identical or the import has completed successfully.
- Cloud upload/download uses the existing versioned Player Save client, so the new section travels with the same explicit user-controlled sync and optimistic concurrency workflow.

## Server validation and authority

The Neon Function validates every Friend Adventure v4 field and daily ledger, activity mission, action ID, garden plot, species ID, hybrid parent, harvest entry and Creator Studio reference. Daily gift/reply caps use the saved simulated UTC+7 town date rather than the device clock. Unknown plots/species, duplicate IDs, dangling album asset references, unsupported visibility values, oversized arrays and oversized documents are rejected.

Generic client writes cannot change server-managed inventory, coins, estate, Farm v1 or the WorldClock. A v7-to-v8 migration must preserve all those sections byte-for-byte. A v8 update may modify only validated player-owned non-economy sections. Economy mutations still go through the existing server-authored estate/inventory transactions.

## Current limitations

- World systems now travel with the explicitly uploaded/downloaded cloud Player Save, but there is no automatic background sync.
- Activity progress remains informational and does not grant rewards.
- Worldseed harvest journal entries do not mint Pocket Inventory items or currencies.
- Creator records are metadata, not uploaded photo files or rendered videos.
- Museum placements remain scoped to the linked ASTRIX Curio account and local layout until a separate visitor/profile model is designed.
- Co-op shared objectives and synchronized server-side task progress remain separate work.

## Tests

- Frontend tests cover v7->v8 migration (including inner Friend Adventure v3->v4), legacy v2-v6 migration, social daily-ledger persistence, unified world systems round-trips and strict garden/creator validation.
- Neon Function tests cover v8 and nested Friend Adventure v4 schema validation, v7->v8 upload, economy and WorldClock immutability and rejection of forged world-system payloads.
