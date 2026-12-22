import Phaser from 'phaser';
import { worldToCell, isInsideGrid } from '../core/grid';
import { drawPixelCharacter, isWorldCharacterId } from './world-characters';
import { createMultiverseLobbyWorld } from './multiverse-lobby';
import { getCenteredWorldBounds } from '../core/camera-bounds';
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
import {
  createWorkspace,
  parseWorkspaceDocument,
  serializeWorkspaceDocument,
  WorldCollectionStore
} from '../core/workspace';

const TILE_SIZE = 32;
const WORKSPACE_SAVE_KEY = 'astrix-pocket-worlds:workspace:v1';
const LEGACY_WORLD_SAVE_KEY = 'astrix-pocket-worlds:local-world:v1';

const TILE_COLORS: Record<TileType, number> = {
  grass: 0x75a85b,
  water: 0x4e9eaa,
  stone: 0x929b91,
  sand: 0xd9bd78
};

type ObjectAction =
  | 'duplicate'
  | 'rotate-left'
  | 'rotate-right'
  | 'scale-down'
  | 'scale-up'
  | 'toggle-lock'
  | 'delete';

interface DragState {
  id: string;
  destination: { x: number; y: number };
}

function dispatchWindowEvent<T>(name: string, detail: T): void {
  window.dispatchEvent(new CustomEvent<T>(name, { detail }));
}

function createLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return prefix + '-' + crypto.randomUUID();
  }
  return prefix + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1_000_000).toString(36);
}

export class WorldScene extends Phaser.Scene {
  private workspace = new WorldCollectionStore(createWorkspace(createWorld()));
  private get store(): WorldDocumentStore {
    return this.workspace.getActiveStore();
  }

  private activeTool: EditorTool = 'paint';
  private selectedAsset: EditorAsset = { kind: 'tile', id: 'grass' };
  private selectedDecorationId: string | null = null;
  private dragState: DragState | null = null;

  private tileGraphics!: Phaser.GameObjects.Graphics;
  private decorationLayer!: Phaser.GameObjects.Container;
  private gridGraphics!: Phaser.GameObjects.Graphics;
  private hoverGraphics!: Phaser.GameObjects.Graphics;
  private selectionGraphics!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'WorldScene' });
  }

  create(): void {
    this.tileGraphics = this.add.graphics();
    this.decorationLayer = this.add.container(0, 0);
    this.gridGraphics = this.add.graphics();
    this.hoverGraphics = this.add.graphics();
    this.selectionGraphics = this.add.graphics();

    this.loadLocalDraft();
    this.drawWorld();
    this.updateCameraBounds();
    this.centerCamera();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, this.onPointerWheel);

    window.addEventListener('astrix:tool-change', this.onToolChange);
    window.addEventListener('astrix:asset-change', this.onAssetChange);
    window.addEventListener('astrix:world-save', this.onSaveRequest);
    window.addEventListener('astrix:world-export', this.onExportRequest);
    window.addEventListener('astrix:workspace-export', this.onWorkspaceExportRequest);
    window.addEventListener('astrix:world-import', this.onImportRequest);
    window.addEventListener('astrix:world-undo', this.onUndoRequest);
    window.addEventListener('astrix:world-redo', this.onRedoRequest);
    window.addEventListener('astrix:world-zoom', this.onZoomRequest);
    window.addEventListener('astrix:world-create', this.onWorldCreate);
    window.addEventListener('astrix:world-select', this.onWorldSelect);
    window.addEventListener('astrix:world-rename', this.onWorldRename);
    window.addEventListener('astrix:world-duplicate', this.onWorldDuplicate);
    window.addEventListener('astrix:world-delete', this.onWorldDelete);
    window.addEventListener('astrix:object-action', this.onObjectAction);
    window.addEventListener('astrix:play-start', this.onPlayStart);
    window.addEventListener('astrix:lobby-start', this.onLobbyStart);
    this.input.keyboard?.on('keydown', this.onKeyboardShortcut);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.removeWindowListeners);
    this.emitWorkspaceState();
  }

  private onPointerDown = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.button !== 0) return;

    const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const cell = worldToCell(point.x, point.y, TILE_SIZE);
    const world = this.store.getSnapshot();
    if (!isInsideGrid(cell, world.width, world.height)) return;

    if (this.activeTool === 'select') {
      const decoration = world.decorations.find((item) => item.x === cell.x && item.y === cell.y);
      this.selectedDecorationId = decoration?.id ?? null;
      this.dragState = decoration && !decoration.locked
        ? { id: decoration.id, destination: cell }
        : null;
      this.emitObjectSelection();
      this.drawSelection();
      return;
    }

    this.selectedDecorationId = null;
    this.emitObjectSelection();

    let changed = false;
    if (this.activeTool === 'erase') {
      changed = this.store.eraseAt(cell);
    } else if (this.selectedAsset.kind === 'tile') {
      changed = this.store.setTile(cell, this.selectedAsset.id);
    } else {
      changed = this.store.placeDecoration({
        id: createLocalId('dec'),
        type: this.selectedAsset.id,
        x: cell.x,
        y: cell.y,
        rotation: 0,
        scale: 1,
        locked: false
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

    if (this.dragState && pointer.isDown) {
      this.dragState.destination = cell;
      this.hoverGraphics.lineStyle(3, 0xd5ecb9, 0.95);
      this.hoverGraphics.strokeRect(
        cell.x * TILE_SIZE + 2,
        cell.y * TILE_SIZE + 2,
        TILE_SIZE - 4,
        TILE_SIZE - 4
      );
      return;
    }

    this.hoverGraphics.lineStyle(2, 0xfff0c4, 0.95);
    this.hoverGraphics.strokeRect(
      cell.x * TILE_SIZE + 1,
      cell.y * TILE_SIZE + 1,
      TILE_SIZE - 2,
      TILE_SIZE - 2
    );
  };

  private onPointerUp = (): void => {
    const drag = this.dragState;
    this.dragState = null;
    if (!drag) return;

    if (this.store.moveDecoration(drag.id, drag.destination)) {
      this.afterWorldChange();
    } else {
      this.drawSelection();
    }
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
    if (tool !== 'select' && tool !== 'paint' && tool !== 'erase') return;
    this.activeTool = tool;
    if (tool !== 'select') {
      this.selectedDecorationId = null;
      this.dragState = null;
      this.emitObjectSelection();
      this.drawSelection();
    }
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
    this.persistWorkspace(true);
  };

  private onExportRequest = (): void => {
    const world = this.store.getSnapshot();
    dispatchWindowEvent('astrix:world-export-ready', {
      fileName: world.name,
      serialized: serializeWorldDocument(world)
    });
  };

  private onWorkspaceExportRequest = (): void => {
    dispatchWindowEvent('astrix:workspace-export-ready', {
      fileName: 'astrix-pocket-worlds-workspace',
      serialized: serializeWorkspaceDocument(this.workspace.toDocument())
    });
  };

  private onImportRequest = (event: Event): void => {
    const serialized = (event as CustomEvent<string>).detail;
    if (typeof serialized !== 'string') return;

    try {
      const parsed: unknown = JSON.parse(serialized);
      if (typeof parsed === 'object' && parsed !== null && 'worlds' in parsed) {
        this.workspace.replace(parseWorkspaceDocument(serialized));
        this.selectedDecorationId = null;
        this.afterWorkspaceChange('Workspace imported and validated.');
        return;
      }

      this.store.replace(parseWorldDocument(serialized));
      this.selectedDecorationId = null;
      this.afterWorldChange();
      dispatchWindowEvent('astrix:world-status', { message: 'World imported and validated.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The selected file could not be imported.';
      dispatchWindowEvent('astrix:world-status', { message });
    }
  };

  private onPlayStart = (): void => {
    this.persistWorkspace();
    this.scene.start('PlayScene', { world: this.store.getSnapshot() });
  };

  private onLobbyStart = (): void => {
    this.persistWorkspace();
    this.scene.start('PlayScene', { world: createMultiverseLobbyWorld() });
  };

  private onWorldCreate = (event: Event): void => {
    const requestedName = (event as CustomEvent<string | undefined>).detail;
    const name = typeof requestedName === 'string' && requestedName.trim()
      ? requestedName.trim()
      : 'New World ' + (this.workspace.size + 1);
    const created = this.workspace.create(name, createLocalId('world'));
    if (!created) {
      dispatchWindowEvent('astrix:world-status', { message: 'You have reached the 20-world local limit.' });
      return;
    }
    this.selectedDecorationId = null;
    this.afterWorkspaceChange('Created ' + created.name + '.');
  };

  private onWorldSelect = (event: Event): void => {
    const id = (event as CustomEvent<string>).detail;
    if (!this.workspace.select(id)) return;
    this.selectedDecorationId = null;
    this.afterWorkspaceChange('Opened ' + this.store.getSnapshot().name + '.');
  };

  private onWorldRename = (event: Event): void => {
    const detail = (event as CustomEvent<{ id: string; name: string }>).detail;
    if (!detail || !this.workspace.rename(detail.id, detail.name)) {
      dispatchWindowEvent('astrix:world-status', { message: 'World name was unchanged or invalid.' });
      return;
    }
    this.afterWorkspaceChange('World renamed.');
  };

  private onWorldDuplicate = (event: Event): void => {
    const id = (event as CustomEvent<string>).detail;
    const copy = this.workspace.duplicate(id, createLocalId('world'));
    if (!copy) {
      dispatchWindowEvent('astrix:world-status', { message: 'Could not duplicate this world. Check the 20-world limit or selected world.' });
      return;
    }
    this.selectedDecorationId = null;
    this.afterWorkspaceChange('Duplicated world as ' + copy.name + '.');
  };

  private onWorldDelete = (event: Event): void => {
    const id = (event as CustomEvent<string>).detail;
    if (!this.workspace.delete(id)) {
      dispatchWindowEvent('astrix:world-status', { message: 'Keep at least one world in your workspace.' });
      return;
    }
    this.selectedDecorationId = null;
    this.afterWorkspaceChange('World deleted.');
  };

  private onObjectAction = (event: Event): void => {
    const action = (event as CustomEvent<ObjectAction>).detail;
    const id = this.selectedDecorationId;
    if (!id) return;
    const selected = this.store.getDecoration(id);
    if (!selected) {
      this.selectedDecorationId = null;
      this.emitObjectSelection();
      return;
    }

    let changed = false;
    switch (action) {
      case 'duplicate': {
        const copy = this.store.duplicateDecoration(id, createLocalId('dec'));
        if (copy) {
          this.selectedDecorationId = copy.id;
          changed = true;
        }
        break;
      }
      case 'rotate-left':
        changed = this.store.rotateDecoration(id, -1);
        break;
      case 'rotate-right':
        changed = this.store.rotateDecoration(id, 1);
        break;
      case 'scale-down':
        changed = this.store.setDecorationScale(id, Math.max(0.5, Math.round((selected.scale - 0.1) * 100) / 100));
        break;
      case 'scale-up':
        changed = this.store.setDecorationScale(id, Math.min(2, Math.round((selected.scale + 0.1) * 100) / 100));
        break;
      case 'toggle-lock':
        changed = this.store.setDecorationLocked(id, !selected.locked);
        break;
      case 'delete':
        changed = this.store.deleteDecoration(id);
        if (changed) this.selectedDecorationId = null;
        break;
    }

    if (changed) this.afterWorldChange();
    else this.emitObjectSelection();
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

  private onKeyboardShortcut = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLElement && (
      target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    )) return;

    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 'z') {
      event.preventDefault();
      if (event.shiftKey) this.onRedoRequest();
      else this.onUndoRequest();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key === 'y') {
      event.preventDefault();
      this.onRedoRequest();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;

    if (key === 'v') this.setTool('select');
    if (key === 'b') this.setTool('paint');
    if (key === 'e') this.setTool('erase');
  };

  private setTool(tool: EditorTool): void {
    this.activeTool = tool;
    if (tool !== 'select') {
      this.selectedDecorationId = null;
      this.emitObjectSelection();
      this.drawSelection();
    }
    dispatchWindowEvent('astrix:tool-shortcut', { tool });
  }

  private setZoom(zoom: number): void {
    const bounded = Math.max(0.5, Math.min(2.5, zoom));
    this.cameras.main.setZoom(bounded);
    this.updateCameraBounds();
    dispatchWindowEvent('astrix:zoom-state', { zoom: bounded });
  }

  private afterWorldChange(): void {
    this.persistWorkspace();
    this.drawWorld();
    this.emitWorkspaceState();
  }

  private afterWorkspaceChange(message: string): void {
    this.persistWorkspace();
    this.drawWorld();
    this.updateCameraBounds();
    this.centerCamera();
    this.emitWorkspaceState();
    dispatchWindowEvent('astrix:world-status', { message });
  }

  private persistWorkspace(showMessage = false): void {
    try {
      window.localStorage.setItem(WORKSPACE_SAVE_KEY, serializeWorkspaceDocument(this.workspace.toDocument()));
      if (showMessage) {
        dispatchWindowEvent('astrix:world-status', { message: 'Workspace autosaved in this browser.' });
      }
    } catch {
      dispatchWindowEvent('astrix:world-status', {
        message: 'Local autosave failed. Export the current world JSON as a backup.'
      });
    }
  }

  private drawWorld(): void {
    const world = this.store.getSnapshot();
    this.tileGraphics.clear();
    this.decorationLayer.removeAll(true);
    this.gridGraphics.clear();

    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const tile = world.tiles[y][x];
        this.tileGraphics.fillStyle(TILE_COLORS[tile], 1);
        this.tileGraphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    for (const decoration of world.decorations) {
      this.decorationLayer.add(this.drawDecoration(decoration));
    }

    this.gridGraphics.lineStyle(1, 0x284638, 0.5);
    for (let x = 0; x <= world.width; x += 1) {
      this.gridGraphics.lineBetween(x * TILE_SIZE, 0, x * TILE_SIZE, world.height * TILE_SIZE);
    }
    for (let y = 0; y <= world.height; y += 1) {
      this.gridGraphics.lineBetween(0, y * TILE_SIZE, world.width * TILE_SIZE, y * TILE_SIZE);
    }

    this.drawSelection();
  }

  private drawDecoration(decoration: PlacedDecoration): Phaser.GameObjects.Container {
    const centerX = (decoration.x + 0.5) * TILE_SIZE;
    const centerY = (decoration.y + 0.5) * TILE_SIZE;
    const container = this.add.container(centerX, centerY);
    container.setRotation((decoration.rotation * Math.PI) / 180);
    container.setScale(decoration.scale);

    const graphics = this.add.graphics();
    if (decoration.type === 'tree') {
      graphics.fillStyle(0x79563b, 1);
      graphics.fillRect(-3, 1, 6, 13);
      graphics.fillStyle(0x32694b, 1);
      graphics.fillCircle(0, -5, 12);
      graphics.fillStyle(0x4d8a57, 1);
      graphics.fillCircle(-4, -8, 7);
    } else if (decoration.type === 'portal') {
      graphics.fillStyle(0x17263d, 1);
      graphics.fillRoundedRect(-12, -13, 24, 27, 8);
      graphics.fillStyle(0x9b7bff, 0.24);
      graphics.fillRoundedRect(-8, -10, 16, 22, 6);
      graphics.lineStyle(3, 0x9b7bff, 0.95);
      graphics.strokeRoundedRect(-10, -12, 20, 25, 7);
      graphics.fillStyle(0x55c8e8, 0.9);
      graphics.fillCircle(0, -1, 3);
      graphics.fillStyle(0xf3f1ff, 0.95);
      graphics.fillCircle(-5, -15, 1.4);
      graphics.fillCircle(6, -9, 1.2);
    } else if (decoration.type === 'house') {
      graphics.fillStyle(0xe8d5a1, 1);
      graphics.fillRect(-10, -3, 20, 16);
      graphics.fillStyle(0x9c5f4d, 1);
      graphics.fillTriangle(-13, -13, 0, -3, 13, -13);
      graphics.fillStyle(0x5d4839, 1);
      graphics.fillRect(-3, 4, 6, 9);
    } else if (decoration.type === 'flower') {
      graphics.fillStyle(0x43834f, 1);
      graphics.fillRect(-1, 0, 2, 10);
      graphics.fillStyle(0xf4d27b, 1);
      graphics.fillCircle(0, -2, 4);
      graphics.fillStyle(0xe28b9a, 1);
      graphics.fillCircle(-5, -2, 3);
      graphics.fillCircle(5, -2, 3);
    } else if (decoration.type === 'npc' || isWorldCharacterId(decoration.type)) {
      drawPixelCharacter(graphics, 0, 0, decoration.type === 'npc' ? 'npc_mira' : decoration.type);

    }

    if (decoration.locked) {
      graphics.fillStyle(0x1b2922, 0.95);
      graphics.fillRoundedRect(7, -15, 11, 10, 2);
      graphics.lineStyle(2, 0xe5edcf, 1);
      graphics.strokeRoundedRect(9, -18, 7, 7, 3);
    }

    container.add(graphics);
    return container;
  }

  private drawSelection(): void {
    this.selectionGraphics.clear();
    if (!this.selectedDecorationId) return;
    const selected = this.store.getDecoration(this.selectedDecorationId);
    if (!selected) return;

    this.selectionGraphics.lineStyle(2, selected.locked ? 0xe5bf77 : 0xfff1b8, 1);
    this.selectionGraphics.strokeRect(
      selected.x * TILE_SIZE + 2,
      selected.y * TILE_SIZE + 2,
      TILE_SIZE - 4,
      TILE_SIZE - 4
    );
  }

  private centerCamera(): void {
    const world = this.store.getSnapshot();
    this.setZoom(1);
    this.cameras.main.centerOn(
      (world.width * TILE_SIZE) / 2,
      (world.height * TILE_SIZE) / 2
    );
  }

  private updateCameraBounds(): void {
    const world = this.store.getSnapshot();
    const camera = this.cameras.main;
    const bounds = getCenteredWorldBounds(
      world.width * TILE_SIZE,
      world.height * TILE_SIZE,
      camera.width,
      camera.height,
      camera.zoom
    );
    camera.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
  }

  private emitWorkspaceState(): void {
    const world = this.store.getSnapshot();
    dispatchWindowEvent('astrix:workspace-state', {
      activeWorldId: this.workspace.activeId,
      worlds: this.workspace.list().map((item) => ({
        id: item.id,
        name: item.name,
        updatedAt: item.updatedAt,
        decorationCount: item.decorations.length
      }))
    });
    dispatchWindowEvent('astrix:world-state', {
      id: world.id,
      name: world.name,
      width: world.width,
      height: world.height,
      decorationCount: world.decorations.length
    });
    dispatchWindowEvent('astrix:history-state', {
      canUndo: this.store.canUndo,
      canRedo: this.store.canRedo
    });
    this.emitObjectSelection();
  }

  private emitObjectSelection(): void {
    const decoration = this.selectedDecorationId
      ? this.store.getDecoration(this.selectedDecorationId)
      : undefined;
    dispatchWindowEvent('astrix:object-selection', decoration ?? null);
    this.drawSelection();
  }

  private loadLocalDraft(): void {
    const workspaceRaw = window.localStorage.getItem(WORKSPACE_SAVE_KEY);
    if (workspaceRaw) {
      try {
        this.workspace.replace(parseWorkspaceDocument(workspaceRaw));
        return;
      } catch {
        dispatchWindowEvent('astrix:world-status', {
          message: 'Saved workspace was invalid. Attempting recovery from the previous single-world backup.'
        });
      }
    }

    const legacyRaw = window.localStorage.getItem(LEGACY_WORLD_SAVE_KEY);
    if (legacyRaw) {
      try {
        this.workspace.replace(createWorkspace(parseWorldDocument(legacyRaw)));
        this.persistWorkspace();
        dispatchWindowEvent('astrix:world-status', { message: 'Recovered your previous world into the new workspace format.' });
        return;
      } catch {
        dispatchWindowEvent('astrix:world-status', { message: 'Previous local draft could not be recovered; a fresh world was opened.' });
      }
    }
  }

  private removeWindowListeners = (): void => {
    window.removeEventListener('astrix:tool-change', this.onToolChange);
    window.removeEventListener('astrix:asset-change', this.onAssetChange);
    window.removeEventListener('astrix:world-save', this.onSaveRequest);
    window.removeEventListener('astrix:world-export', this.onExportRequest);
    window.removeEventListener('astrix:workspace-export', this.onWorkspaceExportRequest);
    window.removeEventListener('astrix:world-import', this.onImportRequest);
    window.removeEventListener('astrix:world-undo', this.onUndoRequest);
    window.removeEventListener('astrix:world-redo', this.onRedoRequest);
    window.removeEventListener('astrix:world-zoom', this.onZoomRequest);
    window.removeEventListener('astrix:world-create', this.onWorldCreate);
    window.removeEventListener('astrix:world-select', this.onWorldSelect);
    window.removeEventListener('astrix:world-rename', this.onWorldRename);
    window.removeEventListener('astrix:world-duplicate', this.onWorldDuplicate);
    window.removeEventListener('astrix:world-delete', this.onWorldDelete);
    window.removeEventListener('astrix:object-action', this.onObjectAction);
    window.removeEventListener('astrix:play-start', this.onPlayStart);
    window.removeEventListener('astrix:lobby-start', this.onLobbyStart);
    this.input.keyboard?.off('keydown', this.onKeyboardShortcut);
  };
}
