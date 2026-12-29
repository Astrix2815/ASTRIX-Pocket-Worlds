import { describe, expect, it } from 'vitest';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import { createMultiverseLobbyWorld } from './multiverse-lobby';
import { getNexusAmbientExchange, getNexusBarkCondition, getNexusNpcRelationship, getNexusNpcRoutine, getNexusNpcBirthday, getNexusCityBirthdaysOnDate, getNexusCityFestival, NEXUS_CITY_WORLD_TREE, getNexusCityBusinessHours, shouldHideNpcForIndoorSleep, getNexusWorldAtmosphere, NEXUS_CITY_UTC_OFFSET_MINUTES, NEXUS_NPC_RELATIONSHIP_COUNT, getNexusCityResidentPositions, NEXUS_CITY_DISTRICTS, NEXUS_CITY_RESIDENT_COUNT, NEXUS_CITY_RESIDENT_IDS, stripNexusAmbientSpeaker } from './nexus-city-life';

const CARDINAL_ROUTE_STEPS = [
  {x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}
] as const;

function canReachResidentStation(
  walkability:ReturnType<typeof createAvatarWalkabilityGrid>,
  start:{x:number;y:number},
  target:{x:number;y:number}
):boolean{
  const distance=(x:number,y:number)=>Math.abs(x-target.x)+Math.abs(y-target.y);
  if(distance(start.x,start.y)<=1)return true;
  const visited=new Uint8Array(walkability.width*walkability.height);
  const queue:number[]=[start.y*walkability.width+start.x];
  visited[queue[0]!]=1;
  for(let cursor=0;cursor<queue.length;cursor++){
    const key=queue[cursor]!;
    const x=key%walkability.width,y=Math.floor(key/walkability.width);
    for(const step of CARDINAL_ROUTE_STEPS){
      const next={x:x+step.x,y:y+step.y};
      if(next.x<0||next.y<0||next.x>=walkability.width||next.y>=walkability.height)continue;
      const nextKey=next.y*walkability.width+next.x;
      if(visited[nextKey]||!isAvatarCellWalkableInGrid(walkability,next))continue;
      if(distance(next.x,next.y)<=1)return true;
      visited[nextKey]=1;
      queue.push(nextKey);
    }
  }
  return false;
}

describe('Nexus City resident template and free daily routines', () => {
  it('defines the Heartroot as a four-season landmark with community activities',()=>{
    expect(NEXUS_CITY_WORLD_TREE.id).toBe('nexus-world-tree');
    expect(NEXUS_CITY_WORLD_TREE.seasons.map(season=>season.season)).toEqual(['spring','summer','autumn','winter']);
    expect(NEXUS_CITY_WORLD_TREE.activities).toHaveLength(4);
    expect(new Set(NEXUS_CITY_WORLD_TREE.activities.map(activity=>activity.id)).size).toBe(4);
    expect(NEXUS_CITY_WORLD_TREE.activities.every(activity=>activity.reward&&activity.description)).toBe(true);
  });

  it('assigns all 80 distinct residents exactly once across the six districts', () => {
    expect(NEXUS_CITY_DISTRICTS.map((district) => district.residentIds.length)).toEqual([15,20,12,15,8,10]);
    expect(NEXUS_CITY_RESIDENT_COUNT).toBe(80);
    expect(NEXUS_CITY_RESIDENT_IDS).toHaveLength(80);
    expect(new Set(NEXUS_CITY_RESIDENT_IDS).size).toBe(80);
    expect(getNexusCityResidentPositions()).toHaveLength(80);
    expect(new Set(getNexusCityResidentPositions().map((resident) => resident.x + ',' + resident.y)).size).toBe(80);
    for (const resident of getNexusCityResidentPositions()) {
      expect(resident.x).toBeGreaterThanOrEqual(0);
      expect(resident.x).toBeLessThan(120);
      expect(resident.y).toBeGreaterThanOrEqual(0);
      expect(resident.y).toBeLessThan(120);
    }
  });

  it('changes routine targets and action tags according to the local world clock', () => {
    const dawn = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 0, 0)));
    const work = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 3, 0)));
    const lunch = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 5, 30)));
    const evening = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 11, 0)));
    const night = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 15, 0)));
    expect(dawn?.action).toBe('water_plants');
    expect(dawn?.phase).toBe('home');
    expect(work?.action).toBe('craft_or_repair');
    expect(work?.phase).toBe('work');
    expect(lunch?.phase).toBe('lunch');
    expect(evening?.phase).toBe('community');
    expect(night?.action).toBe('sleep_inside');
    expect(night?.phase).toBe('sleep');
    expect(getNexusNpcRoutine('npc_unknown', new Date())).toBeNull();
  });

  it('gives residents individual shifts, weekly rest days and separate district stations',()=>{
    const thursdayMorning=new Date(Date.UTC(2026,11,24,3,0));
    const fern=getNexusNpcRoutine('npc_fern',thursdayMorning);
    const bram=getNexusNpcRoutine('npc_bram',thursdayMorning);
    const pip=getNexusNpcRoutine('npc_pip',new Date(Date.UTC(2026,11,24,1,45)));
    expect(fern?.shift).toBe('regular');
    expect(fern?.restDay).toBe(6);
    expect(bram?.shift).toBe('regular');
    expect(bram?.restDay).toBe(3);
    expect(pip?.shift).toBe('late');
    expect(fern?.target).not.toEqual(bram?.target);
    expect(pip?.phase).toBe('commute');
    const saturday=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,11,26,3,0)));
    expect(saturday?.phase).toBe('outing');
    expect(saturday?.action).toBe('gather_and_explore');
    expect(saturday?.target).not.toEqual(fern?.target);
  });

  it('only hides sleeping residents after the night route reaches their home anchor',()=>{
    const resident=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,11,24,22,0)));
    expect(resident?.phase).toBe('sleep');
    expect(shouldHideNpcForIndoorSleep(resident!,resident!.target)).toBe(true);
    expect(shouldHideNpcForIndoorSleep(resident!,{x:resident!.target.x+2,y:resident!.target.y})).toBe(false);
    const evening=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,11,24,14,0)));
    expect(evening?.phase).toBe('home');
    expect(shouldHideNpcForIndoorSleep(evening!,evening!.target)).toBe(false);
  });

  it('gives each resident a distinct weekly outing day in addition to the full rest day',()=>{
    const residents=getNexusCityResidentPositions();
    // Start the week after Snowglow so the festival's global gathering override
    // does not mask a resident's otherwise scheduled weekly outing.
    const cityDates=Array.from({length:7},(_,index)=>new Date(Date.UTC(2026,11,27+index,12,30)));
    const outingDays=new Set<number>();
    for(const resident of residents){
      const routines=cityDates.map(date=>getNexusNpcRoutine(resident.id,date)!);
      const restDay=routines[0]!.restDay;
      const outingDay=routines[0]!.weeklyOutingDay;
      expect(outingDay).toBeGreaterThanOrEqual(0);
      expect(outingDay).toBeLessThan(7);
      expect(outingDay).not.toBe(restDay);
      expect(new Set(routines.map(routine=>routine.weeklyOutingDay))).toEqual(new Set([outingDay]));
      outingDays.add(outingDay);
      for(let index=0;index<cityDates.length;index++){
        const localDay=new Date(cityDates[index]!.getTime()+NEXUS_CITY_UTC_OFFSET_MINUTES*60_000).getUTCDay();
        const routine=routines[index]!;
        // Birthdays preserve home/sleep schedules. Residents already on a
        // weekly outing celebrate along that route; other awake routines join
        // the district gathering. Ordinary non-birthday schedules stay intact.
        if(routine.birthday&&localDay===restDay){
          expect(routine.phase,resident.id+' birthday rest day').toBe('home');
        }else if(routine.birthday&&localDay===outingDay){
          expect(routine.phase,resident.id+' birthday outing').toBe('outing');
          expect(routine.action,resident.id+' birthday outing action').toBe('celebrate');
          expect(routine.emote,resident.id+' birthday outing emote').toBe('🎂');
        }else if(routine.birthday){
          expect(routine.phase,resident.id+' birthday gathering').toBe('community');
          expect(routine.action,resident.id+' birthday action').toBe('celebrate');
          expect(routine.emote,resident.id+' birthday emote').toBe('🎂');
        }else if(localDay===restDay){
          expect(routine.phase,resident.id+' rest day').toBe('home');
        }else if(localDay===outingDay){
          expect(routine.phase,resident.id+' weekly outing').toBe('outing');
        }
      }
    }
    expect(outingDays.size).toBeGreaterThan(1);
  });

  it('changes outdoor activities with the season and takes residents under shelter in rain',()=>{
    const spring=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,2,2,3,0)));
    const winter=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,11,24,3,0)));
    expect(spring?.action).toBe('tend_garden');
    expect(winter?.action).toBe('craft_or_repair');
    const rainyWork=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,11,25,3,0)));
    expect(rainyWork?.action).toBe('seek_warmth');
    expect(rainyWork?.target).toEqual({x:24,y:22});
  });

  it('keeps every resident schedule target reachable on the actual 120×120 city navigation grid',()=>{
    const world=createMultiverseLobbyWorld();
    const walkability=createAvatarWalkabilityGrid(world);
    const dates=[
      new Date(Date.UTC(2026,11,24,3,0)),
      new Date(Date.UTC(2026,11,24,5,30)),
      new Date(Date.UTC(2026,11,24,11,0)),
      new Date(Date.UTC(2026,11,26,3,0)),
      new Date(Date.UTC(2026,11,25,3,0))
    ];
    const residents=getNexusCityResidentPositions();
    expect(residents).toHaveLength(80);
    for(const resident of residents){
      const actor=world.decorations.find(item=>item.id==='city-resident-'+resident.id);
      expect(actor,resident.id+' must exist in the city world').toBeDefined();
      expect(actor).toMatchObject({x:resident.x,y:resident.y});
      for(const date of dates){
        const routine=getNexusNpcRoutine(resident.id,date);
        expect(routine,resident.id+' must have a schedule on '+date.toISOString()).not.toBeNull();
        expect(
          canReachResidentStation(walkability,{x:resident.x,y:resident.y},routine!.target),
          resident.id+' cannot reach '+routine!.phase+' target '+routine!.target.x+','+routine!.target.y+' on '+date.toISOString()
        ).toBe(true);
      }
    }
  });

  it('provides separate schedule stations for all residents without changing saved home anchors',()=>{
    for(const district of NEXUS_CITY_DISTRICTS){
      expect(district.workPoints).toHaveLength(district.residentIds.length);
      expect(district.socialPoints).toHaveLength(district.residentIds.length);
      expect(district.outingPoints).toHaveLength(district.residentIds.length);
      for(const points of [district.workPoints,district.socialPoints,district.outingPoints]){
        expect(new Set(points.map(point=>point.x+','+point.y)).size).toBe(district.residentIds.length);
      }
      for(const point of [...district.workPoints,...district.socialPoints,...district.outingPoints]){
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThan(120);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThan(120);
      }
    }
    expect(getNexusCityResidentPositions()).toHaveLength(80);
  });

  it('offers four original seasonal festivals on the local UTC+7 town calendar',()=>{
    expect(getNexusCityFestival(new Date(Date.UTC(2026,2,20,3,0)))).toMatchObject({
      id:'bloomlight',season:'spring',district:'meadow-homes',startHour:10,endHour:18
    });
    expect(getNexusCityFestival(new Date(Date.UTC(2026,5,21,11,0)))).toMatchObject({
      id:'starfall',season:'summer',district:'observatory-hill',startHour:18,endHour:23
    });
    expect(getNexusCityFestival(new Date(Date.UTC(2026,8,22,3,0)))).toMatchObject({
      id:'harvest',season:'autumn',district:'market-street'
    });
    expect(getNexusCityFestival(new Date(Date.UTC(2026,11,20,11,0)))).toMatchObject({
      id:'snowglow',season:'winter',district:'central-atrium'
    });
    expect(getNexusCityFestival(new Date(Date.UTC(2026,2,21,3,0)))).toBeNull();
  });

  it('moves residents into their district festival gatherings during event hours',()=>{
    const routine=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,2,20,3,0)));
    expect(routine).toMatchObject({phase:'community',action:'celebrate',festival:'bloomlight'});
    expect(routine?.target).toEqual(NEXUS_CITY_DISTRICTS.find(d=>d.id==='meadow-homes')!.socialPoints[
      NEXUS_CITY_DISTRICTS.find(d=>d.id==='meadow-homes')!.residentIds.indexOf('npc_fern')
    ]);
  });

  it('respects authored opening hours and weekly closed days for public buildings',()=>{
    expect(getNexusCityBusinessHours('city-building-market-workshop-05',new Date(Date.UTC(2026,5,3,2,0))))
      .toMatchObject({open:true,opensAt:9,closesAt:18});
    expect(getNexusCityBusinessHours('city-building-market-workshop-05',new Date(Date.UTC(2026,5,3,14,30))))
      .toMatchObject({open:false});
    expect(getNexusCityBusinessHours('city-building-market-workshop-05',new Date(Date.UTC(2026,5,1,2,0))))
      .toMatchObject({open:false,weekday:1});
    expect(getNexusCityBusinessHours('city-building-cottage-01',new Date(Date.UTC(2026,5,3,2,0))))
      .toBeNull();
  });

  it('provides a broad, unique relationship network across the six town districts',()=>{
    expect(NEXUS_NPC_RELATIONSHIP_COUNT).toBe(49);
    const residents=new Set(NEXUS_CITY_RESIDENT_IDS);
    const representativePairs=[
      ['npc_daisy','npc_socks','friend'],
      ['npc_tinsel','npc_sol','coworker'],
      ['npc_button','npc_bubbles','friend'],
      ['npc_puddle','npc_ripple','friend'],
      ['npc_maple','npc_lilac','friend'],
      ['npc_comet','npc_orbit','coworker'],
      ['npc_moth','npc_saffron','coworker'],
      ['npc_clover','npc_rocket','friend'],
      ['npc_momo','npc_postmark','coworker'],
      ['npc_velvet','npc_button','coworker']
    ] as const;
    for(const [left,right,kind] of representativePairs){
      expect(residents.has(left),left+' must be in the 80-resident roster').toBe(true);
      expect(residents.has(right),right+' must be in the 80-resident roster').toBe(true);
      expect(left).not.toBe(right);
      expect(getNexusNpcRelationship(left,right)).toBe(kind);
      expect(getNexusNpcRelationship(right,left)).toBe(kind);
    }
    for (const residentId of NEXUS_CITY_RESIDENT_IDS) {
      expect(NEXUS_CITY_RESIDENT_IDS.some((otherId) =>
        otherId !== residentId && getNexusNpcRelationship(residentId, otherId) !== null
      ), residentId + ' must have at least one authored social connection').toBe(true);
    }
  });

  it('only allows authored friend, coworker and rival pairs to start ambient social chats', () => {
    expect(getNexusNpcRelationship('npc_mira','npc_pip')).toBe('friend');
    expect(getNexusNpcRelationship('npc_mochi','npc_miso')).toBe('coworker');
    expect(getNexusNpcRelationship('npc_ginger','npc_cinder')).toBe('rival');
    expect(getNexusNpcRelationship('npc_mira','npc_wisp')).toBeNull();
    expect(getNexusNpcRelationship('npc_mira','npc_mira')).toBeNull();
  });

  it('sends winter cloudy afternoon workers toward a warm local gathering point', () => {
    const routine = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 7, 0)));
    expect(routine?.action).toBe('seek_warmth');
    expect(routine?.emote).toBe('☕');
    expect(routine?.target).toEqual({ x: 24, y: 22 });
  });

  it('uses a fixed UTC+7 world clock while remaining identical across device timezones',()=>{
    expect(NEXUS_CITY_UTC_OFFSET_MINUTES).toBe(420);
    const date=new Date(Date.UTC(2026,11,26,5,50));
    expect(getNexusWorldAtmosphere(date,'astrix-multiverse-lobby').dayPart).toBe('afternoon');
    expect(getNexusNpcRoutine('npc_fern',date)?.phase).toBe('lunch');
  });

  it('keeps Nexus City atmosphere on the explicit UTC+7 calendar at day and season boundaries', () => {
    // 19:30 UTC on March 7 is 02:30 on March 8 in Nexus City.
    const date = new Date(Date.UTC(2026, 2, 7, 19, 30));
    const atmosphere = getNexusWorldAtmosphere(date, 'astrix-multiverse-lobby');
    expect(atmosphere.dayPart).toBe('night');
    expect(atmosphere.season).toBe('spring');
  });

  it('uses a shared UTC weather and day-part context across clients', () => {
    const atmosphere = getNexusWorldAtmosphere(new Date(Date.UTC(2026, 11, 24, 7, 0)), 'astrix-multiverse-lobby');
    expect(atmosphere.dayPart).toBe('afternoon');
    expect(atmosphere.weather).toBe('cloudy');
    expect(atmosphere.season).toBe('winter');
    expect(getNexusBarkCondition(new Date(Date.UTC(2026, 11, 24, 7, 0)), 'astrix-multiverse-lobby'))
      .toMatchObject({ dayPart: 'afternoon', weather: 'cloudy', season: 'winter' });
  });

  it('removes the speaker prefix from both localized NPC ambient lines', () => {
    expect(stripNexusAmbientSpeaker('Mira: The sky looks clear tonight.')).toBe('The sky looks clear tonight.');
    expect(stripNexusAmbientSpeaker('Pip: Let us visit the plaza.')).toBe('Let us visit the plaza.');
  });

  it('provides a two-person ambient exchange in all six supported languages', () => {
    const date = new Date(Date.UTC(2026, 11, 24, 11, 0));
    for (const language of ['en','vi','ja','zh-CN','hi','ko'] as const) {
      const lines = getNexusAmbientExchange('npc_mira','npc_pip',date,'astrix-multiverse-lobby',language);
      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain('Mira:');
      expect(lines[1]).toContain('Pip:');
      expect(lines.every((line) => line.trim().length > 10)).toBe(true);
    }
  });

  it('uses relationship-specific ambient replies for friends, coworkers and friendly rivals in all six languages', () => {
    const date = new Date(Date.UTC(2026, 11, 24, 7, 0));
    for (const language of ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const) {
      const friend = getNexusAmbientExchange('npc_mira', 'npc_pip', date, 'astrix-multiverse-lobby', language);
      const coworker = getNexusAmbientExchange('npc_mochi', 'npc_miso', date, 'astrix-multiverse-lobby', language);
      const rival = getNexusAmbientExchange('npc_ginger', 'npc_cinder', date, 'astrix-multiverse-lobby', language);
      const replies = [friend[1], coworker[1], rival[1]];

      expect(friend[0]).toContain('Mira:');
      expect(coworker[0]).toContain('Mochi:');
      expect(rival[0]).toContain('Ginger:');
      expect(replies.every((line) => line.trim().length > 15)).toBe(true);
      expect(new Set(replies).size).toBe(3);
    }
  });

  it('keeps the weather-aware opening while tailoring the reply to the pair relationship', () => {
    const date = new Date(Date.UTC(2026, 11, 24, 7, 0));
    const condition = getNexusBarkCondition(date, 'astrix-multiverse-lobby');
    expect(condition).toMatchObject({ season: 'winter', weather: 'cloudy' });
    const friend = getNexusAmbientExchange('npc_mira', 'npc_pip', date, 'astrix-multiverse-lobby', 'en');
    const coworker = getNexusAmbientExchange('npc_mochi', 'npc_miso', date, 'astrix-multiverse-lobby', 'en');

    expect(friend[0]).toContain('cloudy winter sky');
    expect(friend[1]).toContain('clearer night');
    expect(coworker[1]).toContain('next project');
  });

  it('assigns every stable resident a repeatable birthday on the fixed 365-day town calendar', () => {
    expect(getNexusNpcBirthday('npc_unknown')).toBeNull();
    for (const residentId of NEXUS_CITY_RESIDENT_IDS) {
      const birthday = getNexusNpcBirthday(residentId);
      expect(birthday, residentId + ' must have a birthday').not.toBeNull();
      expect(birthday!.month).toBeGreaterThanOrEqual(1);
      expect(birthday!.month).toBeLessThanOrEqual(12);
      expect(birthday!.dayOfYear).toBeGreaterThanOrEqual(1);
      expect(birthday!.dayOfYear).toBeLessThanOrEqual(365);
      expect(birthday!.day).toBeGreaterThanOrEqual(1);
      expect(birthday!.day).toBeLessThanOrEqual([31,28,31,30,31,30,31,31,30,31,30,31][birthday!.month-1]!);
      expect(getNexusNpcBirthday(residentId)).toEqual(birthday);
    }
  });

  it('uses the UTC+7 town date at the midnight boundary for the birthday calendar', () => {
    const birthday = getNexusNpcBirthday('npc_aster')!;
    const townMidnightUtc = Date.UTC(2026, birthday.month - 1, birthday.day - 1, 17, 0);
    const beforeMidnight = new Date(townMidnightUtc - 60_000);
    const onBirthday = new Date(townMidnightUtc);
    const nextTownDay = new Date(townMidnightUtc + 24 * 60 * 60 * 1_000);

    expect(getNexusCityBirthdaysOnDate(beforeMidnight).some((item) => item.residentId === 'npc_aster')).toBe(false);
    expect(getNexusCityBirthdaysOnDate(onBirthday).some((item) => item.residentId === 'npc_aster')).toBe(true);
    expect(getNexusCityBirthdaysOnDate(nextTownDay).some((item) => item.residentId === 'npc_aster')).toBe(false);
  });

  it('moves awake birthday residents to their own district celebration and leaves their night rest intact', () => {
    const birthday = getNexusNpcBirthday('npc_aster')!;
    const noon = new Date(Date.UTC(2026, birthday.month - 1, birthday.day, 5, 0));
    const night = new Date(Date.UTC(2026, birthday.month - 1, birthday.day, 16, 0));
    const routine = getNexusNpcRoutine('npc_aster', noon);
    expect(routine).toMatchObject({
      birthday: true,
      phase: 'community',
      action: 'celebrate',
      emote: '🎂',
      district: birthday.district
    });
    expect(getNexusNpcRoutine('npc_aster', night)).toMatchObject({
      birthday: true,
      phase: 'sleep',
      action: 'sleep_inside',
      emote: '☾'
    });
  });

  it('keeps existing rest-day and weekly-outing routes when a birthday overlaps them', () => {
    const restDayBirthday = getNexusNpcRoutine('npc_fable', new Date(Date.UTC(2027, 0, 1, 12, 30)));
    expect(restDayBirthday).toMatchObject({ birthday: true, phase: 'home' });

    const outingBirthday = getNexusNpcRoutine('npc_marina', new Date(Date.UTC(2027, 0, 2, 12, 30)));
    expect(outingBirthday).toMatchObject({
      birthday: true,
      phase: 'outing',
      action: 'celebrate',
      emote: '🎂'
    });
  });

  it('localizes birthday ambient exchanges in all six production languages', () => {
    const birthday = getNexusNpcBirthday('npc_aster')!;
    const townNoon = new Date(Date.UTC(2026, birthday.month - 1, birthday.day, 5, 0));
    const expected: Record<'en'|'vi'|'ja'|'zh-CN'|'hi'|'ko', [string,string]> = {
      en: ['birthday', 'Happy birthday'],
      vi: ['sinh nhật', 'Chúc mừng sinh nhật'],
      ja: ['誕生日', '誕生日おめでとう'],
      'zh-CN': ['生日', '生日快乐'],
      hi: ['जन्मदिन', 'जन्मदिन की शुभकामनाएँ'],
      ko: ['생일', '생일 축하해']
    };
    for (const language of ['en','vi','ja','zh-CN','hi','ko'] as const) {
      const [self, wish] = expected[language];
      const lines = getNexusAmbientExchange('npc_aster','npc_mira',townNoon,'astrix-multiverse-lobby',language);
      expect(lines[0]).toContain(self);
      expect(lines[1]).toContain(wish);
    }
  });

  it('derives a deterministic ambient context from world date and season', () => {
    const condition = getNexusBarkCondition(new Date(Date.UTC(2026, 11, 24, 11, 0)),'astrix-multiverse-lobby');
    expect(condition.season).toBe('winter');
    expect(condition.dayPart).toBe('evening');
  });
});
