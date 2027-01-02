import type { NexusSecondaryBuilding } from './nexus-secondary-buildings';
import type { NexusInteriorInteraction, NexusInteriorLayout, NexusInteriorPoint } from './nexus-city-interiors';

export const NEXUS_MARKET_ARCADE_BUILDING_ID = 'market-shopfront-row-09';
export const NEXUS_MARKET_ARCADE_INTERACTION_ID = NEXUS_MARKET_ARCADE_BUILDING_ID + '-arcade-cabinet';

/** Only the authored arcade cabinet launches the connected ASTRIX Arcade UI. */
export function isNexusMarketArcadeLaunchInteraction(buildingId: string, interactionId: string): boolean {
  return buildingId === NEXUS_MARKET_ARCADE_BUILDING_ID &&
    interactionId === NEXUS_MARKET_ARCADE_INTERACTION_ID;
}

type FrontageTheme = {
  kind: NexusInteriorLayout['kind'];
  title: string;
  fixtures: readonly { id: string; label: string; message: string; x: number; y: number }[];
};

const THEMES: readonly { match: readonly string[]; theme: FrontageTheme }[] = [
  { match: ['market arcade hall'], theme: { kind:'shop', title:'Market Arcade Hall', fixtures:[
    {id:'arcade-cabinet',label:'Astral arcade cabinet',message:'Choose a bot-powered arcade challenge and play with friends.',x:80,y:128},
    {id:'arcade-scoreboard',label:'Hall of high scores',message:'The board records completed arcade runs from the connected ASTRIX games.',x:128,y:112},
    {id:'ticket-counter',label:'Prize counter',message:'Completed arcade receipts can be checked here before claiming rewards.',x:176,y:128}
  ]}},
  { match: ['pine trail cabin'], theme: { kind:'forest-cabin', title:'Pine trail room', fixtures:[
    {id:'resting-nook',label:'Resting nook',message:'A quiet bed sits beneath the pine rafters.',x:80,y:128},
    {id:'trail-map',label:'Trail map',message:'A hand-drawn map marks the winding woodland paths.',x:128,y:112},
    {id:'hearth',label:'Cabin hearth',message:'A small hearth keeps the cabin warm after a long walk.',x:176,y:128}
  ]}},
  { match: ['harbour guest house','boathouse'], theme: { kind:'boathouse', title:'Harbour room', fixtures:[
    {id:'mooring-map',label:'Mooring map',message:'A hand-marked harbour chart shows the safest places to tie up.',x:80,y:128},
    {id:'boat-repair',label:'Boat repair bench',message:'Ropes, pegs and small tools are ready for a careful repair.',x:128,y:112},
    {id:'tide-window',label:'Tide window',message:'The river tide moves gently beneath the boathouse windows.',x:176,y:128}
  ]}},
  { match: ['guest house','inn','harbour'], theme: { kind:'inn', title:'Guest house', fixtures:[
    {id:'welcome-desk',label:'Welcome desk',message:'The host welcomes you and offers a quiet place to rest.',x:80,y:128},
    {id:'hearth',label:'Guest hearth',message:'A softly glowing hearth warms the shared sitting room.',x:128,y:112},
    {id:'dining-table',label:'Dining table',message:'The table is set for neighbours returning from the riverside.',x:176,y:128}
  ]}},
  { match: ['bakery'], theme: { kind:'bakery', title:'Bakery', fixtures:[
    {id:'oven',label:'Stone oven',message:'Fresh bread is baking in the warm stone oven.',x:80,y:128},
    {id:'pastry',label:'Pastry display',message:'Seasonal pastries are arranged for the morning rush.',x:128,y:112},
    {id:'kneading',label:'Kneading table',message:'A flour-dusted table is ready for the next batch.',x:176,y:128}
  ]}},
  { match: ['clockwork','clock','meridian'], theme: { kind:'clocktower', title:'Clockwork room', fixtures:[
    {id:'gear-rack',label:'Gear rack',message:'Carefully labelled gears are sorted by size and purpose.',x:80,y:128},
    {id:'work-dial',label:'Precision dial',message:'The dial tracks the town clock and its gentle chimes.',x:128,y:112},
    {id:'repair-bench',label:'Repair bench',message:'Small tools and replacement springs are laid out neatly.',x:176,y:128}
  ]}},
  { match: ['observatory','skywatch','pavilion'], theme: { kind:'observatory', title:'Sky room', fixtures:[
    {id:'telescope',label:'Sky telescope',message:'The telescope is trained on a bright point above the rooftops.',x:80,y:128},
    {id:'star-map',label:'Star map',message:'A hand-drawn map records the latest constellation sightings.',x:128,y:112},
    {id:'orrery',label:'Pocket orrery',message:'Tiny planets circle a softly glowing central star.',x:176,y:128}
  ]}},
  { match: ['archive'], theme: { kind:'archive', title:'Reading room', fixtures:[
    {id:'catalogue',label:'World catalogue',message:'The catalogue indexes stories and records from connected worlds.',x:80,y:128},
    {id:'reading-desk',label:'Reading desk',message:'An open journal describes an old journey through the gateways.',x:128,y:112},
    {id:'memory-shelf',label:'Memory shelf',message:'Bound volumes preserve memories donated by local residents.',x:176,y:128}
  ]}},
  { match: ['herb','fern','pine','woodland','forest'], theme: { kind:'herbalist-cabin', title:'Forest room', fixtures:[
    {id:'drying-rack',label:'Herb drying rack',message:'Bundles of moonleaf and woodland herbs dry above the hearth.',x:80,y:128},
    {id:'herbal-shelf',label:'Herbal shelf',message:'Small jars contain carefully labelled seasonal blends.',x:128,y:112},
    {id:'mortar',label:'Mixing table',message:'A fresh herbal mixture rests in a stone mortar.',x:176,y:128}
  ]}},
  { match: ['glasshouse','greenhouse'], theme: { kind:'greenhouse', title:'Glasshouse room', fixtures:[
    {id:'seedling',label:'Seedling bench',message:'Young plants grow in trays beneath the glass roof.',x:80,y:128},
    {id:'watering',label:'Watering station',message:'The watering station is stocked for the next garden round.',x:128,y:112},
    {id:'seed-box',label:'Seed library',message:'Seeds are sorted by season and growing conditions.',x:176,y:128}
  ]}},
  { match: ['craft','guild','workshop'], theme: { kind:'workshop', title:'Maker room', fixtures:[
    {id:'workbench',label:'Maker bench',message:'Tools and half-finished projects wait on the workbench.',x:80,y:128},
    {id:'blueprint',label:'Design board',message:'A new neighbourhood project is pinned to the board.',x:128,y:112},
    {id:'parts',label:'Materials cabinet',message:'Sorted materials are ready for the next creation.',x:176,y:128}
  ]}},
  { match: ['market','shop','hall'], theme: { kind:'shop', title:'Market room', fixtures:[
    {id:'counter',label:'Market counter',message:'A neighbour has left a small selection of local goods here.',x:80,y:128},
    {id:'shelf',label:'Goods shelf',message:'The shelves hold supplies made by nearby creators.',x:128,y:112},
    {id:'ledger',label:'Market ledger',message:'The ledger records deliveries and community orders.',x:176,y:128}
  ]}}
];

function fallbackTheme(building:NexusSecondaryBuilding):FrontageTheme {
  return {
    kind:'cottage', title:'Neighbourhood home', fixtures:[
      {id:'welcome',label:'Welcome table',message:building.title+' feels like a comfortable place to pause and say hello.',x:80,y:128},
      {id:'keepsake',label:'Local keepsakes',message:'A few keepsakes tell the story of '+building.title+'.',x:128,y:112},
      {id:'window',label:'Street window',message:'Through the window, you can see the familiar neighbourhood lane.',x:176,y:128}
    ]
  };
}

/** Build a distinct, named interior for every authored street frontage rather than
 * silently cloning its canonical template. Stable IDs and positions remain intact. */
export function createNexusFrontageInterior(
  template:NexusInteriorLayout,
  building:NexusSecondaryBuilding
):NexusInteriorLayout {
  const name=building.title.toLowerCase();
  const selected=THEMES.find(({match})=>match.some(word=>name.includes(word)))?.theme??fallbackTheme(building);
  const interactions:NexusInteriorInteraction[]=selected.fixtures.map(item=>({
    id:building.id+'-'+item.id,
    label:item.label,
    message:item.message,
    position:{x:item.x,y:item.y} satisfies NexusInteriorPoint
  }));
  // Each frontage receives its own furnishing arrangement. The rotation is
  // deterministic from its stable ID, so every client renders the same room.
  let hash=0;
  for(let i=0;i<building.id.length;i++) hash=(hash*31+building.id.charCodeAt(i))>>>0;
  const shift=(hash%3)-1;
  const blocked:NexusInteriorPoint[]=[
    {x:64+shift*16,y:112},
    {x:192-shift*16,y:112},
    {x:64,y:144},
    {x:192,y:144}
  ];
  return {
    ...template,
    buildingId:building.id,
    kind:selected.kind,
    title:building.title,
    blocked,
    interactions
  };
}
