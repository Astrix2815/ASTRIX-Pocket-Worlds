import {describe,expect,it} from 'vitest';
import {createDefaultEstateState} from './estate';
import {createDefaultInventory,type InventoryState} from './inventory';
import {
  applyNexusCityEconomyAction,
  getNexusCityEconomyOffers,
  getNexusCityPlanterState,
  NEXUS_CITY_PLANTER,
  type NexusCityCropStep
} from './nexus-city-economy';

const {buildingId,interactionId}=NEXUS_CITY_PLANTER;
// 2027-01-10 and 2027-01-11 in the UTC+7 town.
const DAY1=new Date('2027-01-10T02:00:00.000Z');
const DAY1_LATE=new Date('2027-01-10T16:59:00.000Z');
const DAY2=new Date('2027-01-10T17:00:00.000Z');
const seeded=():InventoryState=>({...createDefaultInventory(),items:{seed:1}});

function run(inventory:InventoryState,step:NexusCityCropStep,now:Date){
  return applyNexusCityEconomyAction(createDefaultEstateState(),inventory,
    {action:'city-crop',buildingId,interactionId,step},now);
}
function ok(inventory:InventoryState,step:NexusCityCropStep,now:Date):InventoryState{
  const result=run(inventory,step,now);
  if(!result.ok)throw new Error(result.code);
  return result.inventory;
}
function code(inventory:InventoryState,step:NexusCityCropStep,now:Date):string{
  const result=run(inventory,step,now);
  expect(result.inventory).toBe(inventory);
  return result.ok?'OK':result.code;
}

describe('Nexus City garden planter',()=>{
  it('grows over two town days and yields one harvest',()=>{
    let inventory=ok(seeded(),'plant',DAY1);
    expect(inventory.items.seed).toBeUndefined();
    inventory=ok(inventory,'water',DAY1);
    expect(code(inventory,'water',DAY1_LATE)).toBe('CITY_CROP_ALREADY_WATERED');
    expect(code(inventory,'harvest',DAY1_LATE)).toBe('CITY_CROP_NOT_READY');
    // The town day rolls over at 17:00 UTC.
    inventory=ok(inventory,'water',DAY2);
    expect(getNexusCityPlanterState(inventory,DAY2).ready).toBe(true);
    inventory=ok(inventory,'harvest',DAY2);
    expect(inventory.items).toEqual({petal:3,leaf:2,seed:1});
    expect(inventory.harvestedNodes).toEqual([]);
    expect(code(inventory,'harvest',DAY2)).toBe('CITY_PLANTER_EMPTY');
  });

  it('rejects missing seeds, double planting and other stations',()=>{
    expect(code(createDefaultInventory(),'plant',DAY1)).toBe('NOT_ENOUGH_MATERIALS');
    expect(code(createDefaultInventory(),'water',DAY1)).toBe('CITY_PLANTER_EMPTY');
    const planted=ok({...seeded(),items:{seed:2}},'plant',DAY1);
    expect(code(planted,'plant',DAY1)).toBe('CITY_PLANTER_OCCUPIED');
    const elsewhere=applyNexusCityEconomyAction(createDefaultEstateState(),seeded(),
      {action:'city-crop',buildingId,interactionId:'sunroom',step:'plant'},DAY1);
    expect(elsewhere.ok).toBe(false);
  });

  it('keeps a ready crop when the bag cannot hold the harvest',()=>{
    let inventory=ok(ok(ok(seeded(),'plant',DAY1),'water',DAY1),'water',DAY2);
    inventory={...inventory,items:{wood:24*99}};
    expect(code(inventory,'harvest',DAY2)).toBe('INVENTORY_FULL');
    expect(getNexusCityPlanterState(inventory,DAY2).ready).toBe(true);
  });

  it('offers exactly one localized next step at the potting table',()=>{
    const offer=(inventory:InventoryState,now:Date)=>getNexusCityEconomyOffers(
      buildingId,interactionId,inventory,0,'vi',now).filter(item=>item.id.startsWith('planter-'));
    let inventory=seeded();
    expect(offer(inventory,DAY1).map(item=>[item.id,item.label,item.enabled])).toEqual([['planter-plant','Gieo một hạt giống',true]]);
    inventory=ok(inventory,'plant',DAY1);
    inventory=ok(inventory,'water',DAY1);
    expect(offer(inventory,DAY1).map(item=>[item.id,item.enabled])).toEqual([['planter-water',false]]);
    inventory=ok(inventory,'water',DAY2);
    expect(offer(inventory,DAY2).map(item=>[item.id,item.enabled])).toEqual([['planter-harvest',true]]);
  });
});
