import { describe, expect, it } from 'vitest';
import { getNexusInteriorLayout } from './nexus-city-interiors';
import {
  isNexusMarketArcadeLaunchInteraction,
  NEXUS_MARKET_ARCADE_BUILDING_ID,
  NEXUS_MARKET_ARCADE_INTERACTION_ID
} from './nexus-city-frontage-interiors';

describe('Market Arcade Hall integration', () => {
  it('authors three distinct interaction stations in the named arcade frontage', () => {
    const layout = getNexusInteriorLayout(NEXUS_MARKET_ARCADE_BUILDING_ID);
    expect(layout).toBeDefined();
    expect(layout).toMatchObject({
      buildingId: NEXUS_MARKET_ARCADE_BUILDING_ID,
      title: 'Market Arcade Hall',
      kind: 'shop'
    });
    expect(layout!.interactions.map((item) => item.id)).toEqual([
      NEXUS_MARKET_ARCADE_BUILDING_ID + '-arcade-cabinet',
      NEXUS_MARKET_ARCADE_BUILDING_ID + '-arcade-scoreboard',
      NEXUS_MARKET_ARCADE_BUILDING_ID + '-ticket-counter'
    ]);
  });

  it('launches only from the arcade cabinet, never from the score board or prize counter', () => {
    expect(NEXUS_MARKET_ARCADE_INTERACTION_ID)
      .toBe(NEXUS_MARKET_ARCADE_BUILDING_ID + '-arcade-cabinet');
    expect(isNexusMarketArcadeLaunchInteraction(
      NEXUS_MARKET_ARCADE_BUILDING_ID,
      NEXUS_MARKET_ARCADE_INTERACTION_ID
    )).toBe(true);
    expect(isNexusMarketArcadeLaunchInteraction(
      NEXUS_MARKET_ARCADE_BUILDING_ID,
      NEXUS_MARKET_ARCADE_BUILDING_ID + '-arcade-scoreboard'
    )).toBe(false);
    expect(isNexusMarketArcadeLaunchInteraction(
      NEXUS_MARKET_ARCADE_BUILDING_ID,
      NEXUS_MARKET_ARCADE_BUILDING_ID + '-ticket-counter'
    )).toBe(false);
    expect(isNexusMarketArcadeLaunchInteraction(
      'market-shopfront-row-08',
      NEXUS_MARKET_ARCADE_INTERACTION_ID
    )).toBe(false);
    expect(isNexusMarketArcadeLaunchInteraction(
      NEXUS_MARKET_ARCADE_BUILDING_ID,
      'arcade-cabinet'
    )).toBe(false);
  });
});
