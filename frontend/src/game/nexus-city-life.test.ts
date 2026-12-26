import { describe, expect, it } from 'vitest';
import { getNexusAmbientExchange, getNexusBarkCondition, getNexusNpcRelationship, getNexusNpcRoutine, getNexusWorldAtmosphere, getNexusCityResidentPositions, NEXUS_CITY_DISTRICTS, NEXUS_CITY_RESIDENT_COUNT, NEXUS_CITY_RESIDENT_IDS, stripNexusAmbientSpeaker } from './nexus-city-life';

describe('Nexus City resident template and free daily routines', () => {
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
    const dawn = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 7, 0)));
    const work = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 10, 0)));
    const lunch = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 12, 30)));
    const evening = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 18, 0)));
    const night = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 22, 0)));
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
    const thursdayMorning=new Date(Date.UTC(2026,11,24,10,0));
    const fern=getNexusNpcRoutine('npc_fern',thursdayMorning);
    const bram=getNexusNpcRoutine('npc_bram',thursdayMorning);
    const pip=getNexusNpcRoutine('npc_pip',new Date(Date.UTC(2026,11,24,8,45)));
    expect(fern?.shift).toBe('regular');
    expect(fern?.restDay).toBe(6);
    expect(bram?.shift).toBe('regular');
    expect(bram?.restDay).toBe(3);
    expect(pip?.shift).toBe('late');
    expect(fern?.target).not.toEqual(bram?.target);
    expect(pip?.phase).toBe('commute');
    const saturday=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,11,26,10,0)));
    expect(saturday?.phase).toBe('outing');
    expect(saturday?.action).toBe('gather_and_explore');
    expect(saturday?.target).not.toEqual(fern?.target);
  });

  it('changes outdoor activities with the season and takes residents under shelter in rain',()=>{
    const spring=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,2,24,10,0)));
    const winter=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,11,24,10,0)));
    expect(spring?.action).toBe('tend_garden');
    expect(winter?.action).toBe('craft_or_repair');
    const rainyWork=getNexusNpcRoutine('npc_fern',new Date(Date.UTC(2026,11,25,10,0)));
    expect(rainyWork?.action).toBe('seek_warmth');
    expect(rainyWork?.target).toEqual({x:24,y:22});
  });

  it('provides separate schedule stations for all residents without changing saved home anchors',()=>{
    for(const district of NEXUS_CITY_DISTRICTS){
      expect(district.workPoints.length).toBeGreaterThanOrEqual(3);
      expect(district.socialPoints.length).toBeGreaterThanOrEqual(3);
      expect(district.outingPoints.length).toBeGreaterThanOrEqual(3);
      for(const point of [...district.workPoints,...district.socialPoints,...district.outingPoints]){
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThan(120);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThan(120);
      }
    }
    expect(getNexusCityResidentPositions()).toHaveLength(80);
  });

  it('only allows authored friend, coworker and rival pairs to start ambient social chats', () => {
    expect(getNexusNpcRelationship('npc_mira','npc_pip')).toBe('friend');
    expect(getNexusNpcRelationship('npc_mochi','npc_miso')).toBe('coworker');
    expect(getNexusNpcRelationship('npc_ginger','npc_cinder')).toBe('rival');
    expect(getNexusNpcRelationship('npc_mira','npc_wisp')).toBeNull();
    expect(getNexusNpcRelationship('npc_mira','npc_mira')).toBeNull();
  });

  it('sends winter cloudy afternoon workers toward a warm local gathering point', () => {
    const routine = getNexusNpcRoutine('npc_fern', new Date(Date.UTC(2026, 11, 24, 14, 0)));
    expect(routine?.action).toBe('seek_warmth');
    expect(routine?.emote).toBe('☕');
    expect(routine?.target).toEqual({ x: 24, y: 22 });
  });

  it('uses a shared UTC weather and day-part context across clients', () => {
    const atmosphere = getNexusWorldAtmosphere(new Date(Date.UTC(2026, 11, 24, 14, 0)), 'astrix-multiverse-lobby');
    expect(atmosphere.dayPart).toBe('afternoon');
    expect(atmosphere.weather).toBe('cloudy');
    expect(atmosphere.season).toBe('winter');
    expect(getNexusBarkCondition(new Date(Date.UTC(2026, 11, 24, 14, 0)), 'astrix-multiverse-lobby'))
      .toMatchObject({ dayPart: 'afternoon', weather: 'cloudy', season: 'winter' });
  });

  it('removes the speaker prefix from both localized NPC ambient lines', () => {
    expect(stripNexusAmbientSpeaker('Mira: The sky looks clear tonight.')).toBe('The sky looks clear tonight.');
    expect(stripNexusAmbientSpeaker('Pip: Let us visit the plaza.')).toBe('Let us visit the plaza.');
  });

  it('provides a two-person ambient exchange in all six supported languages', () => {
    const date = new Date(Date.UTC(2026, 11, 24, 18, 0));
    for (const language of ['en','vi','ja','zh-CN','hi','ko'] as const) {
      const lines = getNexusAmbientExchange('npc_mira','npc_pip',date,'astrix-multiverse-lobby',language);
      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain('Mira:');
      expect(lines[1]).toContain('Pip:');
      expect(lines.every((line) => line.trim().length > 10)).toBe(true);
    }
  });

  it('derives a deterministic ambient context from world date and season', () => {
    const condition = getNexusBarkCondition(new Date(Date.UTC(2026, 11, 24, 18, 0)),'astrix-multiverse-lobby');
    expect(condition.season).toBe('winter');
    expect(condition.dayPart).toBe('evening');
  });
});
