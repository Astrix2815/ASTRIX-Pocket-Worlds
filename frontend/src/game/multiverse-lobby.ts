import { createWorld, type DecorationType, type PlacedDecoration, type WorldDocument } from '../core/world';
import type { CityFixtureType } from './world-art';
import { getNexusCityResidentPositions } from './nexus-city-life';

export interface LobbyGateway {
  id: string;
  title: string;
  subtitle: string;
  zone: 'game' | 'social' | 'creative';
  destinationReady: boolean;
  x: number;
  y: number;
}

export interface LobbyCityFixture {
  id: string;
  type: CityFixtureType;
  x: number;
  y: number;
}

export const NEXUS_CITY_SIZE = Object.freeze({ width: 120, height: 120, tileSize: 32 });
export const NEXUS_CITY_SPAWN = Object.freeze({ x: 65, y: 65 });

export interface NexusCityPreviewDistrict {
  id:'central-atrium'|'market-street'|'meadow-homes'|'riverside'|'whispering-woods'|'observatory-hill';
  x:number;
  y:number;
  via?:Readonly<{x:number;y:number}>;
}

export const NEXUS_CITY_PREVIEW_DISTRICTS:readonly NexusCityPreviewDistrict[]=Object.freeze([
  {id:'central-atrium',x:61,y:50},
  {id:'market-street',x:65,y:20},
  {id:'meadow-homes',x:20,y:20},
  {id:'riverside',x:20,y:100,via:{x:18,y:100}},
  {id:'whispering-woods',x:100,y:100},
  {id:'observatory-hill',x:100,y:20}
]);

export const MULTIVERSE_GATEWAYS: readonly LobbyGateway[] = [
  { id: 'genshin', title: 'Genshin Impact', subtitle: 'A world of wind, stars and wandering', zone: 'game', destinationReady: false, x: 52, y: 48 },
  { id: 'hsr', title: 'Honkai: Star Rail', subtitle: 'A railway between distant worlds', zone: 'game', destinationReady: false, x: 60, y: 48 },
  { id: 'zzz', title: 'Zenless Zone Zero', subtitle: 'A city full of neon and hidden paths', zone: 'game', destinationReady: false, x: 68, y: 48 },
  { id: 'wuwa', title: 'Wuthering Waves', subtitle: 'A quiet horizon after the echoes', zone: 'game', destinationReady: false, x: 52, y: 60 },
  { id: 'endfield', title: 'Arknights: Endfield', subtitle: 'A frontier waiting to be explored', zone: 'game', destinationReady: false, x: 68, y: 60 },
  { id: 'storybook', title: 'Multiverse Storybook', subtitle: 'Stories shared across the worlds', zone: 'social', destinationReady: true, x: 52, y: 72 },
  { id: 'community', title: 'Community Commons', subtitle: 'Meet, wave and spend time together', zone: 'social', destinationReady: false, x: 60, y: 72 },
  { id: 'voice', title: 'Voice Plaza', subtitle: 'A place for real-time conversations', zone: 'social', destinationReady: false, x: 68, y: 72 },
  { id: 'creator', title: 'Creator Gallery', subtitle: 'Showcase worlds and character art', zone: 'creative', destinationReady: false, x: 60, y: 54 }
] as const;

export const NEXUS_CITY_FIXTURES: readonly LobbyCityFixture[] = [
  { id: 'city-fountain', type: 'fountain', x: 60, y: 60 },
  { id: 'atrium-bench-west', type: 'bench', x: 44, y: 60 },
  { id: 'atrium-bench-east', type: 'bench', x: 76, y: 60 },
  { id: 'atrium-bench-north', type: 'bench', x: 60, y: 42 },
  { id: 'atrium-bench-south', type: 'bench', x: 60, y: 78 },
  { id: 'atrium-lamp-nw', type: 'lamp', x: 46, y: 46 },
  { id: 'atrium-lamp-ne', type: 'lamp', x: 74, y: 46 },
  { id: 'atrium-lamp-sw', type: 'lamp', x: 46, y: 74 },
  { id: 'atrium-lamp-se', type: 'lamp', x: 74, y: 74 },
  { id: 'market-stall-a', type: 'market-stall', x: 48, y: 8 },
  { id: 'market-stall-b', type: 'market-stall', x: 72, y: 8 },
  { id: 'market-stall-c', type: 'market-stall', x: 48, y: 34 },
  { id: 'market-stall-d', type: 'market-stall', x: 72, y: 34 },
  { id: 'meadow-planter-a', type: 'planter', x: 8, y: 34 },
  { id: 'meadow-planter-b', type: 'planter', x: 32, y: 34 },
  { id: 'river-bridge-west', type: 'bridge', x: 40, y: 92 },
  { id: 'river-bridge-east', type: 'bridge', x: 80, y: 92 },
  { id: 'river-lamp-a', type: 'lamp', x: 8, y: 112 },
  { id: 'river-lamp-b', type: 'lamp', x: 32, y: 112 },
  { id: 'observatory-sign', type: 'sign', x: 100, y: 8 },
  { id: 'observatory-lamp-a', type: 'lamp', x: 88, y: 32 },
  { id: 'observatory-lamp-b', type: 'lamp', x: 112, y: 32 },
  { id: 'woods-sign', type: 'sign', x: 100, y: 112 },
  { id: 'woods-planter-a', type: 'planter', x: 88, y: 86 },
  { id: 'woods-planter-b', type: 'planter', x: 112, y: 86 },
  { id: 'meadow-district-sign', type: 'sign', x: 20, y: 40 },
  { id: 'market-district-sign', type: 'sign', x: 60, y: 40 },
  { id: 'riverside-district-sign', type: 'sign', x: 20, y: 80 },
  { id: 'central-district-sign', type: 'sign', x: 60, y: 82 },
  // New scenic dressing gives each district its own garden, foliage and landmark rhythm.
  { id: 'meadow-flower-border-a', type: 'flower-bed', x: 10, y: 40 },
  { id: 'meadow-shrub-corner', type: 'shrub', x: 36, y: 42 },
  { id: 'market-entry-banner-west', type: 'banner', x: 40, y: 36 },
  { id: 'market-entry-banner-east', type: 'banner', x: 80, y: 36 },
  { id: 'market-courtyard-flowers', type: 'flower-bed', x: 58, y: 38 },
  { id: 'observatory-forecourt-rock', type: 'rock', x: 84, y: 44 },
  { id: 'observatory-garden-shrub', type: 'shrub', x: 114, y: 42 },
  { id: 'riverside-reeds-west', type: 'reeds', x: 4, y: 100 },
  { id: 'riverside-reeds-east', type: 'reeds', x: 18, y: 114 },
  { id: 'riverside-flower-terrace', type: 'flower-bed', x: 34, y: 82 },
  { id: 'woods-edge-shrub-west', type: 'shrub', x: 84, y: 84 },
  { id: 'woods-edge-shrub-east', type: 'shrub', x: 114, y: 82 },
  { id: 'woods-clearing-rock', type: 'rock', x: 106, y: 114 },
  { id: 'woods-moonflower-bed', type: 'flower-bed', x: 98, y: 82 },
  // Small rest and lighting landmarks make the inter-district greenways feel lived in.
  { id: 'meadow-garden-bench', type: 'bench', x: 36, y: 72 },
  { id: 'meadow-east-lamp', type: 'lamp', x: 38, y: 44 },
  { id: 'market-west-lamp', type: 'lamp', x: 40, y: 40 },
  { id: 'market-east-lamp', type: 'lamp', x: 80, y: 40 },
  { id: 'observatory-overlook-bench', type: 'bench', x: 114, y: 48 },
  { id: 'riverside-garden-lamp', type: 'lamp', x: 36, y: 80 },
  { id: 'riverside-walkway-bench', type: 'bench', x: 40, y: 82 },
  { id: 'woods-entry-lamp', type: 'lamp', x: 84, y: 80 },
  { id: 'woods-clearing-bench', type: 'bench', x: 80, y: 82 },
  // A landscaped ring makes the atrium read as a town square, not an empty paved disk.
  { id: 'atrium-west-flower-border', type: 'flower-bed', x: 38, y: 60 },
  { id: 'atrium-east-flower-border', type: 'flower-bed', x: 92, y: 60 },
  { id: 'atrium-west-garden-shrub', type: 'shrub', x: 40, y: 72 },
  { id: 'atrium-east-garden-shrub', type: 'shrub', x: 90, y: 72 },
  { id: 'atrium-north-planter', type: 'planter', x: 54, y: 38 },
  { id: 'atrium-south-planter', type: 'planter', x: 66, y: 90 },
  { id: 'atrium-west-lantern', type: 'lamp', x: 36, y: 64 },
  { id: 'atrium-east-lantern', type: 'lamp', x: 94, y: 64 },
  // ASTRIX Observatory: a central armillary sphere with four flanking crystal pylons.
  { id: 'observatory-orrery', type: 'astral-orrery', x: 100, y: 20 },
  { id: 'observatory-crystal-northwest', type: 'astral-crystal', x: 88, y: 14 },
  { id: 'observatory-crystal-northeast', type: 'astral-crystal', x: 112, y: 14 },
  { id: 'observatory-crystal-southwest', type: 'astral-crystal', x: 88, y: 26 },
  { id: 'observatory-crystal-southeast', type: 'astral-crystal', x: 112, y: 26 },
  // Star lamps mark the quiet greenway entrances without occupying resident anchors.
  { id: 'market-star-lantern', type: 'star-lantern', x: 84, y: 18 },
  { id: 'meadow-star-lantern', type: 'star-lantern', x: 36, y: 52 },
  { id: 'riverside-star-lantern', type: 'star-lantern', x: 38, y: 112 },

] as const;

function paintRect(
  world: WorldDocument,
  x: number,
  y: number,
  width: number,
  height: number,
  tile: 'grass' | 'water' | 'stone' | 'sand'
): void {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      if (world.tiles[row]?.[column] !== undefined) world.tiles[row]![column] = tile;
    }
  }
}

function paintEllipse(
  world: WorldDocument,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  tile: 'grass' | 'water' | 'stone' | 'sand'
): void {
  const left = Math.max(0, Math.floor(centerX - radiusX));
  const right = Math.min(world.width - 1, Math.ceil(centerX + radiusX));
  const top = Math.max(0, Math.floor(centerY - radiusY));
  const bottom = Math.min(world.height - 1, Math.ceil(centerY + radiusY));
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const dx = (x - centerX) / radiusX;
      const dy = (y - centerY) / radiusY;
      if (dx * dx + dy * dy <= 1 && world.tiles[y]?.[x] !== 'water') {
        world.tiles[y]![x] = tile;
      }
    }
  }
}

function paintPath(
  world: WorldDocument,
  points: readonly (readonly [number, number])[],
  width: number,
  tile: 'stone' | 'sand'
): void {
  if (points.length < 2 || !Number.isInteger(width) || width < 1) return;
  const minOffset = -Math.floor((width - 1) / 2);
  const maxOffset = minOffset + width - 1;
  for (let index = 1; index < points.length; index += 1) {
    const [startX, startY] = points[index - 1]!;
    const [endX, endY] = points[index]!;
    const steps = Math.max(Math.abs(endX - startX), Math.abs(endY - startY));
    for (let step = 0; step <= steps; step += 1) {
      const progress = steps === 0 ? 0 : step / steps;
      const x = Math.round(startX + (endX - startX) * progress);
      const y = Math.round(startY + (endY - startY) * progress);
      for (let offsetY = minOffset; offsetY <= maxOffset; offsetY += 1) {
        for (let offsetX = minOffset; offsetX <= maxOffset; offsetX += 1) {
          const cellX = x + offsetX;
          const cellY = y + offsetY;
          const current = world.tiles[cellY]?.[cellX];
          if (current === 'grass' || current === 'sand') world.tiles[cellY]![cellX] = tile;
        }
      }
    }
  }
}

function paintSplinePath(
  world: WorldDocument,
  points: readonly (readonly [number, number])[],
  width: number,
  tile: 'stone' | 'sand'
): void {
  if (points.length < 3) { paintPath(world, points, width, tile); return; }
  const samples: (readonly [number, number])[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0=points[Math.max(0,index-1)]!,p1=points[index]!,p2=points[index+1]!,p3=points[Math.min(points.length-1,index+2)]!;
    for (let step=0;step<=12;step++) {
      if(index>0&&step===0)continue;
      const t=step/12,t2=t*t,t3=t2*t;
      const catmull=(a:number,b:number,c:number,d:number)=>0.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);
      samples.push([Math.round(catmull(p0[0],p1[0],p2[0],p3[0])),Math.round(catmull(p0[1],p1[1],p2[1],p3[1]))]);
    }
  }
  paintPath(world,samples,width,tile);
}

function addDecoration(
  world: WorldDocument,
  id: string,
  type: DecorationType,
  x: number,
  y: number,
  rotation: 0 | 90 | 180 | 270 = 0
): void {
  world.decorations.push({ id, type, x, y, rotation, scale: 1, locked: true } satisfies PlacedDecoration);
}

/**
 * Static world template only. The map remains schema v1 and keeps the 32px
 * navigation grid; the 64px design source is rendered at half scale.
 */
export function createMultiverseLobbyWorld(): WorldDocument {
  const world = createWorld({
    id: 'astrix-multiverse-lobby',
    name: 'ASTRIX Nexus City',
    width: NEXUS_CITY_SIZE.width,
    height: NEXUS_CITY_SIZE.height
  });

  paintRect(world, 0, 0, 120, 120, 'grass');
  paintRect(world, 0, 0, 120, 2, 'water');
  paintRect(world, 0, 118, 120, 2, 'water');
  paintRect(world, 0, 0, 2, 120, 'water');
  paintRect(world, 118, 0, 2, 120, 'water');

  // Six scenic districts are painted as overlapping organic clearings, not hard rectangles.
  // Buildings and resident anchors remain on the same 120×120 world coordinates.
  paintEllipse(world, 20, 20, 18, 17, 'grass');        // Meadow Homes
  paintEllipse(world, 60, 20, 19, 16, 'sand');         // Market Street
  paintEllipse(world, 100, 20, 17, 17, 'grass');       // Observatory Hill garden edge
  paintEllipse(world, 60, 60, 18, 17, 'sand');         // Central Atrium garden apron
  paintEllipse(world, 60, 60, 8.5, 8, 'stone');        // Compact central plaza leaves visible garden approaches
  paintEllipse(world, 20, 100, 18, 16, 'sand');        // Riverside promenade
  paintEllipse(world, 100, 100, 18, 17, 'grass');      // Whispering Woods glade

  // A broad, gently wandering avenue replaces the oversized rigid cross.
  paintSplinePath(world, [[60, 2], [58, 15], [61, 28], [59, 40], [60, 52], [60, 60], [62, 74], [59, 88], [61, 103], [60, 118]], 2, 'stone');
  paintSplinePath(world, [[2, 60], [16, 58], [30, 61], [43, 59], [60, 60], [76, 61], [90, 58], [104, 61], [118, 60]], 2, 'stone');

  // Local routes curve through planted buffers and form loops around the districts.
  paintSplinePath(world, [[8, 32], [12, 28], [20, 28], [28, 32], [32, 34]], 2, 'sand');
  paintSplinePath(world, [[42, 18], [48, 14], [58, 16], [68, 14], [78, 18]], 2, 'sand');
  paintSplinePath(world, [[88, 32], [94, 28], [104, 28], [112, 32]], 2, 'sand');
  paintSplinePath(world, [[8, 90], [14, 94], [22, 94], [30, 90], [34, 88]], 2, 'sand');
  paintSplinePath(world, [[88, 90], [94, 94], [102, 96], [110, 94], [114, 90]], 2, 'sand');
  paintSplinePath(world, [[42, 50], [46, 44], [60, 42], [74, 44], [78, 50]], 2, 'sand');
  paintSplinePath(world, [[32, 40], [36, 44], [38, 50], [40, 56]], 2, 'sand');
  paintSplinePath(world, [[80, 40], [84, 44], [86, 50], [88, 56]], 2, 'sand');
  paintSplinePath(world, [[40, 64], [38, 70], [36, 76], [34, 82]], 2, 'sand');
  paintSplinePath(world, [[80, 64], [82, 70], [84, 76], [86, 82]], 2, 'sand');
  paintSplinePath(world, [[42, 84], [48, 88], [56, 90], [64, 90], [72, 88], [78, 84]], 2, 'sand');

  // Organic district forecourts replace broad rectangular paving patches.
  paintEllipse(world, 60, 20, 16, 12, 'sand');
  paintEllipse(world, 60, 60, 10.5, 9.5, 'stone');
  paintEllipse(world, 20, 100, 16, 13, 'sand');
  paintEllipse(world, 100, 20, 15, 15, 'sand');        // Circular observatory walk
  paintEllipse(world, 100, 20, 9, 9, 'stone');         // Raised-looking central star court

  // Smooth garden bends connect each outer district into the central walk network.
  paintSplinePath(world, [[32,40],[37,43],[40,49],[41,56],[45,60]], 2, 'sand');
  paintSplinePath(world, [[88,40],[83,44],[80,50],[79,56],[75,60]], 2, 'sand');
  paintSplinePath(world, [[34,82],[39,87],[41,94],[39,101],[34,106]], 2, 'sand');
  paintSplinePath(world, [[86,82],[81,87],[79,94],[81,101],[86,106]], 2, 'sand');

  // Layered organic pond: shoreline, pale stone lip and clear water.
  // The edge stops before x=14, protecting the Riverside NPC anchors on that side.
  paintEllipse(world, 8.5, 102, 5.2, 8.4, 'sand');
  paintEllipse(world, 8.5, 102, 4.4, 7.4, 'stone');
  paintEllipse(world, 8.5, 102, 3.6, 6.3, 'water');
  paintRect(world, 12, 101, 3, 2, 'stone');

  // A softly curved garden threshold frames Whispering Woods.
  paintSplinePath(world, [[88,88],[94,86],[102,86],[110,88]], 2, 'sand');
  paintSplinePath(world, [[88,110],[94,112],[102,112],[110,110]], 2, 'sand');

  for (const gateway of MULTIVERSE_GATEWAYS) {
    addDecoration(world, 'lobby-portal-' + gateway.id, 'portal', gateway.x, gateway.y);
  }

  // Permanent landmarks. These occupy only the outer edges of each district;
  // NPC home/work anchors stay on clear walkable cells.
  const buildings: ReadonlyArray<readonly [string, number, number]> = [
    ['cottage', 6, 6], ['greenhouse', 26, 6], ['townhouse', 6, 34], ['cottage', 26, 34],
    ['market-workshop', 58, 58], ['market-workshop', 74, 6], ['market-workshop', 44, 34], ['artisan-guild', 80, 58],
    ['observatory', 80, 75], ['observatory', 110, 6], ['observatory', 86, 34], ['artisan-guild', 110, 34],
    ['riverside-inn', 58, 75], ['cottage', 34, 86], ['riverside-inn', 6, 112], ['townhouse', 34, 112],
    ['forest-cabin', 86, 86], ['forest-cabin', 112, 86], ['garden-house', 86, 112], ['cottage', 112, 112]
  ];
  buildings.forEach(([style, x, y], index) =>
    addDecoration(world, 'city-building-' + style + '-' + String(index + 1).padStart(2, '0'), 'house', x, y)
  );

  // Retain four 6×6 player-owned homestead lots in the Meadow Homes area.
  const plots: ReadonlyArray<readonly [string, number, number]> = [
    ['lot-northwest', 10, 42], ['lot-northeast', 24, 42],
    ['lot-southwest', 10, 50], ['lot-southeast', 24, 50]
  ];
  for (const [id, x, y] of plots) {
    paintRect(world, x - 3, y - 3, 6, 6, 'grass');
    addDecoration(world, id, 'land-plot', x, y);
  }

  const trees: ReadonlyArray<readonly [number, number]> = [
    [4, 12], [34, 12], [4, 26], [34, 26], [40, 8], [80, 8], [40, 34], [80, 34],
    [4, 90], [34, 90], [4, 110], [34, 110], [84, 90], [116, 90], [84, 110], [116, 110],
    [90, 42], [114, 42], [90, 78], [114, 78]
  ];
  trees.forEach(([x, y], index) => addDecoration(world, 'city-tree-' + index, 'tree', x, y));

  const flowers: ReadonlyArray<readonly [number, number]> = [
    [8, 36], [32, 36], [42, 40], [78, 40], [42, 80], [78, 80],
    [24, 76], [28, 82], [90, 82], [110, 82], [40, 54], [80, 64]
  ];
  flowers.forEach(([x, y], index) => addDecoration(world, 'city-flower-' + index, 'flower', x, y));

  // Every resident appears exactly once, grouped by the six authored districts.
  for (const resident of getNexusCityResidentPositions()) {
    addDecoration(world, 'city-resident-' + resident.id, resident.id as DecorationType, resident.x, resident.y);
  }

  return world;
}
