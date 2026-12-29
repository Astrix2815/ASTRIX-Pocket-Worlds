import { createWorld, type WorldDocument, type PlacedDecoration, type TileType, type DecorationType } from '../core/world';
import { getNexusBuildingFootprint } from './nexus-building-art';
import { getNexusCityBuildingArtMode } from './nexus-building-sprites';
import { hasAvatarExit, findAvatarSpawn } from '../core/world-avatar';
import {
  NEXUS_WORLD_PACKS,
  type NexusWorldId,
  type NexusWorldPack
} from './nexus-world-content';

export const NEXUS_REALM_WORLD_PREFIX = 'astrix-nexus-realm-' as const;
export const NEXUS_REALM_RETURN_PORTAL_ID = 'nexus-realm-return-to-nexus-city' as const;
export const NEXUS_REALM_WORLD_WIDTH = 48;
export const NEXUS_REALM_WORLD_HEIGHT = 36;

interface RealmPalette {
  path: TileType;
  accent: TileType;
  water: TileType;
  patches: readonly { x: number; y: number; rx: number; ry: number; tile: TileType }[];
  paths: readonly (readonly [number, number])[][];
  buildings: readonly [number, number][];
  trees: readonly [number, number][];
  flowers: readonly [number, number][];
  residents: readonly DecorationType[];
}

const PALETTES: Readonly<Record<Exclude<NexusWorldId, 'nexus-city'>, RealmPalette>> = {
  'astral-garden': {
    path: 'sand', accent: 'stone', water: 'water',
    patches: [
      { x: 10, y: 9, rx: 7, ry: 4, tile: 'water' },
      { x: 37, y: 11, rx: 5, ry: 7, tile: 'water' },
      { x: 12, y: 28, rx: 8, ry: 4, tile: 'sand' },
      { x: 35, y: 27, rx: 8, ry: 5, tile: 'sand' }
    ],
    paths: [
      [[24, 18], [17, 14], [10, 12], [5, 18]],
      [[24, 18], [31, 14], [38, 12], [43, 18]],
      [[24, 18], [18, 24], [12, 28], [5, 30]],
      [[24, 18], [31, 24], [37, 27], [43, 30]]
    ],
    buildings: [[8, 18], [39, 18], [24, 7]],
    trees: [[5, 5], [14, 5], [32, 5], [43, 5], [5, 25], [43, 25], [16, 32], [32, 32]],
    flowers: [[12, 16], [35, 16], [12, 23], [35, 23], [20, 7], [28, 7]],
    residents: ['npc_lumi', 'npc_fern', 'npc_pip', 'npc_mochi']
  },
  'urban-anomaly': {
    path: 'stone', accent: 'sand', water: 'water',
    patches: [
      { x: 24, y: 18, rx: 12, ry: 7, tile: 'stone' },
      { x: 7, y: 7, rx: 4, ry: 3, tile: 'sand' },
      { x: 40, y: 28, rx: 5, ry: 4, tile: 'sand' },
      { x: 7, y: 28, rx: 4, ry: 3, tile: 'water' }
    ],
    paths: [
      [[24, 18], [24, 9], [24, 4]],
      [[24, 18], [35, 18], [43, 18]],
      [[24, 18], [24, 27], [24, 32]],
      [[24, 18], [13, 18], [4, 18]]
    ],
    buildings: [[8, 10], [39, 10], [8, 27], [39, 27]],
    trees: [[4, 5], [16, 5], [32, 5], [44, 5], [4, 31], [44, 31]],
    flowers: [[15, 10], [32, 10], [15, 27], [32, 27]],
    residents: ['npc_echo', 'npc_soda', 'npc_momo', 'npc_fizz']
  },
  'resonance-wilds': {
    path: 'sand', accent: 'stone', water: 'water',
    patches: [
      { x: 8, y: 18, rx: 5, ry: 11, tile: 'water' },
      { x: 39, y: 10, rx: 6, ry: 5, tile: 'water' },
      { x: 37, y: 28, rx: 6, ry: 4, tile: 'sand' },
      { x: 24, y: 18, rx: 5, ry: 4, tile: 'stone' }
    ],
    paths: [
      [[24, 18], [16, 14], [11, 9], [5, 7]],
      [[24, 18], [31, 14], [38, 10], [43, 6]],
      [[24, 18], [18, 25], [12, 29], [5, 31]],
      [[24, 18], [31, 25], [37, 28], [43, 31]]
    ],
    buildings: [[15, 7], [34, 20], [16, 29]],
    trees: [[4, 4], [12, 4], [23, 4], [44, 4], [4, 32], [12, 32], [32, 32], [44, 32]],
    flowers: [[18, 9], [28, 8], [17, 28], [29, 29], [40, 20]],
    residents: ['npc_ripple', 'npc_mistral', 'npc_coral', 'npc_mallow']
  },
  'industrial-enclave': {
    path: 'stone', accent: 'sand', water: 'water',
    patches: [
      { x: 24, y: 18, rx: 16, ry: 5, tile: 'stone' },
      { x: 8, y: 8, rx: 5, ry: 4, tile: 'sand' },
      { x: 40, y: 27, rx: 5, ry: 4, tile: 'sand' },
      { x: 8, y: 27, rx: 4, ry: 4, tile: 'water' }
    ],
    paths: [
      [[24, 18], [24, 6]],
      [[24, 18], [41, 18]],
      [[24, 18], [24, 30]],
      [[24, 18], [7, 18]]
    ],
    buildings: [[9, 9], [38, 9], [9, 27], [38, 27]],
    trees: [[4, 5], [44, 5], [4, 31], [44, 31]],
    flowers: [[17, 8], [31, 8], [17, 28], [31, 28]],
    residents: ['npc_aster', 'npc_cinder', 'npc_maple', 'npc_thistle']
  },
  'celestial-archive': {
    path: 'stone', accent: 'sand', water: 'water',
    patches: [
      { x: 24, y: 18, rx: 9, ry: 6, tile: 'stone' },
      { x: 7, y: 8, rx: 5, ry: 5, tile: 'water' },
      { x: 41, y: 8, rx: 5, ry: 5, tile: 'water' },
      { x: 7, y: 28, rx: 5, ry: 5, tile: 'sand' },
      { x: 41, y: 28, rx: 5, ry: 5, tile: 'sand' }
    ],
    paths: [
      [[24, 18], [24, 8], [24, 4]],
      [[24, 18], [13, 18], [4, 18]],
      [[24, 18], [35, 18], [44, 18]],
      [[24, 18], [24, 29], [24, 32]]
    ],
    buildings: [[12, 8], [36, 8], [12, 27], [36, 27]],
    trees: [[4, 4], [20, 4], [28, 4], [44, 4], [4, 32], [44, 32]],
    flowers: [[17, 11], [31, 11], [17, 25], [31, 25]],
    residents: ['npc_comet', 'npc_moonie', 'npc_sol', 'npc_orbit']
  },
  'dreaming-frontier': {
    path: 'sand', accent: 'stone', water: 'water',
    patches: [
      { x: 7, y: 18, rx: 7, ry: 13, tile: 'water' },
      { x: 39, y: 7, rx: 6, ry: 5, tile: 'water' },
      { x: 39, y: 29, rx: 6, ry: 5, tile: 'water' },
      { x: 25, y: 18, rx: 5, ry: 4, tile: 'stone' }
    ],
    paths: [
      [[24, 18], [16, 12], [11, 7], [4, 6]],
      [[24, 18], [32, 12], [39, 7], [44, 4]],
      [[24, 18], [32, 24], [39, 29], [44, 32]],
      [[24, 18], [16, 24], [11, 29], [4, 32]]
    ],
    buildings: [[15, 7], [35, 16], [15, 29]],
    trees: [[4, 4], [17, 4], [29, 4], [44, 5], [4, 31], [29, 31], [44, 31]],
    flowers: [[18, 8], [30, 8], [18, 28], [30, 28], [42, 18]],
    residents: ['npc_marina', 'npc_mistral', 'npc_fable', 'npc_iris']
  }
};

export const NEXUS_REALM_BUILDING_SPRITES: Readonly<Record<Exclude<NexusWorldId, 'nexus-city'>, readonly string[]>> = Object.freeze({
  'astral-garden': [
    'city-building-greenhouse-02',
    'city-building-observatory-09',
    'city-building-garden-house-19'
  ],
  'urban-anomaly': [
    'city-building-market-workshop-05',
    'city-building-observatory-10',
    'city-building-market-workshop-07',
    'city-building-townhouse-16'
  ],
  'resonance-wilds': [
    'city-building-forest-cabin-17',
    'city-building-garden-house-19',
    'city-building-forest-cabin-18'
  ],
  'industrial-enclave': [
    'city-building-market-workshop-06',
    'city-building-market-workshop-05',
    'city-building-artisan-guild-08',
    'city-building-riverside-inn-13'
  ],
  'celestial-archive': [
    'city-building-observatory-11',
    'city-building-observatory-09',
    'city-building-artisan-guild-08',
    'city-building-artisan-guild-12'
  ],
  'dreaming-frontier': [
    'city-building-riverside-inn-15',
    'city-building-cottage-14',
    'city-building-cottage-20'
  ]
});

const REALM_IDS = new Set(NEXUS_WORLD_PACKS.map((pack) => pack.id));

function paintRectangle(world: WorldDocument, x: number, y: number, width: number, height: number, tile: TileType): void {
  for (let row = Math.max(0, y); row < Math.min(world.height, y + height); row += 1) {
    for (let column = Math.max(0, x); column < Math.min(world.width, x + width); column += 1) {
      world.tiles[row]![column] = tile;
    }
  }
}

function paintEllipse(world: WorldDocument, cx: number, cy: number, rx: number, ry: number, tile: TileType): void {
  for (let y = Math.max(0, cy - ry); y <= Math.min(world.height - 1, cy + ry); y += 1) {
    for (let x = Math.max(0, cx - rx); x <= Math.min(world.width - 1, cx + rx); x += 1) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) world.tiles[y]![x] = tile;
    }
  }
}

function paintPath(world: WorldDocument, points: readonly (readonly [number, number])[], width: number, tile: TileType): void {
  for (let index = 1; index < points.length; index += 1) {
    const [sx, sy] = points[index - 1]!;
    const [ex, ey] = points[index]!;
    const steps = Math.max(Math.abs(ex - sx), Math.abs(ey - sy));
    for (let step = 0; step <= steps; step += 1) {
      const t = steps === 0 ? 0 : step / steps;
      const x = Math.round(sx + (ex - sx) * t);
      const y = Math.round(sy + (ey - sy) * t);
      const start = -Math.floor((width - 1) / 2);
      const end = start + width - 1;
      for (let dy = start; dy <= end; dy += 1) {
        for (let dx = start; dx <= end; dx += 1) {
          const cellX = x + dx;
          const cellY = y + dy;
          if (world.tiles[cellY]?.[cellX] !== undefined && world.tiles[cellY]?.[cellX] !== 'water') {
            world.tiles[cellY]![cellX] = tile;
          }
        }
      }
    }
  }
}

function addDecoration(world: WorldDocument, id: string, type: DecorationType, x: number, y: number): void {
  const decoration: PlacedDecoration = {
    id, type, x, y, rotation: 0, scale: 1, locked: true
  };
  world.decorations.push(decoration);
}

export function getNexusRealmIdForWorldDocument(worldId: string): Exclude<NexusWorldId, 'nexus-city'> | null {
  if (!worldId.startsWith(NEXUS_REALM_WORLD_PREFIX)) return null;
  const id = worldId.slice(NEXUS_REALM_WORLD_PREFIX.length) as Exclude<NexusWorldId, 'nexus-city'>;
  return REALM_IDS.has(id) ? id : null;
}

export function createNexusRealmWorld(
  realmId: Exclude<NexusWorldId, 'nexus-city'>
): WorldDocument {
  const pack = NEXUS_WORLD_PACKS.find((entry) => entry.id === realmId);
  const palette = PALETTES[realmId];
  if (!pack || !palette) throw new RangeError('Unknown Nexus Realm: ' + realmId);

  const world = createWorld({
    id: NEXUS_REALM_WORLD_PREFIX + realmId,
    name: pack.title,
    width: NEXUS_REALM_WORLD_WIDTH,
    height: NEXUS_REALM_WORLD_HEIGHT
  });
  // A shallow, continuous coastline guarantees an accessible entrance and a
  // consistent southbound return route in every realm.
  paintRectangle(world, 0, 0, world.width, 1, 'water');
  paintRectangle(world, 0, world.height - 1, world.width, 1, 'water');
  paintRectangle(world, 0, 0, 1, world.height, 'water');
  paintRectangle(world, world.width - 1, 0, 1, world.height, 'water');

  for (const patch of palette.patches) {
    paintEllipse(world, patch.x, patch.y, patch.rx, patch.ry, patch.tile);
  }
  for (const path of palette.paths) paintPath(world, path, 2, palette.path);

  paintEllipse(world, 24, 18, 4, 3, palette.accent);
  paintPath(world, [[24, 18], [24, 25], [24, 29]], 2, palette.path);

  const buildingSpots = palette.buildings;
  const buildingSprites = NEXUS_REALM_BUILDING_SPRITES[realmId];
  if (buildingSprites.length !== buildingSpots.length) {
    throw new Error('Nexus Realm building art assignments do not match its authored building spots.');
  }
  const occupiedBuildingTiles: Array<{ x: number; y: number; width: number; height: number }> = [];
  buildingSpots.forEach(([x, y], index) => {
    const buildingId = buildingSprites[index]!;
    const footprint = getNexusBuildingFootprint(buildingId);
    const artMode = getNexusCityBuildingArtMode(buildingId);
    if (!artMode || !footprint) {
      throw new Error('Nexus Realm building is missing an approved code-art blueprint or footprint: ' + buildingId);
    }
    const [width, height] = footprint;
    const overlaps = occupiedBuildingTiles.some((item) =>
      x < item.x + item.width && x + width > item.x &&
      y < item.y + item.height && y + height > item.y
    );
    if (x < 1 || y < 1 || x + width > world.width - 1 ||
        y + height > world.height - 1 || overlaps) {
      throw new Error('Nexus Realm building footprint is out of bounds or overlaps: ' + buildingId);
    }
    occupiedBuildingTiles.push({ x, y, width, height });
    // Reuse the approved Nexus City code-art blueprint and its existing stable ID.
    addDecoration(world, buildingId, 'house', x, y);
  });
  palette.trees.forEach(([x, y], index) => {
    addDecoration(world, 'realm-' + realmId + '-tree-' + (index + 1), 'tree', x, y);
  });
  palette.flowers.forEach(([x, y], index) => {
    addDecoration(world, 'realm-' + realmId + '-flower-' + (index + 1), 'flower', x, y);
  });
  palette.residents.forEach((residentId, index) => {
    const positions: readonly (readonly [number, number])[] = [
      [18, 14], [30, 14], [18, 23], [30, 23]
    ];
    const [x, y] = positions[index]!;
    addDecoration(world, 'realm-' + realmId + '-' + residentId, residentId, x, y);
  });
  addDecoration(world, NEXUS_REALM_RETURN_PORTAL_ID, 'portal', 24, 31);

  const spawn = findAvatarSpawn(world);
  if (!hasAvatarExit(world, spawn)) throw new Error('Nexus Realm generated an inaccessible spawn.');
  return world;
}

export function getNexusRealmPack(id: string): NexusWorldPack | null {
  return NEXUS_WORLD_PACKS.find((pack) => pack.id === id) ?? null;
}

export function isNexusRealmId(value: unknown): value is Exclude<NexusWorldId, 'nexus-city'> {
  return typeof value === 'string' && value !== 'nexus-city' && REALM_IDS.has(value as NexusWorldId);
}
