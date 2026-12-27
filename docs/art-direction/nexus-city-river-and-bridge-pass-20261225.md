# Nexus City visual overhaul — river, bridge and terrain pass

This pass closes a world-logic mismatch found during review: the Riverside district had a small pond, while two bridge props were placed on grass and did not cross water.

## Updated
- A continuous, one-cell-wide creek now flows from the Riverside pond through the southern greenway.
- Both bridge decks are placed on actual water cells and are the only water-crossing cells allowed by the navigation grid.
- Riverside and Whispering Woods approach paths now route through their respective bridge crossings.
- The bridge art is redrawn as a 64×32 isometric diamond with a visible front fascia, stone abutments and corner railings.
- Unit tests verify that the two bridge cells are walkable over water, adjacent creek cells remain blocked, and both the live collision checks and cached BFS grid agree.
- Existing district IDs, 120×120 world size, spawn, 80 NPC IDs, 20 building IDs and nine portals remain unchanged.

## Still requiring visual sign-off
- Review the current CI screenshot set at full camera scale on desktop and mobile.
- Review the two new Gemini atlases and the new Magnific terrain/road atlas as images before slicing or promoting any of their components to runtime textures.
- Verify all building facades and modular parts against the intended 2.5D scale and ensure no sprite is placed as a raw high-resolution illustration.
