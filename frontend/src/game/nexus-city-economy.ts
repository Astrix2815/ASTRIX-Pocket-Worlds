import type { AppLanguage } from './language';
import { getInventoryItemCopy, addInventoryItem, removeInventoryItem, isValidInventoryState, type InventoryItemId, type InventoryState, type ResourceDrop } from './inventory';
import { ESTATE_MATERIALS, isValidEstateState, type EstateMaterialId, type EstateState } from './estate';
import { getNexusCityFestival, NEXUS_CITY_UTC_OFFSET_MINUTES, type NexusCityFestivalId } from './nexus-city-life';
import { translateNexusCityCopy } from './nexus-city-localization';
import {
  createDefaultFarmState,
  isValidFarmState,
  NEXUS_CITY_GARDEN_CROP_ID,
  NEXUS_CITY_GARDEN_PLANTER_ID,
  type FarmState
} from './farm-state';
import {
  createDefaultNexusSkillProgress,
  getNexusSkillLevel,
  isValidNexusSkillProgress,
  type NexusSkillProgressState
} from './nexus-skill-progress';

export type NexusCityEconomyAction =
  | { action:'city-gather'; buildingId:string; interactionId:string }
  | { action:'city-buy-stock'; buildingId:string; interactionId:string; materialId:EstateMaterialId; packs?:number }
  | { action:'city-sell-stock'; buildingId:string; interactionId:string; materialId:EstateMaterialId }
  | { action:'city-order'; buildingId:string; interactionId:string; orderId:string }
  | { action:'city-festival'; buildingId:string; interactionId:string; festivalId:NexusCityFestivalId }
  | { action:'city-crop'; buildingId:string; interactionId:string; step:NexusCityCropStep }
  | { action:'city-craft'; buildingId:string; interactionId:string; recipeId:string }
  | { action:'city-sell-crafted'; buildingId:string; interactionId:string; itemId:'petal_bookmark'|'woven_lantern'|'garden_stool'|'starwind_chime' };

export type NexusCityCropStep='plant'|'water'|'harvest';

/** One planter. Growth is counted in watered town days, so a missed day only delays it. */
export const NEXUS_CITY_PLANTER=Object.freeze({
  buildingId:'city-building-garden-house-19',
  interactionId:'potting',
  waterDays:2,
  harvest:Object.freeze([
    {itemId:'petal',amount:3},{itemId:'leaf',amount:2},{itemId:'seed',amount:1}
  ] as readonly ResourceDrop[])
});
export interface NexusCityPlanterState {
  planted:boolean;
  wateredDays:number;
  wateredToday:boolean;
  ready:boolean;
}

export function getNexusCityPlanterState(farm:FarmState,now=new Date()):NexusCityPlanterState{
  const planter=farm.planters[NEXUS_CITY_GARDEN_PLANTER_ID];
  const wateredDays=planter?.wateredDays.length??0;
  return {
    planted:Boolean(planter),
    wateredDays,
    wateredToday:Boolean(planter?.wateredDays.includes(getNexusCityDayKey(now))),
    ready:wateredDays>=NEXUS_CITY_PLANTER.waterDays
  };
}

function applyPlanterStep(
  estate:EstateState,inventory:InventoryState,farm:FarmState,step:NexusCityCropStep,now:Date
):NexusCityEconomyResult{
  const planter=getNexusCityPlanterState(farm,now);
  const day=getNexusCityDayKey(now);
  if(step==='plant'){
    if(planter.planted)return fail(estate,inventory,'CITY_PLANTER_OCCUPIED','Something is already growing in this planter.',farm);
    const removed=removeInventoryItem(inventory,'seed',1);
    if(removed.removed!==1)return fail(estate,inventory,'NOT_ENOUGH_MATERIALS','You need one seed to plant.',farm);
    return {
      ok:true,state:estate,inventory:removed.inventory,
      farm:{...farm,planters:{...farm.planters,[NEXUS_CITY_GARDEN_PLANTER_ID]:{
        cropId:NEXUS_CITY_GARDEN_CROP_ID,plantedDay:day,wateredDays:[]
      }}},
      message:'Seed planted. Water it on two town days.'
    };
  }
  if(!planter.planted||!farm.planters[NEXUS_CITY_GARDEN_PLANTER_ID]){
    return fail(estate,inventory,'CITY_PLANTER_EMPTY','Nothing is planted here yet.',farm);
  }
  const current=farm.planters[NEXUS_CITY_GARDEN_PLANTER_ID];
  if(step==='water'){
    if(planter.ready)return fail(estate,inventory,'CITY_CROP_READY','The crop is ready to harvest.',farm);
    if(planter.wateredToday)return fail(estate,inventory,'CITY_CROP_ALREADY_WATERED','You have already watered this planter today.',farm);
    const wateredDays=[...current.wateredDays,day].sort();
    return {
      ok:true,state:estate,inventory,
      farm:{...farm,planters:{...farm.planters,[NEXUS_CITY_GARDEN_PLANTER_ID]:{...current,wateredDays}}},
      message:'Planter watered.'
    };
  }
  if(!planter.ready)return fail(estate,inventory,'CITY_CROP_NOT_READY','This crop is still growing.',farm);
  let next=inventory;
  for(const drop of NEXUS_CITY_PLANTER.harvest){
    const added=addInventoryItem(next,drop.itemId,drop.amount);
    if(added.remaining>0)return fail(estate,inventory,'INVENTORY_FULL','Make room in your bag before harvesting.',farm);
    next=added.inventory;
  }
  const planters={...farm.planters};
  delete planters[NEXUS_CITY_GARDEN_PLANTER_ID];
  return {
    ok:true,state:estate,inventory:next,
    farm:{schemaVersion:farm.schemaVersion,planters},
    message:'Harvest complete. The planter is free again.'
  };
}

export interface NexusCityEconomyOffer {
  id:string;
  label:string;
  description:string;
  enabled:boolean;
  action:NexusCityEconomyAction;
}

export type NexusCityEconomyResult =
  | {ok:true;state:EstateState;inventory:InventoryState;farm?:FarmState;message:string}
  | {ok:false;state:EstateState;inventory:InventoryState;farm?:FarmState;code:string;message:string};

const resourceDrops=(...items:ResourceDrop[]):readonly ResourceDrop[]=>Object.freeze(items);

const DAILY_GATHER_DROPS:Readonly<Record<string,Readonly<Record<string,readonly ResourceDrop[]>>>>=Object.freeze({
  'city-building-greenhouse-02':Object.freeze({
    seedling:resourceDrops({itemId:'leaf',amount:1},{itemId:'petal',amount:1}),
    watering:resourceDrops({itemId:'leaf',amount:1}),
    'seed-box':resourceDrops({itemId:'seed',amount:2})
  }),
  'city-building-garden-house-19':Object.freeze({
    potting:resourceDrops({itemId:'seed',amount:2}),
    sunroom:resourceDrops({itemId:'petal',amount:2}),
    watering:resourceDrops({itemId:'leaf',amount:1})
  }),
  'city-building-forest-cabin-17':Object.freeze({
    herbs:resourceDrops({itemId:'leaf',amount:2})
  }),
  'city-building-forest-cabin-18':Object.freeze({
    'drying-rack':resourceDrops({itemId:'leaf',amount:2}),
    'herbal-shelf':resourceDrops({itemId:'petal',amount:1},{itemId:'leaf',amount:1}),
    mortar:resourceDrops({itemId:'leaf',amount:1})
  }),
  'city-building-market-workshop-06':Object.freeze({
    parts:resourceDrops({itemId:'wood',amount:2},{itemId:'glass_bead',amount:1})
  }),
  'city-building-riverside-inn-15':Object.freeze({
    'rope-rack':resourceDrops({itemId:'thread',amount:1},{itemId:'wood',amount:1})
  }),
  'city-building-cottage-20':Object.freeze({
    keepsake:resourceDrops({itemId:'glass_bead',amount:1})
  })
});

interface CityOrder {
  id:string;
  buildingId:string;
  interactionId:string;
  title:string;
  requirements:Readonly<Partial<Record<InventoryItemId,number>>>;
  reward:number;
}

export interface NexusCityFestivalService {
  id:NexusCityFestivalId;
  /** One of the three authored activities in the season's festival contract. */
  activityId:string;
  buildingId:string;
  interactionId:string;
  startHour:number;
  endHour:number;
  drops:readonly ResourceDrop[];
}

/**
 * Three playable stations per seasonal festival. Each station is an actual
 * walkable interior interaction, not just a calendar description. Claims are
 * separate and idempotent per activity station.
 */
export const NEXUS_CITY_FESTIVAL_SERVICES:readonly NexusCityFestivalService[]=Object.freeze([
  {id:'bloomlight',activityId:'seed-swap',buildingId:'city-building-greenhouse-02',interactionId:'seed-box',startHour:10,endHour:18,drops:resourceDrops({itemId:'petal',amount:2},{itemId:'seed',amount:1})},
  {id:'bloomlight',activityId:'flower-weaving',buildingId:'city-building-greenhouse-02',interactionId:'seedling',startHour:10,endHour:18,drops:resourceDrops({itemId:'petal',amount:2})},
  {id:'bloomlight',activityId:'pollinator-trail',buildingId:'city-building-greenhouse-02',interactionId:'watering',startHour:10,endHour:18,drops:resourceDrops({itemId:'leaf',amount:2})},
  {id:'starfall',activityId:'constellation-sketch',buildingId:'city-building-observatory-09',interactionId:'star-chart',startHour:18,endHour:23,drops:resourceDrops({itemId:'glass_bead',amount:1},{itemId:'seed',amount:1})},
  {id:'starfall',activityId:'wish-lantern',buildingId:'city-building-observatory-09',interactionId:'orrery',startHour:18,endHour:23,drops:resourceDrops({itemId:'thread',amount:2})},
  {id:'starfall',activityId:'meteor-watch',buildingId:'city-building-observatory-09',interactionId:'telescope',startHour:18,endHour:23,drops:resourceDrops({itemId:'glass_bead',amount:2})},
  {id:'harvest',activityId:'market-tasting',buildingId:'city-building-market-workshop-05',interactionId:'counter',startHour:10,endHour:18,drops:resourceDrops({itemId:'seed',amount:2},{itemId:'leaf',amount:2})},
  {id:'harvest',activityId:'recipe-exchange',buildingId:'city-building-market-workshop-07',interactionId:'dough-table',startHour:10,endHour:18,drops:resourceDrops({itemId:'petal',amount:2},{itemId:'thread',amount:1})},
  {id:'harvest',activityId:'pumpkin-weigh-in',buildingId:'city-building-market-workshop-05',interactionId:'shelf',startHour:10,endHour:18,drops:resourceDrops({itemId:'wood',amount:2})},
  {id:'snowglow',activityId:'lantern-craft',buildingId:'city-building-artisan-guild-08',interactionId:'craft-table',startHour:17,endHour:22,drops:resourceDrops({itemId:'thread',amount:2},{itemId:'glass_bead',amount:1})},
  {id:'snowglow',activityId:'warm-drink-share',buildingId:'city-building-riverside-inn-13',interactionId:'hearth',startHour:17,endHour:22,drops:resourceDrops({itemId:'petal',amount:1},{itemId:'glass_bead',amount:1})},
  {id:'snowglow',activityId:'snow-sculpture',buildingId:'city-building-forest-cabin-17',interactionId:'hearth',startHour:17,endHour:22,drops:resourceDrops({itemId:'leaf',amount:1},{itemId:'seed',amount:1})}
]);

/** Localized, distinct names for the twelve festival activities shown in the live interior service panel. */
const NEXUS_CITY_FESTIVAL_ACTIVITY_TITLES: Readonly<Record<string, Readonly<Record<AppLanguage,string>>>> = Object.freeze({
  'seed-swap': {en:'Seed exchange',vi:'Đổi hạt giống',ja:'種の交換','zh-CN':'种子交换',hi:'बीज विनिमय',ko:'씨앗 교환'},
  'flower-weaving': {en:'Flower-weaving circle',vi:'Vòng đan hoa',ja:'花編みの輪','zh-CN':'编花聚会',hi:'फूल बुनाई मंडली',ko:'꽃 엮기 모임'},
  'pollinator-trail': {en:'Pollinator garden trail',vi:'Lối dạo vườn thụ phấn',ja:'花粉を運ぶ庭の小道','zh-CN':'传粉花园小径',hi:'परागण उद्यान पथ',ko:'꽃가루 정원 산책길'},
  'constellation-sketch': {en:'Constellation sketch',vi:'Phác họa chòm sao',ja:'星座スケッチ','zh-CN':'星座速写',hi:'तारामंडल चित्रण',ko:'별자리 스케치'},
  'wish-lantern': {en:'Wish-lantern orbit',vi:'Vòng đèn ước nguyện',ja:'願い灯りのオリジナル','zh-CN':'许愿灯轨道',hi:'इच्छा-दीप परिक्रमा',ko:'소원 등불 궤도'},
  'meteor-watch': {en:'Meteor-watch gathering',vi:'Buổi ngắm mưa sao băng',ja:'流星観察会','zh-CN':'流星观测会',hi:'उल्का-दर्शन सभा',ko:'유성 관측 모임'},
  'market-tasting': {en:'Harvest market tasting',vi:'Thử món chợ mùa gặt',ja:'収穫市の試食','zh-CN':'丰收市集品尝会',hi:'फसल बाज़ार स्वाद सभा',ko:'수확 장터 시식회'},
  'recipe-exchange': {en:'Recipe exchange',vi:'Trao đổi công thức',ja:'レシピ交換','zh-CN':'食谱交换',hi:'रेसिपी आदान-प्रदान',ko:'레시피 교환'},
  'pumpkin-weigh-in': {en:'Pumpkin weigh-in',vi:'Cân bí ngô hội chợ',ja:'かぼちゃの重量コンテスト','zh-CN':'南瓜称重赛',hi:'कद्दू तौल प्रतियोगिता',ko:'호박 무게 재기'},
  'lantern-craft': {en:'Starlight lantern craft',vi:'Làm đèn lồng ánh sao',ja:'星明かりのランタン作り','zh-CN':'星光灯笼制作',hi:'तारों वाली लालटेन बनाना',ko:'별빛 등불 만들기'},
  'warm-drink-share': {en:'Warm-drink sharing',vi:'Chia sẻ đồ uống ấm',ja:'温かい飲み物を分け合う','zh-CN':'分享暖饮',hi:'गरम पेय साझा करना',ko:'따뜻한 음료 나누기'},
  'snow-sculpture': {en:'Snow-sculpture garden',vi:'Vườn điêu khắc tuyết',ja:'雪像ガーデン','zh-CN':'雪雕花园',hi:'बर्फ़ मूर्ति उद्यान',ko:'눈 조각 정원'}
});
export function getNexusCityFestivalActivityTitle(activityId:string,language:AppLanguage):string{
  return NEXUS_CITY_FESTIVAL_ACTIVITY_TITLES[activityId]?.[language] ??
    NEXUS_CITY_FESTIVAL_ACTIVITY_TITLES[activityId]?.en ?? 'Festival activity';
}

export const NEXUS_CITY_ORDERS:readonly CityOrder[]=Object.freeze([
  {
    id:'bakery-morning-batch',
    buildingId:'city-building-market-workshop-07',
    interactionId:'oven',
    title:'Morning bakery order',
    requirements:{leaf:4,petal:2},
    reward:42
  },
  {
    id:'guildhall-supply-delivery',
    buildingId:'city-building-artisan-guild-08',
    interactionId:'guild-board',
    title:'Guild supply delivery',
    requirements:{wood:8,thread:2},
    reward:90
  },
  {
    id:'clocktower-gear-repair',
    buildingId:'city-building-observatory-10',
    interactionId:'gear-wall',
    title:'Clocktower gear repair',
    requirements:{wood:5,glass_bead:2},
    reward:65
  },
  {
    id:'willowbank-evening-supper',
    buildingId:'city-building-riverside-inn-13',
    interactionId:'dining',
    title:'Willowbank supper order',
    requirements:{leaf:3,petal:2},
    reward:38
  }
 ]);

export interface NexusCityCraftRecipe {
  id:string;
  title:string;
  minCraftingLevel:number;
  requirements:Readonly<Partial<Record<InventoryItemId,number>>>;
  outputItemId:InventoryItemId;
  xp:number;
}

export const NEXUS_CITY_CRAFT_STATION=Object.freeze({
  buildingId:'city-building-artisan-guild-08',
  interactionId:'craft-table'
});

export const NEXUS_CITY_CRAFT_RECIPES:readonly NexusCityCraftRecipe[]=Object.freeze([
  {id:'petal-bookmark',title:'Petal bookmark',minCraftingLevel:0,requirements:{petal:2,thread:1},outputItemId:'petal_bookmark',xp:20},
  {id:'woven-lantern',title:'Woven lantern',minCraftingLevel:2,requirements:{wood:2,thread:2,glass_bead:1},outputItemId:'woven_lantern',xp:30},
  {id:'garden-stool',title:'Garden stool',minCraftingLevel:4,requirements:{wood:4,leaf:2,thread:1},outputItemId:'garden_stool',xp:40},
  {id:'starwind-chime',title:'Starwind chime',minCraftingLevel:6,requirements:{glass_bead:2,thread:2,petal:1},outputItemId:'starwind_chime',xp:50},
  {id:'lumen-bookmark',title:'Lumen bookmark',minCraftingLevel:0,requirements:{'lumen-petal':1,thread:1},outputItemId:'petal_bookmark',xp:20},
  {id:'moonlight-lantern',title:'Moonlight lantern',minCraftingLevel:2,requirements:{'moon-bloom':1,wood:1,glass_bead:1},outputItemId:'woven_lantern',xp:30},
  {id:'aurora-stool',title:'Aurora garden stool',minCraftingLevel:4,requirements:{'aurora-pollen':1,wood:3,leaf:1},outputItemId:'garden_stool',xp:40},
  {id:'resonance-chime',title:'Resonance chime',minCraftingLevel:6,requirements:{'resonance-shard':1,stardust:1,thread:1},outputItemId:'starwind_chime',xp:50},
  {id:'echo-bookmark',title:'Echo bookmark',minCraftingLevel:8,requirements:{'echo-seed':1,'lumen-petal':1,thread:1},outputItemId:'petal_bookmark',xp:60}
]);

export const NEXUS_CITY_CRAFT_GOODS = Object.freeze([
  {id:'petal_bookmark',resalePrice:2},
  {id:'woven_lantern',resalePrice:6},
  {id:'garden_stool',resalePrice:4},
  {id:'starwind_chime',resalePrice:8}
] as const);

const MATERIAL_IDS=new Set<InventoryItemId>(ESTATE_MATERIALS.map(item=>item.id));
const COIN_LIMIT=2_000_000_000;

export function getNexusCityDayKey(date=new Date()):string{
  if(!Number.isFinite(date.getTime()))throw new RangeError('A valid city date is required.');
  return new Date(date.getTime()+NEXUS_CITY_UTC_OFFSET_MINUTES*60_000).toISOString().slice(0,10);
}

function appendDailyKey(inventory:InventoryState,key:string):InventoryState{
  return {...inventory,harvestedNodes:[...inventory.harvestedNodes.filter(item=>item!==key),key].slice(-512)};
}

function dailyGatherKey(buildingId:string,interactionId:string,date:Date):string{
  return 'nexus-city:gather:'+getNexusCityDayKey(date)+':'+buildingId+':'+interactionId;
}

function dailyOrderKey(orderId:string,date:Date):string{
  return 'nexus-city:order:'+getNexusCityDayKey(date)+':'+orderId;
}

function festivalDailyKey(festivalId:NexusCityFestivalId,buildingId:string,interactionId:string,date:Date):string{
  return 'nexus-city:festival:'+getNexusCityDayKey(date)+':'+festivalId+':'+buildingId+':'+interactionId;
}

function activeFestivalForStation(buildingId:string,interactionId:string,now:Date):{
  festivalId:NexusCityFestivalId;
  activityId:string;
  name:string;
  drops:readonly ResourceDrop[];
}|undefined{
  const festival=getNexusCityFestival(now);
  if(!festival)return undefined;
  const service=NEXUS_CITY_FESTIVAL_SERVICES.find(item=>item.id===festival.id&&
    item.buildingId===buildingId&&item.interactionId===interactionId);
  if(!service)return undefined;
  const local=new Date(now.getTime()+NEXUS_CITY_UTC_OFFSET_MINUTES*60_000);
  const hour=local.getUTCHours()+local.getUTCMinutes()/60;
  if(hour<service.startHour||hour>=service.endHour)return undefined;
  return {festivalId:service.id,activityId:service.activityId,name:festival.name,drops:service.drops};
}

function isMarketBuyStation(buildingId:string,interactionId:string):boolean{
  return buildingId==='city-building-market-workshop-05'&&interactionId==='counter';
}

function isMarketSellStation(buildingId:string,interactionId:string):boolean{
  return buildingId==='city-building-market-workshop-05'&&interactionId==='ledger';
}

function orderFor(buildingId:string,interactionId:string,orderId:string):CityOrder|undefined{
  return NEXUS_CITY_ORDERS.find(item=>item.id===orderId&&item.buildingId===buildingId&&item.interactionId===interactionId);
}

function formatRequirements(requirements:Readonly<Partial<Record<InventoryItemId,number>>>,language:AppLanguage):string{
  return Object.entries(requirements).map(([id,amount])=>
    getInventoryItemCopy(id as InventoryItemId,language).name+' ×'+amount
  ).join(' · ');
}

function canAddDrops(inventory:InventoryState,drops:readonly ResourceDrop[]):boolean{
  let next=inventory;
  for(const drop of drops){
    const result=addInventoryItem(next,drop.itemId,drop.amount);
    if(result.remaining>0)return false;
    next=result.inventory;
  }
  return true;
}

export function getNexusCityEconomyOffers(
  buildingId:string,
  interactionId:string,
  inventory:InventoryState,
  coins:number,
  language:AppLanguage,
  now=new Date(),
  farm:FarmState=createDefaultFarmState(),
  skillProgress:NexusSkillProgressState=createDefaultNexusSkillProgress()
):NexusCityEconomyOffer[]{
  const offers:NexusCityEconomyOffer[]=[];
  if(buildingId===NEXUS_CITY_CRAFT_STATION.buildingId&&interactionId===NEXUS_CITY_CRAFT_STATION.interactionId){
    const craftingLevel=isValidNexusSkillProgress(skillProgress)?getNexusSkillLevel(skillProgress.xp.crafting):0;
    for(const recipe of NEXUS_CITY_CRAFT_RECIPES){
      const locked=craftingLevel<recipe.minCraftingLevel;
      const enough=Object.entries(recipe.requirements).every(([id,amount])=>
        (inventory.items[id as InventoryItemId]??0)>=(amount??0)
      );
      const output=addInventoryItem(inventory,recipe.outputItemId,1);
      const ingredients=formatRequirements(recipe.requirements,language);
      offers.push({
        id:'craft-'+recipe.id,
        label:translateNexusCityCopy('Craft {item} · {xp} XP',language,{item:translateNexusCityCopy(recipe.title,language),xp:recipe.xp}),
        description:locked
          ?translateNexusCityCopy('Requires Crafting level {level}.',language,{level:recipe.minCraftingLevel})
          :!enough
            ?translateNexusCityCopy('Needs {items}.',language,{items:ingredients})
            :output.remaining>0
              ?translateNexusCityCopy('The crafted item will not fit in your bag.',language)
              :translateNexusCityCopy('Ready to craft · {items}.',language,{items:ingredients}),
        enabled:!locked&&enough&&output.remaining===0,
        action:{action:'city-craft',buildingId,interactionId,recipeId:recipe.id}
      });
    }
  }
  const gatherDrops=DAILY_GATHER_DROPS[buildingId]?.[interactionId];
  if(gatherDrops){
    const key=dailyGatherKey(buildingId,interactionId,now);
    const already=inventory.harvestedNodes.includes(key);
    const summary=gatherDrops.map(drop=>getInventoryItemCopy(drop.itemId,language).name+' ×'+drop.amount).join(' · ');
    offers.push({
      id:'gather',
      label:translateNexusCityCopy('Gather today’s materials',language),
      description:already
        ? translateNexusCityCopy('You have already gathered from this spot today.',language)
        : translateNexusCityCopy('Available once per town day · {items}',language,{items:summary}),
      enabled:!already&&canAddDrops(inventory,gatherDrops),
      action:{action:'city-gather',buildingId,interactionId}
    });
  }

  if(isMarketBuyStation(buildingId,interactionId)){
    for(const material of ESTATE_MATERIALS){
      const added=addInventoryItem(inventory,material.id,material.pack);
      const affordable=coins>=material.price;
      const fits=added.remaining===0;
      const name=getInventoryItemCopy(material.id,language).name;
      offers.push({
        id:'buy-'+material.id,
        label:translateNexusCityCopy('Buy {quantity} {item} · {price} coins',language,{
          quantity:material.pack,item:name,price:material.price
        }),
        description:translateNexusCityCopy(
          !affordable?'Not enough coins.':!fits?'Your bag is full.':'One market pack · stored in your Pocket Inventory.',
          language
        ),
        enabled:affordable&&fits,
        action:{action:'city-buy-stock',buildingId,interactionId,materialId:material.id,packs:1}
      });
    }
  }

  if(isMarketSellStation(buildingId,interactionId)){
    for(const good of NEXUS_CITY_CRAFT_GOODS){
      const count=inventory.items[good.id]??0;
      const name=getInventoryItemCopy(good.id,language).name;
      offers.push({
        id:'sell-crafted-'+good.id,
        label:translateNexusCityCopy('Sell crafted {item} · {price} coins',language,{item:name,price:good.resalePrice}),
        description:translateNexusCityCopy(count>0?'Crafted keepsake · {count} owned.':'You do not have this crafted item.',language,{count}),
        enabled:count>0,
        action:{action:'city-sell-crafted',buildingId,interactionId,itemId:good.id}
      });
    }
    for(const material of ESTATE_MATERIALS){
      const canSell=(inventory.items[material.id]??0)>=material.pack;
      const salePrice=Math.floor(material.price/2);
      offers.push({
        id:'sell-'+material.id,
        label:translateNexusCityCopy('Sell {quantity} {item} · {price} coins',language,{
          quantity:material.pack,item:getInventoryItemCopy(material.id,language).name,price:salePrice
        }),
        description:translateNexusCityCopy(
          canSell?'Town buy-back · one full pack.':'You do not have a full pack to sell.',
          language
        ),
        enabled:canSell,
        action:{action:'city-sell-stock',buildingId,interactionId,materialId:material.id}
      });
    }
  }

  if(buildingId===NEXUS_CITY_PLANTER.buildingId&&interactionId===NEXUS_CITY_PLANTER.interactionId){
    const planter=getNexusCityPlanterState(farm,now);
    const harvest=NEXUS_CITY_PLANTER.harvest;
    const step:NexusCityCropStep=!planter.planted?'plant':planter.ready?'harvest':'water';
    const hasSeed=(inventory.items.seed??0)>=1;
    const fits=canAddDrops(inventory,harvest);
    const progress={done:planter.wateredDays,total:NEXUS_CITY_PLANTER.waterDays};
    offers.push({
      id:'planter-'+step,
      label:translateNexusCityCopy(
        step==='plant'?'Plant a seed':step==='water'?'Water the planter':'Harvest the planter',language),
      description:step==='plant'
        ? translateNexusCityCopy(hasSeed?'Uses 1 seed · water it on two town days.':'You need one seed to plant.',language)
        : step==='water'
          ? translateNexusCityCopy(planter.wateredToday
              ?'Watered today · {done} of {total} days. Come back tomorrow.'
              :'Watered {done} of {total} days.',language,progress)
          : translateNexusCityCopy(fits?'Ready · {items}':'Make room in your bag before harvesting.',language,{
              items:harvest.map(drop=>getInventoryItemCopy(drop.itemId,language).name+' ×'+drop.amount).join(' · ')
            }),
      enabled:step==='plant'?hasSeed:step==='water'?!planter.wateredToday:fits,
      action:{action:'city-crop',buildingId,interactionId,step}
    });
  }

  const activeFestival=activeFestivalForStation(buildingId,interactionId,now);
  if(activeFestival){
    const key=festivalDailyKey(activeFestival.festivalId,buildingId,interactionId,now);
    const already=inventory.harvestedNodes.includes(key);
    const summary=activeFestival.drops.map(drop=>
      getInventoryItemCopy(drop.itemId,language).name+' ×'+drop.amount
    ).join(' · ');
    offers.push({
      id:'festival-'+activeFestival.festivalId,
      label:getNexusCityFestivalActivityTitle(activeFestival.activityId,language),
      description:already
        ? translateNexusCityCopy('Today’s festival gift has already been claimed.',language)
        : translateNexusCityCopy('Festival activity · {festival} gift · {items}',language,{
            festival:translateNexusCityCopy(activeFestival.name,language),items:summary
          }),
      enabled:!already&&canAddDrops(inventory,activeFestival.drops),
      action:{action:'city-festival',buildingId,interactionId,festivalId:activeFestival.festivalId}
    });
  }

  const order=NEXUS_CITY_ORDERS.find(item=>item.buildingId===buildingId&&item.interactionId===interactionId);
  if(order){
    const already=inventory.harvestedNodes.includes(dailyOrderKey(order.id,now));
    const enough=Object.entries(order.requirements).every(([id,amount])=>
      (inventory.items[id as InventoryItemId]??0)>=(amount??0)
    );
    offers.push({
      id:'order-'+order.id,
      label:translateNexusCityCopy('Complete {order} · reward {reward} coins',language,{
        order:translateNexusCityCopy(order.title,language),reward:order.reward
      }),
      description:translateNexusCityCopy(
        already?'This order is already complete for today.':enough?'Requires {items}.':'Not enough materials yet · needs {items}.',
        language,{items:formatRequirements(order.requirements,language)}
      ),
      enabled:!already&&enough,
      action:{action:'city-order',buildingId,interactionId,orderId:order.id}
    });
  }
  return offers;
}

function fail(state:EstateState,inventory:InventoryState,code:string,message:string,farm?:FarmState):NexusCityEconomyResult{
  return {ok:false,state,inventory,...(farm?{farm}:{}),code,message};
}

export function applyNexusCityEconomyAction(
  estate:EstateState,
  inventory:InventoryState,
  action:NexusCityEconomyAction,
  now=new Date(),
  farm:FarmState=createDefaultFarmState(),
  skillProgress:NexusSkillProgressState=createDefaultNexusSkillProgress()
):NexusCityEconomyResult{
  if(!isValidEstateState(estate)||!isValidInventoryState(inventory)||!isValidFarmState(farm)||
     !isValidNexusSkillProgress(skillProgress)||!action||
     typeof action!=='object'||!Number.isFinite(now.getTime())){
    return fail(estate,inventory,'INVALID_CITY_ECONOMY_ACTION','This town service request is invalid.');
  }
  if(action.action==='city-gather'){
    const drops=DAILY_GATHER_DROPS[action.buildingId]?.[action.interactionId];
    if(!drops)return fail(estate,inventory,'CITY_GATHER_NOT_FOUND','This gathering spot is not available.');
    const key=dailyGatherKey(action.buildingId,action.interactionId,now);
    if(inventory.harvestedNodes.includes(key))return fail(estate,inventory,'CITY_GATHER_ALREADY_COLLECTED','You have already gathered from this spot today.');
    let next=inventory;
    for(const drop of drops){
      const added=addInventoryItem(next,drop.itemId,drop.amount);
      if(added.remaining>0)return fail(estate,inventory,'INVENTORY_FULL','Your bag is full. Make room before gathering here.');
      next=added.inventory;
    }
    return {
      ok:true,state:estate,
      inventory:appendDailyKey(next,key),
      message:'Gathering complete. Your materials are in your Pocket Inventory.'
    };
  }
  if(action.action==='city-buy-stock'){
    if(!isMarketBuyStation(action.buildingId,action.interactionId)||
       !MATERIAL_IDS.has(action.materialId)||!Number.isInteger(action.packs??1)||(action.packs??1)<1||(action.packs??1)>20){
      return fail(estate,inventory,'INVALID_CITY_PURCHASE','Choose a valid market item and pack quantity.');
    }
    const material=ESTATE_MATERIALS.find(item=>item.id===action.materialId)!;
    const packs=action.packs??1;
    const cost=material.price*packs;
    if(estate.coins<cost)return fail(estate,inventory,'NOT_ENOUGH_COINS','You need more coins for this market order.');
    const added=addInventoryItem(inventory,action.materialId,material.pack*packs);
    if(added.remaining>0)return fail(estate,inventory,'INVENTORY_FULL','Make room in your bag before buying more materials.');
    return {
      ok:true,state:{...estate,coins:estate.coins-cost},
      inventory:added.inventory,
      message:'Market purchase complete. Your materials are in your Pocket Inventory.'
    };
  }
  if(action.action==='city-sell-crafted'){
    if(!isMarketSellStation(action.buildingId,action.interactionId)){
      return fail(estate,inventory,'INVALID_CRAFTED_SALE','Choose the Market Hall ledger to sell a crafted item.',farm);
    }
    const good=NEXUS_CITY_CRAFT_GOODS.find(item=>item.id===action.itemId);
    if(!good)return fail(estate,inventory,'INVALID_CRAFTED_SALE','This crafted item cannot be sold here.',farm);
    const removed=removeInventoryItem(inventory,good.id,1);
    if(removed.removed!==1)return fail(estate,inventory,'NOT_ENOUGH_CRAFTED_GOODS','You do not have this crafted item.',farm);
    if(estate.coins>COIN_LIMIT-good.resalePrice)return fail(estate,inventory,'COIN_LIMIT_REACHED','Your coin balance is at its limit.',farm);
    return {ok:true,state:{...estate,coins:estate.coins+good.resalePrice},
      inventory:removed.inventory,message:'Crafted item sold. Coins were added to your wallet.'};
  }
  if(action.action==='city-sell-stock'){
    if(!isMarketSellStation(action.buildingId,action.interactionId)||!MATERIAL_IDS.has(action.materialId)){
      return fail(estate,inventory,'INVALID_CITY_SALE','Choose a valid market item to sell.');
    }
    const material=ESTATE_MATERIALS.find(item=>item.id===action.materialId)!;
    const removed=removeInventoryItem(inventory,action.materialId,material.pack);
    if(removed.removed!==material.pack)return fail(estate,inventory,'NOT_ENOUGH_MATERIALS','You do not have a full pack to sell.');
    const proceeds=Math.floor(material.price/2);
    if(estate.coins>COIN_LIMIT-proceeds)return fail(estate,inventory,'COIN_LIMIT_REACHED','Your coin balance is at its limit.');
    return {
      ok:true,state:{...estate,coins:estate.coins+proceeds},
      inventory:removed.inventory,
      message:'Market sale complete. Coins were added to your wallet.'
    };
  }
  if(action.action==='city-order'){
    const order=orderFor(action.buildingId,action.interactionId,action.orderId);
    if(!order)return fail(estate,inventory,'CITY_ORDER_NOT_FOUND','This town order is not available here.');
    const key=dailyOrderKey(order.id,now);
    if(inventory.harvestedNodes.includes(key))return fail(estate,inventory,'CITY_ORDER_ALREADY_COMPLETE','This order is already complete for today.');
    let next=inventory;
    for(const [itemId,amount] of Object.entries(order.requirements)){
      const removed=removeInventoryItem(next,itemId as InventoryItemId,amount??0);
      if(removed.removed!==(amount??0))return fail(estate,inventory,'NOT_ENOUGH_MATERIALS','You do not have all the materials for this order.');
      next=removed.inventory;
    }
    if(estate.coins>COIN_LIMIT-order.reward)return fail(estate,inventory,'COIN_LIMIT_REACHED','Your coin balance is at its limit.');
    return {
      ok:true,state:{...estate,coins:estate.coins+order.reward},
      inventory:appendDailyKey(next,key),
      message:'Town order fulfilled. Your reward was added to your wallet.'
    };
  }
  if(action.action==='city-craft'){
    if(action.buildingId!==NEXUS_CITY_CRAFT_STATION.buildingId||
       action.interactionId!==NEXUS_CITY_CRAFT_STATION.interactionId){
      return fail(estate,inventory,'CITY_CRAFT_STATION_NOT_FOUND','This crafting table is not available.',farm);
    }
    const recipe=NEXUS_CITY_CRAFT_RECIPES.find(item=>item.id===action.recipeId);
    if(!recipe)return fail(estate,inventory,'CITY_CRAFT_RECIPE_NOT_FOUND','That recipe is not available.',farm);
    const craftingLevel=getNexusSkillLevel(skillProgress.xp.crafting);
    if(craftingLevel<recipe.minCraftingLevel){
      return fail(estate,inventory,'CRAFTING_LEVEL_REQUIRED','You need Crafting level '+recipe.minCraftingLevel+' to use this recipe.',farm);
    }
    let next=inventory;
    for(const [itemId,amount] of Object.entries(recipe.requirements)){
      const removed=removeInventoryItem(next,itemId as InventoryItemId,amount??0);
      if(removed.removed!==(amount??0)){
        return fail(estate,inventory,'NOT_ENOUGH_MATERIALS','You do not have all the materials for this recipe.',farm);
      }
      next=removed.inventory;
    }
    const output=addInventoryItem(next,recipe.outputItemId,1);
    if(output.remaining>0){
      return fail(estate,inventory,'INVENTORY_FULL','Make room in your bag before crafting this item.',farm);
    }
    return {
      ok:true,state:estate,inventory:output.inventory,
      message:'Craft complete. Your item is in your Pocket Inventory.'
    };
  }
  if(action.action==='city-festival'){
    const service=NEXUS_CITY_FESTIVAL_SERVICES.find(item=>item.id===action.festivalId&&
      item.buildingId===action.buildingId&&item.interactionId===action.interactionId);
    const activeFestival=activeFestivalForStation(action.buildingId,action.interactionId,now);
    if(!service)return fail(estate,inventory,'CITY_FESTIVAL_NOT_FOUND','This seasonal festival service is not available here.');
    if(!activeFestival||activeFestival.festivalId!==action.festivalId){
      return fail(estate,inventory,'CITY_FESTIVAL_CLOSED','This festival activity is not open right now.');
    }
    const key=festivalDailyKey(action.festivalId,action.buildingId,action.interactionId,now);
    if(inventory.harvestedNodes.includes(key)){
      return fail(estate,inventory,'CITY_FESTIVAL_ALREADY_CLAIMED','Today’s festival gift has already been claimed.');
    }
    let next=inventory;
    for(const drop of service.drops){
      const added=addInventoryItem(next,drop.itemId,drop.amount);
      if(added.remaining>0)return fail(estate,inventory,'INVENTORY_FULL','Make room in your bag before claiming the festival gift.');
      next=added.inventory;
    }
    return {
      ok:true,state:estate,inventory:appendDailyKey(next,key),
      message:'Festival gift collected. Enjoy the town celebration.'
    };
  }
  if(action.action==='city-crop'){
    if(action.buildingId!==NEXUS_CITY_PLANTER.buildingId||action.interactionId!==NEXUS_CITY_PLANTER.interactionId||
       (action.step!=='plant'&&action.step!=='water'&&action.step!=='harvest')){
      return fail(estate,inventory,'CITY_PLANTER_NOT_FOUND','This planter is not available.');
    }
    return applyPlanterStep(estate,inventory,farm,action.step,now);
  }
  return fail(estate,inventory,'INVALID_CITY_ECONOMY_ACTION','This town service request is invalid.');
}
