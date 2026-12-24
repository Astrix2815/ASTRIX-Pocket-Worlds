# Nexus City building sprites

This folder is the approved destination for the 20 AI-generated static Nexus City building sprites.

- Keep one isolated building per PNG.
- Use the exact filenames in `manifest.json`; names match the stable runtime building IDs.
- Preserve full-resolution alpha PNG masters. Do not place screenshots, contact sheets, JPGs or images with scenic backgrounds here.
- Expected source: square, preferably 1024×1024 or higher, same three-quarter elevated camera and ground-anchor convention.
- The runtime implementation will switch from the temporary procedural house renderer to these images only after all 20 files pass visual and technical checks.
- This does not affect player-built estate assets or the collision/navigation grid.

Generation prompts: `docs/art-direction/nexus-city-ai-sprite-production-pack.md`.
