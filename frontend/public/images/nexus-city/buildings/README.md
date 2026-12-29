# Nexus City building artwork

All twenty stable Nexus City building IDs now use individually selected cells from the existing Magnific 10×5 isometric building atlas as their primary runtime art.

At Play Mode startup, each cell is cropped inward using its stable cellIndex, border-connected paper is removed without keying enclosed pale masonry, and the result is pixel-quantized to the shared 32-colour palette and 2px step. The transparent canvas is registered as nexus-city-building-{id} and placed with a footprint-aware ground anchor.

- 20 stable building IDs mapped to 20 unique source cells.
- 20 hand-authored NexusBuildingBlueprint designs remain as safe runtime fallbacks if a source image cannot be loaded or cropped.
- Existing footprints, positions, interior assignments and collision remain unchanged.
- Building art shares the 64×32 isometric projection, 2px pixel step, 32-colour palette, ground contact and upper-left lighting.
- No standalone PNG exports are required; transparent textures are generated from the reviewed source atlas at runtime.

The exact source-cell mapping and runtime texture keys are recorded in manifest.json; the original atlas remains at ../source-atlases/magnific/buildings.jpg.
