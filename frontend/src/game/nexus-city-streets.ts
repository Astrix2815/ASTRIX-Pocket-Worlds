import { getNexusBuildingDoorstepCandidates } from './nexus-building-access';
import { isNexusHomesteadLot, NEXUS_CITY_COURTS, NEXUS_STREET_SECTIONS } from './nexus-city-block-plan';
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
  reserved: readonly { id?: string; x: number; y: number; footprint: readonly [number, number]; building?: boolean }[]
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
  const pave = (x: number, y: number, surface: 'sand' | 'stone' = 'sand') => {
    if (walkable(x, y) && !isNexusHomesteadLot(x, y) && world.tiles[y]?.[x] === 'grass') world.tiles[y]![x] = surface;
  };

  // Keep the two cross-town avenues and Market Street to their one-cell carriageways.
  // Their 2.5D edge treatment supplies visual width; widening the collision
  // surface into adjacent cells erased the planted frontage strips and made
  // entire blocks read as empty paved plazas.
  for (const routeIndex of [0,1,3]) {
    const route=NEXUS_CITY_SAND_ROUTES[routeIndex];
    if(!route)continue;
    for (const sample of sampleNexusCitySpline(route, 32)) {
      pave(Math.round(sample.x), Math.round(sample.y));
    }
  }

  // Render only the authored carriageways and stone alleys as paved surfaces.
  // The remaining fine-grain sections stay walkable grass footpaths: this keeps
  // the neighbourhood network usable without turning every block into a road grid.
  // A sidewalk is a single planted-edge strip on one side of the lane, never a
  // four-direction expansion that creates a broad paved band at every crossing.
  const streetCells: Array<{ x: number; y: number; sidewalk: boolean; sidewalkDx?:number; sidewalkDy?:number }> = [];
  for (const section of NEXUS_STREET_SECTIONS) {
    // Unspecified local connectors remain grass paths. Only surfaces
    // explicitly authored for main avenues, market lanes and hardstands pave.
    if (section.surface === undefined) continue;
    const [x0, y0] = section.from, [x1, y1] = section.to;
    const dx=x1-x0,dy=y1-y0;
    const [sidewalkDx,sidewalkDy]=Math.abs(dx)>=Math.abs(dy)?[0,1] as const:[1,0] as const;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    // Long surfaced sections recreate the old block-grid even when the
    // primary splines are narrowed. Keep only short stone hardstands and
    // compact gravel links; the main avenues are painted separately above.
    if(section.surface==='stone'&&steps>10)continue;
    if(section.surface==='sand'&&steps>14)continue;
    for (let step = 0; step <= steps; step++) {
      const x = x0 + Math.sign(dx) * step;
      const y = y0 + Math.sign(dy) * step;
      if (!walkable(x, y) || isNexusHomesteadLot(x, y)) continue;
      pave(x, y, section.surface);
      streetCells.push({ x, y, sidewalk: section.sidewalk, sidewalkDx, sidewalkDy });
    }
  }
  for (const { x, y, sidewalk, sidewalkDx=0, sidewalkDy=0 } of streetCells) {
    if (!sidewalk) continue;
    const nx=x+sidewalkDx,ny=y+sidewalkDy;
    if (walkable(nx, ny) && !isNexusHomesteadLot(nx, ny) && world.tiles[ny]?.[nx] === 'grass') {
      world.tiles[ny]![nx] = 'stone';
    }
  }

  // Market and civic courts are paved. Garden courts retain planted centers
  // surrounded by walkable paths, and nature clearings retain a green core.
  // Existing routes, water, homesteads and building footprints are preserved.
  for (const { bounds: [left, top, w, h], kind } of NEXUS_CITY_COURTS) {
    for (let y = top; y < top + h; y++) for (let x = left; x < left + w; x++) {
      if (!walkable(x, y) || isNexusHomesteadLot(x, y)) continue;
      const u = (x - left + 0.5 - w / 2) / (w / 2);
      const v = (y - top + 0.5 - h / 2) / (h / 2);
      const radius = Math.hypot(u, v);
      let surface: 'sand' | 'stone' | undefined;
      if (kind === 'garden' || kind === 'clearing') {
        if (radius >= 0.65 && radius <= 1.06) surface = 'sand';
        if (kind === 'clearing' && Math.abs(u - v) < 0.19 && radius < 0.8) surface = 'sand';
      } else if (kind === 'terrace') {
        // Terraces are framed gardens with a narrow walkable rim and a small
        // stone viewing pad, not solid paved ellipses.
        if (radius >= 0.82 && radius <= 1.06) surface = 'sand';
        else if (radius <= 0.44) surface = 'stone';
      } else if (kind === 'market') {
        // Market courts are walkable public rooms, not solid paved rectangles.
        // Keep a slim perimeter promenade, a single central trading aisle and
        // compact vendor hardstands; leave planted breathing pockets between
        // stalls so the six-district city reads as an inhabited neighbourhood.
        // Each vendor court gets only two compact 2×2 display pads. The
        // perimeter remains planted and the continuous market spine supplies
        // circulation; repeating a full rim + cross aisle in every pocket court
        // created a checkerboard of intersecting stone strips.
        const vendorPad = (
          (x >= left + 2 && x <= left + 3 && y >= top + 1 && y <= top + 2) ||
          (x >= left + w - 4 && x <= left + w - 3 && y >= top + h - 3 && y <= top + h - 2)
        );
        if (vendorPad) surface = 'stone';
      } else {
        // A civic garden keeps a compact stone cross and medallion, with broad
        // planted quadrants around the World Tree and community seating.
        const centralCross=Math.abs(u)<=0.14||Math.abs(v)<=0.16;
        const centralMedallion=radius<=0.34;
        if (centralCross||centralMedallion) surface='stone';
        else if (radius>=0.82&&radius<=1.06) surface='sand';
      }
      if (!surface) continue;
      pave(x, y, surface);
      streetCells.push({ x, y, sidewalk: false });
    }
  }

  // A narrow apron defines the street-facing foundations without turning the
  // surrounding gardens into a continuous paved sheet.
  for (const item of [...buildings, ...reserved.filter(item => item.building)]) {
    const [w, h] = item.footprint;
    const left = item.x - Math.floor(w / 2), top = item.y - Math.floor(h / 2);
    for (let y = top - 1; y < top + h + 2; y++) for (let x = left - 1; x < left + w + 1; x++) {
      const front = y >= top + h;
      if (front || x === left - 1 || x === left + w || y === top - 1) pave(x, y, 'stone');
    }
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
          // Connectivity repair is a natural grass footpath, not another paved
          // road. The authored road/court materials remain untouched; this
          // prevents every hub, frontage and local hardstand from spawning its
          // own stone/sand spoke across the neighbourhood.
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
  for (const building of [...buildings, ...reserved.filter(item => item.building)]) {
    const doorstep = getNexusBuildingDoorstepCandidates(building, building.footprint);
    const door = doorstep.find(point => walkable(point.x, point.y));
    // Use the same selected doorway as interaction and return-to-city logic.
    if (door) {
      connect([door]);
      // One compact threshold stone identifies the actual selected doorway.
      // Do not pave every alternative doorstep candidate around the frontage.
      pave(door.x, door.y, 'stone');
    }
  }
}
