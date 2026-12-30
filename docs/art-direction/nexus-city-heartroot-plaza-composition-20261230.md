# Nexus City — Heartroot plaza and district dressing pass (2026-12-30)

## Scope

This pass fixes a visible gameplay-composition problem found in the PR #156 desktop/mobile CI screenshots. Heartroot was positioned well away from the Central Atrium's starting camera and its raw 704×720 drawing dominated the view when nearby. The district scene also lacked small gathering details around several shop, garden and rest approaches.

## Changes

- Keep all stable fixture IDs, but move `nexus-world-tree` beside the Central Atrium's central spawn at `(68,68)`, rather than leaving the landmark on the southeast edge of the square.
- Keep the original 704×720 Heartroot source artwork and render it at 0.5× around the root contact point. Camera culling uses the same scaled bounds, so the crown is not clipped or left on-screen after its graphic is hidden.
- Reposition the existing bird, nest, butterfly and squirrel fixtures around the Heartroot canopy without adding new collision objects.
- Add nine small Heartroot garden fixtures, plus focused rest, light, planter and biome details in Market Street, Meadow Homes, Riverside, Observatory Hill and Whispering Woods.
- Keep the added props in `NEXUS_CITY_FIXTURES` only. They are Phaser visual fixtures, not persisted WorldDocument decorations.

## Compatibility

- No changes to the 120×120 world dimensions, schema v1, 32px walkability/collision grid, spawn, resident IDs/positions, gateway IDs/positions, estate plots, player saves or backend.
- Existing Heartroot, wildlife and district fixture IDs remain stable.
- All fixture coordinates stay unique and inside the map; the existing 24-tree roster remains unchanged.

## Acceptance

- Heartroot appears in the Central Atrium camera neighborhood and remains visually larger than a resident without obscuring the plaza.
- Root/canopy bounds used for camera culling equal the scaled render bounds.
- CI verifies the nine Heartroot garden props and added per-district dressing are renderer-only and do not enter the saved world document.
- Review the updated desktop and mobile screenshots at gameplay zoom before approving the visual pass.
