/**
 * Nexus City ecosystem artwork inventory for PR #144.
 * Runtime art uses the shared cozy 16-bit pixel grammar in world-art.ts.
 * Fixtures are visual-only: never convert them into collision cells, resident
 * anchors, building footprints, navigation blockers or saved world state.
 *
 * Botanical families: broadleaf, pine, blossom, willow, autumn gold, frost,
 * fern, mushroom clusters, shrubs, flower beds, reeds, mossy rock and planters.
 * Seasonal event dressing: Bloomlight flower arches; Starfall star-map tables,
 * crystals and orrery; Harvest produce and pumpkin crates; Snowglow snowmen,
 * frost canopy and cool lantern highlights.
 * District material language: Meadow Homes uses ferns and herb planters;
 * Market Street uses bunting, crates, stalls and flower carts; Central Atrium
 * uses lanterns, benches and flower borders; Riverside uses reeds, willow and
 * stone terraces; Observatory Hill uses star maps and restrained cool accents;
 * Whispering Woods uses layered crowns, mushrooms and mossy understory.
 *
 * Keep new sprites deterministic by identity seed, on WORLD_ART_STYLE.pixelStep,
 * with upper-left highlights, grounded shadows and no native vector curves.
 */
export const NEXUS_CITY_ARTWORK_FAMILIES = Object.freeze({
  botanical: ['broadleaf','pine','blossom','willow','autumn-gold','frost','fern','mushroom','shrub','flower-bed','reeds','mossy-rock','planter','herb-patch','wildflower-island','cattails','fallen-log','mossy-stone','clover-patch','lily-pad','berry-bush'],
  festival: ['bloomlight','starfall','harvest','snowglow'],
  props: ['flower-arch','festival-bunting','pumpkin-crate','harvest-crate','snowman','star-map-table','star-lantern','astral-orrery'],
  wildlife: ['songbird','bird-nest','butterfly','squirrel','rabbit','pond-fish','firefly-cluster','fox','owl','hedgehog','cat','duck','dragonfly'],
  districts: ['meadow-homes','market-street','central-atrium','riverside','observatory-hill','whispering-woods']
} as const);
