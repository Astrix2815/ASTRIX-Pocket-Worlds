import { getWorldAtmosphere, type WorldDayPart, type WorldSeason, type WorldWeather } from './world-atmosphere';
import { getWorldCharacter } from './world-characters';
import type { AppLanguage } from './language';

export type NexusDistrictId =
  | 'central-atrium'
  | 'market-street'
  | 'riverside-district'
  | 'meadow-homes'
  | 'observatory-hill'
  | 'whispering-woods';

export interface NexusCityPoint { x: number; y: number; }
export interface NexusCityDistrict {
  id: NexusDistrictId;
  title: string;
  residentIds: readonly string[];
  spawnPoints: readonly NexusCityPoint[];
  workPoint: NexusCityPoint;
  socialPoint: NexusCityPoint;
  warmPoint: NexusCityPoint;
  /** Separate resident stations prevent an entire district crowding one tile. */
  workPoints: readonly NexusCityPoint[];
  socialPoints: readonly NexusCityPoint[];
  outingPoints: readonly NexusCityPoint[];
}

export type NexusCityFestivalId='bloomlight'|'starfall'|'harvest'|'snowglow';
export interface NexusCityFestivalActivity {
  id:string;
  title:string;
  description:string;
  station:string;
  reward:string;
}
export interface NexusCityFestival {
  id:NexusCityFestivalId;
  name:string;
  season:WorldSeason;
  month:number;
  day:number;
  startHour:number;
  endHour:number;
  district:NexusDistrictId;
  description:string;
  activities:readonly NexusCityFestivalActivity[];
}

export interface NexusNpcBirthday {
  residentId: string;
  name: string;
  district: NexusDistrictId;
  month: number;
  day: number;
  /** One-based day in a non-leap town year, useful for stable sorting. */
  dayOfYear: number;
}
export interface NexusCityBusinessHours {
  buildingId:string;
  open:boolean;
  opensAt:number;
  closesAt:number;
  weekday:number;
  message:string;
}

export interface NexusNpcRoutine {
  district: NexusDistrictId;
  phase: 'home' | 'commute' | 'work' | 'lunch' | 'community' | 'outing' | 'sleep';
  shift: 'early' | 'regular' | 'late';
  restDay: number;
  /** A second resident-specific weekly outing, separate from the full rest day. */
  weeklyOutingDay: number;
  action: string;
  emote: string | null;
  target: NexusCityPoint;
  festival?:NexusCityFestivalId;
  /** Present on the resident's UTC+7 birthday, even during an overlapping festival. */
  birthday?: true;
}

const NEXUS_CITY_FESTIVALS:readonly NexusCityFestival[] = Object.freeze([
  {id:'bloomlight',name:'Bloomlight Gathering',season:'spring',month:3,day:20,startHour:10,endHour:18,district:'meadow-homes',description:'A spring gathering for seeds, flowers and new beginnings.',activities:[
    {id:'seed-swap',title:'Seed & Story Exchange',description:'Trade a seed packet and tell the story of something you hope to grow.',station:'Meadow seed pavilion',reward:'Bloomlight seed pouch'},
    {id:'flower-weaving',title:'Petal Weaving',description:'Arrange local blossoms into a small keepsake for a neighbour.',station:'Flower arch workshop',reward:'Woven petal charm'},
    {id:'pollinator-trail',title:'Pollinator Trail',description:'Follow the garden markers and record three visiting pollinators.',station:'Meadow garden path',reward:'Little gardener badge'}
  ]},
  {id:'starfall',name:'Starfall Observatory Night',season:'summer',month:6,day:21,startHour:18,endHour:23,district:'observatory-hill',description:'Residents gather to watch the sky and share wishes.',activities:[
    {id:'constellation-sketch',title:'Constellation Sketchbook',description:'Connect the visible stars and compare your drawing with the observatory guide.',station:'Observatory terrace',reward:'Pocket star chart'},
    {id:'wish-lantern',title:'Wish Lantern',description:'Write a quiet wish and add it to the community lantern wall.',station:'Starfall lantern rail',reward:'Starlit wish charm'},
    {id:'meteor-watch',title:'Meteor Watch',description:'Share the telescope and mark the brightest streak in the night sky.',station:'Upper telescope deck',reward:'Skywatcher pin'}
  ]},
  {id:'harvest',name:'Harvest Market',season:'autumn',month:9,day:22,startHour:10,endHour:18,district:'market-street',description:'Makers and growers share seasonal goods and recipes.',activities:[
    {id:'market-tasting',title:'Harvest Tasting Table',description:'Sample three local ingredients and vote for the town’s seasonal favourite.',station:'Market tasting lane',reward:'Harvest sampler basket'},
    {id:'recipe-exchange',title:'Recipe Exchange',description:'Contribute a family-style recipe card to the shared market cookbook.',station:'Community kitchen stall',reward:'Keepsake recipe card'},
    {id:'pumpkin-weigh-in',title:'Pumpkin Weigh-In',description:'Estimate the weight of the giant pumpkin before the growers reveal it.',station:'Harvest display square',reward:'Golden gourd ribbon'}
  ]},
  {id:'snowglow',name:'Snowglow Evening',season:'winter',month:12,day:20,startHour:17,endHour:22,district:'central-atrium',description:'Lanterns and warm drinks brighten the longest nights.',activities:[
    {id:'lantern-craft',title:'Lantern Crafting',description:'Choose a paper pattern and help decorate the central lantern canopy.',station:'Atrium lantern workshop',reward:'Snowglow paper lantern'},
    {id:'warm-drink-share',title:'Warm Cup Exchange',description:'Share a favourite warm drink recipe with a resident from another district.',station:'Winter drinks counter',reward:'Keepsake cocoa cup'},
    {id:'snow-sculpture',title:'Snow Sculpture Walk',description:'Visit the small sculptures and vote for the most imaginative creation.',station:'Whispering Woods snow path',reward:'Snowflake festival pin'}
  ]}
]);

export interface NexusCityWorldTreeSeason {season:'spring'|'summer'|'autumn'|'winter';canopy:string;detail:string;communityRitual:string;}
export const NEXUS_CITY_WORLD_TREE = Object.freeze({
 id:'nexus-world-tree',title:'The Heartroot',district:'central-atrium' as const,
 lore:'Older than the first town path, the Heartroot grew where the first travellers chose to share a place to rest. Its roots remember every neighbour who helped the city grow.',
 seasons:[
 {season:'spring',canopy:'fresh jade leaves and rose-gold blossoms',detail:'new buds and drifting petals',communityRitual:'Residents tie a wish ribbon to the low branch and plant a seed for someone else.'},
 {season:'summer',canopy:'deep emerald leaves and cool turquoise shade',detail:'songbirds, butterflies and tiny seed-lights',communityRitual:'Neighbours share a picnic beneath the crown and refill the little bird baths.'},
 {season:'autumn',canopy:'amber, copper and muted berry leaves',detail:'glowing seed pods and fallen leaf carpets',communityRitual:'The community gathers fallen seeds and trades them at the harvest table.'},
 {season:'winter',canopy:'quiet blue-green boughs with soft frost',detail:'warm lanterns and a few persistent golden leaves',communityRitual:'Residents hang paper stars and leave warm drinks for late visitors.'}
 ] satisfies readonly NexusCityWorldTreeSeason[],
 activities:[
 {id:'heartroot-wish-ribbon',title:'Wish Ribbon',description:'Leave a kind wish for another resident beneath the Heartroot.',reward:'Heartroot ribbon'},
 {id:'heartroot-seed-share',title:'Seed Share',description:'Give a seed packet to a neighbour and add one to the community seed box.',reward:'Shared-garden seed pouch'},
 {id:'heartroot-birdwatch',title:'Canopy Birdwatch',description:'Spot a songbird and listen for its call from the low branches.',reward:'Little birdwatcher pin'},
 {id:'heartroot-leaf-press',title:'Pressed Leaf Keepsake',description:'Collect a fallen leaf and preserve its seasonal colour in a keepsake page.',reward:'Heartroot leaf page'}
 ]
});

export function getNexusCityFestival(date:Date):NexusCityFestival|null{
  const local=toNexusCityDate(date);
  const month=local.getUTCMonth()+1;
  const day=local.getUTCDate();
  return NEXUS_CITY_FESTIVALS.find(item=>item.month===month&&item.day===day)??null;
}

const BUSINESS_HOURS:Readonly<Record<string,{opensAt:number;closesAt:number;closedWeekdays:readonly number[]}>>=Object.freeze({
  'city-building-greenhouse-02':{opensAt:6,closesAt:20,closedWeekdays:[]},
  'city-building-market-workshop-05':{opensAt:9,closesAt:18,closedWeekdays:[1]},
  'city-building-market-workshop-06':{opensAt:8,closesAt:19,closedWeekdays:[0]},
  'city-building-market-workshop-07':{opensAt:6,closesAt:17,closedWeekdays:[]},
  'city-building-artisan-guild-08':{opensAt:10,closesAt:18,closedWeekdays:[1]},
  'city-building-artisan-guild-12':{opensAt:10,closesAt:20,closedWeekdays:[2]},
  'city-building-riverside-inn-13':{opensAt:7,closesAt:22,closedWeekdays:[]},
  'city-building-riverside-inn-15':{opensAt:7,closesAt:22,closedWeekdays:[]},
  'city-building-observatory-09':{opensAt:18,closesAt:23,closedWeekdays:[]},
  'city-building-observatory-10':{opensAt:8,closesAt:18,closedWeekdays:[1]},
  'city-building-observatory-11':{opensAt:9,closesAt:18,closedWeekdays:[0]}
});

export function getNexusCityBusinessHours(buildingId:string,date:Date):NexusCityBusinessHours|null{
  const hours=BUSINESS_HOURS[buildingId];
  if(!hours)return null;
  const local=toNexusCityDate(date);
  const weekday=local.getUTCDay();
  const hour=local.getUTCHours()+local.getUTCMinutes()/60;
  const closed=hours.closedWeekdays.includes(weekday);
  const open=!closed&&hour>=hours.opensAt&&hour<hours.closesAt;
  const message=open
    ? 'Open until {time}.'
    : closed
      ? 'Closed for the day. The next opening day follows the town calendar.'
      : 'Closed now. Opens at {opensAt} and closes at {closesAt}.';
  return {buildingId,open,opensAt:hours.opensAt,closesAt:hours.closesAt,weekday,message};
}

const grid = (xs: readonly number[], ys: readonly number[]): NexusCityPoint[] =>
  ys.flatMap((y) => xs.map((x) => ({ x, y })));

/**
 * Give each resident a separate spot in a small work/social area instead of
 * sending a whole district to one shared tile. The last row is centered too.
 */
function createResidentStations(
  center:NexusCityPoint,
  count:number,
  columns=5,
  spacingX=4,
  spacingY=4
):NexusCityPoint[]{
  const rows=Math.ceil(count/columns);
  return Array.from({length:count},(_,index)=>{
    const row=Math.floor(index/columns);
    const column=index%columns;
    const rowCount=Math.min(columns,count-row*columns);
    return {
      x:Math.round(center.x-(rowCount-1)*spacingX/2+column*spacingX),
      y:Math.round(center.y-(rows-1)*spacingY/2+row*spacingY)
    };
  });
}

export const NEXUS_CITY_DISTRICTS: readonly NexusCityDistrict[] = [
  {
    id: 'central-atrium', title: 'Central Atrium / Plaza',
    residentIds: ['npc_mira','npc_clover','npc_daisy','npc_socks','npc_tinsel','npc_sprinkles','npc_fable','npc_locket','npc_echo','npc_postmark','npc_sol','npc_emberly','npc_poppy','npc_momo','npc_rocket'],
    spawnPoints: grid([44,50,70,76,60],[44,52,68]),
    workPoint: {x:60,y:50}, socialPoint: {x:60,y:66}, warmPoint: {x:60,y:66},
    workPoints:createResidentStations({x:60,y:54},15),
    socialPoints:createResidentStations({x:60,y:66},15),
    outingPoints:createResidentStations({x:60,y:78},15)
  },
  {
    id: 'market-street', title: 'Market Street',
    residentIds: ['npc_pip','npc_mochi','npc_miso','npc_button','npc_bubbles','npc_marsh','npc_ginger','npc_soda','npc_oreo','npc_rusty','npc_taffy','npc_mint','npc_doodle','npc_pancake','npc_waffle','npc_sushi','npc_fizz','npc_cinder','npc_fennel','npc_velvet'],
    spawnPoints: grid([44,52,60,68,76],[8,16,24,30]),
    workPoint: {x:60,y:20}, socialPoint: {x:60,y:46}, warmPoint: {x:60,y:20},
    workPoints:createResidentStations({x:60,y:20},20),
    socialPoints:createResidentStations({x:60,y:42},20),
    outingPoints:createResidentStations({x:60,y:32},20)
  },
  {
    id: 'riverside-district', title: 'Riverside District',
    residentIds: ['npc_nori','npc_puddle','npc_biscuit','npc_berry','npc_peko','npc_ripple','npc_coral','npc_captain','npc_marina','npc_bloop','npc_mistral','npc_cocoa'],
    spawnPoints: grid([14,20,26,32],[88,98,108]),
    workPoint: {x:23,y:100}, socialPoint: {x:44,y:60}, warmPoint: {x:23,y:100},
    workPoints:createResidentStations({x:24,y:100},12,4),
    socialPoints:createResidentStations({x:40,y:60},12,4),
    outingPoints:createResidentStations({x:24,y:112},12,4).map((point,index)=>
      // Captain's former station was inside the townhouse footprint.
      index===7?{x:33,y:112}:point)
  },
  {
    id: 'meadow-homes', title: 'Meadow Homes',
    residentIds: ['npc_fern','npc_bram','npc_sunny','npc_pebble','npc_sprout','npc_maple','npc_lilac','npc_snowdrop','npc_bean','npc_sable','npc_thistle','npc_iris','npc_peri','npc_acorn','npc_tulip'],
    spawnPoints: grid([8,16,24,32,12],[12,18,28]),
    workPoint: {x:24,y:22}, socialPoint: {x:44,y:46}, warmPoint: {x:24,y:22},
    workPoints:createResidentStations({x:20,y:22},15),
    socialPoints:createResidentStations({x:36,y:72},15),
    outingPoints:createResidentStations({x:20,y:46},15)
  },
  {
    id: 'observatory-hill', title: 'Observatory Hill',
    residentIds: ['npc_lumi','npc_tofu','npc_wisp','npc_comet','npc_moonie','npc_aster','npc_orbit','npc_quill'],
    spawnPoints: grid([88,98,108,112],[10,28]),
    workPoint: {x:102,y:19}, socialPoint: {x:76,y:46}, warmPoint: {x:102,y:19},
    workPoints:createResidentStations({x:100,y:20},8,4),
    socialPoints:createResidentStations({x:98,y:46},8,4),
    outingPoints:createResidentStations({x:98,y:56},8,4)
  },
  {
    id: 'whispering-woods', title: 'Whispering Woods',
    residentIds: ['npc_kiko','npc_finch','npc_ember','npc_mallow','npc_zuzu','npc_peep','npc_moth','npc_kumo','npc_kiwi','npc_saffron'],
    spawnPoints: grid([96,104,112,116,100],[94,108]),
    workPoint: {x:102,y:100}, socialPoint: {x:76,y:76}, warmPoint: {x:102,y:100},
    workPoints:createResidentStations({x:104,y:100},10),
    socialPoints:createResidentStations({x:100,y:88},10),
    outingPoints:createResidentStations({x:100,y:112},10)
  }
] as const;

export const NEXUS_CITY_RESIDENT_COUNT = NEXUS_CITY_DISTRICTS.reduce((sum, district) => sum + district.residentIds.length, 0);
export const NEXUS_CITY_RESIDENT_IDS = NEXUS_CITY_DISTRICTS.flatMap((district) => district.residentIds);

export type NexusNpcRelationship = 'friend' | 'coworker' | 'rival';
const RELATIONSHIPS: readonly (readonly [string, string, NexusNpcRelationship])[] = [
  ['npc_mira','npc_pip','friend'],
  ['npc_mochi','npc_miso','coworker'],
  ['npc_fern','npc_sunny','friend'],
  ['npc_bram','npc_rusty','coworker'],
  ['npc_lumi','npc_aster','coworker'],
  ['npc_aster','npc_orbit','coworker'],
  ['npc_nori','npc_captain','friend'],
  ['npc_marina','npc_mistral','coworker'],
  ['npc_kiko','npc_finch','friend'],
  ['npc_kumo','npc_zuzu','rival'],
  ['npc_taffy','npc_sprinkles','friend'],
  ['npc_doodle','npc_fable','coworker'],
  ['npc_berry','npc_coral','friend'],
  ['npc_pebble','npc_cinder','coworker'],
  ['npc_moonie','npc_wisp','friend'],
  ['npc_sable','npc_thistle','coworker'],
  ['npc_ginger','npc_cinder','rival'],
  ['npc_quill','npc_postmark','coworker'],
  // Central Atrium
  ['npc_daisy','npc_socks','friend'],
  ['npc_tinsel','npc_sol','coworker'],
  ['npc_emberly','npc_poppy','friend'],
  ['npc_echo','npc_locket','coworker'],
  // Market Street
  ['npc_pip','npc_marsh','friend'],
  ['npc_button','npc_bubbles','friend'],
  ['npc_soda','npc_oreo','friend'],
  ['npc_taffy','npc_mint','coworker'],
  ['npc_doodle','npc_pancake','friend'],
  ['npc_waffle','npc_sushi','coworker'],
  ['npc_fizz','npc_fennel','friend'],
  // Riverside District
  ['npc_puddle','npc_ripple','friend'],
  ['npc_biscuit','npc_cocoa','friend'],
  ['npc_peko','npc_coral','coworker'],
  ['npc_bloop','npc_marina','friend'],
  // Meadow Homes
  ['npc_maple','npc_lilac','friend'],
  ['npc_pebble','npc_acorn','coworker'],
  ['npc_bean','npc_tulip','friend'],
  ['npc_sprout','npc_snowdrop','friend'],
  ['npc_peri','npc_iris','coworker'],
  // Observatory Hill
  ['npc_comet','npc_orbit','coworker'],
  ['npc_tofu','npc_wisp','friend'],
  ['npc_lumi','npc_moonie','friend'],
  ['npc_aster','npc_quill','coworker'],
  // Whispering Woods
  ['npc_ember','npc_mallow','friend'],
  ['npc_moth','npc_saffron','coworker'],
  ['npc_peep','npc_finch','friend'],
  ['npc_kumo','npc_kiwi','friend'],
  // Additional residents whose role-based bonds should be visible in town.
  ['npc_clover','npc_rocket','friend'],
  ['npc_momo','npc_postmark','coworker'],
  ['npc_velvet','npc_button','coworker']
] as const;

export const NEXUS_NPC_RELATIONSHIP_COUNT=RELATIONSHIPS.length;

const relationshipByPair = new Map<string, NexusNpcRelationship>();
for (const [left, right, relationship] of RELATIONSHIPS) {
  relationshipByPair.set([left, right].sort().join('|'), relationship);
}

export function getNexusNpcRelationship(
  firstNpcId: string,
  secondNpcId: string
): NexusNpcRelationship | null {
  if (firstNpcId === secondNpcId) return null;
  return relationshipByPair.get([firstNpcId, secondNpcId].sort().join('|')) ?? null;
}

const districtByNpc = new Map<string, { district: NexusCityDistrict; home: NexusCityPoint }>();
for (const district of NEXUS_CITY_DISTRICTS) {
  district.residentIds.forEach((id, index) => {
    const home = district.spawnPoints[index];
    if (home) districtByNpc.set(id, { district, home });
  });
}

export function getNexusCityResidentPositions(): readonly { id: string; district: NexusDistrictId; x: number; y: number }[] {
  return NEXUS_CITY_DISTRICTS.flatMap((district) =>
    district.residentIds.flatMap((id, index) => {
      const point = district.spawnPoints[index];
      return point ? [{ id, district: district.id, x: point.x, y: point.y }] : [];
    })
  );
}

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const TOWN_BIRTHDAY_MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/**
 * Give every stable resident a repeatable annual birthday without adding save
 * fields or tying the date to the host device's timezone. The fixed 365-day
 * town calendar keeps the date consistent across leap and non-leap years.
 */
export function getNexusNpcBirthday(npcId: string): NexusNpcBirthday | null {
  const resident = districtByNpc.get(npcId);
  if (!resident) return null;

  const dayOfYear = (stableHash('nexus-city-birthday:' + npcId) % 365) + 1;
  let remaining = dayOfYear;
  let month = 1;
  for (const monthLength of TOWN_BIRTHDAY_MONTH_LENGTHS) {
    if (remaining <= monthLength) break;
    remaining -= monthLength;
    month += 1;
  }

  return {
    residentId: npcId,
    name: getWorldCharacter(npcId).name,
    district: resident.district.id,
    month,
    day: remaining,
    dayOfYear
  };
}

export function getNexusCityBirthdaysOnDate(date: Date): NexusNpcBirthday[] {
  const townDate = toNexusCityDate(date);
  const month = townDate.getUTCMonth() + 1;
  const day = townDate.getUTCDate();
  return NEXUS_CITY_RESIDENT_IDS.flatMap((npcId) => {
    const birthday = getNexusNpcBirthday(npcId);
    return birthday && birthday.month === month && birthday.day === day ? [birthday] : [];
  });
}

function isNexusNpcBirthdayOnDate(npcId: string, date: Date): boolean {
  const birthday = getNexusNpcBirthday(npcId);
  if (!birthday) return false;
  const townDate = toNexusCityDate(date);
  return birthday.month === townDate.getUTCMonth() + 1 &&
    birthday.day === townDate.getUTCDate();
}

type NexusNpcShift = 'early' | 'regular' | 'late';
const SHIFT_PROFILES:ReadonlyArray<{id:NexusNpcShift;start:number;lunch:number;end:number}>=Object.freeze([
  {id:'regular',start:8,lunch:12,end:17},
  {id:'early',start:7,lunch:11,end:16},
  {id:'late',start:9,lunch:13,end:18}
]);

function getResidentScheduleProfile(npcId:string,district:NexusCityDistrict){
  const hash=stableHash(npcId);
  const shift=SHIFT_PROFILES[hash%SHIFT_PROFILES.length]??SHIFT_PROFILES[0]!;
  const residentIndex=Math.max(0,district.residentIds.indexOf(npcId));
  const restDay=(hash>>>3)%7;
  // Each resident gets one additional weekly errand/outing day. Offset it from
  // the rest day so the town has a more granular seven-day rhythm, rather than
  // repeating exactly the same work/community loop on six days.
  const weeklyOutingDay=(restDay+1+((hash>>>6)%6))%7;
  return {
    shift,
    restDay,
    weeklyOutingDay,
    workPoint:district.workPoints[residentIndex]??district.workPoint,
    socialPoint:district.socialPoints[residentIndex]??district.socialPoint,
    outingPoint:district.outingPoints[residentIndex]??district.socialPoint
  };
}

function roleAction(role:string,phase:NexusNpcRoutine['phase'],id:string,season:WorldSeason):string{
  const gardening=/garden|seed|flower|herb/i.test(role);
  const food=/baker|chef|cafe|food|tea|maker/i.test(role);
  const astronomy=/star|sky|moon|astronom/i.test(role);
  const river=/river|boat|pond|reef|water|courier|sailor/i.test(role);
  const craft=/tinker|mechanic|scient|invent|artist|tailor|geolog|pottery/i.test(role);
  const story=/story|memory|librar|poet|cartographer|letter/i.test(role);
  const explorer=/scout|explorer|forest|herbalist|wander/i.test(role);
  if(phase==='sleep')return 'sleep_inside';
  if(phase==='home')return gardening?'water_plants':'get_ready';
  if(phase==='commute')return 'walk_to_work';
  if(phase==='lunch')return 'eat_and_chat';
  if(phase==='community')return astronomy?'stargaze':'sit_and_chat';
  if(phase==='outing'){
    if(gardening)return season==='winter'?'gather_and_explore':'tend_garden';
    if(river)return season==='winter'?'read_or_write':'fish_or_deliver';
    if(astronomy||story)return 'read_or_write';
    if(food)return 'help_neighbors';
    if(craft)return 'gather_and_explore';
    if(explorer)return 'gather_and_explore';
    return (stableHash(id)&1)===0?'help_neighbors':'work_on_hobby';
  }
  if(gardening)return season==='winter'?'craft_or_repair':season==='autumn'?'gather_and_explore':'tend_garden';
  if(food)return 'prepare_or_serve';
  if(astronomy)return 'use_telescope';
  if(river)return season==='winter'?'craft_or_repair':'fish_or_deliver';
  if(craft)return 'craft_or_repair';
  if(story)return 'read_or_write';
  if(explorer)return 'gather_and_explore';
  return (stableHash(id)&1)===0?'help_neighbors':'work_on_hobby';
}

/** Hide an outdoor resident only after the night schedule has brought them home. */
export function shouldHideNpcForIndoorSleep(
  routine:NexusNpcRoutine,
  position:NexusCityPoint
):boolean{
  return routine.phase==='sleep'&&
    Math.abs(position.x-routine.target.x)+Math.abs(position.y-routine.target.y)<=1;
}

export function getNexusNpcRoutine(npcId:string,date:Date):NexusNpcRoutine|null{
  const info=districtByNpc.get(npcId);
  if(!info)return null;
  const profile=getResidentScheduleProfile(npcId,info.district);
  const cityDate=toNexusCityDate(date);
  const hour=cityDate.getUTCHours()+cityDate.getUTCMinutes()/60;
  const dayOfWeek=cityDate.getUTCDay();
  const isRestDay=dayOfWeek===profile.restDay;
  const birthdayToday=isNexusNpcBirthdayOnDate(npcId,date);
  const {shift,restDay,weeklyOutingDay,workPoint,socialPoint,outingPoint}=profile;
  let phase:NexusNpcRoutine['phase'];
  let target:NexusCityPoint;
  let emote:string|null;
  if(hour<6||hour>=22){
    phase='sleep';target=info.home;emote='☾';
  }else if(hour<shift.start-0.5){
    phase='home';target=info.home;emote='♪';
  }else if(isRestDay&&hour<12){
    phase='outing';target=outingPoint;emote='🍃';
  }else if(isRestDay&&hour<13){
    phase='lunch';target=socialPoint;emote='☕';
  }else if(isRestDay&&hour<18){
    phase='community';target=socialPoint;emote='♡';
  }else if(isRestDay&&hour<22){
    phase='home';target=info.home;emote='♪';
  }else if(hour<shift.start){
    phase='commute';target=workPoint;emote=null;
  }else if(hour<shift.lunch){
    phase='work';target=workPoint;emote='✦';
  }else if(hour<shift.lunch+1){
    phase='lunch';target=socialPoint;emote='☕';
  }else if(hour<shift.end){
    phase='work';target=workPoint;emote='♪';
  }else if(dayOfWeek===weeklyOutingDay&&hour<20){
    // A weekly errand/outing creates a distinct post-work route on one
    // non-rest day. Residents use their own district station, never a shared
    // crowded coordinate.
    phase='outing';target=outingPoint;emote='🍃';
  }else if(hour<20){
    phase='community';target=socialPoint;emote='♡';
  }else{
    phase='home';target=info.home;emote='♪';
  }

  const atmosphere=getNexusWorldAtmosphere(date,'astrix-multiverse-lobby');
  const festival=getNexusCityFestival(date);
  const festivalActive=Boolean(festival&&hour>=festival.startHour&&hour<festival.endHour);
  let action=roleAction(getWorldCharacter(npcId).role,phase,npcId,atmosphere.season);
  const needsShelter=atmosphere.weather==='drizzle'||
    (atmosphere.season==='winter'&&atmosphere.weather==='cloudy'&&atmosphere.dayPart==='afternoon');
  if(festivalActive&&festival){
    phase='community';
    target=info.district.socialPoints[info.district.residentIds.indexOf(npcId)]??socialPoint;
    action='celebrate';
    emote='✦';
    if(atmosphere.weather==='drizzle')target=info.district.warmPoint;
  }else if(birthdayToday&&phase==='outing'){
    // Let a resident celebrate while keeping their pre-scheduled weekly route.
    action='celebrate';
    emote='🎂';
    if(needsShelter)target=info.district.warmPoint;
  }else if(birthdayToday&&phase!=='home'&&phase!=='sleep'){
    // Birthdays are a personal town event, but do not cancel a resident's
    // rest-at-home or sleep schedule. Active daytime routines join the party.
    phase='community';
    target=info.district.socialPoints[info.district.residentIds.indexOf(npcId)]??socialPoint;
    action='celebrate';
    emote='🎂';
    if(needsShelter)target=info.district.warmPoint;
  }else if(needsShelter&&(phase==='work'||phase==='outing')){
    action='seek_warmth';
    target=info.district.warmPoint;
    emote='☕';
  }
  const actionEmotes:Readonly<Record<string,string>>={
    water_plants:'🌱',tend_garden:'🌿',get_ready:'☀',walk_to_work:'➜',
    eat_and_chat:'☕',sleep_inside:'☾',sit_and_chat:'♡',stargaze:'✦',
    prepare_or_serve:'🍞',use_telescope:'🔭',fish_or_deliver:'🐟',
    craft_or_repair:'⚒',read_or_write:'📖',gather_and_explore:'🍃',
    help_neighbors:'♡',work_on_hobby:'♪',seek_warmth:'☕'
  };
  return {
    district:info.district.id,
    phase,
    shift:shift.id,
    restDay,
    weeklyOutingDay,
    action,
    emote:actionEmotes[action]??emote,
    target:{...target},
    ...(festivalActive&&festival?{festival:festival.id}:{}),
    ...(birthdayToday?{birthday:true as const}:{})
  };
}

type BarkPair = readonly [string, string];
type BarkCondition = 'rain' | 'winterCloud' | 'evening' | 'day';
const BARKS: Record<AppLanguage, Record<BarkCondition, BarkPair>> = {
  en: {
    rain: ['The rain is getting heavier. Shall we find somewhere warm?', 'Good idea. I know a cozy place just around the corner.'],
    winterCloud: ['A cloudy winter sky makes the stars hard to see tonight.', 'Then let us save our wishes for a clearer night.'],
    evening: ['The lanterns make the whole street feel softer.', 'I could stay here and enjoy this view for a little longer.'],
    day: ['It is lovely seeing everyone out and about today.', 'A small hello can make an ordinary day brighter.']
  },
  vi: {
    rain: ['Mưa có vẻ nặng hạt hơn rồi. Mình tìm chỗ ấm áp nhé?', 'Được đấy. Mình biết một nơi dễ chịu ngay gần đây.'],
    winterCloud: ['Trời mùa đông nhiều mây thế này, tối nay khó ngắm sao rồi.', 'Vậy để dành điều ước cho một đêm trời quang nhé.'],
    evening: ['Đèn lồng khiến cả con phố trông thật dịu dàng.', 'Mình muốn đứng đây ngắm cảnh thêm một lúc nữa.'],
    day: ['Hôm nay nhìn mọi người đi lại vui thật đấy.', 'Một lời chào nhỏ cũng đủ làm ngày thường tươi hơn.']
  },
  ja: {
    rain: ['雨が強くなってきたね。暖かい場所を探そうか？', 'いいね。すぐ近くに落ち着ける場所を知っているよ。'],
    winterCloud: ['冬の曇り空だと、今夜は星が見えにくそうだね。', 'それなら、晴れた夜まで願いごとは取っておこう。'],
    evening: ['ランタンの光で通り全体が優しく見えるね。', 'もう少しここで景色を眺めていたいな。'],
    day: ['今日はみんなが出歩いていて楽しそうだね。', '小さな挨拶でも、いつもの日を明るくできるよ。']
  },
  'zh-CN': {
    rain: ['雨好像越来越大了。我们去找个暖和的地方吧？', '好主意。我知道附近有个很舒服的地方。'],
    winterCloud: ['冬天的云层这么厚，今晚恐怕很难看到星星。', '那就把愿望留到晴朗的夜晚吧。'],
    evening: ['灯笼的光让整条街都变得温柔了。', '我想再留一会儿，好好看看这里的风景。'],
    day: ['今天大家都出来走动，真热闹。', '一句简单的问候，也能让平凡的一天更明亮。']
  },
  hi: {
    rain: ['बारिश तेज़ हो रही है। क्या हम किसी गर्म जगह चलें?', 'अच्छा विचार है। मुझे पास में एक आरामदायक जगह पता है।'],
    winterCloud: ['सर्दियों के बादलों से आज रात तारे देखना मुश्किल होगा।', 'तो अपनी इच्छाएँ किसी साफ़ रात के लिए बचाकर रखते हैं।'],
    evening: ['लालटेन की रोशनी से पूरी सड़क कितनी शांत लगती है।', 'मैं थोड़ी देर और यहाँ का नज़ारा देखना चाहूँगा।'],
    day: ['आज सबको बाहर घूमते देखकर अच्छा लग रहा है।', 'एक छोटा सा नमस्ते भी साधारण दिन को बेहतर बना सकता है।']
  },
  ko: {
    rain: ['비가 점점 더 세지는 것 같아. 따뜻한 곳으로 갈까?', '좋은 생각이야. 바로 근처에 아늑한 곳을 알아.'],
    winterCloud: ['겨울 구름이 짙어서 오늘 밤은 별을 보기 어렵겠어.', '그럼 맑은 밤을 위해 소원을 아껴 두자.'],
    evening: ['등불 덕분에 거리 전체가 한결 부드러워 보여.', '조금만 더 여기서 풍경을 보고 싶어.'],
    day: ['오늘은 다들 밖에 나와 있어서 보기 좋네.', '작은 인사 하나도 평범한 하루를 밝게 만들 수 있어.']
  }
};


type RelationshipBarkSet = Record<NexusNpcRelationship, Record<BarkCondition, string>>;

/**
 * Relationship-aware ambient replies keep the existing weather/time opening,
 * but let authored friends, coworkers and friendly rivals sound different.
 * The replies remain local and deterministic; no model or network call is used.
 */
const RELATIONSHIP_BARKS: Record<AppLanguage, RelationshipBarkSet> = {
  en: {
    friend: {
      rain: 'Let us share an umbrella and find a warm place together.',
      winterCloud: 'We can save our wishes and watch the stars on a clearer night.',
      evening: 'I always enjoy winding down with you.',
      day: 'Shall we explore somewhere new together today?'
    },
    coworker: {
      rain: 'A warm break will help us finish the day together.',
      winterCloud: 'We can plan our next project while the sky clears.',
      evening: 'Good work today. Let us leave the rest for tomorrow.',
      day: 'Our teamwork makes this town a little brighter.'
    },
    rival: {
      rain: 'I bet I can reach the cozy café first. Race you!',
      winterCloud: 'First to spot a star on the next clear night wins!',
      evening: 'I challenge you to find the brightest lantern.',
      day: 'Let us see who discovers something interesting first.'
    }
  },
  vi: {
    friend: {
      rain: 'Cùng che ô rồi tìm một góc ấm áp nhé.',
      winterCloud: 'Để dành điều ước, đêm quang đãng mình lại cùng ngắm sao nhé.',
      evening: 'Có bạn ở cạnh, buổi tối của mình lúc nào cũng dễ chịu hơn.',
      day: 'Hôm nay cùng khám phá một nơi mới nhé?'
    },
    coworker: {
      rain: 'Nghỉ ở nơi ấm áp một chút rồi mình cùng làm tiếp nhé.',
      winterCloud: 'Trong lúc chờ trời quang, mình bàn kế hoạch cho dự án tới nhé.',
      evening: 'Hôm nay phối hợp tốt lắm. Phần còn lại để ngày mai nhé.',
      day: 'Làm việc cùng nhau khiến thị trấn vui hơn nhiều.'
    },
    rival: {
      rain: 'Mình cá là sẽ tới quán ấm áp trước. Đua không?',
      winterCloud: 'Đêm quang tiếp theo, ai tìm thấy sao đầu tiên sẽ thắng!',
      evening: 'Thử xem ai tìm được chiếc đèn lồng sáng nhất nhé.',
      day: 'Cùng xem ai khám phá được điều thú vị trước nào!'
    }
  },
  ja: {
    friend: {
      rain: '一緒に傘を分け合って、暖かい場所を探そう。',
      winterCloud: '願いごとは取っておいて、晴れた夜に一緒に星を見よう。',
      evening: '君と一緒に過ごす夜はいつも心地いいね。',
      day: '今日は一緒に新しい場所を探検しない？'
    },
    coworker: {
      rain: '暖かい場所で少し休んでから、一緒に続きを頑張ろう。',
      winterCloud: '空が晴れるまで、次の仕事の計画を立てよう。',
      evening: '今日はお疲れさま。続きは明日にしよう。',
      day: '一緒に働くと、この街がもっと明るくなるね。'
    },
    rival: {
      rain: '居心地のいいカフェには私が先に着くよ。競争しよう！',
      winterCloud: '次に晴れた夜、一番に星を見つけた方が勝ちだよ！',
      evening: '一番明るいランタンを見つける勝負をしよう。',
      day: 'どちらが先に面白いものを見つけるか競争しよう！'
    }
  },
  'zh-CN': {
    friend: {
      rain: '我们共撑一把伞，去找个温暖的地方吧。',
      winterCloud: '先把愿望留着，等晴朗的夜晚再一起看星星。',
      evening: '和你一起慢慢度过夜晚，总是很惬意。',
      day: '今天要不要一起去探索一个新地方？'
    },
    coworker: {
      rain: '先找个暖和的地方休息一下，再一起完成今天的工作。',
      winterCloud: '趁天空放晴之前，我们来计划下一个项目吧。',
      evening: '今天合作得很棒。剩下的工作明天再继续吧。',
      day: '一起努力，让这座小镇变得更美好。'
    },
    rival: {
      rain: '我肯定先到那家暖和的咖啡馆。来比赛吧！',
      winterCloud: '下次晴朗的夜晚，谁先找到星星谁就赢！',
      evening: '来比比谁能找到最明亮的灯笼。',
      day: '看看我们谁能先发现有趣的东西！'
    }
  },
  hi: {
    friend: {
      rain: 'चलो एक छतरी साझा करें और कोई गर्म जगह ढूँढ़ें।',
      winterCloud: 'अपनी इच्छाएँ बचाकर रखें और साफ़ रात में साथ तारे देखें।',
      evening: 'तुम्हारे साथ शाम बिताना हमेशा अच्छा लगता है।',
      day: 'आज साथ मिलकर कोई नई जगह खोजें?'
    },
    coworker: {
      rain: 'पहले किसी गर्म जगह पर थोड़ा आराम करें, फिर काम साथ पूरा करेंगे।',
      winterCloud: 'आसमान साफ़ होने तक अगले काम की योजना बना लेते हैं।',
      evening: 'आज हमने अच्छा काम किया। बाकी कल पूरा करेंगे।',
      day: 'हमारा साथ मिलकर काम करना इस शहर को और खुशनुमा बनाता है।'
    },
    rival: {
      rain: 'मैं आरामदायक कैफ़े पहले पहुँचूँगा। दौड़ लगाएँ?',
      winterCloud: 'अगली साफ़ रात जो पहले तारा ढूँढ़ेगा, वही जीतेगा!',
      evening: 'देखते हैं सबसे चमकीली लालटेन कौन ढूँढ़ता है।',
      day: 'देखें, हममें से पहले कोई मज़ेदार चीज़ कौन खोजता है!'
    }
  },
  ko: {
    friend: {
      rain: '우산을 함께 쓰고 따뜻한 곳을 찾아가자.',
      winterCloud: '소원은 아껴 두었다가 맑은 밤에 함께 별을 보자.',
      evening: '너와 함께 저녁을 보내면 언제나 마음이 편안해.',
      day: '오늘은 함께 새로운 곳을 탐험해 볼래?'
    },
    coworker: {
      rain: '따뜻한 곳에서 잠깐 쉬고 함께 일을 마무리하자.',
      winterCloud: '하늘이 맑아질 때까지 다음 일을 계획해 보자.',
      evening: '오늘 정말 수고했어. 나머지는 내일 하자.',
      day: '함께 일하면 이 마을이 조금 더 밝아져.'
    },
    rival: {
      rain: '내가 먼저 아늑한 카페에 도착할 거야. 경주할래?',
      winterCloud: '다음 맑은 밤에 별을 먼저 찾는 사람이 이기는 거야!',
      evening: '가장 밝은 등불을 누가 찾는지 겨뤄 보자.',
      day: '누가 먼저 재미있는 것을 발견하는지 겨뤄 보자!'
    }
  }
};

/**
 * Nexus City uses one shared world timezone (UTC+07:00), independent of the
 * player's device timezone. This keeps all clients in sync and makes the
 * town's daytime align with its design clock rather than raw UTC.
 */
export const NEXUS_CITY_UTC_OFFSET_MINUTES = 7 * 60;

function toNexusCityDate(date:Date):Date {
  return new Date(date.getTime()+NEXUS_CITY_UTC_OFFSET_MINUTES*60_000);
}

export function getNexusWorldAtmosphere(date: Date, worldId: string) {
  // Nexus City dates are represented as UTC instants shifted by +07:00.
  // Read those UTC fields directly so host timezone and DST rules cannot
  // reinterpret a simulated town hour. Personal worlds keep local clock mode.
  return getWorldAtmosphere(toNexusCityDate(date), worldId, 'utc');
}

function barkCondition(date: Date, worldId: string): BarkCondition {
  const atmosphere = getNexusWorldAtmosphere(date, worldId);
  if (atmosphere.weather === 'drizzle') return 'rain';
  if (atmosphere.season === 'winter' && atmosphere.weather === 'cloudy') return 'winterCloud';
  if (atmosphere.dayPart === 'evening' || atmosphere.dayPart === 'night') return 'evening';
  return 'day';
}

export function stripNexusAmbientSpeaker(line: string): string {
  return line.replace(/^[^:]+:\s*/, '');
}

const BIRTHDAY_AMBIENT_LINES: Readonly<Record<AppLanguage, { self: string; wish: string }>> = {
  en: {
    self: "It's my birthday today. I hope we can make a little memory together.",
    wish: 'Happy birthday! I hope today brings you a little extra joy.'
  },
  vi: {
    self: 'Hôm nay là sinh nhật mình. Mong chúng ta sẽ cùng tạo thêm một kỷ niệm đẹp nhé.',
    wish: 'Chúc mừng sinh nhật nhé! Mong hôm nay mang đến cho bạn thật nhiều niềm vui.'
  },
  ja: {
    self: '今日は私の誕生日なんだ。一緒に小さな思い出を作れたらうれしいな。',
    wish: '誕生日おめでとう！今日が素敵な一日になりますように。'
  },
  'zh-CN': {
    self: '今天是我的生日。希望我们能一起留下一个美好的小回忆。',
    wish: '生日快乐！愿今天为你带来更多快乐。'
  },
  hi: {
    self: 'आज मेरा जन्मदिन है। उम्मीद है हम साथ में एक प्यारी याद बनाएँगे।',
    wish: 'जन्मदिन की शुभकामनाएँ! आज का दिन तुम्हारे लिए खुशियाँ लाए।'
  },
  ko: {
    self: '오늘은 내 생일이야. 우리 함께 작은 추억을 만들면 좋겠어.',
    wish: '생일 축하해! 오늘 하루에 기쁜 일이 가득하길 바라.'
  }
};

export function getNexusAmbientExchange(
  firstNpcId: string,
  secondNpcId: string,
  date: Date,
  worldId: string,
  language: AppLanguage
): BarkPair {
  const condition = barkCondition(date, worldId);
  const [firstFallback, secondFallback] = BARKS[language][condition];
  const relationship = getNexusNpcRelationship(firstNpcId, secondNpcId);
  const firstHasBirthday = isNexusNpcBirthdayOnDate(firstNpcId, date);
  const secondHasBirthday = isNexusNpcBirthdayOnDate(secondNpcId, date);

  const first = firstHasBirthday
    ? BIRTHDAY_AMBIENT_LINES[language].self
    : secondHasBirthday
      ? BIRTHDAY_AMBIENT_LINES[language].wish
      : firstFallback;
  const second = secondHasBirthday
    ? BIRTHDAY_AMBIENT_LINES[language].self
    : firstHasBirthday
      ? BIRTHDAY_AMBIENT_LINES[language].wish
      : relationship
        ? RELATIONSHIP_BARKS[language][relationship][condition]
        : secondFallback;

  return [
    getWorldCharacter(firstNpcId).name + ': ' + first,
    getWorldCharacter(secondNpcId).name + ': ' + second
  ];
}

export function getNexusBarkCondition(
  date: Date,
  worldId: string
): { dayPart: WorldDayPart; weather: WorldWeather; season: WorldSeason } {
  const atmosphere = getNexusWorldAtmosphere(date, worldId);
  return { dayPart: atmosphere.dayPart, weather: atmosphere.weather, season: atmosphere.season };
}
