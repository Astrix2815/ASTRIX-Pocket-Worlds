import { createWorld, type DecorationType, type PlacedDecoration, type WorldDocument } from '../core/world';
import type { CityFixtureType } from './world-art';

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

export const MULTIVERSE_GATEWAYS: readonly LobbyGateway[] = [
  { id: 'genshin', title: 'Genshin Impact', subtitle: 'A world of wind, stars and wandering', zone: 'game', destinationReady: false, x: 8, y: 6 },
  { id: 'hsr', title: 'Honkai: Star Rail', subtitle: 'A railway between distant worlds', zone: 'game', destinationReady: false, x: 24, y: 5 },
  { id: 'zzz', title: 'Zenless Zone Zero', subtitle: 'A city full of neon and hidden paths', zone: 'game', destinationReady: false, x: 39, y: 6 },
  { id: 'wuwa', title: 'Wuthering Waves', subtitle: 'A quiet horizon after the echoes', zone: 'game', destinationReady: false, x: 8, y: 30 },
  { id: 'endfield', title: 'Arknights: Endfield', subtitle: 'A frontier waiting to be explored', zone: 'game', destinationReady: false, x: 39, y: 30 },
  { id: 'storybook', title: 'Multiverse Storybook', subtitle: 'Stories shared across the worlds', zone: 'social', destinationReady: true, x: 24, y: 30 },
  { id: 'community', title: 'Community Commons', subtitle: 'Meet, wave and spend time together', zone: 'social', destinationReady: false, x: 16, y: 18 },
  { id: 'voice', title: 'Voice Plaza', subtitle: 'A place for real-time conversations', zone: 'social', destinationReady: false, x: 32, y: 18 },
  { id: 'creator', title: 'Creator Gallery', subtitle: 'Showcase worlds and character art', zone: 'creative', destinationReady: false, x: 24, y: 11 }
] as const;

export const NEXUS_CITY_FIXTURES: readonly LobbyCityFixture[] = [
  { id: 'north-bridge', type: 'bridge', x: 24, y: 0 },
  { id: 'south-bridge', type: 'bridge', x: 24, y: 47 },
  { id: 'west-bridge', type: 'bridge', x: 0, y: 18 },
  { id: 'east-bridge', type: 'bridge', x: 63, y: 18 },
  { id: 'city-fountain', type: 'fountain', x: 24, y: 18 },
  { id: 'lamp-nw', type: 'lamp', x: 18, y: 14 },
  { id: 'lamp-ne', type: 'lamp', x: 30, y: 14 },
  { id: 'lamp-sw', type: 'lamp', x: 18, y: 22 },
  { id: 'lamp-se', type: 'lamp', x: 30, y: 22 },
  { id: 'lamp-west', type: 'lamp', x: 13, y: 16 },
  { id: 'lamp-east', type: 'lamp', x: 34, y: 16 },
  { id: 'bench-west', type: 'bench', x: 10, y: 18 },
  { id: 'bench-east', type: 'bench', x: 38, y: 18 },
  { id: 'bench-southwest', type: 'bench', x: 17, y: 24 },
  { id: 'bench-southeast', type: 'bench', x: 31, y: 24 },
  { id: 'market-west-a', type: 'market-stall', x: 18, y: 6 },
  { id: 'market-east-a', type: 'market-stall', x: 30, y: 6 },
  { id: 'market-west-b', type: 'market-stall', x: 18, y: 12 },
  { id: 'market-east-b', type: 'market-stall', x: 30, y: 12 },
  { id: 'garden-planter-a', type: 'planter', x: 20, y: 14 },
  { id: 'garden-planter-b', type: 'planter', x: 28, y: 14 },
  { id: 'garden-planter-c', type: 'planter', x: 20, y: 22 },
  { id: 'garden-planter-d', type: 'planter', x: 28, y: 22 },
  { id: 'sign-north', type: 'sign', x: 24, y: 3 },
  { id: 'sign-south', type: 'sign', x: 24, y: 33 },
  { id: 'sign-west', type: 'sign', x: 3, y: 18 },
  { id: 'sign-east', type: 'sign', x: 44, y: 18 },
  { id: 'east-bridgehead', type: 'bridge', x: 62, y: 18 },
  { id: 'forest-lamp-a', type: 'lamp', x: 49, y: 6 },
  { id: 'forest-lamp-b', type: 'lamp', x: 60, y: 6 },
  { id: 'forest-planter-a', type: 'planter', x: 49, y: 12 },
  { id: 'forest-planter-b', type: 'planter', x: 60, y: 12 },
  { id: 'lake-bench-a', type: 'bench', x: 49, y: 34 },
  { id: 'lake-bench-b', type: 'bench', x: 60, y: 34 },
  { id: 'lake-lamp-a', type: 'lamp', x: 50, y: 42 },
  { id: 'lake-lamp-b', type: 'lamp', x: 60, y: 42 },
  { id: 'forest-sign', type: 'sign', x: 55, y: 4 },
  { id: 'lake-sign', type: 'sign', x: 55, y: 43 }
] as const;

function tileKey(x: number, y: number): string {
  return x + ',' + y;
}

function paintRect(world: WorldDocument, x: number, y: number, width: number, height: number, tile: 'grass' | 'water' | 'stone' | 'sand'): void {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      if (world.tiles[row]?.[column] !== undefined) world.tiles[row]![column] = tile;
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

function blocksCell(decoration: PlacedDecoration, x: number, y: number): boolean {
  if (decoration.type === 'house') return Math.abs(decoration.x - x) <= 1 && Math.abs(decoration.y - y) <= 1;
  if (decoration.type === 'land-plot') {
    // Reserve the six-by-six lot interior so residents and props do not occupy a home site.
    return x >= decoration.x - 3 && x <= decoration.x + 2 &&
      y >= decoration.y - 3 && y <= decoration.y + 2;
  }
  return decoration.x === x && decoration.y === y;
}

function isReserved(world: WorldDocument, x: number, y: number, fixtureCells: ReadonlySet<string>): boolean {
  if (world.tiles[y]?.[x] === 'water' || fixtureCells.has(tileKey(x, y))) return true;
  return world.decorations.some((item) => blocksCell(item, x, y));
}

export function createMultiverseLobbyWorld(): WorldDocument {
  const world = createWorld({
    id: 'astrix-multiverse-lobby',
    name: 'ASTRIX Nexus City',
    width: 64,
    height: 48
  });

  paintRect(world, 0, 0, world.width, 2, 'water');
  paintRect(world, 0, world.height - 2, world.width, 2, 'water');
  paintRect(world, 0, 0, 2, world.height, 'water');
  paintRect(world, world.width - 2, 0, 2, world.height, 'water');

  // Four distinct neighbourhoods surround connected streets and a civic centre.
  paintRect(world, 3, 3, 17, 11, 'grass');
  paintRect(world, 28, 3, 17, 11, 'grass');
  paintRect(world, 3, 22, 17, 11, 'grass');
  paintRect(world, 28, 22, 17, 11, 'grass');

  paintRect(world, 2, 15, 44, 6, 'stone');
  paintRect(world, 21, 2, 6, 32, 'stone');
  paintRect(world, 13, 2, 3, 32, 'stone');
  paintRect(world, 32, 2, 3, 32, 'stone');
  paintRect(world, 2, 9, 44, 2, 'stone');
  paintRect(world, 2, 26, 44, 2, 'stone');

  // Market quarter and a broad central pedestrian plaza.
  paintRect(world, 16, 3, 16, 10, 'sand');
  paintRect(world, 16, 12, 16, 12, 'sand');

  // Garden pond with a stone edge in the south-west park.
  paintRect(world, 4, 24, 6, 6, 'stone');
  paintRect(world, 5, 25, 4, 4, 'water');

  // The public fountain sits in the civic plaza.
  paintRect(world, 22, 16, 5, 5, 'stone');
  paintRect(world, 23, 17, 3, 3, 'water');

  // The bridges replace canal water with walkable cobbles at each crossing.
  paintRect(world, 22, 0, 4, 2, 'stone');
  paintRect(world, 22, 34, 4, 2, 'stone');
  paintRect(world, 22, 46, 4, 2, 'stone');
  paintRect(world, 0, 16, 2, 4, 'stone');
  paintRect(world, 46, 16, 2, 4, 'stone');

  // New eastern districts connect to the original city through a broad avenue.
  // The forest canopy and lakeside gardens are distinct walkable neighbourhoods.
  paintRect(world, 46, 15, 17, 6, 'stone');
  paintRect(world, 51, 2, 5, 44, 'stone');
  paintRect(world, 48, 3, 14, 11, 'grass');
  paintRect(world, 48, 23, 14, 21, 'grass');
  paintRect(world, 52, 29, 8, 8, 'sand');
  paintRect(world, 54, 31, 4, 4, 'water');
  paintRect(world, 51, 39, 10, 2, 'stone');
  paintRect(world, 57, 3, 2, 10, 'sand');
  paintRect(world, 47, 9, 16, 2, 'stone');
  paintRect(world, 47, 26, 16, 2, 'stone');
  paintRect(world, 47, 40, 16, 2, 'stone');
  // A stone causeway links the old plaza to the forest and lakeside districts.
  paintRect(world, 46, 17, 18, 4, 'stone');
  // Re-open a walkable east gate after laying the expanded water boundary.
  paintRect(world, 62, 17, 2, 4, 'stone');
  paintRect(world, 51, 0, 5, 2, 'stone');
  paintRect(world, 51, 46, 5, 2, 'stone');

  const fixtureCells = new Set(NEXUS_CITY_FIXTURES.map((item) => tileKey(item.x, item.y)));
  for (const gateway of MULTIVERSE_GATEWAYS) {
    addDecoration(world, 'lobby-portal-' + gateway.id, 'portal', gateway.x, gateway.y);
  }

  const buildings: ReadonlyArray<readonly [number, number]> = [
    [49, 5], [59, 5], [49, 24], [59, 24], [49, 41], [59, 41],
    [4, 5], [11, 5], [36, 5], [43, 5],
    [4, 23], [11, 23], [4, 30], [11, 30],
    [36, 23], [43, 23], [36, 30], [43, 30]
  ];
  for (let index = 0; index < buildings.length; index += 1) {
    const [x, y] = buildings[index]!;
    addDecoration(world, 'city-building-' + String(index + 1).padStart(2, '0'), 'house', x, y);
  }

  // Four clearly marked, player-purchasable home lots sit in quiet grass pockets.
  const purchasablePlots: ReadonlyArray<readonly [string, number, number]> = [
    ['lot-northwest', 5, 11], ['lot-northeast', 43, 11],
    ['lot-southwest', 17, 31], ['lot-southeast', 31, 31]
  ];
  for (const [id, x, y] of purchasablePlots) {
    // Turn every owned-home footprint into a clear 6×6 grass parcel. This also
    // prevents the avenue tile pattern from running through a buildable lot.
    paintRect(world, x - 3, y - 3, 6, 6, 'grass');
    addDecoration(world, id, 'land-plot', x, y);
  }

  const trees: ReadonlyArray<readonly [number, number]> = [
    [48, 4], [61, 4], [48, 13], [61, 13], [48, 24], [61, 24], [48, 42], [61, 42],
    [3, 25], [11, 25], [3, 31], [12, 32],
    [35, 25], [44, 25], [35, 31], [44, 31]
  ];
  for (let index = 0; index < trees.length; index += 1) {
    const [x, y] = trees[index]!;
    addDecoration(world, 'city-tree-' + index, 'tree', x, y);
  }

  const flowers: ReadonlyArray<readonly [number, number]> = [
    [6, 22], [10, 22], [14, 29], [17, 28], [33, 22], [37, 22],
    [42, 29], [30, 29], [19, 25], [28, 25], [17, 5], [30, 5]
  ];
  for (let index = 0; index < flowers.length; index += 1) {
    const [x, y] = flowers[index]!;
    // Keep decorative props out of player-owned 6×6 construction footprints.
    if (isReserved(world, x, y, fixtureCells)) continue;
    addDecoration(world, 'city-flower-' + index, 'flower', x, y);
  }

  const residents: Array<readonly [string, number, number]> = [
    ['npc_mira', 20, 21], ['npc_pip', 17, 15], ['npc_mochi', 18, 8],
    ['npc_lumi', 26, 8], ['npc_fern', 15, 24], ['npc_bram', 18, 23],
    ['npc_nori', 5, 17], ['npc_tofu', 24, 25], ['npc_kiko', 41, 17],
    ['npc_puddle', 9, 22], ['npc_wisp', 35, 19], ['npc_sunny', 35, 14],
    ['npc_biscuit', 20, 11], ['npc_pebble', 28, 11], ['npc_berry', 15, 29],
    ['npc_clover', 31, 25], ['npc_miso', 37, 25], ['npc_button', 18, 21],
    ['npc_sprout', 13, 27], ['npc_bubbles', 29, 7], ['npc_comet', 28, 23],
    ['npc_maple', 7, 20], ['npc_cocoa', 41, 20], ['npc_daisy', 15, 23],
    ['npc_socks', 28, 17], ['npc_marsh', 19, 25], ['npc_tinsel', 30, 24],
    ['npc_ginger', 33, 25], ['npc_peko', 13, 18], ['npc_soda', 34, 18]
  ];
  residents.push(
['npc_aster', 54, 6], ['npc_velvet', 58, 10], ['npc_saffron', 50, 8], ['npc_quill', 60, 11],
    ['npc_iris', 53, 13], ['npc_orbit', 57, 7], ['npc_marina', 50, 31], ['npc_thistle', 60, 30],
    ['npc_cinder', 49, 37], ['npc_postmark', 61, 37], ['npc_echo', 56, 26], ['npc_fennel', 53, 40],
    ['npc_sol', 58, 43], ['npc_mistral', 50, 43], ['npc_peri', 60, 27], ['npc_emberly', 56, 40]
  );
  for (const [id, x, y] of residents) {
    if (isReserved(world, x, y, fixtureCells)) continue;
    addDecoration(world, 'city-resident-' + id, id as DecorationType, x, y);
  }

  return world;
}
