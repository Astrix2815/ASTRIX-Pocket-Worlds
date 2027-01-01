# Worldseed harvest → Pocket Inventory integration (2027-01-01)

Worldseed harvests now grant one item corresponding to the harvested species. The crop is consumed, its journal entry is written and the inventory item is added in a single Player Save v8 update. If the 24-slot/99-stack inventory cannot accept the item, the harvest is rejected without consuming the crop or writing a journal entry.

Harvest item IDs are validated against the canonical inventory catalogue and have localized names/descriptions in EN, VI, JA, ZH-CN, HI and KO. Glass Daisy uses the existing `glass_bead` item ID. No coins, Farm v1 data, cloud schema or Player Save version are changed.
