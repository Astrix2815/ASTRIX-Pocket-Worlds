# ASTRIX Pocket Worlds — Nexus City Art Direction

## Visual direction
Keep the existing **28×44 anime-chibi character sprites exactly as they are**. Their hair silhouettes, faces, palettes, proportions and signature accessories are not part of this environment pass.

Upgrade the world around them into an original **ASTRIX Nexus City**: a lived-in multiverse town that mixes warm, hand-crafted pixel environments with ASTRIX's astral technology and portal fantasy. Classic top-down pixel-life/adventure games are a broad readability reference only. Do not copy another game's art, maps, building designs, character designs, UI or exact palette.

## City composition
- Use a ring canal and four walkable bridges to give the city a memorable silhouette.
- Connect districts with a broad main boulevard, secondary streets, cobbled cross-streets and a central pedestrian plaza.
- Give the city recognisable neighbourhoods: residential blocks, a market quarter, garden/park paths, a public fountain and multiverse gateway forecourts.
- Place gateways across the city rather than clustering all of them in one room.
- Populate streets and public spaces with a varied resident cast. Keep NPCs on walkable land, reserve building footprints and let them wander locally without entering water or walking through house walls.

## Environment pixel language
- Grass is continuous, softly varied and dotted with small tufts or occasional wildflower pixels. Do not outline every tile as a raised block.
- Water uses layered blue-green tones, short ripple strokes and sparse bright glints. Tile patterns are deterministic across clients.
- Stone paths use irregular cobbles with subtle grout; plaza paths use warm ochre and restrained grain clusters.
- Trees have broad stepped canopies, multiple leaf tones, visible trunks and contact shadows.
- Houses use individually varied roof/wall colors, readable frontages, doors, divided windows, awnings and shop signs.
- Street furniture adds scale and life: lamps, benches, planters, market stalls, wayfinding signs, bridges and a central fountain.
- Keep ASTRIX's identity in magical fixtures and UI accents: indigo #10111B / #191B2B, astral violet #9B7BFF and cyan #55C8E8.

## Depth and performance
- Keep the world grid at 32px and all saved world/player data formats unchanged.
- Sort buildings and street fixtures by their ground anchor so residents and players naturally pass in front of or behind them.
- Use lightweight procedural pixel clusters and deterministic hashes. No per-frame texture generation, expensive post-processing or new third-party assets.
- City-only fixtures are part of the shared starter-city renderer and are intentionally separate from player-owned world documents.

## Compatibility and acceptance
- Existing NPC character art and character ids remain unchanged.
- Existing world JSON, workspace documents, multiplayer coordinates and player-save schema remain unchanged.
- Player and NPC movement cannot cross water or the visible footprint of a house.
- All gateway cells are walkable; bridges connect canal crossings.
- Typecheck, unit tests, production build and desktop/mobile browser smoke tests pass.
- A real-device mobile performance pass is still required before making a 60 FPS/30 FPS claim.
