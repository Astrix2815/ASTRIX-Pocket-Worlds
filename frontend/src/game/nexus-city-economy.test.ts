import {describe,expect,it} from 'vitest';
import {APP_LANGUAGES} from './language';
import {addInventoryItem,createDefaultInventory} from './inventory';
import {createDefaultEstateState} from './estate';
import {createDefaultFarmState} from './farm-state';
import {createDefaultNexusSkillProgress} from './nexus-skill-progress';
import {
  applyNexusCityEconomyAction,
  getNexusCityDayKey,
  getNexusCityEconomyOffers,
  NEXUS_CITY_ORDERS,
  NEXUS_CITY_CRAFT_RECIPES,
  NEXUS_CITY_CRAFT_STATION,
  NEXUS_CITY_CRAFT_GOODS,
  NEXUS_CITY_FESTIVAL_SERVICES,
  getNexusCityFestivalActivityTitle
} from './nexus-city-economy';
import { getNexusInteriorLayout } from './nexus-city-interiors';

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
      result.state,result.inventory,
      {action:'city-gather',buildingId:'city-building-greenhouse-02',interactionId:'seedling'},
      new Date('2026-12-27T16:30:00.000Z')
    );
    expect(duplicate).toMatchObject({ok:false,code:'CITY_GATHER_ALREADY_COLLECTED'});
    const tomorrow=applyNexusCityEconomyAction(
      result.state,result.inventory,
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
    expect(result.state).toBe(estate);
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
    expect(result.state.coins).toBe(2392);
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
    expect(sale.state.coins).toBe(2404);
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
    expect(first.state.coins).toBe(2442);
    expect(first.inventory.items).toEqual({});
    const again=applyNexusCityEconomyAction(
      first.state,first.inventory,
      {action:'city-order',buildingId:'city-building-market-workshop-07',interactionId:'oven',orderId:'bakery-morning-batch'},
      new Date('2026-12-27T16:45:00.000Z')
    );
    expect(again).toMatchObject({ok:false,code:'CITY_ORDER_ALREADY_COMPLETE'});
  });

  it('offers all twelve festival activities at their authored interior stations and event hours',()=>{
    const bloomlight=getNexusCityEconomyOffers(
      'city-building-greenhouse-02','seed-box',createDefaultInventory(),2400,'en',
      new Date('2026-03-20T03:00:00.000Z')
    );
    expect(bloomlight.some(item=>item.action.action==='city-festival'&&item.action.festivalId==='bloomlight')).toBe(true);
    const tooEarly=getNexusCityEconomyOffers(
      'city-building-greenhouse-02','seed-box',createDefaultInventory(),2400,'en',
      new Date('2026-03-20T02:59:00.000Z')
    );
    expect(tooEarly.some(item=>item.action.action==='city-festival')).toBe(false);
    const starfall=getNexusCityEconomyOffers(
      'city-building-observatory-09','telescope',createDefaultInventory(),2400,'en',
      new Date('2026-06-21T11:00:00.000Z')
    );
    expect(starfall.some(item=>item.action.action==='city-festival'&&item.action.festivalId==='starfall')).toBe(true);
    const harvest=getNexusCityEconomyOffers(
      'city-building-market-workshop-05','counter',createDefaultInventory(),2400,'en',
      new Date('2026-09-22T03:00:00.000Z')
    );
    expect(harvest.some(item=>item.action.action==='city-festival'&&item.action.festivalId==='harvest')).toBe(true);
    const snowglow=getNexusCityEconomyOffers(
      'city-building-riverside-inn-13','hearth',createDefaultInventory(),2400,'en',
      new Date('2026-12-20T10:00:00.000Z')
    );
    expect(snowglow.some(item=>item.action.action==='city-festival'&&item.action.festivalId==='snowglow')).toBe(true);

    const dates={
      bloomlight:new Date('2026-03-20T03:00:00.000Z'),
      starfall:new Date('2026-06-21T11:00:00.000Z'),
      harvest:new Date('2026-09-22T03:00:00.000Z'),
      snowglow:new Date('2026-12-20T10:00:00.000Z')
    } as const;
    for(const service of NEXUS_CITY_FESTIVAL_SERVICES){
      const offers=getNexusCityEconomyOffers(
        service.buildingId,service.interactionId,createDefaultInventory(),2400,'en',
        dates[service.id]
      );
      expect(offers.some(item=>item.action.action==='city-festival'&&
        item.action.festivalId===service.id),service.activityId).toBe(true);
    }
  });

  it('ships three distinct playable stations per festival and validates every station against an interior interaction',()=>{
    expect(NEXUS_CITY_FESTIVAL_SERVICES).toHaveLength(12);
    expect(new Set(NEXUS_CITY_FESTIVAL_SERVICES.map(item=>item.id+':'+item.activityId)).size).toBe(12);
    for(const festivalId of ['bloomlight','starfall','harvest','snowglow'] as const){
      const services=NEXUS_CITY_FESTIVAL_SERVICES.filter(item=>item.id===festivalId);
      expect(services,festivalId).toHaveLength(3);
      expect(new Set(services.map(item=>item.activityId)).size).toBe(3);
      for(const service of services){
        const layout=getNexusInteriorLayout(service.buildingId);
        expect(layout,service.buildingId).toBeDefined();
        expect(layout?.interactions.some(item=>item.id===service.interactionId),service.activityId).toBe(true);
      }
    }
  });

  it('provides twelve distinct localized names for the seasonal festival activities',()=>{
    expect(NEXUS_CITY_FESTIVAL_SERVICES).toHaveLength(12);
    const titles=new Set<string>();
    for(const service of NEXUS_CITY_FESTIVAL_SERVICES){
      for(const language of APP_LANGUAGES){
        const title=getNexusCityFestivalActivityTitle(service.activityId,language);
        expect(title.length,service.activityId+':'+language).toBeGreaterThan(2);
        expect(title,service.activityId+':'+language).not.toBe('Festival activity');
      }
      titles.add(getNexusCityFestivalActivityTitle(service.activityId,'en'));
    }
    expect(titles.size).toBe(12);
  });

  it('grants each festival station once per event day without blocking the other activities',()=>{
    const time=new Date('2026-03-20T03:00:00.000Z');
    const estate=createDefaultEstateState();
    const inventory=createDefaultInventory();
    const first=applyNexusCityEconomyAction(
      estate,inventory,
      {action:'city-festival',buildingId:'city-building-greenhouse-02',interactionId:'seed-box',festivalId:'bloomlight'},
      time
    );
    expect(first.ok).toBe(true);
    if(!first.ok)return;
    expect(first.inventory.items).toEqual({petal:2,seed:1});
    expect(first.inventory.harvestedNodes).toContain('nexus-city:festival:2026-03-20:bloomlight:city-building-greenhouse-02:seed-box');
    const secondStation=applyNexusCityEconomyAction(
      first.state,first.inventory,
      {action:'city-festival',buildingId:'city-building-greenhouse-02',interactionId:'seedling',festivalId:'bloomlight'},
      new Date('2026-03-20T10:30:00.000Z')
    );
    expect(secondStation.ok).toBe(true);
    if(!secondStation.ok)return;
    expect(secondStation.inventory.items.petal).toBe(4);
    const duplicate=applyNexusCityEconomyAction(
      secondStation.state,secondStation.inventory,
      {action:'city-festival',buildingId:'city-building-greenhouse-02',interactionId:'seed-box',festivalId:'bloomlight'},
      new Date('2026-03-20T10:30:00.000Z')
    );
    expect(duplicate).toMatchObject({ok:false,code:'CITY_FESTIVAL_ALREADY_CLAIMED'});
  });

  it('rejects an invented festival station and an out-of-hours gift claim',()=>{
    const state=createDefaultEstateState(),inventory=createDefaultInventory();
    const wrongStation=applyNexusCityEconomyAction(state,inventory,{
      action:'city-festival',buildingId:'city-building-observatory-09',interactionId:'telescope',festivalId:'bloomlight'
    },new Date('2026-03-20T03:00:00.000Z'));
    expect(wrongStation).toMatchObject({ok:false,code:'CITY_FESTIVAL_NOT_FOUND'});
    const closed=applyNexusCityEconomyAction(state,inventory,{
      action:'city-festival',buildingId:'city-building-greenhouse-02',interactionId:'seed-box',festivalId:'bloomlight'
    },new Date('2026-03-20T02:00:00.000Z'));
    expect(closed).toMatchObject({ok:false,code:'CITY_FESTIVAL_CLOSED'});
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
  it('offers Workshop recipes with translated outputs, ingredient checks and Crafting level gates',()=>{
    const state=createDefaultInventory();
    let supplied=createDefaultInventory();
    supplied=addInventoryItem(supplied,'petal',2).inventory;
    supplied=addInventoryItem(supplied,'thread',1).inventory;
    const offers=getNexusCityEconomyOffers(
      NEXUS_CITY_CRAFT_STATION.buildingId,
      NEXUS_CITY_CRAFT_STATION.interactionId,
      supplied,2400,'en',NOW,createDefaultFarmState(),createDefaultNexusSkillProgress()
    );
    expect(NEXUS_CITY_CRAFT_RECIPES).toHaveLength(9);
    expect(offers).toHaveLength(9);
    expect(offers[0]).toMatchObject({id:'craft-petal-bookmark',enabled:true});
    expect(offers[0]?.label).toContain('Petal bookmark');
    expect(offers.slice(1).every(offer=>!offer.enabled)).toBe(true);
    expect(offers[1]?.description).toContain('Crafting level 2');

    const levelTwo={...createDefaultNexusSkillProgress(),xp:{...createDefaultNexusSkillProgress().xp,crafting:380}};
    const unlocked=getNexusCityEconomyOffers(
      NEXUS_CITY_CRAFT_STATION.buildingId,
      NEXUS_CITY_CRAFT_STATION.interactionId,
      {schemaVersion:1,items:{wood:2,thread:2,glass_bead:1},harvestedNodes:[]},
      2400,'en',NOW,createDefaultFarmState(),levelTwo
    );
    expect(unlocked.find(offer=>offer.id==='craft-woven-lantern')?.enabled).toBe(true);
    expect(unlocked.find(offer=>offer.id==='craft-garden-stool')?.enabled).toBe(false);

    for(const language of APP_LANGUAGES){
      const localized=getNexusCityEconomyOffers(
        NEXUS_CITY_CRAFT_STATION.buildingId,
        NEXUS_CITY_CRAFT_STATION.interactionId,
        state,2400,language,NOW,createDefaultFarmState(),createDefaultNexusSkillProgress()
      );
      expect(localized).toHaveLength(9);
      expect(localized.every(offer=>offer.label.length>0&&offer.description.length>0)).toBe(true);
    }
  });

  it('offers and crafts Worldseed materials through the Artisan Guild recipes',()=>{
    const recipes=NEXUS_CITY_CRAFT_RECIPES.filter(recipe=>[
      'lumen-bookmark','moonlight-lantern','aurora-stool','resonance-chime','echo-bookmark'
    ].includes(recipe.id));
    expect(recipes).toHaveLength(5);
    const defaultSkills=createDefaultNexusSkillProgress();
    const levelEight={...defaultSkills,xp:{...defaultSkills.xp,crafting:10000}};
    for(const recipe of recipes){
      let inventory=createDefaultInventory();
      for(const [itemId,amount] of Object.entries(recipe.requirements)){
        inventory=addInventoryItem(inventory,itemId as never,amount??0).inventory;
      }
      const result=applyNexusCityEconomyAction(
        createDefaultEstateState(),inventory,
        {action:'city-craft',buildingId:NEXUS_CITY_CRAFT_STATION.buildingId,
          interactionId:NEXUS_CITY_CRAFT_STATION.interactionId,recipeId:recipe.id},
        NOW,createDefaultFarmState(),levelEight
      );
      expect(result.ok,recipe.id).toBe(true);
      expect(result.inventory.items[recipe.outputItemId]).toBe(1);
    }
    for(const language of APP_LANGUAGES){
      const offers=getNexusCityEconomyOffers(
        NEXUS_CITY_CRAFT_STATION.buildingId,NEXUS_CITY_CRAFT_STATION.interactionId,
        createDefaultInventory(),2400,language,NOW,createDefaultFarmState(),levelEight
      );
      for(const id of ['craft-lumen-bookmark','craft-moonlight-lantern','craft-aurora-stool','craft-resonance-chime','craft-echo-bookmark']){
        const offer=offers.find(item=>item.id===id);
        expect(offer?.label.length).toBeGreaterThan(0);
        expect(offer?.description.length).toBeGreaterThan(0);
      }
    }
  });

  it('crafts the server-defined recipe offline, consumes exact ingredients and respects skill gates',()=>{
    const estate=createDefaultEstateState();
    let inventory=createDefaultInventory();
    inventory=addInventoryItem(inventory,'petal',2).inventory;
    inventory=addInventoryItem(inventory,'thread',1).inventory;
    const action={action:'city-craft' as const,buildingId:NEXUS_CITY_CRAFT_STATION.buildingId,
      interactionId:NEXUS_CITY_CRAFT_STATION.interactionId,recipeId:'petal-bookmark'};
    const result=applyNexusCityEconomyAction(
      estate,inventory,action,NOW,createDefaultFarmState(),createDefaultNexusSkillProgress()
    );
    expect(result.ok).toBe(true);
    if(!result.ok)return;
    expect(result.inventory.items).toEqual({petal_bookmark:1});
    let lockedInventory=createDefaultInventory();
    lockedInventory=addInventoryItem(lockedInventory,'wood',2).inventory;
    lockedInventory=addInventoryItem(lockedInventory,'thread',2).inventory;
    lockedInventory=addInventoryItem(lockedInventory,'glass_bead',1).inventory;
    const locked=applyNexusCityEconomyAction(
      estate,lockedInventory,{...action,recipeId:'woven-lantern'},
      NOW,createDefaultFarmState(),createDefaultNexusSkillProgress()
    );
    expect(locked).toMatchObject({ok:false,code:'CRAFTING_LEVEL_REQUIRED'});
    let missingInventory=createDefaultInventory();
    missingInventory=addInventoryItem(missingInventory,'petal',1).inventory;
    const missing=applyNexusCityEconomyAction(
      estate,missingInventory,action,
      NOW,createDefaultFarmState(),createDefaultNexusSkillProgress()
    );
    expect(missing).toMatchObject({ok:false,code:'NOT_ENOUGH_MATERIALS'});
  });

  it('offers crafted-good buyback at the Market Hall ledger with fixed sale values',()=>{
    const inventory=addInventoryItem(createDefaultInventory(),'petal_bookmark',2).inventory;
    const offers=getNexusCityEconomyOffers('city-building-market-workshop-05','ledger',inventory,2400,'en',NOW);
    const crafted=offers.filter(offer=>offer.id.startsWith('sell-crafted-'));
    expect(crafted).toHaveLength(NEXUS_CITY_CRAFT_GOODS.length);
    expect(crafted.find(offer=>offer.id==='sell-crafted-petal_bookmark')?.enabled).toBe(true);
    expect(crafted.find(offer=>offer.id==='sell-crafted-woven_lantern')?.enabled).toBe(false);
    const sold=applyNexusCityEconomyAction(createDefaultEstateState(),inventory,{
      action:'city-sell-crafted',buildingId:'city-building-market-workshop-05',
      interactionId:'ledger',itemId:'petal_bookmark'
    },NOW);
    expect(sold.ok).toBe(true);
    if(sold.ok){expect(sold.inventory.items.petal_bookmark).toBe(1);expect(sold.state.coins).toBe(2402);}
  });


  it('keeps a ready crop and the original inventory when a harvest cannot fit',()=>{
    const estate=createDefaultEstateState();
    const inventory={...createDefaultInventory(),items:{petal:792,leaf:792,seed:792}};
    const farm={
      schemaVersion:1 as const,
      planters:{
        'garden-planter':{
          cropId:'sunroom-petal' as const,
          plantedDay:'2027-01-04',
          wateredDays:['2027-01-04','2027-01-05']
        }
      }
    };
    const result=applyNexusCityEconomyAction(
      estate,inventory,
      {action:'city-crop',buildingId:'city-building-garden-house-19',interactionId:'potting',step:'harvest'},
      new Date('2027-01-05T05:00:00.000Z'),farm
    );
    expect(result).toMatchObject({ok:false,code:'INVENTORY_FULL',farm});
    expect(result.inventory).toBe(inventory);
    expect(result.farm).toEqual(farm);
  });

});
