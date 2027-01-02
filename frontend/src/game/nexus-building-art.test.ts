import { getNexusBuildingFootprint, getNexusBuildingGridOrigin } from './nexus-building-art';
import { describe, expect, it } from 'vitest';
import {
  NEXUS_BUILDING_BLUEPRINTS,
  NEXUS_BUILDING_SIGN_LABELS,
  drawNexusBuilding,
  getNexusBuildingBlueprint,
  getNexusBuildingFrontageVariant,
  NEXUS_BUILDING_ART_STYLE
} from './nexus-building-art';
import { drawWorldDecoration } from './world-art';
import { ASTRIX_PIXEL_PALETTE } from './pixel-art-palette';
import { NEXUS_CITY_DISTRICT_ACCENTS } from './nexus-city-ecosystem-artwork';
import { NEXUS_SECONDARY_BUILDINGS } from './nexus-secondary-buildings';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';

const EXPECTED_IDS = [
  'city-building-cottage-01',
  'city-building-greenhouse-02',
  'city-building-townhouse-03',
  'city-building-cottage-04',
  'city-building-market-workshop-05',
  'city-building-market-workshop-06',
  'city-building-market-workshop-07',
  'city-building-artisan-guild-08',
  'city-building-observatory-09',
  'city-building-observatory-10',
  'city-building-observatory-11',
  'city-building-artisan-guild-12',
  'city-building-riverside-inn-13',
  'city-building-cottage-14',
  'city-building-riverside-inn-15',
  'city-building-townhouse-16',
  'city-building-forest-cabin-17',
  'city-building-forest-cabin-18',
  'city-building-garden-house-19',
  'city-building-cottage-20'
] as const;

function createGraphicsRecorder() {
  const calls: Array<{ kind: string; args: number[] }> = [];
  let activePath: number[] = [];
  const record = (kind: string, ...args: number[]) => calls.push({ kind, args });
  const graphics = {
    fillStyle: (color:number,alpha=1) => record('fill-style',color,alpha),
    fillRect: (...args: number[]) => record('rect', ...args),
    fillRoundedRect: (...args: number[]) => record('rounded', ...args),
    fillEllipse: (...args: number[]) => record('ellipse', ...args),
    lineStyle: (...args: number[]) => record('line-style', ...args),
    lineBetween: (...args: number[]) => record('line', ...args),
    beginPath: () => { activePath = []; record('begin-path'); },
    moveTo: (x: number, y: number) => { activePath.push(x, y); record('move', x, y); },
    lineTo: (x: number, y: number) => { activePath.push(x, y); record('path-line', x, y); },
    closePath: () => record('close-path'),
    fillPath: () => record('fill-path', ...activePath),
    strokePath: () => record('stroke-path', ...activePath)
  } as unknown as import('phaser').GameObjects.Graphics;
  return { graphics, calls };
}

describe('Nexus City authored architecture', () => {
  it('derives building raster scale from the shared world contract',()=>{
    expect(NEXUS_BUILDING_ART_STYLE).toEqual({
      referenceFootprintCells:5,
      navigationTilePx:NEXUS_CITY_VISUAL_SCALE.navigationTilePx,
      pixelStep:NEXUS_CITY_VISUAL_SCALE.pixelSnapPx,
      fit:NEXUS_CITY_VISUAL_SCALE.buildingFit
    });
    expect(NEXUS_BUILDING_ART_STYLE.navigationTilePx).toBe(32);
    expect(NEXUS_BUILDING_ART_STYLE.pixelStep).toBe(2);
  });
  it('resolves every secondary frontage to its canonical building footprint', () => {
    expect(NEXUS_SECONDARY_BUILDINGS).toHaveLength(38);
    for (const frontage of NEXUS_SECONDARY_BUILDINGS) {
      expect(getNexusBuildingFootprint(frontage.id), frontage.id)
        .toEqual(getNexusBuildingBlueprint(frontage.templateId)?.footprint);
    }
  });
  it('renders exact two-pixel storefront lettering instead of generated sign text',()=>{
    expect(NEXUS_BUILDING_SIGN_LABELS['city-building-market-workshop-05']).toEqual(['MARKET HALL']);
    expect(NEXUS_BUILDING_SIGN_LABELS['city-building-market-workshop-06']).toEqual(['CLOCKWORK','WORKSHOP']);
    expect(NEXUS_BUILDING_SIGN_LABELS['city-building-market-workshop-07']).toEqual(['VILLAGE','BAKERY']);
    for(const id of Object.keys(NEXUS_BUILDING_SIGN_LABELS)){
      const {graphics,calls}=createGraphicsRecorder();
      drawNexusBuilding(graphics,320,320,id);
      expect(calls.filter(call=>call.kind==='rect').length).toBeGreaterThan(190);
    }
  });
  it('defines all twenty static city buildings as unique, stable blueprints', () => {
    expect(NEXUS_BUILDING_BLUEPRINTS.map((item) => item.id)).toEqual(EXPECTED_IDS);
    expect(new Set(NEXUS_BUILDING_BLUEPRINTS.map((item) => item.name)).size).toBe(20);
    expect(new Set(NEXUS_BUILDING_BLUEPRINTS.map((item) => item.family)).size).toBe(20);
    expect(new Set(NEXUS_BUILDING_BLUEPRINTS.map((item) => item.silhouette)).size).toBe(20);
    for (const item of NEXUS_BUILDING_BLUEPRINTS) {
      expect(item.signature.length).toBeGreaterThanOrEqual(4);
      expect(item.footprint[0]).toBeGreaterThanOrEqual(4);
      expect(item.footprint[0]).toBeLessThanOrEqual(7);
      expect(item.footprint[1]).toBeGreaterThanOrEqual(4);
      expect(item.footprint[1]).toBeLessThanOrEqual(7);
      expect(getNexusBuildingBlueprint(item.id)).toBe(item);
    }
    expect(getNexusBuildingBlueprint('estate-house-cottage-lot-northwest')).toBeUndefined();
  });

  it('assigns every authored building to a district-specific architecture family', () => {
    const byDistrict = new Map<string, number>();
    for (const blueprint of NEXUS_BUILDING_BLUEPRINTS) {
      expect(['residential','commercial','creative','community','nature']).toContain(blueprint.district);
      byDistrict.set(blueprint.district, (byDistrict.get(blueprint.district) ?? 0) + 1);
    }
    expect(byDistrict.get('residential')).toBe(6);
    expect(byDistrict.get('commercial')).toBe(3);
    expect(byDistrict.get('creative')).toBe(5);
    expect(byDistrict.get('community')).toBe(3);
    expect(byDistrict.get('nature')).toBe(3);
    expect([...byDistrict.keys()].sort()).toEqual(['commercial','community','creative','nature','residential']);
  });

  it('matches the established world-avatar collision footprint for every static building ID', () => {
    const collisionFootprint = (id: string): readonly [number, number] => {
      if (id.includes('observatory')) return [7, 7];
      if (id.includes('riverside-inn')) return [6, 5];
      if (id.includes('townhouse')) return [5, 6];
      if (id.includes('greenhouse') || id.includes('garden-house') || id.includes('artisan-guild')) return [5, 5];
      if (id.includes('market-workshop')) return [5, 4];
      if (id.includes('cottage') || id.includes('forest-cabin')) return [4, 4];
      return [3, 3];
    };
    for (const blueprint of NEXUS_BUILDING_BLUEPRINTS) {
      expect(blueprint.footprint).toEqual(collisionFootprint(blueprint.id));
    }
  });

  it('renders every building with layered geometry, fine material lines and architectural openings', () => {
    const fingerprints = new Set<string>();
    for (const blueprint of NEXUS_BUILDING_BLUEPRINTS) {
      const { graphics, calls } = createGraphicsRecorder();
      drawNexusBuilding(graphics, 320, 320, blueprint.id);
      const count = (kind: string) => calls.filter((call) => call.kind === kind).length;
      expect(count('rect')).toBeGreaterThan(150);
      expect(count('rounded') + count('ellipse') + count('line') + count('fill-path')).toBe(0);
      for (const call of calls) {
        for (const value of call.args) expect(Number.isFinite(value)).toBe(true);
      }
      fingerprints.add(calls.map((call) => call.kind + ':' + call.args.join(',')).join('|'));
    }
    expect(fingerprints.size).toBe(20);
  });

  it('gives all 38 enterable secondary frontages stable, distinct street-facing ornament variants',()=>{
    const variants=NEXUS_SECONDARY_BUILDINGS.map(building=>getNexusBuildingFrontageVariant(building.id));
    expect(variants).toHaveLength(38);
    expect(variants).toEqual(NEXUS_SECONDARY_BUILDINGS.map(building=>getNexusBuildingFrontageVariant(building.id)));
    expect(new Set(variants.map(item=>item.style)).size).toBe(8);
    expect(new Set(variants.map(item=>item.accent)).size).toBe(5);
    const ornamentFingerprints=new Set<string>();
    for(const building of NEXUS_SECONDARY_BUILDINGS){
      const baseline=createGraphicsRecorder();
      drawNexusBuilding(baseline.graphics,320,320,building.templateId);
      const {graphics,calls}=createGraphicsRecorder();
      drawNexusBuilding(graphics,320,320,building.templateId,undefined,building.id);
      expect(calls.length,building.id+' must add frontage ornament calls').toBeGreaterThan(baseline.calls.length);
      const ornaments=calls.slice(baseline.calls.length);
      for(const call of ornaments){
        if(call.kind==='fill-style')expect(ASTRIX_PIXEL_PALETTE,building.id+' accent palette').toContain(call.args[0]);
        if(call.kind==='rect')expect(call.args.slice(0,4).every(value=>Number.isInteger(value)&&value%2===0),building.id+' 2px ornament grid').toBe(true);
      }
      ornamentFingerprints.add(ornaments.map(call=>call.kind+':'+call.args.join(',')).join('|'));
    }
    expect(ornamentFingerprints.size).toBeGreaterThanOrEqual(30);
  });

  it('carries the six regional colour signatures onto secondary building fronts',()=>{
    const districtExamples=[
      ['meadow-townhouse-row-01',NEXUS_CITY_DISTRICT_ACCENTS['meadow-homes']],
      ['market-shopfront-row-03',NEXUS_CITY_DISTRICT_ACCENTS['market-street']],
      ['atrium-arcade-north-west',NEXUS_CITY_DISTRICT_ACCENTS['central-atrium']],
      ['riverside-inn-row-01',NEXUS_CITY_DISTRICT_ACCENTS.riverside],
      ['observatory-rowhouse-01',NEXUS_CITY_DISTRICT_ACCENTS['observatory-hill']],
      ['forest-cabin-row-01',NEXUS_CITY_DISTRICT_ACCENTS['whispering-woods']]
    ] as const;
    for(const [id,accent] of districtExamples){
      expect(getNexusBuildingFrontageVariant(id).districtAccent).toBe(accent);
      expect(ASTRIX_PIXEL_PALETTE).toContain(accent);
    }
  });

  it('keeps every exterior on the shared 32-colour palette and two-pixel drawing grid',()=>{
    for(const blueprint of NEXUS_BUILDING_BLUEPRINTS){
      for(const season of ['spring','summer','autumn','winter'] as const){
        const {graphics,calls}=createGraphicsRecorder();
        drawNexusBuilding(graphics,320,320,blueprint.id,{dayPart:'morning',weather:'sunny',season});
        const styles=calls.filter(call=>call.kind==='fill-style');
        expect(styles.length,blueprint.id+' '+season+' palette draw calls').toBeGreaterThan(100);
        for(const style of styles){
          expect(ASTRIX_PIXEL_PALETTE,blueprint.id+' '+season+' colour '+style.args[0]).toContain(style.args[0]);
        }
        for(const rect of calls.filter(call=>call.kind==='rect')){
          expect(rect.args.slice(0,4).every(value=>Number.isInteger(value)&&value%2===0),
            blueprint.id+' '+season+' 2px rectangle '+rect.args.join(',')).toBe(true);
        }
      }
    }
  }, 30000);

  it('routes each static city-building identity through its dedicated architecture renderer', () => {
    const fingerprints = new Set<string>();
    for (const blueprint of NEXUS_BUILDING_BLUEPRINTS) {
      const { graphics, calls } = createGraphicsRecorder();
      drawWorldDecoration(graphics, 'house', 320, 320, blueprint.id);
      expect(calls.filter((call) => call.kind === 'rect').length).toBeGreaterThan(150);
      expect(calls.some((call) => ['fill-path', 'line', 'ellipse', 'rounded'].includes(call.kind))).toBe(false);
      fingerprints.add(calls.map((call) => call.kind + ':' + call.args.join(',')).join('|'));
    }
    expect(fingerprints.size).toBe(20);
  });

  it('keeps building art within a bounded visual overhang of its collision footprint', () => {
    for (const blueprint of NEXUS_BUILDING_BLUEPRINTS) {
      const { graphics, calls } = createGraphicsRecorder();
      drawNexusBuilding(graphics, 512, 512, blueprint.id);
      const points = calls.flatMap((call) => call.args);
      expect(points.length).toBeGreaterThan(100);
      expect(points.every(Number.isFinite)).toBe(true);
      const xs: number[] = [];
      const ys: number[] = [];
      for (const call of calls) {
        if (['rect', 'rounded'].includes(call.kind) && call.args.length >= 4) {
          const [x, y, width, height] = call.args;
          xs.push(x!, x! + width!);
          ys.push(y!, y! + height!);
        } else if (call.kind === 'ellipse' && call.args.length >= 4) {
          const [x, y, width, height] = call.args;
          xs.push(x! - width! / 2, x! + width! / 2);
          ys.push(y! - height! / 2, y! + height! / 2);
        } else if (call.kind === 'line' && call.args.length >= 4) {
          xs.push(call.args[0]!, call.args[2]!);
          ys.push(call.args[1]!, call.args[3]!);
        } else if (['move', 'path-line'].includes(call.kind)) {
          xs.push(call.args[0]!);
          ys.push(call.args[1]!);
        }
      }
      expect(Math.max(...xs) - Math.min(...xs), blueprint.id + ' width envelope').toBeLessThanOrEqual(blueprint.footprint[0] * 32 + 60);
      expect(Math.max(...ys) - Math.min(...ys), blueprint.id + ' height envelope').toBeLessThanOrEqual(blueprint.footprint[1] * 32 + 60);
    }
  });
});

it('aligns building origins with centered collision footprints', () => {
  expect(getNexusBuildingGridOrigin({x: 10, y: 12}, [4, 5])).toEqual({x: 8, y: 10});
  expect(getNexusBuildingGridOrigin({x: 10, y: 12}, [7, 6])).toEqual({x: 7, y: 9});
});
