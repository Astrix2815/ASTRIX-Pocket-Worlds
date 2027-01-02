import {describe,expect,it} from 'vitest';
import { ASTRIX_PIXEL_PALETTE } from './pixel-art-palette';
import { NEXUS_CITY_INTERIOR_ART_SPECS, normalizeNexusInteriorColor, snapNexusInteriorRect } from './nexus-city-interior-art';
import { NEXUS_CITY_FRONTAGES } from '../core/nexus-city-frontages';
import { ESTATE_PLOTS, HOUSE_STYLES } from './estate';
import { getNexusCityInteriorTextureKey } from './nexus-building-sprites';
import { getNexusEstateHouseIdentity } from './nexus-building-identity';
import {
  getNexusInteriorAction,
  getNexusInteriorLayout,
  isNexusInteriorWalkable,
  moveNexusInteriorPosition,
  type NexusInteriorDirection
} from './nexus-city-interiors';

const BUILDINGS=[
  'city-building-cottage-01','city-building-greenhouse-02','city-building-townhouse-03',
  'city-building-cottage-04','city-building-market-workshop-05','city-building-market-workshop-06',
  'city-building-market-workshop-07','city-building-artisan-guild-08','city-building-observatory-09',
  'city-building-observatory-10','city-building-observatory-11','city-building-artisan-guild-12',
  'city-building-riverside-inn-13','city-building-cottage-14','city-building-riverside-inn-15',
  'city-building-townhouse-16','city-building-forest-cabin-17','city-building-forest-cabin-18',
  'city-building-garden-house-19','city-building-cottage-20'
] as const;
const DIRECTIONS:NexusInteriorDirection[]=['up','right','down','left'];

function key(point:{x:number;y:number}):string{return point.x+':'+point.y;}

function reachable(
  buildingId:string,
  target:{x:number;y:number}
):boolean{
  const layout=getNexusInteriorLayout(buildingId);
  if(!layout)return false;
  const queue=[layout.spawn],visited=new Set([key(layout.spawn)]);
  for(let cursor=0;cursor<queue.length;cursor++){
    const current=queue[cursor]!;
    if(current.x===target.x&&current.y===target.y)return true;
    for(const direction of DIRECTIONS){
      const next=moveNexusInteriorPosition(current,direction,layout);
      const nextKey=key(next);
      if(nextKey===key(current)||visited.has(nextKey))continue;
      visited.add(nextKey);queue.push(next);
    }
  }
  return false;
}


describe('Player-built estate home interiors',()=>{
  it('resolves every buildable house style on all four plots to a walkable, art-backed interior',()=>{
    const titles:Record<string,string>={
      cottage:'Meadow Cottage',
      townhouse:'Meadow Rowhouse',
      observatory:'Astral Dome Observatory',
      'forest-cabin':'Pinecrest A-Frame',
      'garden-house':'Sunroom Garden House'
    };
    const generatedIds:string[]=[];
    for(const plot of ESTATE_PLOTS){
      for(const style of HOUSE_STYLES){
        const buildingId='estate-house-'+style+'-'+plot.id;
        generatedIds.push(buildingId);
        const layout=getNexusInteriorLayout(buildingId);
        const templateIds:Record<string,string>={
          cottage:'city-building-cottage-01',
          townhouse:'city-building-townhouse-03',
          observatory:'city-building-observatory-09',
          'forest-cabin':'city-building-forest-cabin-17',
          'garden-house':'city-building-garden-house-19'
        };
        const templateId=templateIds[style]!;
        const template=getNexusInteriorLayout(templateId)!;
        expect(layout,buildingId+' layout').toBeDefined();
        expect(layout).toMatchObject({
          buildingId,title:titles[style],kind:template.kind,spawn:template.spawn,exit:template.exit
        });
        expect(getNexusCityInteriorTextureKey(buildingId),buildingId+' room art').toBe(
          getNexusCityInteriorTextureKey(templateId)
        );
        expect(reachable(buildingId,layout!.exit),buildingId+' exit').toBe(true);
        for(const interaction of layout!.interactions){
          expect(
            reachable(buildingId,interaction.position) ||
            DIRECTIONS.some(direction=>{
              const adjacent=moveNexusInteriorPosition(interaction.position,direction,layout!);
              return key(adjacent)!==key(interaction.position)&&reachable(buildingId,adjacent);
            }),
            buildingId+' interaction '+interaction.id
          ).toBe(true);
        }
      }
    }
    expect(generatedIds).toHaveLength(20);
    expect(new Set(generatedIds).size).toBe(20);
  });
});

describe('Nexus City unified interior pixel-art contract',()=>{
  it('quantizes every room material to the shared 32-colour ASTRIX palette',()=>{
    expect(ASTRIX_PIXEL_PALETTE).toHaveLength(32);
    for(const spec of NEXUS_CITY_INTERIOR_ART_SPECS){
      for(const value of Object.values(spec)){
        if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))continue;
        const normalized=normalizeNexusInteriorColor(value);
        expect(ASTRIX_PIXEL_PALETTE).toContain(Number.parseInt(normalized.slice(1),16));
      }
    }
  });

  it('snaps every interior drawing rectangle to the common two-pixel source grid',()=>{
    const rects:readonly (readonly [number,number,number,number])[]=[[1,3,17,11],[80.4,126.6,96,30],[0,0,1,1]];
    for(const [x,y,width,height] of rects){
      const snapped=snapNexusInteriorRect(x,y,width,height);
      expect(snapped.x%2).toBe(0);
      expect(snapped.y%2).toBe(0);
      expect(snapped.width%2).toBe(0);
      expect(snapped.height%2).toBe(0);
      expect(snapped.width).toBeGreaterThanOrEqual(2);
      expect(snapped.height).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('Nexus City walkable building interiors',()=>{
  it('defines a distinct interior layout for each of the twenty stable buildings',()=>{
    const layouts=BUILDINGS.map(id=>getNexusInteriorLayout(id));
    expect(layouts.every(Boolean)).toBe(true);
    expect(new Set(layouts.map(layout=>layout!.buildingId)).size).toBe(20);
    expect(new Set(layouts.map(layout=>layout!.kind)).size).toBeGreaterThanOrEqual(8);
  });

  it('resolves all five player-built house styles to their authored, reachable interiors',()=>{
    const expected = {
      cottage: { templateId: 'city-building-cottage-01', title: 'Meadow Cottage', kind: 'cottage' },
      townhouse: { templateId: 'city-building-townhouse-03', title: 'Meadow Rowhouse', kind: 'townhouse' },
      observatory: { templateId: 'city-building-observatory-09', title: 'Astral Dome Observatory', kind: 'observatory' },
      'forest-cabin': { templateId: 'city-building-forest-cabin-17', title: 'Pinecrest A-Frame', kind: 'forest-cabin' },
      'garden-house': { templateId: 'city-building-garden-house-19', title: 'Sunroom Garden House', kind: 'garden-house' }
    } as const;
    expect(Object.keys(expected).sort()).toEqual([...HOUSE_STYLES].sort());
    const distinctRoomTemplates = new Set<string>();
    for (const style of HOUSE_STYLES) {
      const buildingId = 'estate-house-' + style + '-lot-northwest';
      const identity = getNexusEstateHouseIdentity(buildingId);
      expect(identity, buildingId).toMatchObject({
        style,
        plotId: 'lot-northwest',
        templateId: expected[style].templateId,
        title: expected[style].title
      });
      const layout = getNexusInteriorLayout(buildingId);
      expect(layout, buildingId + ' interior').toBeDefined();
      expect(layout!.buildingId).toBe(buildingId);
      expect(layout!.title).toBe(expected[style].title);
      expect(layout!.kind).toBe(expected[style].kind);
      expect(layout!.spawn).toEqual({ x: 128, y: 144 });
      expect(reachable(buildingId, layout!.exit), buildingId + ' exit').toBe(true);
      expect(layout!.interactions.length, buildingId + ' usable home interactions').toBeGreaterThanOrEqual(3);
      for (const interaction of layout!.interactions) {
        const accessible = DIRECTIONS.some(direction => {
          const next = moveNexusInteriorPosition(interaction.position, direction, layout!);
          return key(next) !== key(interaction.position) && reachable(buildingId, next);
        });
        expect(reachable(buildingId, interaction.position) || accessible,
          buildingId + ' interaction ' + interaction.id).toBe(true);
      }
      distinctRoomTemplates.add(identity!.templateId);
    }
    expect(distinctRoomTemplates.size).toBe(HOUSE_STYLES.length);
  });

  it('provides distinct, reachable interiors for every secondary street frontage',()=>{
    expect(NEXUS_CITY_FRONTAGES).toHaveLength(38);
    const layouts=NEXUS_CITY_FRONTAGES.map(front=>getNexusInteriorLayout(front.id));
    expect(layouts.every(Boolean)).toBe(true);
    expect(new Set(layouts.map(layout=>layout!.buildingId)).size).toBe(38);
    expect(new Set(layouts.map(layout=>layout!.title)).size).toBe(38);
    for(const layout of layouts){
      expect(layout!.spawn).toEqual({x:128,y:144});
      expect(reachable(layout!.buildingId,layout!.exit),layout!.buildingId+' exit').toBe(true);
      for(const interaction of layout!.interactions){
        const accessible=DIRECTIONS.some(direction=>{
          const next=moveNexusInteriorPosition(interaction.position,direction,layout!);
          return key(next)!==key(interaction.position)&&reachable(layout!.buildingId,next);
        });
        expect(reachable(layout!.buildingId,interaction.position)||accessible,
          layout!.buildingId+' interaction '+interaction.id).toBe(true);
      }
    }
  });

  it('uses the authored proper name for every building interior',()=>{
    const expected:Record<string,string>={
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
    };
    expect(Object.keys(expected)).toHaveLength(20);
    for(const [id,title] of Object.entries(expected)){
      expect(getNexusInteriorLayout(id)?.title,id+' should show its authored title').toBe(title);
    }
  });

  it('gives signature buildings their correct functional room identity',()=>{
    const expected:Record<string,string>={
      'city-building-market-workshop-05':'shop',
      'city-building-market-workshop-06':'workshop',
      'city-building-market-workshop-07':'bakery',
      'city-building-artisan-guild-08':'guild',
      'city-building-observatory-09':'observatory',
      'city-building-observatory-10':'clocktower',
      'city-building-observatory-11':'archive',
      'city-building-artisan-guild-12':'gallery',
      'city-building-riverside-inn-15':'boathouse',
      'city-building-forest-cabin-18':'herbalist-cabin'
    };
    for(const [buildingId,kind] of Object.entries(expected)){
      expect(getNexusInteriorLayout(buildingId)?.kind,buildingId+' room role').toBe(kind);
    }
    expect(getNexusInteriorLayout('city-building-townhouse-03')?.interactions.map(item=>item.id))
      .toEqual(['entry-console','staircase','reading-nook']);
    expect(getNexusInteriorLayout('city-building-townhouse-16')?.kind).toBe('townhouse');
    expect(getNexusInteriorLayout('city-building-market-workshop-07')?.interactions.map(item=>item.id))
      .toEqual(['oven','display','dough-table']);
    expect(getNexusInteriorLayout('city-building-observatory-11')?.interactions.map(item=>item.id))
      .toEqual(['bookshelf','reading-desk','catalogue']);
    expect(getNexusInteriorLayout('city-building-artisan-guild-12')?.interactions.map(item=>item.id))
      .toEqual(['exhibit-a','exhibit-b','guestbook']);
  });

  it('keeps the saved city position and player-save model independent of room coordinates',()=>{
    for(const id of BUILDINGS){
      const layout=getNexusInteriorLayout(id)!;
      expect(layout.spawn).toEqual({x:128,y:144});
      expect(layout.exit).toEqual({x:128,y:176});
      expect(layout.bounds.step).toBe(16);
      expect(isNexusInteriorWalkable(layout.spawn,layout)).toBe(true);
    }
  });

  it('exposes the townhouse entry console, staircase and reading nook as separate interactions',()=>{
    const layout=getNexusInteriorLayout('estate-house-townhouse-lot-northwest')!;
    expect(layout.kind).toBe('townhouse');
    expect(getNexusInteriorAction({x:128,y:128},layout)).toMatchObject({
      kind:'interact',id:'entry-console',label:'Entry console'
    });
    expect(getNexusInteriorAction({x:80,y:144},layout)).toMatchObject({
      kind:'interact',id:'staircase',label:'Upper-floor staircase'
    });
    expect(getNexusInteriorAction({x:160,y:128},layout)).toMatchObject({
      kind:'interact',id:'reading-nook',label:'Reading nook'
    });
  });

  it('blocks furniture cells and only moves the player to an open grid cell',()=>{
    const layout=getNexusInteriorLayout('city-building-market-workshop-05')!;
    expect(isNexusInteriorWalkable({x:64,y:112},layout)).toBe(false);
    expect(moveNexusInteriorPosition({x:80,y:128},'up',layout)).toEqual({x:80,y:128});
    expect(moveNexusInteriorPosition({x:128,y:144},'up',layout)).toEqual({x:128,y:128});
    expect(moveNexusInteriorPosition({x:128,y:144},'right',layout)).toEqual({x:144,y:144});
    expect(moveNexusInteriorPosition({x:48,y:144},'left',layout)).toEqual({x:48,y:144});
  });

  it('keeps every building spawn connected to its exit and usable interaction points',()=>{
    for(const id of BUILDINGS){
      const layout=getNexusInteriorLayout(id)!;
      expect(reachable(id,layout.exit),id+' exit should be reachable').toBe(true);
      for(const item of layout.interactions){
        const adjacent=[...DIRECTIONS].some(direction=>{
          const step=moveNexusInteriorPosition(item.position,direction,layout);
          return key(step)!==key(item.position)&&reachable(id,step);
        });
        const targetReachable=reachable(id,item.position)||adjacent;
        expect(targetReachable,id+' interaction '+item.id+' should be approachable').toBe(true);
      }
    }
  });

  it('returns nearby interactions and only exits near the door',()=>{
    const layout=getNexusInteriorLayout('city-building-observatory-09')!;
    const nearTelescope=getNexusInteriorAction({x:160,y:128},layout,20);
    expect(nearTelescope).toMatchObject({kind:'interact',id:'telescope'});
    expect(getNexusInteriorAction({x:128,y:176},layout)).toMatchObject({kind:'exit'});
    expect(getNexusInteriorAction({x:128,y:144},layout)).toMatchObject({kind:'empty'});
  });
});
