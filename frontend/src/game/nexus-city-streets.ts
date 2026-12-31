import { isNexusHomesteadLot, NEXUS_PUBLIC_COURTS, NEXUS_STREET_SECTIONS } from './nexus-city-block-plan';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import type { WorldDocument } from '../core/world';
import { NEXUS_CITY_SAND_ROUTES, sampleNexusCitySpline } from './nexus-city-spline-paths';

export interface CityStreetBuilding {
  id: string;
  x: number;
  y: number;
  footprint: readonly [number, number];
}

const NEIGHBORS = [[0, 1], [1, 0], [-1, 0], [0, -1]] as const;

/**
 * Connect the civic spine, district hubs and every canonical entrance on the
 * same collision grid used by players. Existing identities and water stay put.
 */
export function applyNexusCityStreetPlan(
  world: WorldDocument,
  buildings: readonly CityStreetBuilding[],
  hubs: readonly { x: number; y: number }[],
  reserved: readonly { x: number; y: number; footprint: readonly [number, number]; building?: boolean }[]
): void {
  const grid = createAvatarWalkabilityGrid(world);
  const { width, height } = world;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (isNexusHomesteadLot(x, y)) grid.blocked[y * width + x] = 1;
  }
  for (const item of reserved) {
    const [w,h] = item.footprint;
    for (let y=item.y-Math.floor(h/2); y<item.y-Math.floor(h/2)+h; y++)
      for (let x=item.x-Math.floor(w/2); x<item.x-Math.floor(w/2)+w; x++)
        if (x>=0 && y>=0 && x<width && y<height) grid.blocked[y*width+x]=1;
  }
  const index = (x: number, y: number) => y * width + x;
  const walkable = (x: number, y: number) => isAvatarCellWalkableInGrid(grid, { x, y });
  const pave = (x: number, y: number) => {
    if (walkable(x, y) && !isNexusHomesteadLot(x, y) && world.tiles[y]?.[x] === 'grass') world.tiles[y]![x] = 'sand';
  };

  // The two cross-town avenues have a three-cell carriageway. Side streets
  // retain their narrower scale. Clip against actual footprints and waterways.
  for (const route of NEXUS_CITY_SAND_ROUTES.slice(0, 2)) {
    for (const sample of sampleNexusCitySpline(route, 32)) {
      const x = Math.round(sample.x), y = Math.round(sample.y);
      for (const [dx, dy] of [[0,0], ...NEIGHBORS] as const) pave(x + dx, y + dy);
    }
  }

  // Build the district street sections before connecting their components.
  // Sidewalks share the same clipped footprint and never cover water or lots.
  const streetCells: Array<{ x: number; y: number; sidewalk: boolean }> = [];
  for (const section of NEXUS_STREET_SECTIONS) {
    const [x0, y0] = section.from, [x1, y1] = section.to;
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let step = 0; step <= steps; step++) {
      const x = x0 + Math.sign(x1 - x0) * step;
      const y = y0 + Math.sign(y1 - y0) * step;
      if (!walkable(x, y) || isNexusHomesteadLot(x, y)) continue;
      pave(x, y);
      streetCells.push({ x, y, sidewalk: section.sidewalk });
    }
  }
  for (const { x, y, sidewalk } of streetCells) {
    if (!sidewalk) continue;
    for (const [dx, dy] of NEIGHBORS) {
      const nx = x + dx, ny = y + dy;
      if (walkable(nx, ny) && !isNexusHomesteadLot(nx, ny) && world.tiles[ny]?.[nx] === 'grass') {
        world.tiles[ny]![nx] = 'stone';
      }
    }
  }

  // Paved courts and building aprons form continuous blocks around the streets.
  // Keep vegetation, water, existing carriageways and player lots intact.
  const court = (left: number, top: number, w: number, h: number): void => {
    for (let y = top; y < top + h; y++) for (let x = left; x < left + w; x++) {
      if (walkable(x, y) && !isNexusHomesteadLot(x, y) && world.tiles[y]?.[x] === 'grass') {
        world.tiles[y]![x] = 'stone';
      }
    }
  };
  for (const [x, y, w, h] of NEXUS_PUBLIC_COURTS) court(x, y, w, h);
  for (const item of [...buildings, ...reserved.filter(item => item.building)]) {
    const [w, h] = item.footprint;
    court(item.x - Math.floor(w / 2) - 2, item.y - Math.floor(h / 2) - 2, w + 4, h + 5);
  }

  const network = new Uint8Array(width * height);
  const isStreet = (x: number, y: number) =>
    world.tiles[y]?.[x] === 'sand' || world.tiles[y]?.[x] === 'stone';
  const seed = { x: 61, y: 60 };
  const connected: number[] = [];
  if (walkable(seed.x, seed.y)) {
    network[index(seed.x, seed.y)] = 1;
    connected.push(index(seed.x, seed.y));
  }
  let floodCursor = 0;
  const expandNetwork = (): void => {
    for (; floodCursor < connected.length; floodCursor++) {
      const cell = connected[floodCursor]!, x = cell % width, y = Math.floor(cell / width);
      for (const [dx, dy] of NEIGHBORS) {
        const nx = x + dx, ny = y + dy, ni = index(nx, ny);
        if (walkable(nx, ny) && !network[ni] && isStreet(nx, ny)) {
          network[ni] = 1;
          connected.push(ni);
        }
      }
    }
  };
  expandNetwork();

  // Search from an entrance or hub to the connected network. Existing roads
  // are preferred by stopping at the first connected cell. Cardinal steps
  // ensure the raster route is actually traversable.
  const connect = (starts: readonly { x: number; y: number }[]): void => {
    const parent = new Int32Array(width * height).fill(-2);
    const queue: number[] = [];
    for (const { x, y } of starts) {
      if (!walkable(x, y)) continue;
      const i = index(x, y);
      if (parent[i] !== -2) continue;
      parent[i] = -1;
      queue.push(i);
    }
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const cell = queue[cursor]!, x = cell % width, y = Math.floor(cell / width);
      if (network[cell]) {
        let current = cell;
        while (current !== -1) {
          const px = current % width, py = Math.floor(current / width);
          pave(px, py);
          if (!network[current]) {
            network[current] = 1;
            connected.push(current);
          }
          current = parent[current]!;
        }
        expandNetwork();
        return;
      }
      for (const [dx, dy] of NEIGHBORS) {
        const nx = x + dx, ny = y + dy, ni = index(nx, ny);
        if (!walkable(nx, ny) || parent[ni] !== -2) continue;
        parent[ni] = cell;
        queue.push(ni);
      }
    }
  };

  // Join every reachable street section to the civic network.
  for (const cell of streetCells) {
    if (!network[index(cell.x, cell.y)]) connect([cell]);
  }

  for (const hub of hubs) {
    const candidates: Array<{ x: number; y: number }> = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (walkable(hub.x + dx, hub.y + dy)) candidates.push({ x: hub.x + dx, y: hub.y + dy });
    }
    candidates.sort((a, b) => Math.hypot(a.x-hub.x,a.y-hub.y) - Math.hypot(b.x-hub.x,b.y-hub.y));
    if (candidates[0]) connect([candidates[0]]);
  }
  for (const building of buildings) {
    const [w, h] = building.footprint;
    const front = building.y - Math.floor(h / 2) + h;
    // The front edge is the pedestrian approach to each canonical interior.
    const doorstep = Array.from({length:w}, (_,i) => ({ x: building.x-Math.floor(w/2)+i, y: front }));
    connect(doorstep);
    for (const point of doorstep) {
      if (walkable(point.x, point.y) && world.tiles[point.y]?.[point.x] === 'grass') {
        world.tiles[point.y]![point.x] = 'stone';
      }
    }
  }
}
