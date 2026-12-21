import Phaser from 'phaser';
import { worldToCell, isInsideGrid } from '../core/grid';
import {
  createWorld,
  parseWorldDocument,
  serializeWorldDocument,
  WorldDocumentStore,
  TILE_TYPES,
  DECORATION_TYPES,
  type EditorAsset,
  type EditorTool,
  type TileType,
  type DecorationType,
  type PlacedDecoration
} from '../core/world';

const TILE_SIZE = 32;
const LOCAL_SAVE_KEY = 'astrix-pocket-worlds:local-world:v1';
const TILE_COLORS: Record<TileType, number> = {
  grass: 0x75a85b,
  water: 0x4e9eaa,
  stone: 0x929b91,
  sand: 0xd9bd78
};

function dispatchWindowEvent<T>(name: string, detail: T): void {
  window.dispatchEvent(new CustomEvent<T>(name, { detail }));
}

function createObjectId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'dec-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1_000_000).toString(36);
}

export class WorldScene extends Phaser.Scene {
  private store = new WorldDocumentStore(createWorld());
  private activeTool: EditorTool = 'paint';
  private selectedAsset: EditorAsset = { kind: 'tile', id: 'grass' };
  private tileGraphics!: Phaser.GameObjects.Graphics;
  private decorationGraphics!: Phaser.GameObjects.Graphics;
  private gridGraphics!: Phaser.GameObjects.Graphics;
  private hoverGraphics!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'WorldScene' });
  }

  create(): void {
    this.tileGraphics = this.add.graphics();
    this.decorationGraphics = this.add.graphics();
    this.gridGraphics = this.add.graphics();
    this.hoverGraphics = this.add.graphics();

    this.loadLocalDraft();
    this.drawWorld();
    this.updateCameraBounds();
    this.cameras.main.centerOn(
      (this.store.getSnapshot().width * TILE_SIZE) / 2,
      (this.store.getSnapshot().height * TILE_SIZE) / 2
    );

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, this.onPointerWheel);

    window.addEventListener('astrix:tool-change', this.onToolChange);
    window.addEventListener('astrix:asset-change', this.onAssetChange);
    window.addEventListener('astrix:world-save', this.onSaveRequest);
    window.addEventListener('astrix:world-export', this.onExportRequest);
    window.addEventListener('astrix:world-import', this.onImportRequest);
    window.addEventListener('astrix:world-undo', this.onUndoRequest);
    window.addEventListener('astrix:world-redo', this.onRedoRequest);
    window.addEventListener('astrix:world-zoom', this.onZoomRequest);

    if (this.input.keyboard) {
      this.input.keyboard.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'Z', this.onUndoShortcut);
      this.input.keyboard.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'Y', this.onRedoShortcut);
      this.input.keyboard.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'B', this.onPaintShortcut);
      this.input.keyboard.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'E', this.onEraseShortcut);
      this.input.keyboard.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'V', this.onSelectShortcut);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.removeWindowListeners);
    this.emitWorldState();
  }

  private onPointerDown = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.button !== 0) return;

    const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const cell = worldToCell(point.x, point.y, TILE_SIZE);
    const world = this.store.getSnapshot();
    if (!isInsideGrid(cell, world.width, world.height)) return;

    if (this.activeTool === 'select') {
      dispatchWindowEvent('astrix:cell-selected', cell);
      return;
    }

    let changed = false;
    if (this.activeTool === 'erase') {
      changed = this.store.eraseAt(cell);
    } else if (this.selectedAsset.kind === 'tile') {
      changed = this.store.setTile(cell, this.selectedAsset.id);
    } else {
      changed = this.store.placeDecoration({
        id: createObjectId(),
        type: this.selectedAsset.id,
        x: cell.x,
        y: cell.y,
        rotation: 0,
        scale: 1
      });
    }

    if (changed) this.afterWorldChange();
  };

  private onPointerMove = (pointer: Phaser.Input.Pointer): void => {
    const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const cell = worldToCell(point.x, point.y, TILE_SIZE);
    const world = this.store.getSnapshot();
    this.hoverGraphics.clear();
    if (!isInsideGrid(cell, world.width, world.height)) return;

    this.hoverGraphics.lineStyle(2, 0xfff0c4, 0.95);
    this.hoverGraphics.strokeRect(
      cell.x * TILE_SIZE + 1,
      cell.y * TILE_SIZE + 1,
      TILE_SIZE - 2,
      TILE_SIZE - 2
    );
  };

  private onPointerWheel = (
    _pointer: Phaser.Input.Pointer,
    _currentlyOver: unknown,
    _deltaX: number,
    deltaY: number
  ): void => {
    this.setZoom(this.cameras.main.zoom - Math.sign(deltaY) * 0.1);
  };

  private onToolChange = (event: Event): void => {
    const tool = (event as CustomEvent<EditorTool>).detail;
    if (tool === 'select' || tool === 'paint' || tool === 'erase') this.activeTool = tool;
  };

  private onAssetChange = (event: Event): void => {
    const asset = (event as CustomEvent<EditorAsset>).detail;
    if (!asset || typeof asset.id !== 'string') return;
    if (asset.kind === 'tile' && TILE_TYPES.includes(asset.id as TileType)) {
      this.selectedAsset = { kind: 'tile', id: asset.id as TileType };
    } else if (asset.kind === 'decoration' && DECORATION_TYPES.includes(asset.id as DecorationType)) {
      this.selectedAsset = { kind: 'decoration', id: asset.id as DecorationType };
    }
  };

  private onSaveRequest = (): void => {
    try {
      window.localStorage.setItem(LOCAL_SAVE_KEY, serializeWorldDocument(this.store.getSnapshot()));
      dispatchWindowEvent('astrix:world-status', { message: 'Saved in this browser.' });
    } catch {
      dispatchWindowEvent('astrix:world-status', { message: 'Could not save locally. Export a JSON backup instead.' });
    }
  };

  private onExportRequest = (): void => {
    dispatchWindowEvent('astrix:world-export-ready', {
      fileName: this.store.getSnapshot().name,
      serialized: serializeWorldDocument(this.store.getSnapshot())
    });
  };

  private onImportRequest = (event: Event): void => {
    const serialized = (event as CustomEvent<string>).detail;
    if (typeof serialized !== 'string') return;
    try {
      this.store.replace(parseWorldDocument(serialized));
      this.drawWorld();
      this.updateCameraBounds();
      this.emitWorldState();
      dispatchWindowEvent('astrix:world-status', { message: 'World imported and validated.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The selected file could not be imported.';
      dispatchWindowEvent('astrix:world-status', { message });
    }
  };

  private onUndoRequest = (): void => {
    if (this.store.undo()) this.afterWorldChange();
  };

  private onRedoRequest = (): void => {
    if (this.store.redo()) this.afterWorldChange();
  };

  private onZoomRequest = (event: Event): void => {
    const action = (event as CustomEvent<'in' | 'out' | 'reset'>).detail;
    if (action === 'in') this.setZoom(this.cameras.main.zoom + 0.1);
    if (action === 'out') this.setZoom(this.cameras.main.zoom - 0.1);
    if (action === 'reset') this.setZoom(1);
  };

  private onUndoShortcut = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      this.onUndoRequest();
    }
  };

  private onRedoShortcut = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      this.onRedoRequest();
    }
  };

  private onPaintShortcut = (event: KeyboardEvent): void => {
    if (!event.repeat) this.setTool('paint');
  };

  private onEraseShortcut = (event: KeyboardEvent): void => {
    if (!event.repeat) this.setTool('erase');
  };

  private onSelectShortcut = (event: KeyboardEvent): void => {
    if (!event.repeat) this.setTool('select');
  };

  private setTool(tool: EditorTool): void {
    this.activeTool = tool;
    dispatchWindowEvent('astrix:tool-shortcut', { tool });
  }

  private setZoom(zoom: number): void {
    const bounded = Math.max(0.5, Math.min(2.5, zoom));
    this.cameras.main.setZoom(bounded);
    dispatchWindowEvent('astrix:zoom-state', { zoom: bounded });
  }

  private afterWorldChange(): void {
    this.drawWorld();
    this.emitWorldState();
  }

  private drawWorld(): void {
    const world = this.store.getSnapshot();
    this.tileGraphics.clear();
    this.decorationGraphics.clear();
    this.gridGraphics.clear();

    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const tile = world.tiles[y][x];
        this.tileGraphics.fillStyle(TILE_COLORS[tile], 1);
        this.tileGraphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    for (const decoration of world.decorations) this.drawDecoration(decoration);

    this.gridGraphics.lineStyle(1, 0x284638, 0.5);
    for (let x = 0; x <= world.width; x += 1) {
      this.gridGraphics.lineBetween(x * TILE_SIZE, 0, x * TILE_SIZE, world.height * TILE_SIZE);
    }
    for (let y = 0; y <= world.height; y += 1) {
      this.gridGraphics.lineBetween(0, y * TILE_SIZE, world.width * TILE_SIZE, y * TILE_SIZE);
    }
  }

  private drawDecoration(decoration: PlacedDecoration): void {
    const x = decoration.x * TILE_SIZE;
    const y = decoration.y * TILE_SIZE;
    const centerX = x + TILE_SIZE / 2;
    const centerY = y + TILE_SIZE / 2;
    const graphics = this.decorationGraphics;

    if (decoration.type === 'tree') {
      graphics.fillStyle(0x79563b, 1);
      graphics.fillRect(centerX - 3, centerY + 1, 6, 13);
      graphics.fillStyle(0x32694b, 1);
      graphics.fillCircle(centerX, centerY - 5, 12);
      graphics.fillStyle(0x4d8a57, 1);
      graphics.fillCircle(centerX - 4, centerY - 8, 7);
    } else if (decoration.type === 'house') {
      graphics.fillStyle(0xe8d5a1, 1);
      graphics.fillRect(x + 6, y + 13, 20, 16);
      graphics.fillStyle(0x9c5f4d, 1);
      graphics.fillTriangle(x + 3, y + 15, centerX, y + 3, x + 29, y + 15);
      graphics.fillStyle(0x5d4839, 1);
      graphics.fillRect(centerX - 3, y + 20, 6, 9);
    } else {
      graphics.fillStyle(0x43834f, 1);
      graphics.fillRect(centerX - 1, centerY, 2, 10);
      graphics.fillStyle(0xf4d27b, 1);
      graphics.fillCircle(centerX, centerY - 2, 4);
      graphics.fillStyle(0xe28b9a, 1);
      graphics.fillCircle(centerX - 5, centerY - 2, 3);
      graphics.fillCircle(centerX + 5, centerY - 2, 3);
    }
  }

  private updateCameraBounds(): void {
    const world = this.store.getSnapshot();
    this.cameras.main.setBounds(0, 0, world.width * TILE_SIZE, world.height * TILE_SIZE);
  }

  private emitWorldState(): void {
    const world = this.store.getSnapshot();
    dispatchWindowEvent('astrix:world-state', {
      name: world.name,
      width: world.width,
      height: world.height,
      decorationCount: world.decorations.length
    });
    dispatchWindowEvent('astrix:history-state', {
      canUndo: this.store.canUndo,
      canRedo: this.store.canRedo
    });
  }

  private loadLocalDraft(): void {
    try {
      const raw = window.localStorage.getItem(LOCAL_SAVE_KEY);
      if (raw) this.store.replace(parseWorldDocument(raw));
    } catch {
      dispatchWindowEvent('astrix:world-status', { message: 'Local draft could not be read; a fresh world was opened.' });
    }
  }

  private removeWindowListeners = (): void => {
    window.removeEventListener('astrix:tool-change', this.onToolChange);
    window.removeEventListener('astrix:asset-change', this.onAssetChange);
    window.removeEventListener('astrix:world-save', this.onSaveRequest);
    window.removeEventListener('astrix:world-export', this.onExportRequest);
    window.removeEventListener('astrix:world-import', this.onImportRequest);
    window.removeEventListener('astrix:world-undo', this.onUndoRequest);
    window.removeEventListener('astrix:world-redo', this.onRedoRequest);
    window.removeEventListener('astrix:world-zoom', this.onZoomRequest);
  };
}
