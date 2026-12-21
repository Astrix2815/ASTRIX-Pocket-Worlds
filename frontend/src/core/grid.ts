export interface GridCell {
  x: number;
  y: number;
}

export interface WorldPoint {
  x: number;
  y: number;
}

export function worldToCell(worldX: number, worldY: number, tileSize: number): GridCell {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) {
    throw new TypeError('World coordinates must be finite numbers.');
  }
  if (!Number.isFinite(tileSize) || tileSize <= 0) {
    throw new RangeError('Tile size must be a positive finite number.');
  }

  return {
    x: Math.floor(worldX / tileSize),
    y: Math.floor(worldY / tileSize)
  };
}

export function cellToWorldCenter(cell: GridCell, tileSize: number): WorldPoint {
  if (!Number.isFinite(tileSize) || tileSize <= 0) {
    throw new RangeError('Tile size must be a positive finite number.');
  }
  if (!Number.isInteger(cell.x) || !Number.isInteger(cell.y)) {
    throw new TypeError('Grid cell coordinates must be integers.');
  }

  return {
    x: (cell.x + 0.5) * tileSize,
    y: (cell.y + 0.5) * tileSize
  };
}

export function isInsideGrid(cell: GridCell, width: number, height: number): boolean {
  return Number.isInteger(cell.x)
    && Number.isInteger(cell.y)
    && Number.isInteger(width)
    && Number.isInteger(height)
    && width > 0
    && height > 0
    && cell.x >= 0
    && cell.y >= 0
    && cell.x < width
    && cell.y < height;
}
