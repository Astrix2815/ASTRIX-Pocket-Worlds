import {describe,expect,it} from 'vitest';
import {APP_LANGUAGES} from './language';
import {createDefaultInventory} from './inventory';
import {createDefaultEstateState} from './estate';
import {
  applyNexusCityEconomyAction,
  getNexusCityDayKey,
  getNexusCityEconomyOffers,
  NEXUS_CITY_ORDERS
} from './nexus-city-economy';

const NOW=new Date('2026-12-27T09:00:00.000Z');

describe('Nexus City daily interior economy',()=>{
  it('uses the Nexus City UTC+7 town date rather than the device UTC date',()=>{
    expect(getNexusCityDayKey(new Date('2026-12-26T18:00:00.000Z'))).toBe('2026-12-27');
    expect(getNexusCityDayKey(new Date('2026-12-27T16:59:59.000Z'))).toBe('2026-12-27');
    expect(getNexusCityDayKey(new Date('2026-12-27T17:00:00.000Z'))).toBe('2026-12-28');
  });

  it('offers only the server-authored gathering station for a known building and interaction',()=>{
    const offers=getNexusCityEconomyOffers(
      'city-building-greenhouse-02','seedling',createDefaultInventory(),2400,'en',NOW
    );
    expect(offers).toHaveLength(1);
    expect(offers[0]?.action).toEqual({
      action:'city-gather',buildingId:'city-building-greenhouse-02',interactionId:'seedling'
    });
    expect(getNexusCityEconomyOffers(
      'city-building-observatory-09','telescope',createDefaultInventory(),2400,'en',NOW
    )).toEqual([]);
  });

  it('gathers the fixed resource drops once per town day and records a dated node key',()=>{
    const result=applyNexusCityEconomyAction(
      createDefaultEstateState(),createDefaultInventory(),
      {action:'city-gather',buildingId:'city-building-greenhouse-02',interactionId:'seedling'},NOW
    );
    expect(result.ok).toBe(true);
    if(!result.ok)return;
    expect(result.inventory.items).toEqual({leaf:1,petal:1});
    expect(result.inventory.harvestedNodes).toEqual([
      'nexus-city:gather:2026-12-27:city-building-greenhouse-02:seedling'
    ]);
    const duplicate=applyNexusCityEconomyAction(
      result.estate,result.inventory,
      {action:'city-gather',buildingId:'city-building-greenhouse-02',interactionId:'seedling'},
      new Date('2026-12-27T16:30:00.000Z')
    );
    expect(duplicate).toMatchObject({ok:false,code:'CITY_GATHER_ALREADY_COLLECTED'});
    const tomorrow=applyNexusCityEconomyAction(
      result.estate,result.inventory,
      {action:'city-gather',buildingId:'city-building-greenhouse-02',interactionId:'seedling'},
      new Date('2026-12-27T17:00:00.000Z')
    );
    expect(tomorrow.ok).toBe(true);
  });

  it('rejects a client-invented station and does not mutate the previous economy state',()=>{
    const estate=createDefaultEstateState(),inventory=createDefaultInventory();
    const result=applyNexusCityEconomyAction(
      estate,inventory,
      {action:'city-gather',buildingId:'city-building-observatory-09',interactionId:'telescope'},
      NOW
    );
    expect(result).toMatchObject({ok:false,code:'CITY_GATHER_NOT_FOUND'});
    expect(result.estate).toBe(estate);
    expect(result.inventory).toBe(inventory);
  });

  it('enforces the bag slot limit atomically when gathering',()=>{
    const inventory=createDefaultInventory();
    inventory.items.wood=2375;
    const result=applyNexusCityEconomyAction(
      createDefaultEstateState(),inventory,
      {action:'city-gather',buildingId:'city-building-greenhouse-02',interactionId:'seedling'},
      NOW
    );
    expect(result).toMatchObject({ok:false,code:'INVENTORY_FULL'});
    expect(result.inventory).toBe(inventory);
    expect(inventory.harvestedNodes).toEqual([]);
  });

  it('buys a market pack at the published price without requiring land ownership',()=>{
    const result=applyNexusCityEconomyAction(
      createDefaultEstateState(),createDefaultInventory(),
      {action:'city-buy-stock',buildingId:'city-building-market-workshop-05',interactionId:'counter',materialId:'wood',packs:1},
      NOW
    );
    expect(result.ok).toBe(true);
    if(!result.ok)return;
    expect(result.estate.coins).toBe(2392);
    expect(result.inventory.items.wood).toBe(10);
  });

  it('sells one complete pack at half the market price and rejects partial packs',()=>{
    const estate=createDefaultEstateState();
    const inventory={...createDefaultInventory(),items:{wood:10}};
    const sale=applyNexusCityEconomyAction(
      estate,inventory,
      {action:'city-sell-stock',buildingId:'city-building-market-workshop-05',interactionId:'ledger',materialId:'wood'},
      NOW
    );
    expect(sale.ok).toBe(true);
    if(!sale.ok)return;
    expect(sale.estate.coins).toBe(2404);
    expect(sale.inventory.items.wood).toBeUndefined();
    const partial=applyNexusCityEconomyAction(
      estate,{...inventory,items:{wood:9}},
      {action:'city-sell-stock',buildingId:'city-building-market-workshop-05',interactionId:'ledger',materialId:'wood'},
      NOW
    );
    expect(partial).toMatchObject({ok:false,code:'NOT_ENOUGH_MATERIALS'});
  });

  it('fulfills fixed recipes once per day and ignores client-supplied rewards',()=>{
    const estate=createDefaultEstateState();
    const inventory={...createDefaultInventory(),items:{leaf:4,petal:2}};
    const first=applyNexusCityEconomyAction(
      estate,inventory,
      {action:'city-order',buildingId:'city-building-market-workshop-07',interactionId:'oven',orderId:'bakery-morning-batch',reward:999999} as never,
      NOW
    );
    expect(first.ok).toBe(true);
    if(!first.ok)return;
    expect(first.estate.coins).toBe(2442);
    expect(first.inventory.items).toEqual({});
    const again=applyNexusCityEconomyAction(
      first.estate,first.inventory,
      {action:'city-order',buildingId:'city-building-market-workshop-07',interactionId:'oven',orderId:'bakery-morning-batch'},
      new Date('2026-12-27T16:45:00.000Z')
    );
    expect(again).toMatchObject({ok:false,code:'CITY_ORDER_ALREADY_COMPLETE'});
  });

  it('keeps every order explicitly pinned to a valid building station',()=>{
    expect(NEXUS_CITY_ORDERS).toHaveLength(4);
    expect(new Set(NEXUS_CITY_ORDERS.map(order=>order.id)).size).toBe(4);
    for(const order of NEXUS_CITY_ORDERS){
      expect(order.buildingId.startsWith('city-building-')).toBe(true);
      expect(order.reward).toBeGreaterThan(0);
      expect(Object.keys(order.requirements).length).toBeGreaterThan(0);
    }
  });

  it('localizes all economy offer wording in all six app languages',()=>{
    for(const language of APP_LANGUAGES){
      const offers=getNexusCityEconomyOffers(
        'city-building-market-workshop-05','counter',createDefaultInventory(),2400,language,NOW
      );
      expect(offers).toHaveLength(6);
      for(const offer of offers){
        expect(offer.label.length).toBeGreaterThan(0);
        expect(offer.description.length).toBeGreaterThan(0);
      }
    }
  });
});
