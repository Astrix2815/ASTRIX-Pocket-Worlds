import { getNexusSecondaryBuilding } from './nexus-secondary-buildings';
import { createNexusFrontageInterior } from './nexus-city-frontage-interiors';
import { getNexusEstateHouseIdentity } from './nexus-building-identity';
export type NexusInteriorDirection='up'|'right'|'down'|'left';
export type NexusInteriorRoomKind=
  | 'shop'|'workshop'|'bakery'|'cottage'|'townhouse'|'greenhouse'|'inn'
  | 'guild'|'observatory'|'clocktower'|'archive'|'gallery'|'boathouse'
  | 'forest-cabin'|'herbalist-cabin'|'garden-house';

export interface NexusInteriorPoint {x:number;y:number;}
export interface NexusInteriorInteraction {
  id:string;
  label:string;
  message:string;
  position:NexusInteriorPoint;
}
export interface NexusInteriorLayout {
  buildingId:string;
  kind:NexusInteriorRoomKind;
  title:string;
  spawn:NexusInteriorPoint;
  exit:NexusInteriorPoint;
  bounds:{minX:number;maxX:number;minY:number;maxY:number;step:number};
  blocked:readonly NexusInteriorPoint[];
  interactions:readonly NexusInteriorInteraction[];
}

const BOUNDS=Object.freeze({minX:48,maxX:208,minY:112,maxY:176,step:16});
const point=(x:number,y:number):NexusInteriorPoint=>({x,y});
const interaction=(id:string,label:string,message:string,x:number,y:number):NexusInteriorInteraction=>({
  id,label,message,position:point(x,y)
});

function roomKind(buildingId:string):NexusInteriorRoomKind{
  // Stable building IDs determine the room's actual purpose; broad family
  // prefixes are not enough (the archive is not an observatory, and the bakery
  // is not a workshop just because both sit on Market Street).
  switch(buildingId){
    case 'city-building-market-workshop-05':return 'shop';
    case 'city-building-market-workshop-06':return 'workshop';
    case 'city-building-market-workshop-07':return 'bakery';
    case 'city-building-townhouse-03':
    case 'city-building-townhouse-16':return 'townhouse';
    case 'city-building-greenhouse-02':return 'greenhouse';
    case 'city-building-artisan-guild-08':return 'guild';
    case 'city-building-artisan-guild-12':return 'gallery';
    case 'city-building-observatory-09':return 'observatory';
    case 'city-building-observatory-10':return 'clocktower';
    case 'city-building-observatory-11':return 'archive';
    case 'city-building-riverside-inn-13':return 'inn';
    case 'city-building-riverside-inn-15':return 'boathouse';
    case 'city-building-forest-cabin-17':return 'forest-cabin';
    case 'city-building-forest-cabin-18':return 'herbalist-cabin';
    case 'city-building-garden-house-19':return 'garden-house';
    default:return 'cottage';
  }
}

const BUILDING_TITLES:Readonly<Record<string,string>>=Object.freeze({
  'city-building-cottage-01':'Meadow Cottage',
  'city-building-greenhouse-02':'Glasshouse Conservatory',
  'city-building-townhouse-03':'Meadow Rowhouse',
  'city-building-cottage-04':'Riverside Cottage',
  'city-building-market-workshop-05':'Market Hall',
  'city-building-market-workshop-06':'Clockwork Workshop',
  'city-building-market-workshop-07':'Village Bakery',
  'city-building-artisan-guild-08':'Artisan Guildhall',
  'city-building-observatory-09':'Astral Dome Observatory',
  'city-building-observatory-10':'Meridian Clocktower',
  'city-building-observatory-11':'Moon Archive',
  'city-building-artisan-guild-12':'Creator Gallery',
  'city-building-riverside-inn-13':'Willowbank Inn',
  'city-building-cottage-14':'Willow Cottage',
  'city-building-riverside-inn-15':'Harbour Boathouse',
  'city-building-townhouse-16':'Canal Corner House',
  'city-building-forest-cabin-17':'Pinecrest A-Frame',
  'city-building-forest-cabin-18':'Herbalist Cabin',
  'city-building-garden-house-19':'Sunroom Garden House',
  'city-building-cottage-20':'Whisperwood Cottage'
});

function definition(buildingId:string,kind:NexusInteriorRoomKind):NexusInteriorLayout{
  const base={
    buildingId,kind,title:BUILDING_TITLES[buildingId]??'Nexus City Interior',
    spawn:point(128,144),exit:point(128,176),bounds:BOUNDS
  };
  switch(kind){
    case 'shop':
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112)],
        interactions:[
          interaction('counter','Shop counter','You browse the shop counter and its daily wares.',128,112),
          interaction('shelf','Supply shelf','The shelves hold tools and little travelling supplies.',64,128),
          interaction('ledger','Shop ledger','The shop ledger records the town’s deliveries.',192,128)
        ]};
    case 'workshop':
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112),point(80,128)],
        interactions:[
          interaction('workbench','Workshop bench','You inspect the tools and unfinished inventions.',112,112),
          interaction('parts','Parts cabinet','Gears, timber and spare parts are neatly sorted here.',192,128),
          interaction('blueprint','Blueprint table','A new design is pinned to the workshop table.',160,144)
        ]};
    case 'townhouse':
      return {...base,blocked:[
        point(64,112),point(80,112),point(176,112),point(192,112),
        point(64,128),point(192,128),point(80,144),point(176,144)
      ],interactions:[
        interaction('entry-console','Entry console','A neatly arranged console table welcomes you into your town home.',128,112),
        interaction('staircase','Upper-floor staircase','The staircase leads to a quiet upstairs reading room.',80,128),
        interaction('reading-nook','Reading nook','A bright window seat looks out over the canal and town rooftops.',176,128)
      ]};
    case 'greenhouse':
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112),point(64,128),point(192,128)],
        interactions:[
          interaction('seedling','Seedling beds','The seedlings sway gently beneath the glass roof.',80,128),
          interaction('watering','Watering station','The watering station is full and ready for the next round.',176,128),
          interaction('seed-box','Seed box','You find carefully labelled seeds for the next season.',96,160)
        ]};
    case 'inn':
      return {...base,blocked:[point(80,112),point(96,112),point(160,112),point(176,112),point(80,144),point(176,144)],
        interactions:[
          interaction('front-desk','Inn desk','The innkeeper welcomes you and offers a place to rest.',128,112),
          interaction('hearth','Hearth','The fire crackles softly. It feels warm and safe.',80,128),
          interaction('dining','Dining table','The table is set for a shared evening meal.',176,128)
        ]};
    case 'guild':
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112),point(80,144),point(176,144)],
        interactions:[
          interaction('guild-board','Guild board','Current town projects and requests are pinned here.',128,112),
          interaction('craft-table','Craft table','You inspect the guild’s shared crafting plans.',80,128),
          interaction('display','Guild display','The display case holds symbols of the guild’s history.',176,128)
        ]};
    case 'observatory':
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112),point(64,128),point(192,128)],
        interactions:[
          interaction('telescope','Telescope','You look through the telescope at a distant constellation.',176,128),
          interaction('star-chart','Star chart','The chart maps the night sky above Nexus City.',80,128),
          interaction('orrery','Armillary sphere','The little rings turn slowly around a glowing star.',128,112)
        ]};
    case 'archive':
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112),point(64,128),point(192,128)],
        interactions:[
          interaction('bookshelf','Archive shelf','You browse records from the many connected worlds.',80,128),
          interaction('reading-desk','Reading desk','A journal is open to a page about old gateways.',128,112),
          interaction('catalogue','Catalogue','The catalogue helps locate a story or a resident’s record.',176,128)
        ]};
    case 'gallery':
      return {...base,blocked:[point(80,112),point(96,112),point(160,112),point(176,112),point(80,128),point(176,128)],
        interactions:[
          interaction('exhibit-a','First exhibit','An artwork captures a memory from another world.',80,128),
          interaction('exhibit-b','Second exhibit','The colours shift as the gallery lights pass over it.',176,128),
          interaction('guestbook','Guest book','Visitors leave kind notes for the creators.',128,112)
        ]};
    case 'forest-cabin':
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112),point(80,128)],
        interactions:[
          interaction('bed','Resting nook','A soft bed sits beneath the timber rafters.',80,112),
          interaction('hearth','Cabin hearth','The small hearth keeps the cabin warm.',176,128),
          interaction('herbs','Herb bundles','Bundles of forest herbs are drying above the shelf.',176,112)
        ]};
    case 'garden-house':
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112),point(64,128),point(192,128)],
        interactions:[
          interaction('potting','Potting bench','You find pots, soil and a fresh set of seeds.',80,128),
          interaction('sunroom','Sunroom window','Sunlight warms the glass and the leaves nearby.',176,128),
          interaction('watering','Watering can','A full watering can is ready by the door.',128,112)
        ]};
    case 'bakery':
      return {...base,blocked:[
        point(64,112),point(80,112),point(176,112),point(192,112),
        point(80,128),point(176,128)
      ],interactions:[
        interaction('oven','Bread oven','Warm loaves are cooling beside the stone oven.',80,128),
        interaction('display','Pastry counter','Fresh pastries and rolls are arranged behind the glass.',128,112),
        interaction('dough-table','Dough table','A dusting of flour covers the wooden kneading table.',176,128)
      ]};
    case 'clocktower':
      return {...base,blocked:[
        point(80,112),point(80,128),point(80,144),
        point(176,112),point(176,128),point(176,144),
        point(128,112)
      ],interactions:[
        interaction('clock-face','Clock mechanism','The great clock mechanism ticks steadily above the city.',128,112),
        interaction('gear-wall','Gear assembly','Interlocking brass gears turn behind a safety rail.',80,128),
        interaction('pendulum','Pendulum','The pendulum swings in a calm, precise rhythm.',176,128)
      ]};
    case 'boathouse':
      return {...base,blocked:[
        point(64,112),point(80,112),point(176,112),point(192,112),
        point(64,128),point(192,128)
      ],interactions:[
        interaction('boat','Moored boat','A little wooden boat is tied and ready for the river.',80,128),
        interaction('tide-chart','Tide chart','The chart marks safe crossings and the quiet-water route.',128,112),
        interaction('rope-rack','Rope rack','Coiled ropes, oars and hooks hang neatly on the wall.',176,128)
      ]};
    case 'herbalist-cabin':
      return {...base,blocked:[
        point(64,112),point(80,112),point(176,112),point(192,112),
        point(64,128),point(192,128)
      ],interactions:[
        interaction('drying-rack','Herb drying rack','Bundles of mint, fern and moonleaf dry above the hearth.',128,112),
        interaction('herbal-shelf','Herbal shelf','Small jars are labelled with careful handwritten notes.',80,128),
        interaction('mortar','Mortar and pestle','A fragrant herbal blend rests in the stone mortar.',176,128)
      ]};
    case 'cottage':
    default:
      return {...base,blocked:[point(64,112),point(80,112),point(176,112),point(192,112)],
        interactions:[
          interaction('bed','Bed','The bed is neatly made and ready for a short rest.',80,112),
          interaction('table','Home table','A small note and a warm cup are waiting on the table.',176,128),
          interaction('keepsake','Keepsake shelf','You find a little keepsake from the resident’s travels.',176,112)
        ]};
  }
}

const BUILDING_IDS=Object.freeze([
  'city-building-cottage-01','city-building-greenhouse-02','city-building-townhouse-03',
  'city-building-cottage-04','city-building-market-workshop-05','city-building-market-workshop-06',
  'city-building-market-workshop-07','city-building-artisan-guild-08','city-building-observatory-09',
  'city-building-observatory-10','city-building-observatory-11','city-building-artisan-guild-12',
  'city-building-riverside-inn-13','city-building-cottage-14','city-building-riverside-inn-15',
  'city-building-townhouse-16','city-building-forest-cabin-17','city-building-forest-cabin-18',
  'city-building-garden-house-19','city-building-cottage-20'
]);

const layouts=new Map<string,NexusInteriorLayout>(BUILDING_IDS.map(id=>{
  const kind=roomKind(id);
  return [id,definition(id,kind)];
}));

export function getNexusInteriorLayout(buildingId:string):NexusInteriorLayout|undefined{
  const canonical=layouts.get(buildingId);
  if(canonical)return canonical;
  const secondary=getNexusSecondaryBuilding(buildingId);
  if(secondary){
    const template=layouts.get(secondary.templateId);
    return template?createNexusFrontageInterior(template,secondary):undefined;
  }
  const estate=getNexusEstateHouseIdentity(buildingId);
  const estateTemplate=estate&&layouts.get(estate.templateId);
  return estate&&estateTemplate?{...estateTemplate,buildingId,title:estate.title}:undefined;
}

export function isNexusInteriorPointInside(position:NexusInteriorPoint,layout:NexusInteriorLayout):boolean{
  const {minX,maxX,minY,maxY,step}=layout.bounds;
  return position.x>=minX&&position.x<=maxX&&position.y>=minY&&position.y<=maxY&&
    (position.x-minX)%step===0&&(position.y-minY)%step===0;
}

export function isNexusInteriorWalkable(position:NexusInteriorPoint,layout:NexusInteriorLayout):boolean{
  return isNexusInteriorPointInside(position,layout)&&
    !layout.blocked.some(cell=>cell.x===position.x&&cell.y===position.y);
}

export function moveNexusInteriorPosition(
  current:NexusInteriorPoint,
  direction:NexusInteriorDirection,
  layout:NexusInteriorLayout
):NexusInteriorPoint{
  const step=layout.bounds.step;
  const delta=direction==='up'?{x:0,y:-step}
    :direction==='right'?{x:step,y:0}
      :direction==='down'?{x:0,y:step}:{x:-step,y:0};
  const next={x:current.x+delta.x,y:current.y+delta.y};
  return isNexusInteriorWalkable(next,layout)?next:current;
}

export type NexusInteriorActionResult=
  | {kind:'exit';label:'Exit';message:string}
  | {kind:'interact';id:string;label:string;message:string}
  | {kind:'empty';message:string};

export function getNexusInteriorAction(
  position:NexusInteriorPoint,
  layout:NexusInteriorLayout,
  maxDistance=20
):NexusInteriorActionResult{
  if(Math.abs(position.x-layout.exit.x)+Math.abs(position.y-layout.exit.y)<=maxDistance){
    return {kind:'exit',label:'Exit',message:'You head back outside to Nexus City.'};
  }
  let nearest:NexusInteriorInteraction|undefined;
  let best=Number.POSITIVE_INFINITY;
  for(const item of layout.interactions){
    const distance=Math.abs(position.x-item.position.x)+Math.abs(position.y-item.position.y);
    if(distance<best){best=distance;nearest=item;}
  }
  if(nearest&&best<=maxDistance){
    return {kind:'interact',id:nearest.id,label:nearest.label,message:nearest.message};
  }
  return {kind:'empty',message:'There is nothing close enough to interact with.'};
}
