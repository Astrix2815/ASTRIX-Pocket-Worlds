# Nexus City — runtime building artwork integration

The eight original PixAI files remain intact in `images/build/` and are exposed in the frontend public tree by reusing the same Git blob objects (no additional binary copy in Git history).

- Four `2092839781952793032-*.png` sheets each contain four finished buildings. Their sixteen 2×2 quadrants become independent Phaser textures keyed by stable city-building IDs.
- Four `2092832707994616112-*.png` sheets contain modular architectural parts (doors, windows, roofs, columns, stained glass and clockwork). They are loaded and registered as transparent reusable component atlases, not misrepresented as completed building sprites.
- White background removal uses a border-connected flood fill; enclosed pale stone and plaster are preserved. Each finished crop is trimmed and displayed from a bottom-center ground anchor.
- The current runtime maps **all 20 stable building IDs to raster atlas-derived textures**: 16 PixAI quadrants plus four cells from `magnific/buildings.jpg` for Glasshouse Conservatory, Willow Cottage, Pinecrest A-Frame and Herbalist Cabin. `NEXUS_CITY_PROCEDURAL_SPECIALTIES` is empty. These are runtime-generated Phaser canvas textures, not 20 separate PNG files committed to `buildings/`; source-cell identity, crop edges and appearance still require close-up visual sign-off.
- Atlas loading is limited to Nexus City Play Mode. IDs, footprints, map grid, NPCs, gates and estate plots stay unchanged. Missing/failed atlas images are surfaced by the Preview checks; runtime texture assignment is tracked by the stable building ID.

## True 2.5D / soft-isometric pixel-art runtime contract

Nexus City uses a **2:1 isometric display projection** (64×32 visual diamonds) with gentle stepped elevation. It is not the previous flat top-down view with extra outlines. The saved world and navigation remain on the existing 120×120 logical grid; only the renderer maps those logical cells into the isometric display plane.

### 1. Logical grid versus display grid

- Navigation tile remains 32×32 logical world pixels. Collision, movement, NPC schedules, pathfinding, building footprints, gateways, estate plots, resident IDs and Player Save remain unchanged.
- Each logical cell is rendered as a 64×32 diamond. Projection: screenX = (gridX - gridY) × 32 + mapHeight × 32; screenY = (gridX + gridY) × 16 - elevationLevel × 18.
- The map projection is visual only. Never store projected screen coordinates back into a world document or cloud save.
- Terrain, props, plinths and effect geometry snap to a 2px pixel step. Character sprites remain upright pixel sprites anchored by their feet; do not rotate humanoids into diamonds or stretch them with the ground plane.
- Desktop uses 1× display scale; portrait mobile uses 0.5×, yielding a crisp 32×16 CSS diamond from the 64×32 world-art diamond.

### 2. Elevation, cliffs and terrain

- Each raised step is 18 display pixels. Maximum local elevation is two steps (36px), reserved for the Observatory Hill summit. Meadow Homes, Market Street, Central Atrium, Riverside and Whispering Woods use one gentle terrace step where the height mask defines it.
- Water stays at ground level. Elevated grass/sand/stone cells expose vertical faces on their south/east edges when the adjacent cell is lower. Faces must use a darker material shade and a narrow upper-left highlight.
- The top face is a true diamond polygon rasterized into 2px horizontal runs. It must not be a 32×32 square, and not a 2px border drawn around a square.
- Keep the path tops continuous and walkable; elevation is decorative for this phase. No invisible cliffs may block existing routes.
- Keep water bodies below the terrain surface; shoreline rims, bridges and waterfall/stream details can be added as dedicated layered pixel geometry, not painted as flat blue squares.

### 3. Buildings, roofs and depth

- All twenty stable building IDs and the original owner-supplied building artwork remain in use. Raster buildings are upright facade/roof sprites, placed on an isometric diamond foundation sized to their logical footprint.
- Foundation target: diamond footprint aligned to the 64×32 grid, 12px vertical front thickness, 2px light rim, and up to three 2px step lips at the front entrance.
- Houses must read as roof plane + wall/facade plane + visible side plane + foundation. The roof stays pixel-art; do not use smooth vector gradients or unpixelated HD overlays.
- Gateway portals render as small architectural pavilions: a one-cell diamond plinth, stone threshold, paired pillars, lintel, projecting pixel canopy and recessed violet/cyan doorway. Their logical interaction cells and IDs are unchanged.
- Depth sorting uses projected ground contact: depth = (logicalWorldX + logicalWorldY) / 2 in 32px-cell units. Sprite top Y never determines painter order. NPC/player feet can pass behind the north side and in front of the south side of structures.
- Street fixtures (fountains, stalls, bridges, benches, lamps, trees and crystals) use the same ground projection and depth anchor as the actors.
- Bridges should visibly span the water: elevated plank deck, front fascia, support piers and low rails. Keep a clear 2:1 top deck so NPCs and the player can walk across the existing route.

### 4. Characters and movement

- Player/NPC art remains upright at its native pixel proportions. The world transform changes each actor's ground anchor, not the character sprite itself.
- Keep the fixed 60Hz logical movement and collision. Walk target remains 96 logical world-pixels/second (3 cells/sec); hold Shift to run at 144px/sec (4.5 cells/sec).
- NPC routines and destination selection stay on logical grid cells; tween/render positions are transformed through the same isometric projection. Do not let a tween write projected coordinates into the canonical decoration or save data.
- Keep the original 80 character identities and user-provided art. The new default player avatar can use original ASTRIX silver/blue cyber styling, but must remain completely pixelated and must not replace a player's custom avatar or any NPC's authored design.

### 5. Camera, culling and responsive layout

- Camera target and world bounds must use projected coordinates and projected world bounds. A camera still centered on old orthographic coordinates will place the player off-centre.
- Terrain, side faces, building sprites, fixtures, NPCs and remote players must all use the same projected coordinate functions. Culling bounds must be computed in display space, including the extra elevation height and building overhang.
- The minimap is a logical map and should continue receiving logical cell/world coordinates; it should not be isometrically transformed a second time.
- Keep HUD and inventory in screen space, unaffected by the world projection.

### 6. Lighting and palette

- Use a consistent upper-left light. Top faces receive restrained warm/cool highlights; south/east vertical faces are visibly darker. Contact shadows fall right/down but never hide path readability.
- Keep the cozy natural palette: muted meadow greens, stone, packed-earth, warm timber, river teal and warm window light. ASTRIX violet/cyan/gold remain restrained accents.
- Every world asset remains pixel-rendered or pixel-quantized. No high-resolution smooth illustrations mixed directly into pixel scenes.

### Non-goals and compatibility

- Do not change the 120×120 logical world, 32px collision grid, save schema, NPC/gateway/estate IDs, routines, dialogue, or cloud persistence.
- Do not replace source artwork. The isometric renderer is a display layer around existing logical data and owner-provided artwork.


### Building-source assignment audit

The earlier atlas-to-building assignment has been corrected after directly inspecting the four PixAI finished-building sheets and the Magnific 10×5 building sheet. The current 20-ID assignment uses **11 selected PixAI quadrants and 9 selected Magnific cells**. In particular, the Magnific sheet now supplies the dome observatory (cell 6), clocktower (49), inn (39), curved-roof cottage (30), A-frame cabin (26), herbalist cabin (37), sunroom garden house (43), forest cottage (22), and glasshouse conservatory (28). The unused PixAI cells remain source assets and are not falsely marked as used.

This is a source-role audit, not a claim that the full-resolution crop is visually approved at gameplay zoom. The E2E contact sheet labels each stable building ID beside its source cell, and unit tests lock the unique mapping.


### Woodland props and room traversal

- The Nexus City fixture renderer supports atlas-backed tree silhouettes using the seven isolated nature textures. Each tree is anchored at the ground line, depth-sorted by its logical tile and culled with extended top bounds for its canopy.
- The current Whispering Woods grove has 24 visual-only tree fixtures in four rows. Unit tests ensure all seven nature variants appear and that fixture cells remain unique; no new collision or save-data entries are introduced.
- House interiors use the 13-cell interior atlas already registered for building families. The player enters a bounded 256×192 room-local navigation space, moves with keyboard or touch, and exits with E/Escape. Room-local movement never writes to the 120×120 city position or persistence layer.
