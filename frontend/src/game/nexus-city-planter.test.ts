import {describe,expect,it} from 'vitest';
import {createDefaultEstateState} from './estate';
import {createDefaultInventory,type InventoryState} from './inventory';
import {createDefaultFarmState,type FarmState} from './farm-state';
import {
  applyNexusCityEconomyAction,
  getNexusCityEconomyOffers,
  getNexusCityPlanterState,
  NEXUS_CITY_PLANTER,
  type NexusCityCropStep
} from './nexus-city-economy';

const {buildingId,interactionId}=NEXUS_CITY_PLANTER;
const DAY1=new Date('2027-01-10T02:00:00.000Z');
const DAY1_LATE=new Date('2027-01-10T16:59:00.000Z');
const DAY2=new Date('2027-01-10T17:00:00.000Z');

interface PlanterProgress { inventory:InventoryState; farm:FarmState }

const empty=():PlanterProgress=>({
  inventory:createDefaultInventory(),
  farm:createDefaultFarmState()
});
const seeded=():PlanterProgress=>({
  inventory:{...createDefaultInventory(),items:{seed:1}},
  farm:createDefaultFarmState()
});

function run(progress:PlanterProgress,step:NexusCityCropStep,now:Date){
  return applyNexusCityEconomyAction(
    createDefaultEstateState(),progress.inventory,
    {action:'city-crop',buildingId,interactionId,step},now,progress.farm
  );
}
function ok(progress:PlanterProgress,step:NexusCityCropStep,now:Date):PlanterProgress{
  const result=run(progress,step,now);
  if(!result.ok)throw new Error(result.code);
  return {inventory:result.inventory,farm:result.farm??progress.farm};
}
function code(progress:PlanterProgress,step:NexusCityCropStep,now:Date):string{
  const result=run(progress,step,now);
  expect(result.inventory).toBe(progress.inventory);
  expect(result.farm).toEqual(progress.farm);
  return result.ok?'OK':result.code;
}

describe('Nexus City garden planter',()=>{
  it('grows over two UTC+7 town days, persists in Farm v1 and yields one harvest',()=>{
    let progress=ok(seeded(),'plant',DAY1);
    expect(progress.inventory.items.seed).toBeUndefined();
    expect(progress.inventory.harvestedNodes).toEqual([]);
    expect(progress.farm.planters['garden-planter']).toEqual({
      cropId:'sunroom-petal',plantedDay:'2027-01-10',wateredDays:[]
    });

    progress=ok(progress,'water',DAY1);
    expect(code(progress,'water',DAY1_LATE)).toBe('CITY_CROP_ALREADY_WATERED');
    expect(code(progress,'harvest',DAY1_LATE)).toBe('CITY_CROP_NOT_READY');

    progress=ok(progress,'water',DAY2);
    expect(getNexusCityPlanterState(progress.farm,DAY2).ready).toBe(true);
    expect(progress.inventory.harvestedNodes).toEqual([]);
    progress=ok(progress,'harvest',DAY2);
    expect(progress.inventory.items).toEqual({petal:3,leaf:2,seed:1});
    expect(progress.farm.planters).toEqual({});
    expect(code(progress,'harvest',DAY2)).toBe('CITY_PLANTER_EMPTY');
  });

  it('preserves planted, watered and ready crops after more than 512 unrelated daily claims',()=>{
    let progress=ok(seeded(),'plant',DAY1);
    progress=ok(progress,'water',DAY1);

    const addUnrelatedClaims=(state:PlanterProgress,start:number):PlanterProgress=>{
      let harvestedNodes=[...state.inventory.harvestedNodes];
      for(let index=start;index<start+600;index+=1){
        harvestedNodes=[...harvestedNodes,'nexus-city:gather:2027-01-10:unrelated-spot-'+index].slice(-512);
      }
      return {...state,inventory:{...state.inventory,harvestedNodes}};
    };

    progress=addUnrelatedClaims(progress,0);
    expect(progress.inventory.harvestedNodes).toHaveLength(512);
    expect(getNexusCityPlanterState(progress.farm,DAY1).wateredDays).toBe(1);

    progress=ok(progress,'water',DAY2);
    progress=addUnrelatedClaims(progress,600);
    expect(progress.inventory.harvestedNodes).toHaveLength(512);
    expect(getNexusCityPlanterState(progress.farm,DAY2).ready).toBe(true);

    progress=ok(progress,'harvest',DAY2);
    expect(progress.inventory.items).toEqual({petal:3,leaf:2,seed:1});
    expect(progress.inventory.harvestedNodes).toHaveLength(512);
    expect(progress.farm.planters).toEqual({});
  });

  it('rejects missing seeds, double planting and other stations',()=>{
    expect(code(empty(),'plant',DAY1)).toBe('NOT_ENOUGH_MATERIALS');
    expect(code(empty(),'water',DAY1)).toBe('CITY_PLANTER_EMPTY');
    const planted=ok({...seeded(),inventory:{...seeded().inventory,items:{seed:2}}},'plant',DAY1);
    expect(code(planted,'plant',DAY1)).toBe('CITY_PLANTER_OCCUPIED');

    const elsewhere=applyNexusCityEconomyAction(createDefaultEstateState(),seeded().inventory,
      {action:'city-crop',buildingId,interactionId:'sunroom',step:'plant'},DAY1,empty().farm);
    expect(elsewhere.ok).toBe(false);
  });

  it('keeps a ready crop when the bag cannot hold the harvest',()=>{
    let progress=ok(ok(ok(seeded(),'plant',DAY1),'water',DAY1),'water',DAY2);
    progress={...progress,inventory:{...progress.inventory,items:{wood:24*99}}};
    expect(code(progress,'harvest',DAY2)).toBe('INVENTORY_FULL');
    expect(getNexusCityPlanterState(progress.farm,DAY2).ready).toBe(true);
  });

  it('offers exactly one localized next step at the potting table',()=>{
    const offer=(progress:PlanterProgress,now:Date)=>getNexusCityEconomyOffers(
      buildingId,interactionId,progress.inventory,0,'vi',now,progress.farm
    ).filter(item=>item.id.startsWith('planter-'));

    let progress=seeded();
    expect(offer(progress,DAY1).map(item=>[item.id,item.label,item.enabled])).toEqual([
      ['planter-plant','Gieo một hạt giống',true]
    ]);
    progress=ok(progress,'plant',DAY1);
    progress=ok(progress,'water',DAY1);
    expect(offer(progress,DAY1).map(item=>[item.id,item.enabled])).toEqual([['planter-water',false]]);
    progress=ok(progress,'water',DAY2);
    expect(offer(progress,DAY2).map(item=>[item.id,item.enabled])).toEqual([['planter-harvest',true]]);
  });
});
