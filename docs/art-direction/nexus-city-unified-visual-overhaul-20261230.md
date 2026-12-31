# Nexus City unified artwork scale and 2.5D pass — 30 December 2026

## Asset inventory verified on the artwork source tree

The artwork source tree contains 183 raster image files with 140 unique Git blob contents; 28 groups are exact-content duplicates in legacy/public paths. The source set includes 72 numbered character sheets, 8 additional named NPC PNG sheets, 20 resident reference sheets, 20 Magnific resident sheets, 26 city source atlases, 10 runtime/reference art sheets and eight PixAI building source sheets. These are source/reference files, not 183 independent in-game sprites.

The current city runtime covers 80 canonical residents with 128×128, 26-frame rigs. 35 reviewed source rigs are loaded directly; 45 residents still use the native identity renderer pending source-mapping approval. The city has 20 stable, interior-bearing building IDs and 223 visual-only fixed fixtures, including 14 compact secondary house fronts that reuse the reviewed building atlas cells; four frame the Central Atrium perimeter. More files are not needed before the existing art library is fitted, scaled and placed consistently.

## One presentation contract

- The canonical visible resident/player body height is 84 screen-world pixels. Source rigs keep the (64,116) foot pivot and exclude the transparent 14px head margin (102px visible body); native characters are authored at 28px; imported avatars use their 108px crop height. All resolve to 84px.
- Desktop camera zoom is 1.20 and mobile zoom is 0.70. Projection metadata reads the same values as the live camera.
- Heartroot is reduced to 0.30× so it remains a landmark without dwarfing residents.
- Building texture fitting uses the same helper in both the building-art module and Play renderer; the separate renderer formula is removed.
- Small garden props, utility fixtures, trees, woodland trees and Heartroot each use explicit scale tokens. Scaling stays around established ground anchors.
- The grass renderer uses deterministic 8×8 macro-cells for connected flower, fern and moss beds; remaining tufts are sparse and winter highlights stay sage-green.

## Soft-isometric 2.5D terrain

The 32px logical navigation grid remains unchanged. The display is a 64×32 diamond projection, with a 20px per-level vertical step, maximum two levels, 2px pixel-art snapping, ground-contact depth sorting, upper-left lighting and visible side faces at height transitions. The six districts now have their own stepped terrain crowns/terraces; Riverside water remains level zero while its natural bank is raised. Paths, actors, buildings and fixtures use the same projected ground-point function, so their display heights stay aligned without moving saved world coordinates.

## Density and composition

Ground dressing favors connected plant clusters rather than isolated specks: meadow tufts occur more often, with fern/moss patches and connected flower beds layered over seasonal grass. District-specific flora signatures appear more frequently, with reeds constrained to water edges. Existing fixture artwork is displayed at a larger, explicit gameplay scale, including garden props and utility pieces. Fourteen small secondary house fronts now infill the Meadow, Market, Observatory, Riverside and Woods blocks, with four additional civic arcades framing the Central Atrium. They reuse the twenty reviewed Magnific building-atlas cells through the same 64x32 ground-anchor/foundation/depth pipeline as canonical buildings, at a reduced display scale. They remain visual-only, leaving the 20 canonical interiors, save data and collision grid unchanged.

## Compatibility and review boundary

This is an artwork/rendering pass only. It does not change the 120×120 logical map, 32px navigation/collision cells, resident IDs, resident schedules, resident anchors, gateways, building footprints, estate lots, interaction targets, save data, world clock, inventory, backend or multiplayer protocol. No source character identity is reassigned. The PR remains Draft until fresh desktop/mobile previews are inspected; no production merge or deployment is included.
