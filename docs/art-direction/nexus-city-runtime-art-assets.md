# Nexus City — runtime building artwork integration

The eight original PixAI files remain intact in `images/build/` and are exposed in the frontend public tree by reusing the same Git blob objects (no additional binary copy in Git history).

- Four `2092839781952793032-*.png` sheets each contain four finished buildings. Their sixteen 2×2 quadrants become independent Phaser textures keyed by stable city-building IDs.
- Four `2092832707994616112-*.png` sheets contain modular architectural parts (doors, windows, roofs, columns, stained glass and clockwork). They are loaded and registered as transparent reusable component atlases, not misrepresented as completed building sprites.
- White background removal uses a border-connected flood fill; enclosed pale stone and plaster are preserved. Each finished crop is trimmed and displayed from a bottom-center ground anchor.
- Sixteen landmarks use the owner-provided raster artwork. Glasshouse Conservatory, Willow Cottage, Pinecrest A-Frame and Herbalist Cabin retain individual authored renderers until an exact visual match exists in the source sheets.
- Atlas loading is limited to Nexus City Play Mode. IDs, footprints, map grid, NPCs, gates and estate plots stay unchanged. Missing/failed images fall back to their existing dedicated renderer.

## Soft 2.5D pixel-art runtime contract

Nexus City uses a **light orthographic 2.5D presentation**, not a full isometric coordinate system. The goal is the cozy depth of a farm-town RPG while keeping the current map readable, navigable and compatible with existing saves.

### World grid and projection

- Navigation, collisions, building footprints, NPC anchors, gateways and estate plots remain on the existing 32×32 world-pixel cell. Do not remap the 120×120 city to 64×32 diamonds.
- Source terrain remains 16×16 pixels rendered at exact 2×. The shared character contract remains a 16×32 native footprint, foot pivot at (8,31), with the existing 2× presentation for the procedural avatar.
- All world-authored geometry snaps to the 2px pixel step. Keep Phaser texture smoothing disabled and keep camera zoom on integer-compatible values (desktop 1×, portrait mobile 0.5×).
- Depth sorting uses each actor or prop's ground-contact Y, not the top of its sprite. Building textures stay bottom-centre anchored; residents can pass behind the north side and in front of the south side.

### Shallow elevation and lighting

- This is an orthographic illusion: visual elevation is an 8px step, with no more than 16px of decorative height in a small local feature. It does not alter collision or the saved tile document.
- Use 2px bevel/rim strips on terrain transitions. Keep the upper/left rim lighter and the lower/right edge darker; use subdued edge alpha rather than a heavy black outline.
- Structure side faces target 8px. A house or landmark may expose a short stone/timber foundation, roof eaves and one readable side plane; avoid tall continuous cliffs that obscure paths or NPCs.
- Lighting is consistently upper-left. Contact shadows fall about 6px right and 8px down, around 0.18 alpha. Use the same direction for houses, trees, benches, bridges, lamps and planters.
- Bridges must read in three layers: water/contact shadow, supports and a 6–8px front fascia, then a 2px-gridded wood deck and low rails. Keep the walking surface clear.

### Movement and animation tuning

- Walking target: 96 world pixels/second = 3 tiles/second. Hold Shift to run at 144 pixels/second = 4.5 tiles/second. Diagonal movement remains normalized so it is not faster than straight movement.
- Four-frame walk cycle: 8 FPS. Running uses a 10 FPS cadence. Keep the existing fixed 60Hz simulation and collision checks; the animation cadence must not change save positions or collision resolution.
- NPCs keep their authored routines, emotion states and current blink timing. Idle breathing stays subtle; do not replace the character-specific art with one shared placeholder.

### Palette and character-art guardrails

- The world remains warm and natural: meadow greens, muted stone, packed-earth paths, timber, warm window light and river teal. ASTRIX violet/cyan/gold remain small landmarks and UI accents, not a full-world neon wash.
- Player/NPC art stays fully pixel-rendered or pixel-quantized on the shared grid. Do not place unpixelated high-resolution character art, vector outlines or smooth gradients directly into the world.
- A Silver-Wolf-inspired player look should be an original ASTRIX design language (silver/blue hair, asymmetric techwear, cyan-violet accessory accents), not a direct copy. Preserve the identities, costumes and source-art mappings of the existing resident cast.

### Non-goals

- No full isometric conversion, no 64×32 diamond collision grid, no changes to the 120×120 map, stable NPC IDs, routines, dialogue, gateway IDs, estate plots or Player Save schema.
- No wholesale replacement of the owner's building or character artwork. Raster assets remain the source of truth; procedural pixel art is a fallback or a finishing layer only.
