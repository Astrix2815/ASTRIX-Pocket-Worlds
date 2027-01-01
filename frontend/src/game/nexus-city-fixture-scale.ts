import type { CityFixtureType } from './world-art';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

/**
 * Every procedural city fixture has an explicit size class. Keeping this
 * exhaustive prevents newly introduced props from silently rendering at 1×
 * while neighboring assets use the shared gameplay scale.
 */
export const NEXUS_CITY_FIXTURE_DISPLAY_SCALES: Readonly<Record<CityFixtureType,number>> = Object.freeze({
  lamp:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  bench:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  fountain:NEXUS_CITY_VISUAL_SCALE.fixtureLarge,
  'market-stall':NEXUS_CITY_VISUAL_SCALE.fixtureLarge,
  planter:NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  bridge:NEXUS_CITY_VISUAL_SCALE.fixtureLarge,
  sign:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  shrub:NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'flower-bed':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  rock:NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  reeds:NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  banner:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  fence:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  waterfall:NEXUS_CITY_VISUAL_SCALE.fixtureLarge,
  tree:NEXUS_CITY_VISUAL_SCALE.tree,
  'astral-crystal':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'star-lantern':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'astral-orrery':NEXUS_CITY_VISUAL_SCALE.fixtureLarge,
  'cafe-table':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'notice-board':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'flower-cart':NEXUS_CITY_VISUAL_SCALE.fixtureLarge,
  fern:NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'mushroom-cluster':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'flower-arch':NEXUS_CITY_VISUAL_SCALE.fixtureLarge,
  'festival-bunting':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'pumpkin-crate':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  snowman:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'star-map-table':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'harvest-crate':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'herb-patch':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'wildflower-island':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  cattails:NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'fallen-log':NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'mossy-stone':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'clover-patch':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'lily-pad':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'berry-bush':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'world-tree':NEXUS_CITY_VISUAL_SCALE.heartroot,
  'residential-house':NEXUS_CITY_VISUAL_SCALE.buildingFit,
  songbird:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  butterfly:NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  rabbit:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  squirrel:NEXUS_CITY_VISUAL_SCALE.fixtureMedium,
  'pond-fish':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'bird-nest':NEXUS_CITY_VISUAL_SCALE.fixtureSmall,
  'firefly-cluster':NEXUS_CITY_VISUAL_SCALE.fixtureSmall
});

export function getNexusCityFixtureDisplayScale(type:CityFixtureType):number {
  return NEXUS_CITY_FIXTURE_DISPLAY_SCALES[type];
}
