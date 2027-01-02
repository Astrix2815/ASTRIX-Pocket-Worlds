import {describe,expect,it} from 'vitest';
import {APP_LANGUAGES} from './language';
import {getNexusInteriorLayout} from './nexus-city-interiors';
import {
  localizeNexusInteriorLayout,
  NEXUS_CITY_LOCALIZATION_KEYS,
  translateNexusCityCopy,
  translateNexusGatewaySubtitle
} from './nexus-city-localization';

const BUILDING_IDS=[
  'city-building-cottage-01','city-building-greenhouse-02','city-building-townhouse-03',
  'city-building-cottage-04','city-building-market-workshop-05','city-building-market-workshop-06',
  'city-building-market-workshop-07','city-building-artisan-guild-08','city-building-observatory-09',
  'city-building-observatory-10','city-building-observatory-11','city-building-artisan-guild-12',
  'city-building-riverside-inn-13','city-building-cottage-14','city-building-riverside-inn-15',
  'city-building-townhouse-16','city-building-forest-cabin-17','city-building-forest-cabin-18',
  'city-building-garden-house-19','city-building-cottage-20'
] as const;

const GATEWAYS=[
  'A world of wind, stars and wandering',
  'A railway between distant worlds',
  'A city full of neon and hidden paths',
  'A quiet horizon after the echoes',
  'A frontier waiting to be explored',
  'Stories shared across the worlds',
  'Meet, wave and spend time together',
  'A place for real-time conversations',
  'Showcase worlds and character art'
] as const;

describe('Nexus City six-language localization',()=>{
  it('translates Worldseed craft recipe titles in every production language',()=>{
    const titles=['Lumen bookmark','Moonlight lantern','Aurora garden stool','Resonance chime','Echo bookmark'];
    for(const language of APP_LANGUAGES){
      for(const title of titles){
        const translated=translateNexusCityCopy(title,language);
        expect(translated.length).toBeGreaterThan(0);
        if(language!=='en')expect(translated).not.toBe(title);
      }
    }
  });


  it('provides an explicit translation for every registered city copy key in all six locales',()=>{
    expect(NEXUS_CITY_LOCALIZATION_KEYS.length).toBeGreaterThan(100);
    for(const language of APP_LANGUAGES.filter(value=>value!=='en')){
      for(const key of NEXUS_CITY_LOCALIZATION_KEYS){
        expect(translateNexusCityCopy(key,language),language+' missing '+key).not.toBe(key);
      }
    }
    for(const key of NEXUS_CITY_LOCALIZATION_KEYS){
      expect(translateNexusCityCopy(key,'en')).toBe(key);
    }
  });

  it('localizes all twenty interior titles and every visible interaction while preserving stable layout data',()=>{
    for(const buildingId of BUILDING_IDS){
      const source=getNexusInteriorLayout(buildingId);
      expect(source,buildingId).toBeDefined();
      for(const language of APP_LANGUAGES){
        const localized=localizeNexusInteriorLayout(source!,language);
        expect(localized.buildingId).toBe(source!.buildingId);
        expect(localized.kind).toBe(source!.kind);
        expect(localized.spawn).toEqual(source!.spawn);
        expect(localized.exit).toEqual(source!.exit);
        expect(localized.bounds).toEqual(source!.bounds);
        expect(localized.blocked).toEqual(source!.blocked);
        expect(localized.interactions.map(item=>item.id)).toEqual(source!.interactions.map(item=>item.id));
        if(language==='en'){
          expect(localized.title).toBe(source!.title);
          expect(localized.interactions).toEqual(source!.interactions);
        }else{
          expect(localized.title).not.toBe(source!.title);
          for(let i=0;i<source!.interactions.length;i++){
            expect(localized.interactions[i]!.label).not.toBe(source!.interactions[i]!.label);
            expect(localized.interactions[i]!.message).not.toBe(source!.interactions[i]!.message);
          }
        }
      }
    }
  });

  it('localizes the Market Arcade Hall title, cabinet, scoreboard and prize counter in every language',()=>{
    const source=getNexusInteriorLayout('market-shopfront-row-09');
    expect(source).toBeDefined();
    expect(source!.title).toBe('Market Arcade Hall');
    expect(source!.interactions.map(item=>item.id)).toEqual([
      'market-shopfront-row-09-arcade-cabinet',
      'market-shopfront-row-09-arcade-scoreboard',
      'market-shopfront-row-09-ticket-counter'
    ]);
    for(const language of APP_LANGUAGES){
      const localized=localizeNexusInteriorLayout(source!,language);
      expect(localized.buildingId).toBe(source!.buildingId);
      expect(localized.interactions.map(item=>item.id)).toEqual(source!.interactions.map(item=>item.id));
      if(language!=='en'){
        expect(localized.title).not.toBe(source!.title);
        for(let index=0;index<source!.interactions.length;index++){
          expect(localized.interactions[index]!.label).not.toBe(source!.interactions[index]!.label);
          expect(localized.interactions[index]!.message).not.toBe(source!.interactions[index]!.message);
        }
      }
    }
    for(const language of APP_LANGUAGES.filter(value=>value!=='en')){
      expect(translateNexusCityCopy('The Market Arcade Hall opens the Astral Arcade.',language))
        .not.toBe('The Market Arcade Hall opens the Astral Arcade.');
    }
  });

  it('translates city gateway descriptions without altering the destination title or ID',()=>{
    for(const language of APP_LANGUAGES.filter(value=>value!=='en')){
      for(let index=0;index<GATEWAYS.length;index++){
        const source=GATEWAYS[index]!;
        expect(translateNexusGatewaySubtitle('gateway-'+index,source,language)).not.toBe(source);
      }
    }
    expect(translateNexusGatewaySubtitle('hsr',GATEWAYS[1],'en')).toBe(GATEWAYS[1]);
  });

  it('preserves dynamic clock and building-name placeholders in translated copy',()=>{
    expect(translateNexusCityCopy('Open until {time}.','vi',{time:'18:00'})).toBe('Mở cửa đến 18:00.');
    expect(translateNexusCityCopy('Closed now. Opens at {opensAt} and closes at {closesAt}.','ja',{
      opensAt:'09:00',closesAt:'18:00'
    })).toContain('09:00');
    expect(translateNexusCityCopy(
      'Entered {title}. Move around the room, press E near furniture to interact, and use Esc to return to Nexus City.',
      'ko',{title:'Willow Cottage'}
    )).toContain('Willow Cottage');
  });

  it('keeps unknown text safe and unchanged until it receives an approved translation',()=>{
    expect(translateNexusCityCopy('A future city feature','vi')).toBe('A future city feature');
  });
});
