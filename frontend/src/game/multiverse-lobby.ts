import { createWorld, type DecorationType, type PlacedDecoration, type WorldDocument } from '../core/world';

export interface LobbyGateway {
  id: string;
  title: string;
  subtitle: string;
  zone: 'game' | 'social' | 'creative';
  destinationReady: boolean;
  x: number;
  y: number;
}

export const MULTIVERSE_GATEWAYS: readonly LobbyGateway[] = [
  { id: 'genshin', title: 'Genshin Impact', subtitle: 'A world of wind, stars and wandering', zone: 'game', destinationReady: false, x: 8, y: 8 },
  { id: 'hsr', title: 'Honkai: Star Rail', subtitle: 'A railway between distant worlds', zone: 'game', destinationReady: false, x: 24, y: 5 },
  { id: 'zzz', title: 'Zenless Zone Zero', subtitle: 'A city full of neon and hidden paths', zone: 'game', destinationReady: false, x: 40, y: 8 },
  { id: 'wuwa', title: 'Wuthering Waves', subtitle: 'A quiet horizon after the echoes', zone: 'game', destinationReady: false, x: 8, y: 28 },
  { id: 'endfield', title: 'Arknights: Endfield', subtitle: 'A frontier waiting to be explored', zone: 'game', destinationReady: false, x: 40, y: 28 },
  { id: 'storybook', title: 'Multiverse Storybook', subtitle: 'Stories shared across the worlds', zone: 'social', destinationReady: true, x: 24, y: 32 },
  { id: 'community', title: 'Community Commons', subtitle: 'Meet, wave and spend time together', zone: 'social', destinationReady: false, x: 14, y: 18 },
  { id: 'voice', title: 'Voice Plaza', subtitle: 'A place for real-time conversations', zone: 'social', destinationReady: false, x: 34, y: 18 },
  { id: 'creator', title: 'Creator Gallery', subtitle: 'Showcase worlds and character art', zone: 'creative', destinationReady: false, x: 24, y: 22 }
] as const;

function tileKey(x: number, y: number): string {
  return x + ',' + y;
}

function addDecoration(
  world: WorldDocument,
  id: string,
  type: DecorationType,
  x: number,
  y: number,
  rotation: 0 | 90 | 180 | 270 = 0,
  scale = 1
): void {
  world.decorations.push({ id, type, x, y, rotation, scale, locked: true } satisfies PlacedDecoration);
}

export function createMultiverseLobbyWorld(): WorldDocument {
  const world = createWorld({
    id: 'astrix-multiverse-lobby',
    name: 'Multiverse Central Lobby',
    width: 48,
    height: 36
  });

  // A broad, readable atrium with a stone perimeter, soft garden edges and a
  // cross-shaped promenade leading to every themed gateway.
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const edge = x === 0 || y === 0 || x === world.width - 1 || y === world.height - 1;
      world.tiles[y]![x] = edge ? 'water' : 'stone';
    }
  }

  for (let y = 15; y <= 20; y += 1) {
    for (let x = 2; x < world.width - 2; x += 1) world.tiles[y]![x] = 'sand';
  }
  for (let x = 21; x <= 26; x += 1) {
    for (let y = 2; y < world.height - 2; y += 1) world.tiles[y]![x] = 'sand';
  }

  // Open plazas and gateway forecourts.
  const plazas = [
    { x: 3, y: 3, width: 11, height: 10 },
    { x: 19, y: 2, width: 11, height: 8 },
    { x: 35, y: 3, width: 11, height: 10 },
    { x: 3, y: 24, width: 11, height: 9 },
    { x: 35, y: 24, width: 11, height: 9 },
    { x: 19, y: 28, width: 11, height: 6 }
  ];
  for (const plaza of plazas) {
    for (let y = plaza.y; y < plaza.y + plaza.height; y += 1) {
      for (let x = plaza.x; x < plaza.x + plaza.width; x += 1) {
        world.tiles[y]![x] = 'sand';
      }
    }
  }

  // Fountain pool and a ring of soft green garden tiles at the heart of the hall.
  for (let y = 14; y <= 21; y += 1) {
    for (let x = 20; x <= 27; x += 1) {
      const dx = x - 23.5;
      const dy = y - 17.5;
      const distance = Math.sqrt(dx * dx + dy * dy);
      world.tiles[y]![x] = distance < 2.4 ? 'water' : distance < 3.7 ? 'grass' : 'stone';
    }
  }

  const occupied = new Set<string>();
  for (const gateway of MULTIVERSE_GATEWAYS) {
    addDecoration(world, 'lobby-portal-' + gateway.id, 'portal', gateway.x, gateway.y);
    occupied.add(tileKey(gateway.x, gateway.y));
  }

  // Residents make the central plaza feel inhabited while keeping portal cells clear.
  const residents = [
    ['npc_mira', 18, 17], ['npc_pip', 16, 13], ['npc_mochi', 30, 13],
    ['npc_lumi', 30, 23], ['npc_fable', 18, 24], ['npc_nori', 7, 20],
    ['npc_kiko', 40, 20], ['npc_ember', 24, 12], ['npc_momo', 12, 13],
    ['npc_mallow', 34, 23], ['npc_sprinkles', 14, 24], ['npc_socks', 32, 12]
  ] as const;
  for (const [id, x, y] of residents) {
    if (occupied.has(tileKey(x, y))) continue;
    addDecoration(world, 'lobby-resident-' + id, id, x, y);
    occupied.add(tileKey(x, y));
  }

  // Garden corners and lamps around the atrium edge.
  const nature: Array<[string, DecorationType, number, number]> = [
    ['tree-nw', 'tree', 3, 3], ['tree-ne', 'tree', 44, 3],
    ['tree-sw', 'tree', 3, 32], ['tree-se', 'tree', 44, 32],
    ['tree-west', 'tree', 3, 17], ['tree-east', 'tree', 44, 17],
    ['flower-west-a', 'flower', 16, 11], ['flower-west-b', 'flower', 16, 25],
    ['flower-east-a', 'flower', 31, 11], ['flower-east-b', 'flower', 31, 25],
    ['flower-south-a', 'flower', 20, 26], ['flower-south-b', 'flower', 27, 26]
  ];
  for (const [id, type, x, y] of nature) {
    if (occupied.has(tileKey(x, y))) continue;
    addDecoration(world, 'lobby-' + id, type, x, y);
    occupied.add(tileKey(x, y));
  }

  return world;
}
