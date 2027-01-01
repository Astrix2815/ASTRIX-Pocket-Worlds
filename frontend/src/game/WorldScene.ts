import Phaser from 'phaser';
import { quantizePixelColor } from './pixel-art-palette';
import { isInsideGrid } from '../core/grid';
import { drawWorldDecoration, WORLD_ART_STYLE } from './world-art';
import { createMultiverseLobbyWorld } from './multiverse-lobby';
import { getCenteredWorldBounds } from '../core/camera-bounds';
import {
  drawNexusIsoGroundShadow,
  drawNexusIsoTileCliffs,
  drawNexusIsoTileTop,
  NEXUS_ISO_BASE_GRASS_COLOR,
  getNexusIsoWorldBounds,
  getWorldTerrainElevationLevel,
  nexusGridToIso,
  nexusIsoDepth,
  nexusIsoToGrid,
  getWorldProjectionMode,
  NEXUS_2_5D_STYLE
} from './nexus-city-projection';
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

const TILE_SIZE = WORLD_ART_STYLE.tileSize;
const WORKSPACE_SAVE_KEY = 'astrix-pocket-worlds:workspace:v1';
const LEGACY_WORLD_SAVE_KEY = 'astrix-pocket-worlds:local-world:v1';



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

  private worldBaseGraphics!: Phaser.GameObjects.Graphics;
  private tileGraphics!: Phaser.GameObjects.Graphics;
  private decorationLayer!: Phaser.GameObjects.Container;
  private gridGraphics!: Phaser.GameObjects.Graphics;
  private hoverGraphics!: Phaser.GameObjects.Graphics;
  private selectionGraphics!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'WorldScene' });
  }

  create(): void {
    // Keep the editor's observable projection contract in sync with its
    // isometric renderer; PlayScene publishes the same contract on entry.
    const projectionMode = getWorldProjectionMode('editor');
    document.documentElement.dataset.worldProjectionMode = projectionMode;
    document.documentElement.dataset.worldProjectionStyle = projectionMode === 'isometric'
      ? NEXUS_2_5D_STYLE.id
      : 'orthographic-editor';
    document.documentElement.dataset.worldProjectionSurface = 'editor';

    this.worldBaseGraphics = this.add.graphics().setDepth(-3);
    this.tileGraphics = this.add.graphics().setDepth(-2);
    this.decorationLayer = this.add.container(0, 0).setDepth(0);
    this.gridGraphics = this.add.graphics().setDepth(-1);
    this.hoverGraphics = this.add.graphics().setDepth(5);
    this.selectionGraphics = this.add.graphics().setDepth(6);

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
    const world = this.store.getSnapshot();
    const cell = this.getEditorCellAt(point.x,point.y,world);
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
    const world = this.store.getSnapshot();
    const cell = this.getEditorCellAt(point.x,point.y,world);

    this.hoverGraphics.clear();
    if (!isInsideGrid(cell, world.width, world.height)) return;

    if (this.dragState && pointer.isDown) {
      this.dragState.destination = cell;
      this.drawCellOutline(this.hoverGraphics,cell,quantizePixelColor(0xd5ecb9));
      return;
    }

    this.drawCellOutline(this.hoverGraphics,cell,quantizePixelColor(0xfff0c4));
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
    this.worldBaseGraphics.clear();
    this.tileGraphics.clear();
    const mapCorners=[
      nexusGridToIso(0,0,0,world.height),
      nexusGridToIso(world.width,0,0,world.height),
      nexusGridToIso(world.width,world.height,0,world.height),
      nexusGridToIso(0,world.height,0,world.height)
    ].map(point=>new Phaser.Math.Vector2(point.x,point.y));
    this.worldBaseGraphics.fillStyle(NEXUS_ISO_BASE_GRASS_COLOR,1);
    this.worldBaseGraphics.fillPoints(mapCorners,true);
    this.decorationLayer.removeAll(true);
    this.gridGraphics.clear();

    // Editor and gameplay now share the same 64×32 display projection. The
    // world document remains on its original 32px logical grid.
    for (let diagonal = 0; diagonal < world.width + world.height - 1; diagonal += 1) {
      const startX = Math.max(0, diagonal - world.height + 1);
      const endX = Math.min(world.width - 1, diagonal);
      for (let x = startX; x <= endX; x += 1) {
        const y = diagonal - x;
        const tile = world.tiles[y]?.[x] ?? 'grass';
        const neighbours = {
          north: world.tiles[y - 1]?.[x],
          east: world.tiles[y]?.[x + 1],
          south: world.tiles[y + 1]?.[x],
          west: world.tiles[y]?.[x - 1]
        };
        const elevation = getWorldTerrainElevationLevel(x + 0.5,y + 0.5,tile,false);
        const center = nexusGridToIso(x + 0.5,y + 0.5,elevation,world.height);
        drawNexusIsoTileTop(this.tileGraphics,center.x,center.y,tile,x,y,neighbours,'summer',false);
        drawNexusIsoTileCliffs(this.tileGraphics,x,y,tile,neighbours.east,neighbours.south,world.height,'summer',false);
      }
    }

    for (const decoration of [...world.decorations].sort((a,b)=>(a.x+a.y)-(b.x+b.y))) {
      this.decorationLayer.add(this.drawDecoration(decoration,world.height));
    }

    this.gridGraphics.lineStyle(1,quantizePixelColor(0x71849a),0.24);
    for(let y=0;y<world.height;y+=1){
      for(let x=0;x<world.width;x+=1){
        const tile=world.tiles[y]?.[x]??'grass';
        const elevation=getWorldTerrainElevationLevel(x+0.5,y+0.5,tile,false);
        const corners=[
          nexusGridToIso(x,y,elevation,world.height),
          nexusGridToIso(x+1,y,elevation,world.height),
          nexusGridToIso(x+1,y+1,elevation,world.height),
          nexusGridToIso(x,y+1,elevation,world.height)
        ];
        for(let edge=0;edge<4;edge+=1){
          const a=corners[edge]!,b=corners[(edge+1)%4]!;
          this.gridGraphics.lineBetween(a.x,a.y,b.x,b.y);
        }
      }
    }

    this.drawSelection();
  }

  private getEditorCellAt(
    screenX:number,
    screenY:number,
    world:ReturnType<WorldDocumentStore['getSnapshot']>
  ):{x:number;y:number}{
    // Solve the inverse against the supported terrain levels. This avoids
    // picking the wrong cell at the vertical edge of a raised stone platform.
    for(const elevation of [0,0.5,1]){
      const candidate=nexusIsoToGrid(screenX,screenY,world.height,elevation);
      const x=Math.floor(candidate.x),y=Math.floor(candidate.y);
      if(x<0||y<0||x>=world.width||y>=world.height)continue;
      const tile=world.tiles[y]?.[x];
      const actual=getWorldTerrainElevationLevel(x+0.5,y+0.5,tile,false);
      if(Math.abs(actual-elevation)<0.001)return {x,y};
    }
    const fallback=nexusIsoToGrid(screenX,screenY,world.height,0);
    return {x:Math.floor(fallback.x),y:Math.floor(fallback.y)};
  }

  private drawCellOutline(
    graphics:Phaser.GameObjects.Graphics,
    cell:{x:number;y:number},
    color:number
  ):void{
    const world=this.store.getSnapshot();
    const tile=world.tiles[cell.y]?.[cell.x];
    const elevation=getWorldTerrainElevationLevel(cell.x+0.5,cell.y+0.5,tile,false);
    const corners=[
      nexusGridToIso(cell.x,cell.y,elevation,world.height),
      nexusGridToIso(cell.x+1,cell.y,elevation,world.height),
      nexusGridToIso(cell.x+1,cell.y+1,elevation,world.height),
      nexusGridToIso(cell.x,cell.y+1,elevation,world.height)
    ];
    graphics.lineStyle(2,color,0.95);
    for(let index=0;index<4;index+=1){
      const a=corners[index]!,b=corners[(index+1)%4]!;
      graphics.lineBetween(a.x,a.y,b.x,b.y);
    }
  }

  private drawDecoration(decoration: PlacedDecoration,mapHeight:number): Phaser.GameObjects.Container {
    const tile=this.store.getSnapshot().tiles[decoration.y]?.[decoration.x];
    const elevation=getWorldTerrainElevationLevel(decoration.x+0.5,decoration.y+0.5,tile,false);
    const point=nexusGridToIso(decoration.x+0.5,decoration.y+0.5,elevation,mapHeight);
    const container = this.add.container(point.x, point.y);
    container.setDepth(nexusIsoDepth((decoration.x+0.5)*TILE_SIZE,(decoration.y+0.5)*TILE_SIZE)+2);
    container.setRotation((decoration.rotation * Math.PI) / 180);
    container.setScale(decoration.scale);

    const graphics = this.add.graphics();
    drawNexusIsoGroundShadow(
      graphics,0,3,decoration.type==='house'?44:24,decoration.type==='house'?12:8,0x263a35,0.28
    );
    drawWorldDecoration(graphics, decoration.type, 0, 0, decoration.id);

    if (decoration.locked) {
      graphics.fillStyle(quantizePixelColor(0x1b2922), 1);
      graphics.fillRect(7, -15, 12, 10);
      graphics.fillStyle(quantizePixelColor(0xe5edcf), 1);
      graphics.fillRect(9, -18, 2, 7);
      graphics.fillRect(15, -18, 2, 7);
      graphics.fillRect(9, -18, 8, 2);
    }

    container.add(graphics);
    return container;
  }

  private drawSelection(): void {
    this.selectionGraphics.clear();
    if (!this.selectedDecorationId) return;
    const selected = this.store.getDecoration(this.selectedDecorationId);
    if (!selected) return;

    const color = quantizePixelColor(selected.locked ? 0xe5bf77 : 0xfff1b8);
    this.drawCellOutline(this.selectionGraphics,{x:selected.x,y:selected.y},color);
  }

  private centerCamera(): void {
    const world = this.store.getSnapshot();
    this.setZoom(1);
    const bounds=getNexusIsoWorldBounds(world.width,world.height);
    this.cameras.main.centerOn(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  }

  private updateCameraBounds(): void {
    const world = this.store.getSnapshot();
    const camera = this.cameras.main;
    const isoBounds=getNexusIsoWorldBounds(world.width,world.height);
    const bounds = getCenteredWorldBounds(
      isoBounds.width,
      isoBounds.height,
      camera.width,
      camera.height,
      camera.zoom
    );
    camera.setBounds(isoBounds.x+bounds.x,isoBounds.y+bounds.y,bounds.width,bounds.height);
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
