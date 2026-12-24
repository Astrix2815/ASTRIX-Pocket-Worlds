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
  // Small rest and lighting landmarks make the inter-district greenways feel lived in.
  { id: 'meadow-garden-bench', type: 'bench', x: 36, y: 72 },
  { id: 'meadow-east-lamp', type: 'lamp', x: 38, y: 44 },
  { id: 'market-west-lamp', type: 'lamp', x: 40, y: 40 },
  { id: 'market-east-lamp', type: 'lamp', x: 80, y: 40 },
  { id: 'observatory-overlook-bench', type: 'bench', x: 114, y: 48 },
  { id: 'riverside-garden-lamp', type: 'lamp', x: 36, y: 80 },
  { id: 'riverside-walkway-bench', type: 'bench', x: 40, y: 82 },
  { id: 'woods-entry-lamp', type: 'lamp', x: 84, y: 80 },
  { id: 'woods-clearing-bench', type: 'bench', x: 80, y: 82 }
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

  // Six clearly bounded districts with natural buffer gardens between them.
  paintRect(world, 4, 4, 32, 34, 'grass');       // Meadow Homes
  paintRect(world, 42, 4, 36, 34, 'sand');       // Market Street
  paintRect(world, 84, 4, 32, 34, 'stone');      // Observatory Hill
  paintRect(world, 42, 42, 36, 36, 'sand');      // Central Atrium
  paintRect(world, 4, 84, 32, 32, 'sand');       // Riverside District
  paintRect(world, 84, 84, 32, 32, 'grass');     // Whispering Woods

  // A connected cross-road keeps all six regions reachable without teleporting.
  paintRect(world, 0, 56, 120, 8, 'stone');
  paintRect(world, 56, 0, 8, 120, 'stone');
  paintRect(world, 28, 20, 64, 4, 'stone');
  paintRect(world, 28, 96, 64, 4, 'stone');
  paintRect(world, 20, 28, 4, 64, 'stone');
  paintRect(world, 96, 28, 4, 64, 'stone');

  // District footpaths add a hand-authored, gently winding feel while
  // preserving the 120×120 map and the existing 32px walk/collision grid.
  // Paths only replace grass cells, so authored water, spawn anchors and roads remain intact.
  paintPath(world, [[8, 32], [12, 28], [20, 28], [28, 32], [32, 34]], 2, 'sand');
  paintPath(world, [[44, 18], [50, 16], [58, 18], [66, 16], [76, 18]], 2, 'stone');
  paintPath(world, [[88, 32], [94, 28], [104, 28], [112, 32]], 2, 'stone');
  paintPath(world, [[8, 90], [14, 94], [22, 94], [30, 90], [34, 88]], 2, 'sand');
  paintPath(world, [[88, 90], [94, 94], [102, 96], [110, 94], [114, 90]], 2, 'sand');
  paintPath(world, [[42, 50], [46, 44], [60, 42], [74, 44], [78, 50]], 2, 'sand');

  // Wider, curved approaches open the districts into one walkable city instead
  // of leaving the central cross-road as the only meaningful connection.
  // The paths stay in the landscaped buffers and never alter water, portals,
  // estate plots or the 80 resident home/work anchors.
  paintPath(world, [[32, 40], [36, 44], [38, 50], [40, 56]], 2, 'sand');
  paintPath(world, [[80, 40], [84, 44], [86, 50], [88, 56]], 2, 'sand');
  paintPath(world, [[40, 64], [38, 70], [36, 76], [34, 82]], 2, 'sand');
  paintPath(world, [[80, 64], [82, 70], [84, 76], [86, 82]], 2, 'sand');

  // Smaller paved squares provide recognizable entrances and work areas.
  paintRect(world, 46, 8, 28, 24, 'sand');
  paintRect(world, 46, 46, 28, 28, 'stone');
  paintRect(world, 8, 88, 24, 24, 'sand');
  paintRect(world, 88, 8, 24, 24, 'stone');

  // A calm reflecting pool sits beside the riverside footpath, not under NPC spawn points.
  paintRect(world, 6, 102, 7, 7, 'stone');
  paintRect(world, 7, 103, 5, 5, 'water');
  paintRect(world, 13, 105, 5, 2, 'stone');

  // A small wooded clearing and a winding approach distinguish Whispering Woods.
  paintRect(world, 88, 88, 24, 2, 'sand');
  paintRect(world, 88, 110, 24, 2, 'sand');
  paintRect(world, 88, 90, 2, 20, 'sand');
  paintRect(world, 110, 90, 2, 20, 'sand');

  for (const gateway of MULTIVERSE_GATEWAYS) {
    addDecoration(world, 'lobby-portal-' + gateway.id, 'portal', gateway.x, gateway.y);
  }

  // Permanent landmarks. These occupy only the outer edges of each district;
  // NPC home/work anchors stay on clear walkable cells.
  const buildings: ReadonlyArray<readonly [string, number, number]> = [
    ['cottage', 6, 6], ['greenhouse', 26, 6], ['townhouse', 6, 34], ['cottage', 26, 34],
    ['market-workshop', 44, 6], ['market-workshop', 74, 6], ['market-workshop', 44, 34], ['artisan-guild', 74, 34],
    ['observatory', 86, 6], ['observatory', 110, 6], ['observatory', 86, 34], ['artisan-guild', 110, 34],
    ['riverside-inn', 6, 86], ['cottage', 34, 86], ['riverside-inn', 6, 112], ['townhouse', 34, 112],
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
    [18, 82], [28, 82], [90, 82], [110, 82], [40, 54], [80, 64]
  ];
  flowers.forEach(([x, y], index) => addDecoration(world, 'city-flower-' + index, 'flower', x, y));

  // Every resident appears exactly once, grouped by the six authored districts.
  for (const resident of getNexusCityResidentPositions()) {
    addDecoration(world, 'city-resident-' + resident.id, resident.id as DecorationType, resident.x, resident.y);
  }

  return world;
}
