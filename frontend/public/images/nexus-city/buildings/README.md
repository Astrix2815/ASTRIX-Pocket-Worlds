# Nexus City building artwork

All twenty Nexus City landmarks are rendered at runtime with Phaser Graphics through drawNexusBuilding and the twenty unique blueprints in frontend/src/game/nexus-building-art.ts.

The original Magnific 10×5 building atlas and its 20 selected source-cell coordinates are preserved as archived design provenance in manifest.json and source-atlases/. They are not loaded or displayed in Play Mode.

- 20 stable building IDs; 20 distinct blueprint silhouettes.
- Existing footprints, positions, interior assignments and collision remain unchanged.
- Live geometry uses the shared 2px pixel step, 32-colour palette, ground contact and upper-left lighting.
- No standalone runtime PNGs are generated; the artwork is painted in code.
