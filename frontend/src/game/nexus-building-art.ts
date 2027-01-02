import type Phaser from 'phaser';
import { quantizePixelColor } from './pixel-art-palette';
import type { WorldAtmosphere } from './world-atmosphere';
import { getNexusEstateHouseTemplateId } from './nexus-building-identity';
import { getNexusSecondaryBuilding } from './nexus-secondary-buildings';
import { getNexusCityDistrictAccent } from './nexus-city-ecosystem-artwork';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';
import { ASTRIX_MATERIAL_RAMPS, getNexusDistrictArtProfile } from './nexus-city-art-direction';
import type { NexusCityDistrictId } from './nexus-city-block-plan';

export interface NexusBuildingBlueprint {
  id: string;
  name: string;
  family: string;
  district: NexusCityDistrictId;
  footprint: readonly [number, number];
  silhouette: string;
  signature: readonly string[];
}

/** Twenty authored landmarks: shared construction details, never a shared house silhouette. */
export const NEXUS_BUILDING_BLUEPRINTS: readonly NexusBuildingBlueprint[] = Object.freeze([
  { id: 'city-building-cottage-01', name: 'Meadow Cottage', family: 'meadow-cottage', district: 'residential', footprint: [4, 4], silhouette: 'offset-gable-and-eyebrow-dormer', signature: ['offset roof ridge', 'stone chimney', 'covered porch', 'flower boxes'] },
  { id: 'city-building-greenhouse-02', name: 'Glasshouse Conservatory', family: 'glasshouse', district: 'residential', footprint: [5, 5], silhouette: 'curved-glass-vault-wing', signature: ['curved glazed roof', 'brass ribs', 'visible planting benches', 'ridge ventilator'] },
  { id: 'city-building-townhouse-03', name: 'Meadow Rowhouse', family: 'meadow-rowhouse', district: 'residential', footprint: [5, 6], silhouette: 'jettied-two-storey-gable', signature: ['projecting upper floor', 'balcony', 'three upper windows', 'stone ground floor'] },
  { id: 'city-building-cottage-04', name: 'Riverside Cottage', family: 'riverside-cottage', district: 'community', footprint: [4, 4], silhouette: 'cross-gable-with-waterside-veranda', signature: ['cross gable', 'round attic window', 'waterside veranda', 'short dock'] },
  { id: 'city-building-market-workshop-05', name: 'Market Hall', family: 'market-hall', district: 'commercial', footprint: [5, 4], silhouette: 'twin-gable-three-bay-shopfront', signature: ['paired roof peaks', 'three arched shop bays', 'striped canopy', 'hanging emblem'] },
  { id: 'city-building-market-workshop-06', name: 'Clockwork Workshop', family: 'clockwork-workshop', district: 'commercial', footprint: [5, 4], silhouette: 'sawtooth-roof-and-tall-flue', signature: ['stepped sawtooth monitors', 'brick flue', 'double workshop doors', 'gear plaque'] },
  { id: 'city-building-market-workshop-07', name: 'Village Bakery', family: 'village-bakery', district: 'commercial', footprint: [5, 4], silhouette: 'rounded-oven-roof-and-awning', signature: ['curved oven-like roof', 'oven chimney', 'bread display window', 'warm striped awning'] },
  { id: 'city-building-artisan-guild-08', name: 'Artisan Guildhall', family: 'guildhall', district: 'creative', footprint: [5, 5], silhouette: 'high-gable-and-offset-bell-tower', signature: ['high central gable', 'offset bell tower', 'arched entrance', 'guild crest'] },
  { id: 'city-building-observatory-09', name: 'Astral Dome Observatory', family: 'astral-dome', district: 'creative', footprint: [7, 7], silhouette: 'octagonal-drum-and-ribbed-dome', signature: ['faceted stone drum', 'ribbed dome', 'brass celestial ring', 'projecting telescope'] },
  { id: 'city-building-observatory-10', name: 'Meridian Clocktower', family: 'meridian-clocktower', district: 'creative', footprint: [7, 7], silhouette: 'slender-tower-with-copper-onion-cap', signature: ['slender tower shaft', 'star clock face', 'open viewing gallery', 'onion dome'] },
  { id: 'city-building-observatory-11', name: 'Moon Archive', family: 'moon-archive', district: 'creative', footprint: [7, 7], silhouette: 'stepped-hip-roof-and-lunar-rose-window', signature: ['stepped slate roof', 'moon rose window', 'stone buttresses', 'star-map frieze'] },
  { id: 'city-building-artisan-guild-12', name: 'Creator Gallery', family: 'creator-gallery', district: 'creative', footprint: [5, 5], silhouette: 'long-gallery-with-skylight-lanterns', signature: ['long gallery roof', 'two skylight lanterns', 'display glazing', 'hanging pennants'] },
  { id: 'city-building-riverside-inn-13', name: 'Willowbank Inn', family: 'willowbank-inn', district: 'community', footprint: [6, 5], silhouette: 'broad-hip-roof-three-dormers', signature: ['broad roof plane', 'three dormers', 'deep timber veranda', 'waterside lanterns'] },
  { id: 'city-building-cottage-14', name: 'Willow Cottage', family: 'willow-cottage', district: 'residential', footprint: [4, 4], silhouette: 'bell-curved-roof-with-upturned-eaves', signature: ['curved upturned eaves', 'round attic window', 'hanging willow vines', 'small side porch'] },
  { id: 'city-building-riverside-inn-15', name: 'Harbour Boathouse', family: 'harbour-boathouse', district: 'community', footprint: [6, 5], silhouette: 'boat-arch-and-upper-guest-rooms', signature: ['wide boat arch', 'upper guest windows', 'quay steps', 'rope mooring posts'] },
  { id: 'city-building-townhouse-16', name: 'Canal Corner House', family: 'canal-corner-house', district: 'community', footprint: [5, 6], silhouette: 'paired-offset-gables-wraparound-balcony', signature: ['paired roof gables', 'wraparound balcony', 'projecting bay window', 'corner shopfront'] },
  { id: 'city-building-forest-cabin-17', name: 'Pinecrest A-Frame', family: 'pinecrest-aframe', district: 'nature', footprint: [4, 4], silhouette: 'full-height-steep-a-frame', signature: ['steep A-frame', 'exposed log ends', 'stone hearth chimney', 'deep timber porch'] },
  { id: 'city-building-forest-cabin-18', name: 'Herbalist Cabin', family: 'herbalist-cabin', district: 'nature', footprint: [4, 4], silhouette: 'cottage-with-drying-lean-to', signature: ['mossy gable', 'attached drying shed', 'hanging herb bundles', 'round apothecary window'] },
  { id: 'city-building-garden-house-19', name: 'Sunroom Garden House', family: 'sunroom-garden-house', district: 'residential', footprint: [5, 5], silhouette: 'stone-cottage-with-curved-glass-wing', signature: ['stone cottage core', 'curved conservatory wing', 'copper roof ribs', 'raised planting beds'] },
  { id: 'city-building-cottage-20', name: 'Whisperwood Cottage', family: 'whisperwood-cottage', district: 'nature', footprint: [4, 4], silhouette: 'low-mossed-hip-roof', signature: ['low broad hip roof', 'moss and vine edging', 'deep-set round door', 'woodland path'] }
] as const);

/** Convert a saved building center to the top-left corner of its grid footprint. */
export function getNexusBuildingGridOrigin(
  center: { x: number; y: number }, footprint: readonly [number, number]
): { x: number; y: number } {
  return { x: center.x - Math.floor(footprint[0] / 2), y: center.y - Math.floor(footprint[1] / 2) };
}

export function getNexusBuildingBlueprint(identity: string): NexusBuildingBlueprint | undefined {
  return NEXUS_BUILDING_BLUEPRINTS.find((blueprint) => blueprint.id === identity);
}

interface Palette {
  outline: number;
  plaster: number;
  plasterLight: number;
  plasterShade: number;
  timber: number;
  timberLight: number;
  timberDark: number;
  roof: number;
  roofLight: number;
  roofDark: number;
  stone: number;
  stoneLight: number;
  stoneDark: number;
  glass: number;
  glassLight: number;
  metal: number;
  accent: number;
  warm: number;
  moss: number;
  water: number;
}

const PALETTES: Readonly<Record<string, Palette>> = Object.freeze({
  cottage: { outline: 0x49372f, plaster: 0xe2d0b6, plasterLight: 0xf5e8d3, plasterShade: 0xbca38a, timber: 0x704b38, timberLight: 0xb17a4e, timberDark: 0x493126, roof: 0xa95745, roofLight: 0xe08b68, roofDark: 0x693f3e, stone: 0x82796f, stoneLight: 0xc4b8a1, stoneDark: 0x514b48, glass: 0x78b8c2, glassLight: 0xe0f4e9, metal: 0xb58b4d, accent: 0x9b7bff, warm: 0xffd58e, moss: 0x668453, water: 0x4c93a1 },
  glass: { outline: 0x35474b, plaster: 0xb9cfc2, plasterLight: 0xe1eee1, plasterShade: 0x7e9a8e, timber: 0x5c6f61, timberLight: 0x9cb59b, timberDark: 0x354b43, roof: 0x537e7c, roofLight: 0x91c7b7, roofDark: 0x345a61, stone: 0x7e9187, stoneLight: 0xc6d6c7, stoneDark: 0x4e645c, glass: 0x66aeb8, glassLight: 0xe1ffff, metal: 0xb98d59, accent: 0x65a8b0, warm: 0xffe0a4, moss: 0x75985e, water: 0x4c9eaa },
  townhouse: { outline: 0x41343a, plaster: 0xd6c5b3, plasterLight: 0xf0e2d0, plasterShade: 0x9b867a, timber: 0x594139, timberLight: 0x96684d, timberDark: 0x382924, roof: 0x465a70, roofLight: 0x849aab, roofDark: 0x2c3d53, stone: 0x777776, stoneLight: 0xc1b9a9, stoneDark: 0x4a4d50, glass: 0x6da5b9, glassLight: 0xe4f2ed, metal: 0xb99057, accent: 0x9b7bff, warm: 0xffd58e, moss: 0x668453, water: 0x4c93a1 },
  river: { outline: 0x3a4546, plaster: 0xd2d8cc, plasterLight: 0xf0f1df, plasterShade: 0x8eaaa5, timber: 0x5a493b, timberLight: 0x9f7953, timberDark: 0x3e342c, roof: 0x4d7883, roofLight: 0x8fc2bb, roofDark: 0x34545f, stone: 0x788b86, stoneLight: 0xc5d5c5, stoneDark: 0x485f5b, glass: 0x66a9b8, glassLight: 0xe1f7ed, metal: 0xb48a57, accent: 0x65bfd0, warm: 0xffdf9e, moss: 0x6d8f62, water: 0x387e91 },
  market: { outline: 0x4b3833, plaster: 0xe2c8a7, plasterLight: 0xf6e3bf, plasterShade: 0xb38b6b, timber: 0x714833, timberLight: 0xb77c4c, timberDark: 0x54372d, roof: 0x9f5244, roofLight: 0xd88965, roofDark: 0x633e3b, stone: 0x8a7c70, stoneLight: 0xd0bba0, stoneDark: 0x5b4b43, glass: 0x77b4c0, glassLight: 0xe4f2e7, metal: 0xb78a50, accent: 0x74a4a0, warm: 0xffd28b, moss: 0x668452, water: 0x4c93a1 },
  forge: { outline: 0x3b302e, plaster: 0xb8a99a, plasterLight: 0xe0d0b9, plasterShade: 0x786e68, timber: 0x523b32, timberLight: 0x986344, timberDark: 0x302724, roof: 0x4a5058, roofLight: 0x89939a, roofDark: 0x292f38, stone: 0x656569, stoneLight: 0xb5b4ab, stoneDark: 0x393e43, glass: 0x78a7b3, glassLight: 0xe0eee7, metal: 0xb88a50, accent: 0xc56b4d, warm: 0xffad62, moss: 0x687c54, water: 0x4c93a1 },
  bakery: { outline: 0x563c34, plaster: 0xf0ddc3, plasterLight: 0xfff1d8, plasterShade: 0xbda08a, timber: 0x81533d, timberLight: 0xc18a5a, timberDark: 0x553c30, roof: 0xb75e54, roofLight: 0xe89b75, roofDark: 0x75443f, stone: 0x9b8773, stoneLight: 0xd9c7a9, stoneDark: 0x655448, glass: 0x79b7c0, glassLight: 0xf1f6e8, metal: 0xc29a5f, accent: 0xe8ae6c, warm: 0xffd889, moss: 0x71905b, water: 0x4c93a1 },
  guild: { outline: 0x3e3934, plaster: 0xc8d3b8, plasterLight: 0xeaf0d7, plasterShade: 0x83917b, timber: 0x574a3d, timberLight: 0xa17a53, timberDark: 0x373d31, roof: 0x486a55, roofLight: 0x83a87c, roofDark: 0x2d493d, stone: 0x7f8177, stoneLight: 0xc7c7ae, stoneDark: 0x4d5449, glass: 0x78aeb9, glassLight: 0xe4f4e8, metal: 0xc2a064, accent: 0x9b7bff, warm: 0xffd995, moss: 0x668b54, water: 0x4c93a1 },
  astral: { outline: 0x342d4f, plaster: 0xb8b4c9, plasterLight: 0xe8e5f0, plasterShade: 0x78768e, timber: 0x514765, timberLight: 0x9182aa, timberDark: 0x332d45, roof: 0x46436f, roofLight: 0x8e83bd, roofDark: 0x2a294d, stone: 0x777a91, stoneLight: 0xc4c8d6, stoneDark: 0x464660, glass: 0x5caebf, glassLight: 0xe5ffff, metal: 0xd0b36f, accent: 0x9b7bff, warm: 0xffdf9f, moss: 0x718965, water: 0x4c93a1 },
  gallery: { outline: 0x39434a, plaster: 0xd3d8ca, plasterLight: 0xf4f0df, plasterShade: 0x89948a, timber: 0x5c564b, timberLight: 0xa58b67, timberDark: 0x3e4743, roof: 0x537d83, roofLight: 0x9bc5ba, roofDark: 0x36545f, stone: 0x8c9187, stoneLight: 0xd7d6c2, stoneDark: 0x555e59, glass: 0x69b7c2, glassLight: 0xeafffa, metal: 0xc09a65, accent: 0x9b7bff, warm: 0xffdf9f, moss: 0x718965, water: 0x4c93a1 },
  pine: { outline: 0x3d352e, plaster: 0x957153, plasterLight: 0xc69a6c, plasterShade: 0x664833, timber: 0x5a3d2d, timberLight: 0xa8774b, timberDark: 0x382b24, roof: 0x3f5749, roofLight: 0x78916f, roofDark: 0x273b34, stone: 0x706b60, stoneLight: 0xbeb49b, stoneDark: 0x46453e, glass: 0x6d9da4, glassLight: 0xd9ebe0, metal: 0xa98a60, accent: 0x8da17a, warm: 0xffd18c, moss: 0x5e8051, water: 0x4c93a1 },
  herbal: { outline: 0x453831, plaster: 0xd2c6ac, plasterLight: 0xf0e4c6, plasterShade: 0x94816b, timber: 0x624533, timberLight: 0xa67b51, timberDark: 0x423326, roof: 0x526c4d, roofLight: 0x8eab71, roofDark: 0x2e4937, stone: 0x77766a, stoneLight: 0xc6c0a4, stoneDark: 0x4a4a3d, glass: 0x73aab0, glassLight: 0xe4f4df, metal: 0xb28b54, accent: 0x9c8b68, warm: 0xffd892, moss: 0x658952, water: 0x4c93a1 }
});

interface Painter {
  rect(color: number, x: number, y: number, width: number, height: number, alpha?: number): void;
  round(color: number, x: number, y: number, width: number, height: number, radius?: number, alpha?: number): void;
  oval(color: number, x: number, y: number, width: number, height: number, alpha?: number): void;
  line(color: number, thickness: number, x1: number, y1: number, x2: number, y2: number, alpha?: number): void;
  polygon(color: number, points: readonly (readonly [number, number])[], outline: number, alpha?: number): void;
}

export const NEXUS_BUILDING_ART_STYLE = Object.freeze({ referenceFootprintCells: 5, navigationTilePx: NEXUS_CITY_VISUAL_SCALE.navigationTilePx, pixelStep: NEXUS_CITY_VISUAL_SCALE.pixelSnapPx, fit: NEXUS_CITY_VISUAL_SCALE.buildingFit } as const);

function createPainter(g: Phaser.GameObjects.Graphics, cx: number, cy: number, footprint: readonly [number, number]): Painter {
  const referenceSizePx = NEXUS_BUILDING_ART_STYLE.referenceFootprintCells * NEXUS_BUILDING_ART_STYLE.navigationTilePx;
  const sx = footprint[0] * NEXUS_BUILDING_ART_STYLE.navigationTilePx / referenceSizePx * NEXUS_BUILDING_ART_STYLE.fit;
  const sy = footprint[1] * NEXUS_BUILDING_ART_STYLE.navigationTilePx / referenceSizePx * NEXUS_BUILDING_ART_STYLE.fit;
  const block = NEXUS_BUILDING_ART_STYLE.pixelStep;
  const snap = (value: number): number => Math.round(value / block) * block;
  const x = (value: number): number => snap(cx + value * sx);
  const y = (value: number): number => snap(cy + value * sy);
  const extent = (value: number): number => Math.max(block, snap(value));
  const fillRect = (color: number, left: number, top: number, width: number, height: number, alpha = 1): void => {
    g.fillStyle(quantizePixelColor(color), alpha); g.fillRect(snap(left), snap(top), extent(width), extent(height));
  };
  const drawLine = (color: number, thickness: number, x1: number, y1: number, x2: number, y2: number, alpha = 1): void => {
    const size = Math.max(block, snap(thickness)), dx = x2 - x1, dy = y2 - y1;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / block)), visited = new Set<string>();
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps, px = snap(x1 + dx * t - size / 2), py = snap(y1 + dy * t - size / 2), key = px + ':' + py;
      if (visited.has(key)) continue; visited.add(key); fillRect(color, px, py, size, size, alpha);
    }
  };
  return {
    rect(color, px, py, width, height, alpha = 1) {
      fillRect(color, x(px), y(py), extent(width * sx), extent(height * sy), alpha);
    },
    round(color, px, py, width, height, radius = 3, alpha = 1) {
      const left = x(px), top = y(py), w = extent(width * sx), h = extent(height * sy);
      const r = Math.max(0, Math.min(Math.floor(Math.min(w, h) / 2), snap(radius * Math.min(sx, sy))));
      for (let row = 0; row < h; row += block) {
        const edge = Math.min(row, h - row - block);
        const inset = r > 0 && edge < r ? snap(r - Math.sqrt(Math.max(0, r*r - (r-edge)*(r-edge)))) : 0;
        fillRect(color, left + inset, top + row, Math.max(block, w - inset * 2), block, alpha);
      }
    },
    oval(color, px, py, width, height, alpha = 1) {
      const centerX = x(px), centerY = y(py), rx = Math.max(block, width * sx) / 2, ry = Math.max(block, height * sy) / 2;
      for (let row = -ry; row < ry; row += block) {
        const n = Math.max(-1, Math.min(1, (row + block / 2) / ry)), span = rx * Math.sqrt(Math.max(0, 1 - n*n));
        const left = snap(centerX - span), right = snap(centerX + span);
        fillRect(color, left, centerY + snap(row), Math.max(block, right-left), block, alpha);
      }
    },
    line(color, thickness, x1, y1, x2, y2, alpha = 1) {
      drawLine(color, Math.max(block, snap(thickness * Math.min(sx, sy))), x(x1), y(y1), x(x2), y(y2), alpha);
    },
    polygon(color, points, outline, alpha = 1) {
      const vertices = points.map(([px, py]) => [x(px), y(py)] as const);
      const minY = Math.min(...vertices.map(point => point[1])), maxY = Math.max(...vertices.map(point => point[1]));
      for (let scanY = snap(minY); scanY < maxY; scanY += block) {
        const sampleY = scanY + block / 2, intersections: number[] = [];
        for (let index = 0; index < vertices.length; index += 1) {
          const a = vertices[index]!, b = vertices[(index + 1) % vertices.length]!;
          if ((a[1] <= sampleY && b[1] > sampleY) || (b[1] <= sampleY && a[1] > sampleY)) {
            intersections.push(a[0] + (sampleY-a[1])*(b[0]-a[0])/(b[1]-a[1]));
          }
        }
        intersections.sort((a,b)=>a-b);
        for(let index=0;index+1<intersections.length;index+=2){
          const left=snap(intersections[index]!),right=snap(intersections[index+1]!);
          if(right>left)fillRect(color,left,scanY,right-left,block,alpha);
        }
      }
      for(let index=0;index<vertices.length;index++){
        const a=vertices[index]!,b=vertices[(index+1)%vertices.length]!;
        drawLine(outline,block,a[0],a[1],b[0],b[1],0.98);
      }
    }
  };
}

function roofGable(p: Painter, colors: Palette, half: number, top: number, eaves: number, offset = 0, shingleRows = 9): void {
  p.polygon(colors.outline, [[-half - 10 + offset, eaves + 8], [offset, top - 7], [half + 13 + offset, eaves + 8], [half + 8 + offset, eaves + 16], [-half - 15 + offset, eaves + 16]], colors.outline);
  p.polygon(colors.roof, [[-half + offset, eaves], [offset, top], [offset, eaves]], colors.roofDark);
  p.polygon(colors.roofDark, [[offset, top], [half + offset, eaves], [half + offset, eaves + 10], [offset, eaves]], colors.outline);
  for (let row = 0; row < shingleRows; row += 1) {
    const t = (row + 1) / shingleRows;
    const yy = top + (eaves - top) * t;
    const width = half * t;
    for (let xx = -width + 2; xx < -4; xx += 10) {
      p.round(row % 2 ? colors.roofLight : colors.roof, xx + offset, yy + 1, 8, 4, 1.3, 0.98);
      p.line(colors.roofDark, 0.85, xx + offset + 1, yy + 4, xx + offset + 7, yy + 4, 0.82);
    }
    for (let xx = 5; xx < width - 1; xx += 10) {
      p.round(row % 2 ? colors.roofDark : colors.roof, xx + offset, yy + 1, 8, 4, 1.3, 0.98);
      p.line(colors.roofLight, 0.85, xx + offset + 1, yy + 1, xx + offset + 7, yy + 1, 0.78);
    }
  }
  p.line(colors.outline, 3.8, -half - 9 + offset, eaves + 9, half + 13 + offset, eaves + 9, 1);
  p.line(colors.roofLight, 1.1, -half - 7 + offset, eaves + 7, half + 10 + offset, eaves + 7, 0.86);
  p.line(colors.metal, 1.8, offset - 4, top + 1, offset + 4, top + 1, 0.92);
}

function roofHip(p: Painter, c: Palette, half: number, top: number, eaves: number, depth = 18): void {
  p.polygon(c.outline, [[-half - 9, eaves + 5], [-half * 0.52, top], [half * 0.52, top], [half + depth, eaves + 8], [half + 7, eaves + 15], [-half - 14, eaves + 12]], c.outline);
  p.polygon(c.roof, [[-half, eaves], [-half * 0.52, top], [0, top - 3], [0, eaves]], c.roofDark);
  p.polygon(c.roofDark, [[0, top - 3], [half * 0.52, top], [half + depth, eaves + 8], [0, eaves]], c.outline);
  for (let row = 0; row < 8; row += 1) {
    const yy = top + (eaves - top) * (row + 1) / 8;
    const width = 20 + (half - 20) * (row + 1) / 8;
    for (let xx = -width; xx < width; xx += 11) {
      p.round(row % 2 ? c.roofLight : c.roof, xx, yy, 8, 4, 1.1);
      p.line(c.roofDark, 0.75, xx + 1, yy + 3.6, xx + 7, yy + 3.6, 0.75);
    }
  }
  p.line(c.outline, 3.6, -half - 8, eaves + 6, half + depth, eaves + 8, 1);
  p.line(c.metal, 1.7, -half * 0.5, top + 1, half * 0.5, top + 1, 0.82);
}

function foundation(p: Painter, c: Palette, half: number, y = 27, courses = 2): void {
  p.polygon(c.stoneDark, [[-half - 7, y], [half - 4, y], [half + 8, y - 8], [-half + 5, y - 8]], c.outline);
  for (let row = 0; row < courses; row += 1) {
    for (let x = -half + (row % 2 ? 4 : 0); x < half - 5; x += 15) {
      p.round(row % 2 ? c.stoneLight : c.stone, x, y - 5 + row * 5, 12, 4, 1.6);
      p.line(c.stoneLight, 0.8, x + 2, y - 4 + row * 5, x + 7, y - 4 + row * 5, 0.8);
      p.line(c.stoneDark, 0.8, x + 10, y - 4 + row * 5, x + 10, y - 2 + row * 5, 0.7);
    }
  }
  p.line(c.stoneLight, 1.4, -half - 4, y - 7, half + 4, y - 7, 0.9);
}

function windowArch(p: Painter, c: Palette, x: number, y: number, w = 19, h = 25, lit = true): void {
  p.oval(c.outline, x + w / 2, y + w * 0.3, w + 5, w + 4);
  p.round(c.outline, x - 2.4, y + w * 0.22, w + 4.8, h - w * 0.12 + 3, 3);
  p.oval(c.timber, x + w / 2, y + w * 0.3, w + 1, w + 1);
  p.round(c.timber, x - 0.8, y + w * 0.25, w + 1.6, h - w * 0.15, 2);
  p.oval(lit ? c.warm : c.glass, x + w / 2, y + w * 0.33, w - 4, w - 3, lit ? 0.9 : 0.98);
  p.round(lit ? c.warm : c.glass, x + 2, y + w * 0.4, w - 4, h - w * 0.52, 2, lit ? 0.9 : 0.96);
  p.line(c.glassLight, 1.2, x + 3, y + 4, x + w * 0.47, y + 4, 0.9);
  p.line(c.timberLight, 1.5, x + w / 2, y + w * 0.36, x + w / 2, y + h - 1);
  p.line(c.timberLight, 1.2, x + 1, y + h * 0.6, x + w - 1, y + h * 0.6);
  p.round(c.timberLight, x - 3, y + h - 2, w + 6, 3, 1);
}

function roundWindow(p: Painter, c: Palette, x: number, y: number, size = 18): void {
  p.oval(c.outline, x, y, size + 5, size + 5);
  p.oval(c.metal, x, y, size + 1, size + 1);
  p.oval(c.glass, x, y, size - 3, size - 3);
  p.line(c.glassLight, 1.2, x - size * 0.26, y - size * 0.22, x + size * 0.12, y - size * 0.22, 0.9);
  p.line(c.timber, 1.4, x, y - size * 0.34, x, y + size * 0.34);
  p.line(c.timber, 1.2, x - size * 0.34, y, x + size * 0.34, y);
}

function doorArch(p: Painter, c: Palette, x: number, y: number, w = 21, h = 32): void {
  const r = w * 0.5;
  p.oval(c.outline, x + w / 2, y + r * 0.58, w + 9, r * 1.55);
  p.round(c.outline, x - 4, y + r * 0.48, w + 8, h - r * 0.08 + 5, 5);
  p.oval(c.timberLight, x + w / 2, y + r * 0.6, w + 2, r * 1.28);
  p.round(c.timber, x - 1.2, y + r * 0.53, w + 2.4, h - r * 0.14, 3);
  p.round(c.timberDark, x + 3, y + r * 0.58, w - 6, h - r * 0.2, 2);
  p.line(c.timberLight, 1.2, x + 5, y + r + 4, x + 5, y + h - 3, 0.8);
  p.line(c.timberLight, 1, x + w / 2, y + r + 4, x + w / 2, y + h - 4, 0.72);
  p.oval(c.metal, x + w - 5, y + h * 0.63, 3.6, 3.6);
  p.line(c.metal, 1.2, x + 2, y + h - 2, x + w - 2, y + h - 2, 0.85);
}

function chimney(p: Painter, c: Palette, x: number, y: number, h = 46, hot = false): void {
  p.polygon(c.plasterShade, [[x + 9, y - h + 4], [x + 18, y - h], [x + 18, y + 3], [x + 9, y + 7]], c.outline);
  p.rect(c.stone, x, y - h, 11, h);
  for (let row = 0; row < h / 8; row += 1) {
    p.line(c.stoneLight, 0.9, x + 1, y - h + 7 + row * 8, x + 10, y - h + 7 + row * 8, 0.75);
    p.line(c.stoneDark, 0.8, x + 4, y - h + row * 8, x + 4, y - h + row * 8 + 7, 0.72);
    p.line(c.stoneDark, 0.8, x + 8, y - h + row * 8 + 3, x + 8, y - h + row * 8 + 7, 0.72);
  }
  p.round(c.outline, x - 3, y - h - 4, 17, 6, 2);
  p.line(c.stoneLight, 1.1, x - 2, y - h - 3, x + 12, y - h - 3, 0.92);
  if (hot) {
    p.oval(c.warm, x + 6, y - h + 17, 12, 15, 0.2);
    p.oval(0xffa45a, x + 6, y - h + 17, 6, 9, 0.26);
  }
}

function porch(p: Painter, c: Palette, width: number, y = 19, depth = 19, rail = true): void {
  p.oval(0x241e27, 2, y + depth + 8, width + 36, 17, 0.2);
  p.polygon(c.timber, [[-width / 2, y], [width / 2, y], [width / 2 + 10, y + depth], [-width / 2 + 10, y + depth]], c.outline);
  for (let plank = -width / 2 + 8; plank < width / 2 - 6; plank += 10) {
    p.line(c.timberLight, 1, plank, y + 3, plank + 7, y + depth - 3, 0.65);
  }
  p.line(c.outline, 3, -width / 2 - 1, y + depth, width / 2 + 9, y + depth);
  for (const postX of [-width / 2 + 3, width / 2 - 6]) {
    p.round(c.timber, postX, y - 22, 6, 23, 1.8);
    p.line(c.timberLight, 1.2, postX + 1.2, y - 20, postX + 1.2, y - 2, 0.78);
    p.round(c.timberLight, postX - 2, y - 24, 10, 4, 1.5);
  }
  p.line(c.timber, 3.4, -width / 2, y - 22, width / 2 + 3, y - 22);
  if (rail) {
    p.line(c.timberLight, 1.8, -width / 2 + 3, y - 13, width / 2, y - 13, 0.92);
    for (let x = -width / 2 + 10; x < width / 2 - 5; x += 13) p.line(c.timber, 1.6, x, y - 20, x, y - 5, 0.9);
  }
}

function awning(p: Painter, c: Palette, x: number, y: number, width: number, stripes = 6): void {
  p.polygon(c.outline, [[x - 3, y + 2], [x + width + 3, y + 2], [x + width + 9, y + 17], [x - 7, y + 17]], c.outline);
  for (let i = 0; i < stripes; i += 1) {
    const sw = width / stripes;
    p.polygon(i % 2 ? c.plasterLight : c.accent, [[x + i * sw, y + 4], [x + (i + 1) * sw - 1, y + 4], [x + (i + 1) * sw + 1, y + 15], [x + i * sw + 1, y + 15]], c.timber);
    p.oval(i % 2 ? c.plasterLight : c.accent, x + (i + 0.5) * sw, y + 14, sw, 6);
  }
  p.line(c.timberLight, 1, x - 2, y + 3, x + width + 1, y + 3, 0.9);
}

function lantern(p: Painter, c: Palette, x: number, y: number): void {
  p.line(c.timber, 2, x, y - 10, x, y - 3);
  p.oval(c.warm, x, y + 4, 25, 27, 0.14);
  p.round(c.outline, x - 6, y - 4, 12, 16, 3);
  p.round(c.metal, x - 4, y - 2, 8, 12, 2);
  p.round(c.warm, x - 2, y, 4, 8, 1, 0.96);
  p.line(c.glassLight, 1, x - 1, y + 1, x - 1, y + 6, 0.96);
  p.round(c.outline, x - 8, y - 7, 16, 3, 1);
  p.round(c.metal, x - 5, y - 10, 10, 3, 1);
}

function flowerBox(p: Painter, c: Palette, x: number, y: number): void {
  p.round(c.outline, x - 13, y, 28, 9, 2);
  p.round(c.timberLight, x - 11, y + 1, 24, 6, 1.5);
  p.oval(c.moss, x - 6, y - 3, 10, 9);
  p.oval(c.moss, x + 2, y - 4, 11, 10);
  p.oval(c.moss, x + 9, y - 2, 10, 8);
  p.oval(c.accent, x - 4, y - 8, 6, 6);
  p.oval(c.warm, x + 5, y - 9, 5, 5);
  p.oval(0xe49aae, x + 12, y - 6, 6, 6);
}

/** Exact pixel-sign copy for the three public Market Street storefronts. */
export const NEXUS_BUILDING_SIGN_LABELS = Object.freeze({
  'city-building-market-workshop-05': ['MARKET HALL'],
  'city-building-market-workshop-06': ['CLOCKWORK', 'WORKSHOP'],
  'city-building-market-workshop-07': ['VILLAGE', 'BAKERY']
} as const);
const PIXEL_SIGN_GLYPHS:Readonly<Record<string,readonly string[]>>=Object.freeze({
  A:['010','101','111','101','101'],B:['110','101','110','101','110'],
  C:['011','100','100','100','011'],D:['110','101','101','101','110'],
  E:['111','100','110','100','111'],F:['111','100','110','100','100'],
  G:['011','100','101','101','011'],H:['101','101','111','101','101'],
  I:['111','010','010','010','111'],K:['101','101','110','101','101'],
  L:['100','100','100','100','111'],M:['101','111','111','101','101'],
  N:['101','111','111','111','101'],O:['010','101','101','101','010'],
  P:['110','101','110','100','100'],R:['110','101','110','101','101'],
  S:['011','100','010','001','110'],T:['111','010','010','010','010'],
  U:['101','101','101','101','111'],V:['101','101','101','101','010'],
  W:['101','101','111','111','101'],Y:['101','101','010','010','010'],
  ' ':['000','000','000','000','000']
});
function wordSign(p:Painter,c:Palette,x:number,y:number,lines:readonly string[]):void{
  const widest=Math.max(...lines.map(line=>line.length));
  const width=widest*8+8,height=lines.length*12+12;
  p.line(c.timber,3,x,y-height-2,x,y+16);
  p.round(c.outline,x-width/2,y-height-4,width,height,2);
  p.round(c.timber,x-width/2+2,y-height-2,width-4,height-4,1);
  p.rect(c.plasterLight,x-width/2+4,y-height,width-8,height-8);
  lines.forEach((line,lineIndex)=>{
    const lineWidth=line.length*8;
    const left=x-lineWidth/2;
    [...line].forEach((character,charIndex)=>{
      const glyph=PIXEL_SIGN_GLYPHS[character]??PIXEL_SIGN_GLYPHS[' ']!;
      glyph.forEach((row,rowIndex)=>{
        [...row].forEach((pixel,columnIndex)=>{
          if(pixel==='1')p.rect(c.outline,left+charIndex*8+columnIndex*2,
            y-height+6+lineIndex*12+rowIndex*2,2,2);
        });
      });
    });
  });
}

function sign(p: Painter, c: Palette, x: number, y: number, kind: 'star' | 'bread' | 'gear' | 'leaf' | 'wave' | 'gallery'): void {
  p.line(c.timber, 3, x, y - 4, x, y + 14);
  p.round(c.outline, x - 15, y - 18, 30, 22, 4);
  p.round(c.timber, x - 12, y - 16, 24, 17, 3);
  p.round(c.plasterLight, x - 10, y - 14, 20, 13, 2, 0.96);
  if (kind === 'bread') {
    p.oval(c.warm, x, y - 7, 12, 8);
    p.line(c.timber, 1, x - 4, y - 8, x - 1, y - 5, 0.8);
    p.line(c.timber, 1, x + 1, y - 9, x + 4, y - 6, 0.8);
  } else if (kind === 'gear') {
    p.oval(c.metal, x, y - 7, 12, 12);
    p.oval(c.outline, x, y - 7, 4, 4);
    for (let spoke = 0; spoke < 4; spoke += 1) {
      const a = Math.PI * spoke / 2;
      p.line(c.metal, 2, x + Math.cos(a) * 6, y - 7 + Math.sin(a) * 6, x + Math.cos(a) * 8, y - 7 + Math.sin(a) * 8);
    }
  } else if (kind === 'leaf') {
    p.oval(c.moss, x, y - 7, 13, 7);
    p.line(c.plasterLight, 1, x - 5, y - 8, x + 5, y - 6);
  } else if (kind === 'wave') {
    p.line(c.accent, 2, x - 6, y - 7, x - 1, y - 10);
    p.line(c.accent, 2, x - 1, y - 10, x + 4, y - 5);
    p.line(c.metal, 1.4, x - 5, y - 3, x + 5, y - 3);
  } else {
    p.line(c.metal, 2, x, y - 12, x, y - 2);
    p.line(c.accent, 2, x - 5, y - 7, x + 5, y - 7);
  }
}

function dormer(p: Painter, c: Palette, x: number, y: number, width: number): void {
  p.polygon(c.outline, [[x - width / 2 - 4, y + 5], [x, y - 16], [x + width / 2 + 4, y + 5], [x + width / 2 + 2, y + 10], [x - width / 2 - 2, y + 10]], c.outline);
  p.polygon(c.roof, [[x - width / 2 - 1, y + 4], [x, y - 13], [x + width / 2 + 1, y + 4]], c.roofDark);
  windowArch(p, c, x - width * 0.28, y + 1, width * 0.56, 13);
}

function plant(p: Painter, c: Palette, x: number, y: number): void {
  p.round(c.timber, x - 8, y + 7, 17, 9, 2);
  p.oval(c.moss, x - 5, y - 2, 9, 18);
  p.oval(c.moss, x + 3, y - 6, 11, 19);
  p.oval(c.accent, x + 1, y - 10, 5, 5);
  p.line(c.moss, 1.2, x, y + 6, x - 3, y - 9);
  p.line(c.moss, 1.2, x + 3, y + 6, x + 8, y - 11);
}

function vine(p: Painter, c: Palette, x: number, top: number, length: number, phase = 0): void {
  p.line(c.moss, 2, x, top, x + 3, top + length * 0.45);
  p.line(c.moss, 1.7, x + 3, top + length * 0.45, x + ((phase & 1) ? -5 : 7), top + length);
  for (let i = 0; i < 5; i += 1) {
    const yy = top + length * (i + 0.5) / 5;
    const side = (i + phase) % 2 ? -1 : 1;
    p.oval(i % 2 ? c.moss : c.accent, x + side * 5, yy, 8, 4, 0.92);
  }
}

function shadow(p: Painter, width = 146): void {
  p.oval(0x201c28, 2, 37, width, 20, 0.22);
  p.oval(0x352c33, -2, 33, width * 0.82, 10, 0.12);
}

function timberGable(p: Painter, c: Palette, half: number, wallTop: number, ridge: number): void {
  p.polygon(c.plasterShade, [[-half, wallTop], [0, ridge], [0, wallTop]], c.outline, 0.96);
  p.polygon(c.plasterLight, [[-half + 2, wallTop], [0, ridge + 3], [half - 3, wallTop]], c.outline, 0.96);
  p.line(c.timber, 3.2, -half + 6, wallTop - 1, 0, ridge + 5);
  p.line(c.timber, 3.2, half - 8, wallTop - 1, 0, ridge + 5);
  p.line(c.timber, 3, -half + 7, wallTop - 1, half - 8, wallTop - 1);
  p.line(c.timberLight, 1.2, -half + 10, wallTop - 3, 0, ridge + 10, 0.8);
}

function marketGoods(p: Painter, x: number, y: number): void {
  const colors = [0xd98b69, 0x76a76c, 0xe5bd6d, 0x8e80ba, 0x73aeb5];
  for (let i = 0; i < colors.length; i += 1) {
    p.oval(colors[i]!, x - 21 + i * 10, y + (i % 2) * -3, 9, 8, 0.98);
    p.oval(0xffedc2, x - 21 + i * 10, y - 3 + (i % 2) * -3, 3, 2, 0.7);
  }
}

function dock(p: Painter, c: Palette, x: number, y: number, width = 72): void {
  p.oval(c.water, x + width / 2, y + 14, width + 24, 16, 0.26);
  p.polygon(0x4f382e, [[x, y], [x + width, y], [x + width + 12, y + 24], [x + 12, y + 24]], c.outline);
  p.polygon(c.timberLight, [[x + 2, y + 2], [x + width - 2, y + 2], [x + width + 8, y + 21], [x + 12, y + 21]], c.timber);
  for (let plank = 0; plank < 7; plank += 1) p.line(c.timberDark, 1.3, x + 5 + plank * width / 7, y + 4, x + 16 + plank * width / 7, y + 20, 0.76);
  for (const px of [x + 4, x + width - 1]) {
    p.round(c.timber, px - 3, y - 6, 6, 31, 2);
    p.oval(c.timberLight, px, y - 6, 8, 5);
  }
}

function mainFacade(p: Painter, c: Palette, half: number, top = -43, floor = 24, side = 14): void {
  p.polygon(c.plasterShade, [[half - 4, top + 2], [half + side, top - 6], [half + side, floor + 2], [half - 4, floor + 8]], c.outline);
  p.polygon(c.plaster, [[-half, top], [half - 4, top], [half - 4, floor], [-half, floor]], c.outline);
  p.polygon(c.plasterLight, [[-half + 3, top + 3], [half - 9, top + 3], [half - 9, floor - 5], [-half + 3, floor - 5]], c.plasterLight, 0.25);
  foundation(p, c, half, floor + 9, 2);
  p.line(c.timber, 3.5, -half + 5, top + 2, -half + 5, floor - 1);
  p.line(c.timber, 3.5, half - 10, top + 2, half - 10, floor - 1);
  p.line(c.timber, 4, -half + 4, floor - 4, half - 8, floor - 4);
  for (let x = -half + 22; x < half - 15; x += 36) p.line(c.timber, 2.5, x, top + 5, x, floor - 6, 0.85);
}

function gableHouse(p: Painter, c: Palette, half = 55, shift = 0): void {
  mainFacade(p, c, half, -43, 24, 15);
  timberGable(p, c, half + 1, -43, -87 + shift);
  roofGable(p, c, half + 14, -104 + shift, -38, shift * 0.2, 10);
  windowArch(p, c, -39, -19, 21, 25);
  windowArch(p, c, 18, -19, 21, 25);
  doorArch(p, c, -10, -14, 20, 32);
}

function dormerSet(p: Painter, c: Palette, points: readonly [number, number, number][]): void {
  for (const [x, y, width] of points) dormer(p, c, x, y, width);
}

function drawFamily(p: Painter, c: Palette, family: string, atmosphere?: Pick<WorldAtmosphere, 'dayPart' | 'weather' | 'season'>): void {
  switch (family) {
    case 'meadow-cottage':
      shadow(p); gableHouse(p, c, 55, -3); chimney(p, c, 39, -39, 47); dormer(p, c, -29, -81, 26);
      porch(p, c, 76, 19, 18); flowerBox(p, c, -42, 4); flowerBox(p, c, 23, 4);
      lantern(p, c, -50, -24); vine(p, c, -51, -34, 35); p.round(c.timber, 51, 9, 13, 15, 3);
      break;
    case 'glasshouse':
      shadow(p, 160); mainFacade(p, c, 43, -39, 27, 13); roofGable(p, c, 53, -91, -36, -2, 9);
      chimney(p, c, -35, -35, 32); doorArch(p, c, -10, -12, 19, 30);
      // Side conservatory: a curved, glass-heavy wing with visible interior plant benches.
      p.polygon(c.outline, [[34, -33], [55, -62], [91, -56], [105, -27], [97, 29], [35, 29]], c.outline);
      p.polygon(c.glass, [[39, -32], [58, -56], [88, -51], [100, -26], [93, 24], [39, 24]], c.glassLight, 0.9);
      p.polygon(c.glassLight, [[43, -32], [60, -52], [69, -49], [54, 22], [42, 22]], c.glassLight, 0.33);
      for (let rib = 0; rib < 5; rib += 1) {
        const x = 44 + rib * 11; p.line(c.metal, 2, x, -34, 63 + rib * 8, -47); p.line(c.timber, 1.5, x + 2, -28, x + 2, 23);
      }
      p.line(c.metal, 2, 37, -32, 101, -26); p.line(c.metal, 2, 37, 24, 96, 24);
      // Raised ridge ventilator makes the conservatory read as a working glasshouse.
      p.round(c.outline, 62, -65, 23, 10, 3); p.round(c.glass, 65, -63, 17, 5, 2);
      p.line(c.metal, 1.4, 64, -67, 83, -67); p.oval(c.metal, 62, -60, 3, 3); p.oval(c.metal, 85, -60, 3, 3);
      plant(p, c, 52, 8); plant(p, c, 78, 9); p.round(c.timber, 56, 24, 24, 7, 2);
      break;
    case 'meadow-rowhouse':
      shadow(p, 155); foundation(p, c, 55, 32, 3);
      mainFacade(p, c, 51, -31, 31, 16);
      p.polygon(c.plasterLight, [[-56, -31], [42, -31], [52, -79], [-50, -79]], c.outline);
      p.polygon(c.plasterShade, [[42, -31], [56, -24], [66, -70], [52, -79]], c.outline);
      p.line(c.timber, 4, -46, -75, -40, -28); p.line(c.timber, 4, -1, -75, 4, -28); p.line(c.timber, 4, 42, -75, 48, -28);
      roofHip(p, c, 61, -111, -79, 12); dormerSet(p, c, [[-27, -97, 23], [26, -96, 23]]);
      for (const x of [-34, -5, 24]) windowArch(p, c, x, -70, 18, 22);
      // Real projecting balcony with individual balusters.
      p.polygon(c.timber, [[-51, -32], [54, -32], [65, -23], [-40, -23]], c.outline);
      p.line(c.timberLight, 2, -48, -43, 56, -43);
      for (let x = -41; x <= 48; x += 13) p.line(c.timber, 2, x, -44, x + 2, -24);
      windowArch(p, c, -39, -15, 21, 27); doorArch(p, c, 15, -14, 20, 30);
      break;
    case 'riverside-cottage':
      shadow(p); mainFacade(p, c, 53, -39, 25, 15); roofGable(p, c, 68, -101, -36, 7, 9);
      chimney(p, c, -46, -35, 39); roundWindow(p, c, 0, -66, 18);
      windowArch(p, c, -37, -17, 20, 24); doorArch(p, c, 13, -13, 20, 31);
      porch(p, c, 70, 18, 18); dock(p, c, 34, 24, 61); lantern(p, c, -43, -20);
      vine(p, c, 50, -30, 28, 1);
      break;
    case 'market-hall':
      shadow(p, 170); mainFacade(p, c, 69, -45, 28, 14);
      roofGable(p, c, 47, -95, -42, -35, 8); roofGable(p, c, 47, -92, -42, 35, 8);
      windowArch(p, c, -55, -20, 21, 32); windowArch(p, c, -17, -20, 24, 32); windowArch(p, c, 30, -20, 21, 32);
      awning(p, c, -64, -7, 128, 8); wordSign(p, c, 0, -56, NEXUS_BUILDING_SIGN_LABELS['city-building-market-workshop-05']);
      marketGoods(p, -43, 15); marketGoods(p, 4, 15); marketGoods(p, 52, 15);
      p.line(c.timber, 3, -64, -42, -64, 22); p.line(c.timber, 3, 64, -42, 64, 22);
      lantern(p, c, -58, -30); lantern(p, c, 57, -30); porch(p, c, 132, 25, 10, false);
      break;
    case 'clockwork-workshop':
      shadow(p, 158); mainFacade(p, c, 64, -47, 29, 20);
      // Repeated sawtooth monitors form an unmistakable industrial roofline.
      for (let i = 0; i < 3; i += 1) {
        const x = -51 + i * 43;
        p.polygon(c.outline, [[x - 17, -47], [x - 17, -74], [x + 8, -91], [x + 18, -85], [x + 18, -47]], c.outline);
        p.polygon(c.roof, [[x - 13, -50], [x - 13, -72], [x + 8, -86], [x + 14, -81], [x + 14, -50]], c.roofDark);
        p.round(c.glass, x - 7, -69, 15, 15, 2); p.line(c.metal, 1.6, x, -68, x, -55);
      }
      chimney(p, c, 43, -40, 62, true);
      p.round(c.outline, -29, -12, 58, 42, 4); p.round(c.timber, -25, -9, 50, 36, 3);
      p.line(c.timberLight, 1.5, 0, -6, 0, 25); p.line(c.timber, 2, -20, -5, -20, 25); p.line(c.timber, 2, 20, -5, 20, 25);
      p.round(c.metal, -3, 7, 6, 8, 2); windowArch(p, c, -54, -28, 17, 23);
      wordSign(p, c, 0, -53, NEXUS_BUILDING_SIGN_LABELS['city-building-market-workshop-06']); p.round(c.stone, 40, 15, 25, 8, 2); p.round(c.metal, 45, 11, 15, 6, 2);
      p.line(c.timber, 2, 43, 13, 43, -3); p.oval(c.warm, 0, 5, 19, 13, 0.15);
      break;
    case 'village-bakery':
      shadow(p, 148); mainFacade(p, c, 57, -41, 27, 14);
      p.oval(c.outline, 0, -62, 153, 92); p.oval(c.roof, -1, -65, 145, 82); p.oval(c.roofLight, -15, -83, 70, 36, 0.46);
      p.rect(c.plasterLight, -61, -41, 113, 14); p.line(c.outline, 4, -65, -36, 65, -36);
      for (let x = -62; x < 64; x += 11) p.line(c.roofDark, 1, x, -48, x + 4, -40, 0.74);
      chimney(p, c, 42, -42, 55, true); awning(p, c, -47, -6, 95, 6);
      windowArch(p, c, -49, -29, 25, 30); windowArch(p, c, 21, -29, 25, 30);
      doorArch(p, c, -9, -10, 18, 30); wordSign(p, c, 0, -47, NEXUS_BUILDING_SIGN_LABELS['city-building-market-workshop-07']); marketGoods(p, -43, 15); lantern(p, c, -55, -23);
      break;
    case 'guildhall':
      shadow(p, 180); mainFacade(p, c, 66, -51, 28, 18); timberGable(p, c, 67, -50, -109); roofGable(p, c, 79, -120, -45, 0, 11);
      p.polygon(c.outline, [[37, -40], [45, -105], [73, -123], [91, -107], [91, -18], [54, -18]], c.outline);
      p.polygon(c.plasterShade, [[43, -42], [51, -103], [73, -117], [84, -104], [84, -20], [55, -20]], c.plasterShade);
      roofHip(p, c, 22, -130, -108, 8); roundWindow(p, c, 69, -87, 23);
      // Louvered belfry with a hanging bronze bell below the upper clock room.
      p.round(c.outline, 62, -112, 21, 22, 4); p.round(c.glass, 66, -109, 13, 15, 3);
      p.line(c.timber, 1.3, 68, -104, 77, -104); p.line(c.timber, 1.3, 68, -100, 77, -100);
      p.oval(c.metal, 72, -96, 7, 9); p.line(c.metal, 1.2, 72, -92, 72, -89);
      windowArch(p, c, -43, -22, 22, 29); windowArch(p, c, 18, -22, 22, 29);
      doorArch(p, c, -10, -13, 22, 34); porch(p, c, 105, 22, 18); sign(p, c, -1, -61, 'gear');
      for (const x of [-37, 37]) { p.round(c.timber, x - 3, -25, 7, 49, 2); p.line(c.timberLight, 1, x - 1, -22, x - 1, 20); }
      lantern(p, c, 53, -16);
      break;
    case 'astral-dome':
      shadow(p, 184); foundation(p, c, 62, 30, 3);
      p.polygon(c.plasterShade, [[48, -44], [70, -54], [70, 24], [59, 33], [48, 27]], c.outline);
      p.polygon(c.plaster, [[-60, -44], [-46, -58], [47, -44], [47, 27], [-60, 27]], c.outline);
      for (let x = -48; x <= 42; x += 30) p.polygon(c.stone, [[x - 7, 24], [x + 4, 18], [x + 7, -16], [x + 15, -18], [x + 12, 27]], c.outline);
      p.oval(c.outline, 0, -58, 146, 105); p.oval(c.roofDark, -1, -64, 136, 93); p.oval(c.roof, -8, -68, 114, 80); p.oval(c.roofLight, -20, -84, 58, 30, 0.48);
      p.oval(c.metal, 0, -38, 146, 14); p.oval(c.accent, 0, -41, 132, 7, 0.52);
      p.line(c.metal, 2, -68, -67, 68, -67);
      for (let x = -56; x <= 56; x += 28) p.line(c.metal, 1.5, x, -48, x * 0.7, -12, 0.76);
      p.round(c.outline, -17, -42, 34, 29, 5); p.round(c.glass, -14, -39, 28, 23, 3); p.line(c.glassLight, 1.5, -11, -35, 0, -35);
      windowArch(p, c, -45, -2, 20, 26); windowArch(p, c, 25, -2, 20, 26); doorArch(p, c, -11, 0, 22, 30);
      p.line(c.metal, 7, 12, -102, 61, -128); p.round(c.metal, 50, -134, 20, 12, 4); p.oval(c.glassLight, 60, -128, 6, 6);
      p.oval(c.accent, -1, -111, 7, 7);
      break;
    case 'meridian-clocktower':
      shadow(p, 160); foundation(p, c, 47, 31, 3);
      p.polygon(c.plasterShade, [[35, -89], [53, -99], [53, 25], [41, 32], [35, 25]], c.outline);
      p.polygon(c.plaster, [[-43, -88], [35, -88], [35, 25], [-43, 25]], c.outline);
      p.line(c.timber, 4, -37, -85, -37, 24); p.line(c.timber, 4, 29, -85, 29, 24);
      p.line(c.metal, 3, -43, -26, 34, -26); p.line(c.metal, 2, -42, -71, 33, -71);
      windowArch(p, c, -18, -8, 25, 32); windowArch(p, c, -18, -54, 25, 32);
      p.oval(c.outline, -2, -83, 37, 37); p.oval(c.metal, -2, -83, 31, 31); p.oval(c.glass, -2, -83, 26, 26);
      p.line(c.timber, 2, -2, -83, -2, -95); p.line(c.timber, 2, -2, -83, 9, -77);
      for (let i = 0; i < 12; i += 1) { const a = Math.PI * i / 6; p.oval(c.metal, -2 + Math.cos(a) * 10, -83 + Math.sin(a) * 10, 2, 2); }
      p.oval(c.outline, 0, -108, 78, 40); p.oval(c.roof, 0, -111, 70, 36); p.oval(c.roofLight, -14, -122, 25, 12, 0.64);
      p.round(c.metal, -5, -132, 10, 15, 4); p.oval(c.accent, 0, -137, 8, 8); p.line(c.metal, 2, 4, -131, 28, -143);
      lantern(p, c, 46, -18);
      break;
    case 'moon-archive':
      shadow(p, 170); mainFacade(p, c, 62, -48, 29, 17); roofHip(p, c, 72, -105, -46, 22);
      p.polygon(c.outline, [[-26, -81], [-20, -111], [20, -111], [28, -81]], c.outline); p.polygon(c.roof, [[-22, -84], [-16, -107], [16, -107], [23, -84]], c.roofDark); roundWindow(p, c, 1, -96, 18);
      windowArch(p, c, -43, -19, 20, 27); windowArch(p, c, 24, -19, 20, 27); doorArch(p, c, -11, -13, 22, 31);
      p.oval(c.outline, 0, -45, 41, 41); p.oval(c.metal, 0, -45, 34, 34); p.oval(c.glass, 0, -45, 27, 27); p.oval(c.glassLight, 6, -50, 9, 9, 0.55); p.oval(c.roofDark, 7, -42, 11, 11, 0.9);
      for (let i = 0; i < 7; i += 1) { const x = -49 + i * 16; p.oval(c.metal, x, -39, 3, 3); }
      // Constellation frieze is separate from the circular moon window.
      const starRoute: ReadonlyArray<readonly [number, number]> = [[-47, -32], [-31, -29], [-16, -34], [0, -30], [17, -34], [34, -29], [49, -32]];
      for (let i = 0; i < starRoute.length; i += 1) {
        const [sx, sy] = starRoute[i]!;
        p.oval(c.metal, sx, sy, 3, 3);
        if (i > 0) p.line(c.metal, 0.9, starRoute[i - 1]![0], starRoute[i - 1]![1], sx, sy, 0.48);
      }
      for (const x of [-53, 48]) { p.polygon(c.stone, [[x - 6, 28], [x - 3, -3], [x + 4, -9], [x + 10, 28]], c.outline); p.line(c.stoneLight, 1.2, x, 23, x + 4, 0); }
      lantern(p, c, -52, -18);
      break;
    case 'creator-gallery':
      shadow(p, 176); foundation(p, c, 68, 29, 2);
      p.polygon(c.plasterShade, [[48, -49], [65, -58], [65, 23], [54, 31], [48, 24]], c.outline);
      p.polygon(c.plaster, [[-67, -50], [49, -50], [49, 24], [-67, 24]], c.outline); roofHip(p, c, 75, -91, -48, 18);
      for (const x of [-34, 34]) { p.polygon(c.outline, [[x - 16, -71], [x - 12, -94], [x + 10, -94], [x + 16, -71]], c.outline); p.round(c.glass, x - 9, -87, 19, 16, 2); }
      p.round(c.outline, -54, -36, 109, 53, 4); p.round(c.glass, -51, -33, 103, 47, 3);
      for (let x = -40; x <= 40; x += 15) p.line(c.timberLight, 1.5, x, -30, x, 12, 0.92);
      for (let y = -20; y <= 5; y += 13) p.line(c.timberLight, 1.2, -50, y, 50, y, 0.9);
      doorArch(p, c, -11, -5, 22, 31); sign(p, c, 0, -56, 'gallery');
      for (let i = 0; i < 3; i += 1) { const x = -50 + i * 48; p.line(c.metal, 1.8, x, -44, x, -22); p.polygon(i % 2 ? c.accent : c.roof, [[x, -22], [x + 13, -18], [x + 7, -6], [x, -11]], c.outline); }
      lantern(p, c, 58, -28);
      break;
    case 'willowbank-inn':
      shadow(p, 184); mainFacade(p, c, 69, -53, 28, 20); roofHip(p, c, 82, -105, -50, 24);
      dormerSet(p, c, [[-38, -82, 27], [4, -91, 30], [44, -80, 25]]);
      chimney(p, c, -63, -45, 48); windowArch(p, c, -54, -22, 24, 31); windowArch(p, c, 30, -22, 24, 31); doorArch(p, c, -10, -17, 23, 34);
      porch(p, c, 130, 18, 25); sign(p, c, 0, -60, 'wave'); lantern(p, c, -61, -33); lantern(p, c, 62, -33);
      break;
    case 'willow-cottage':
      shadow(p); mainFacade(p, c, 54, -40, 25, 14);
      p.polygon(c.outline, [[-76, -29], [-69, -73], [-48, -101], [-14, -111], [24, -105], [61, -79], [76, -29], [65, -20], [-65, -20]], c.outline);
      p.polygon(c.roof, [[-70, -31], [-62, -70], [-45, -94], [-13, -104], [24, -99], [57, -74], [69, -31], [0, -42]], c.roofDark);
      for (let row = 0; row < 8; row += 1) { const y = -91 + row * 8; const half = 28 + Math.sin(row / 8 * Math.PI) * 42; for (let x = -half; x < half; x += 11) p.round(row % 2 ? c.roofLight : c.roof, x, y, 9, 5, 2); }
      roundWindow(p, c, -2, -72, 19); windowArch(p, c, -35, -13, 19, 25); doorArch(p, c, 15, -12, 19, 30); porch(p, c, 65, 17, 17); flowerBox(p, c, -36, 7); vine(p, c, -50, -23, 45, 1); vine(p, c, 51, -26, 40, 2);
      break;
    case 'harbour-boathouse':
      shadow(p, 182); foundation(p, c, 65, 30, 3); mainFacade(p, c, 63, -46, 27, 17); roofGable(p, c, 76, -102, -42, -2, 10);
      p.oval(c.outline, -1, 3, 67, 70); p.rect(c.plasterShade, -35, 3, 70, 36); p.oval(c.water, -1, 6, 52, 53, 0.2); p.round(c.timber, -29, 0, 57, 38, 8); p.rect(c.water, -25, 22, 50, 14, 0.75);
      windowArch(p, c, -45, -23, 18, 24); windowArch(p, c, 27, -23, 18, 24); dormer(p, c, 0, -78, 27); lantern(p, c, -51, -29); lantern(p, c, 52, -29); dock(p, c, -43, 34, 88);
      break;
    case 'canal-corner-house':
      shadow(p, 161); foundation(p, c, 57, 32, 3); mainFacade(p, c, 55, -34, 29, 17);
      roofGable(p, c, 47, -113, -77, -26, 9); roofGable(p, c, 43, -96, -72, 34, 8);
      p.polygon(c.timber, [[-59, -29], [55, -29], [65, -20], [-49, -20]], c.outline); windowArch(p, c, -40, -67, 18, 22); windowArch(p, c, -8, -67, 18, 22); windowArch(p, c, 23, -67, 18, 22);
      p.line(c.timberLight, 2, -49, -43, 55, -43); for (let x = -42; x < 50; x += 13) p.line(c.timber, 1.8, x, -43, x + 3, -23);
      awning(p, c, -49, -2, 98, 8); windowArch(p, c, -40, -19, 22, 29); doorArch(p, c, 17, -12, 20, 30);
      // Projecting side bay gives the corner building a second street-facing facade.
      p.polygon(c.outline, [[39, -19], [58, -25], [69, -16], [69, 12], [39, 18]], c.outline);
      p.polygon(c.plasterLight, [[42, -16], [56, -21], [65, -14], [65, 10], [42, 14]], c.plasterLight, 0.96);
      p.line(c.timber, 2.4, 42, -16, 42, 14); p.line(c.timber, 2.4, 65, -14, 65, 10);
      windowArch(p, c, 43, -17, 17, 24); lantern(p, c, 51, -21);
      break;
    case 'pinecrest-aframe':
      shadow(p, 158); foundation(p, c, 53, 31, 3);
      p.polygon(c.outline, [[-54, 22], [-48, -40], [0, -123], [49, -40], [54, 22]], c.outline);
      p.polygon(c.timber, [[-47, 18], [-42, -38], [0, -114], [42, -38], [47, 18]], c.timberLight);
      p.polygon(c.roof, [[-56, -33], [-6, -119], [2, -119], [-2, 28]], c.roofDark); p.polygon(c.roofDark, [[2, -119], [57, -33], [50, 25], [-2, 28]], c.outline);
      for (let row = 0; row < 13; row += 1) { const y = -110 + row * 10; const half = 6 + row * 4; for (let x = -half; x < -5; x += 10) p.round(row % 2 ? c.roofLight : c.roof, x, y, 8, 6, 1.5); for (let x = 5; x < half; x += 10) p.round(row % 2 ? c.roofDark : c.roof, x, y, 8, 6, 1.5); }
      chimney(p, c, 38, -40, 57); doorArch(p, c, -11, -8, 22, 34); roundWindow(p, c, 0, -53, 17); porch(p, c, 56, 20, 17); lantern(p, c, -40, -18);
      break;
    case 'herbalist-cabin':
      shadow(p, 154); gableHouse(p, c, 56, -2); chimney(p, c, -45, -38, 42); roundWindow(p, c, 0, -67, 15);
      p.polygon(c.outline, [[49, -24], [87, -45], [100, -35], [100, 27], [50, 27]], c.outline);
      p.polygon(c.timber, [[53, -20], [85, -39], [95, -31], [95, 23], [53, 23]], c.timber);
      p.polygon(c.roofDark, [[45, -25], [82, -52], [105, -37], [101, -30], [84, -42], [52, -16]], c.outline);
      p.line(c.timber, 2, 55, -13, 94, -13);
      for (let i = 0; i < 5; i += 1) { const x = 58 + i * 7; p.line(c.moss, 1.3, x, -13, x + 1, 5); p.oval(c.moss, x - 3, -4, 6, 11); p.oval(c.accent, x + 2, 0, 4, 5, 0.88); }
      vine(p, c, -50, -28, 35); lantern(p, c, 44, -18);
      break;
    case 'sunroom-garden-house':
      shadow(p, 167); mainFacade(p, c, 48, -41, 27, 14); roofGable(p, c, 59, -96, -38, -10, 9); chimney(p, c, -41, -38, 36);
      windowArch(p, c, -34, -20, 18, 25); doorArch(p, c, 10, -12, 19, 31);
      p.polygon(c.outline, [[34, -29], [41, -58], [61, -78], [91, -76], [108, -50], [105, 29], [34, 29]], c.outline);
      p.polygon(c.glass, [[39, -28], [46, -54], [64, -71], [88, -69], [101, -48], [99, 23], [39, 23]], c.glassLight, 0.92);
      p.polygon(c.glassLight, [[45, -34], [51, -54], [66, -66], [73, -64], [54, 18], [44, 18]], c.glassLight, 0.4);
      for (let rib = 0; rib < 5; rib += 1) { const x = 45 + rib * 12; p.line(c.metal, 2.1, x, -31, 65 + rib * 7, -67); p.line(c.timber, 1.5, x + 2, -27, x + 1, 22); }
      p.line(c.metal, 2, 42, -29, 103, -26); plant(p, c, 54, 9); plant(p, c, 81, 8);
      // Raised masonry planting bed sits in front of the conservatory glazing.
      p.round(c.stoneDark, 45, 18, 47, 13, 3); p.round(c.stoneLight, 47, 16, 43, 8, 2);
      p.line(c.stone, 1, 50, 20, 86, 20, 0.75);
      plant(p, c, 58, 11); plant(p, c, 79, 11); p.round(c.timber, 52, 25, 24, 7, 2);
      flowerBox(p, c, -33, 4); vine(p, c, -45, -29, 37);
      break;
    case 'whisperwood-cottage':
      shadow(p, 148); mainFacade(p, c, 53, -34, 27, 15); roofHip(p, c, 75, -83, -31, 23);
      p.oval(c.moss, -35, -62, 49, 13, 0.28); p.oval(c.moss, 25, -49, 61, 12, 0.3);
      roundWindow(p, c, -1, -61, 20);
      // Deep circular entry door and thick timber ring make the woodland cottage distinctive.
      p.oval(c.outline, -12, 3, 36, 39); p.oval(c.timberLight, -12, 3, 31, 34);
      p.oval(c.timberDark, -12, 3, 25, 28); p.oval(c.timber, -12, 3, 20, 23);
      p.line(c.timberLight, 1.2, -12, -7, -12, 12, 0.82);
      p.line(c.timberLight, 1, -20, 3, -4, 3, 0.7);
      p.oval(c.metal, -3, 6, 3.5, 3.5); p.line(c.metal, 1, -15, 11, -7, 11);
      porch(p, c, 62, 17, 17);
      vine(p, c, -49, -22, 43); vine(p, c, 50, -20, 37, 2); lantern(p, c, 48, -17);
      break;
  }
  if (atmosphere?.season === 'winter') {
    const snow = 0xe8eff0;
    p.line(snow, 3.8, -55, -41, -34, -48, 0.92);
    p.line(snow, 2.8, -16, -72, 11, -73, 0.82);
    p.oval(snow, 45, 18, 27, 5, 0.66);
    p.oval(snow, -48, 18, 22, 4, 0.6);
  }
}

/**
 * Stable per-frontage ornament selection. Secondary houses intentionally reuse
 * the twenty authored architectural families for collision/interior parity, but
 * their street-facing trim must not look like repeated cloned buildings.
 */
export interface NexusBuildingFrontageVariant {
  readonly style: number;
  readonly accent: number;
  readonly mirrored: boolean;
  readonly districtAccent: number | undefined;
}
export function getNexusBuildingFrontageVariant(identity:string):NexusBuildingFrontageVariant {
  let hash=2166136261;
  for(let index=0;index<identity.length;index++){
    hash^=identity.charCodeAt(index);
    hash=Math.imul(hash,16777619);
  }
  const value=hash>>>0;
  return Object.freeze({style:value%8,accent:(value>>>8)%5,mirrored:(value&0x10000)!==0,districtAccent:getNexusCityDistrictAccent(identity)});
}
function drawNexusBuildingFrontageVariant(p:Painter,c:Palette,identity:string):void {
  const variant=getNexusBuildingFrontageVariant(identity);
  const accent=[c.accent,c.metal,c.warm,c.glass,c.moss][variant.accent]!;
  const districtAccent=variant.districtAccent;
  const side=variant.mirrored?1:-1;
  // All ornaments stay on the lower facade band, use the same snapped painter,
  // and leave the canonical entrance/roof silhouette untouched.
  if(districtAccent!==undefined)p.round(districtAccent,side*48,-43,9,5,1);
  switch(variant.style){
    case 0:
      p.round(c.timberDark,side*48-8,-17,18,28,2);
      p.round(accent,side*48-6,-14,14,18,2);
      p.line(c.timberLight,2,side*48-2,-11,side*48-2,-1);
      p.round(c.moss,side*53,12,22,9,2);
      p.round(c.moss,side*53-3,8,8,7,3);
      p.round(c.moss,side*53+4,7,9,8,3);
      break;
    case 1:
      p.round(c.timberDark,side*37,-39,28,13,2);
      p.round(c.timber,side*37,-37,24,9,2);
      p.round(accent,side*37,-35,14,5,1);
      p.line(c.metal,2,side*37,-26,side*37,-20);
      p.round(c.warm,side*37,-19,6,6,3);
      break;
    case 2:
      for(const offset of [-1,1]){
        const x=side*offset*34;
        p.round(c.timberDark,x,-24,9,25,1);
        p.rect(accent,x,-22,5,19);
        p.line(c.timberLight,2,x+2,-20,x+2,-5);
      }
      p.round(c.stone,side*45,13,27,7,2);
      break;
    case 3:
      p.polygon(c.timber,[[side*10,-18],[side*48,-18],[side*54,-9],[side*15,-9]],c.timberDark);
      for(let stripe=0;stripe<4;stripe++){
        const x=side*(17+stripe*9);
        p.line(accent,3,x,-17,x+2,-10);
      }
      p.line(c.timberDark,2,side*13,-8,side*51,-8);
      break;
    case 4:
      p.round(c.timberDark,side*25,8,35,10,2);
      p.round(c.moss,side*25,5,31,8,2);
      for(let flower=0;flower<4;flower++){
        p.round(flower%2?c.warm:accent,side*(13+flower*8),2,5,5,2);
        p.rect(c.moss,side*(15+flower*8),7,2,5);
      }
      break;
    case 5:
      p.round(c.timberDark,side*53,-28,12,18,2);
      p.round(c.metal,side*53,-26,8,13,2);
      p.round(c.warm,side*53,-24,4,8,1);
      p.line(c.timberDark,2,side*53,-29,side*53,-34);
      p.round(c.stone,side*42,14,26,8,2);
      break;
    case 6:
      p.round(c.stoneDark,side*48,8,30,12,2);
      p.round(c.stoneLight,side*48,5,26,8,2);
      p.round(accent,side*48,3,10,5,1);
      p.line(c.timberDark,2,side*35,10,side*61,10);
      break;
    default:
      p.round(c.timberDark,side*32,-31,18,25,2);
      p.round(c.glass,side*32,-28,12,17,1);
      p.line(accent,2,side*32,-26,side*32,-12);
      p.round(c.warm,side*49,13,10,8,2);
      p.round(c.moss,side*53,8,18,7,3);
      break;
  }
}

export function drawNexusBuilding(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  identity: string,
  atmosphere?: Pick<WorldAtmosphere, 'dayPart' | 'weather' | 'season'>,
  frontageVariantId?: string
): void {
  const blueprint = getNexusBuildingBlueprint(identity);
  if (!blueprint) return;
  const paletteByFamily: Readonly<Record<string, keyof typeof PALETTES>> = {
    'meadow-cottage': 'cottage',
    glasshouse: 'glass',
    'meadow-rowhouse': 'townhouse',
    'riverside-cottage': 'river',
    'market-hall': 'market',
    'clockwork-workshop': 'forge',
    'village-bakery': 'bakery',
    guildhall: 'guild',
    'astral-dome': 'astral',
    'meridian-clocktower': 'astral',
    'moon-archive': 'astral',
    'creator-gallery': 'gallery',
    'willowbank-inn': 'river',
    'willow-cottage': 'cottage',
    'harbour-boathouse': 'river',
    'canal-corner-house': 'townhouse',
    'pinecrest-aframe': 'pine',
    'herbalist-cabin': 'herbal',
    'sunroom-garden-house': 'glass',
    'whisperwood-cottage': 'herbal'
  };
  const basePalette = PALETTES[paletteByFamily[blueprint.family] ?? 'cottage']!;
  const districtProfile = getNexusDistrictArtProfile(blueprint.district);
  const districtRamp = ASTRIX_MATERIAL_RAMPS[districtProfile.paletteRole];
  const palette: Palette = { ...basePalette, accent: districtRamp[districtRamp.length - 1] ?? basePalette.accent };
  const painter = createPainter(graphics, Math.round(centerX), Math.round(centerY), blueprint.footprint);
  drawFamily(painter, palette, blueprint.family, atmosphere);
  if(frontageVariantId)drawNexusBuildingFrontageVariant(painter,palette,frontageVariantId);
}

export function getNexusBuildingFootprint(identity: string): readonly [number, number] | undefined {
  const templateId = getNexusEstateHouseTemplateId(identity)
    ?? getNexusSecondaryBuilding(identity)?.templateId
    ?? identity;
  return getNexusBuildingBlueprint(templateId)?.footprint;
}
