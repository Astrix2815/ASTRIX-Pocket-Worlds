# Nexus City — runtime building artwork integration

The eight original PixAI files remain intact in `images/build/` and are exposed in the frontend public tree by reusing the same Git blob objects (no additional binary copy in Git history).

- Four `2092839781952793032-*.png` sheets each contain four finished buildings. Their sixteen 2×2 quadrants become independent Phaser textures keyed by stable city-building IDs.
- Four `2092832707994616112-*.png` sheets contain modular architectural parts (doors, windows, roofs, columns, stained glass and clockwork). They are loaded and registered as transparent reusable component atlases, not misrepresented as completed building sprites.
- White background removal uses a border-connected flood fill; enclosed pale stone and plaster are preserved. Each finished crop is trimmed and displayed from a bottom-center ground anchor.
- Sixteen landmarks use the owner-provided raster artwork. Glasshouse Conservatory, Willow Cottage, Pinecrest A-Frame and Herbalist Cabin retain individual authored renderers until an exact visual match exists in the source sheets.
- Atlas loading is limited to Nexus City Play Mode. IDs, footprints, map grid, NPCs, gates and estate plots stay unchanged. Missing/failed images fall back to their existing dedicated renderer.
