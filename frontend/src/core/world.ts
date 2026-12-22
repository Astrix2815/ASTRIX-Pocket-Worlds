import { isInsideGrid, type GridCell } from './grid';

export const WORLD_SCHEMA_VERSION = 1 as const;
export const DEFAULT_WORLD_WIDTH = 32;
export const DEFAULT_WORLD_HEIGHT = 20;
export const MAX_WORLD_DIMENSION = 128;
export const MAX_WORLD_OBJECTS = 4096;
export const MAX_HISTORY_STEPS = 100;

export const TILE_TYPES = ['grass', 'water', 'stone', 'sand'] as const;
export type TileType = (typeof TILE_TYPES)[number];

export const DECORATION_TYPES = ['tree', 'house', 'flower'] as const;
export type DecorationType = (typeof DECORATION_TYPES)[number];

export type EditorTool = 'select' | 'paint' | 'erase';
export type EditorAsset =
  | { kind: 'tile'; id: TileType }
  | { kind: 'decoration'; id: DecorationType };

export interface PlacedDecoration extends GridCell {
  id: string;
  type: DecorationType;
  rotation: 0 | 90 | 180 | 270;
  scale: number;
}

export interface WorldDocument {
  schemaVersion: typeof WORLD_SCHEMA_VERSION;
  id: string;
  name: string;
  width: number;
  height: number;
  tiles: TileType[][];
  decorations: PlacedDecoration[];
  updatedAt: string;
}

export interface CreateWorldOptions {
  id?: string;
  name?: string;
  width?: number;
  height?: number;
}

const tileTypeSet = new Set<string>(TILE_TYPES);
const decorationTypeSet = new Set<string>(DECORATION_TYPES);
const allowedRotations = new Set<number>([0, 90, 180, 270]);

export function createWorld(options: CreateWorldOptions = {}): WorldDocument {
  const width = options.width ?? DEFAULT_WORLD_WIDTH;
  const height = options.height ?? DEFAULT_WORLD_HEIGHT;
  const name = (options.name ?? 'Little Meadow').trim();
  const id = (options.id ?? 'local-world').trim();

  assertWorldDimensions(width, height);
  if (!name || name.length > 64) {
    throw new RangeError('World name must contain 1–64 characters.');
  }
  if (!id || id.length > 128) {
    throw new RangeError('World id must contain 1–128 characters.');
  }

  return {
    schemaVersion: WORLD_SCHEMA_VERSION,
    id,
    name,
    width,
    height,
    tiles: Array.from({ length: height }, () => Array<TileType>(width).fill('grass')),
    decorations: [],
    updatedAt: new Date().toISOString()
  };
}

export function isValidWorldDocument(value: unknown): value is WorldDocument {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;

  if (candidate.schemaVersion !== WORLD_SCHEMA_VERSION) return false;
  if (typeof candidate.id !== 'string' || candidate.id.trim().length === 0 || candidate.id.length > 128) return false;
  if (typeof candidate.name !== 'string' || candidate.name.trim().length === 0 || candidate.name.length > 64) return false;
  if (!Number.isInteger(candidate.width) || !Number.isInteger(candidate.height)) return false;

  const width = candidate.width as number;
  const height = candidate.height as number;
  if (width < 1 || height < 1 || width > MAX_WORLD_DIMENSION || height > MAX_WORLD_DIMENSION) return false;
  if (typeof candidate.updatedAt !== 'string' || Number.isNaN(Date.parse(candidate.updatedAt))) return false;
  if (!Array.isArray(candidate.tiles) || candidate.tiles.length !== height) return false;

  for (const row of candidate.tiles) {
    if (!Array.isArray(row) || row.length !== width) return false;
    if (!row.every((tile: unknown) => typeof tile === 'string' && tileTypeSet.has(tile))) return false;
  }

  if (!Array.isArray(candidate.decorations) || candidate.decorations.length > MAX_WORLD_OBJECTS) return false;
  const ids = new Set<string>();
  for (const item of candidate.decorations) {
    if (typeof item !== 'object' || item === null) return false;
    const decoration = item as Record<string, unknown>;
    if (typeof decoration.id !== 'string' || decoration.id.length === 0 || decoration.id.length > 128) return false;
    if (ids.has(decoration.id)) return false;
    ids.add(decoration.id);
    if (typeof decoration.type !== 'string' || !decorationTypeSet.has(decoration.type)) return false;
    if (!Number.isInteger(decoration.x) || !Number.isInteger(decoration.y)) return false;
    if (!isInsideGrid({ x: decoration.x as number, y: decoration.y as number }, width, height)) return false;
    if (typeof decoration.rotation !== 'number' || !allowedRotations.has(decoration.rotation)) return false;
    if (typeof decoration.scale !== 'number' || !Number.isFinite(decoration.scale) || decoration.scale < 0.5 || decoration.scale > 2) return false;
  }

  return true;
}

export function parseWorldDocument(serialized: string): WorldDocument {
  const parsed: unknown = JSON.parse(serialized);
  if (!isValidWorldDocument(parsed)) {
    throw new Error('This file is not a supported ASTRIX Pocket Worlds document.');
  }
  return cloneWorld(parsed);
}

export function serializeWorldDocument(world: WorldDocument): string {
  if (!isValidWorldDocument(world)) {
    throw new Error('Cannot export an invalid world document.');
  }
  return JSON.stringify(world, null, 2);
}

export class WorldDocumentStore {
  private document: WorldDocument;
  private undoStack: WorldDocument[] = [];
  private redoStack: WorldDocument[] = [];

  constructor(initialWorld: WorldDocument = createWorld()) {
    if (!isValidWorldDocument(initialWorld)) {
      throw new Error('Initial world document is invalid.');
    }
    this.document = cloneWorld(initialWorld);
  }

  getSnapshot(): WorldDocument {
    return cloneWorld(this.document);
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  setTile(cell: GridCell, tile: TileType): boolean {
    if (!isInsideGrid(cell, this.document.width, this.document.height)) return false;
    if (!tileTypeSet.has(tile)) return false;
    if (this.document.tiles[cell.y][cell.x] === tile) return false;

    const next = cloneWorld(this.document);
    next.tiles[cell.y][cell.x] = tile;
    this.commit(next);
    return true;
  }

  placeDecoration(decoration: PlacedDecoration): boolean {
    if (!isInsideGrid(decoration, this.document.width, this.document.height)) return false;
    if (typeof decoration.id !== 'string' || !decoration.id.trim() || decoration.id.length > 128) return false;
    if (this.document.decorations.some((item) => item.id === decoration.id)) return false;
    if (!decorationTypeSet.has(decoration.type) || !allowedRotations.has(decoration.rotation)) return false;
    if (!Number.isFinite(decoration.scale) || decoration.scale < 0.5 || decoration.scale > 2) return false;
    if (this.document.decorations.length >= MAX_WORLD_OBJECTS) return false;

    const next = cloneWorld(this.document);
    next.decorations.push({ ...decoration });
    this.commit(next);
    return true;
  }

  eraseAt(cell: GridCell): boolean {
    if (!isInsideGrid(cell, this.document.width, this.document.height)) return false;
    const hasDecoration = this.document.decorations.some((item) => item.x === cell.x && item.y === cell.y);
    const currentTile = this.document.tiles[cell.y][cell.x];
    if (!hasDecoration && currentTile === 'grass') return false;

    const next = cloneWorld(this.document);
    next.tiles[cell.y][cell.x] = 'grass';
    next.decorations = next.decorations.filter((item) => item.x !== cell.x || item.y !== cell.y);
    this.commit(next);
    return true;
  }

  undo(): boolean {
    const previous = this.undoStack.pop();
    if (!previous) return false;
    this.redoStack.push(cloneWorld(this.document));
    this.document = previous;
    return true;
  }

  redo(): boolean {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push(cloneWorld(this.document));
    this.document = next;
    return true;
  }

  replace(world: WorldDocument): void {
    if (!isValidWorldDocument(world)) {
      throw new Error('Cannot load an invalid world document.');
    }
    this.document = cloneWorld(world);
    this.undoStack = [];
    this.redoStack = [];
  }

  private commit(next: WorldDocument): void {
    this.undoStack.push(cloneWorld(this.document));
    if (this.undoStack.length > MAX_HISTORY_STEPS) this.undoStack.shift();
    this.redoStack = [];
    next.updatedAt = new Date().toISOString();
    this.document = next;
  }
}

function cloneWorld(world: WorldDocument): WorldDocument {
  return {
    ...world,
    tiles: world.tiles.map((row) => [...row]),
    decorations: world.decorations.map((item) => ({ ...item }))
  };
}

function assertWorldDimensions(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height)
    || width < 1 || height < 1
    || width > MAX_WORLD_DIMENSION || height > MAX_WORLD_DIMENSION) {
    throw new RangeError('World dimensions must be integers between 1 and ' + MAX_WORLD_DIMENSION + '.');
  }
}
