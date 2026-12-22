import {
  createWorld as createWorldDocument,
  isValidWorldDocument,
  WorldDocumentStore,
  type WorldDocument
} from './world';

export const WORKSPACE_SCHEMA_VERSION = 1 as const;
export const MAX_WORLDS_PER_WORKSPACE = 20;
export const MAX_WORKSPACE_CHARACTERS = 5 * 1024 * 1024;

export interface WorkspaceDocument {
  schemaVersion: typeof WORKSPACE_SCHEMA_VERSION;
  activeWorldId: string;
  worlds: WorldDocument[];
  updatedAt: string;
}

export function createWorkspace(initialWorld: WorldDocument = createWorldDocument()): WorkspaceDocument {
  if (!isValidWorldDocument(initialWorld)) throw new Error('Initial world is invalid.');
  return {
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    activeWorldId: initialWorld.id,
    worlds: [cloneWorld(initialWorld)],
    updatedAt: new Date().toISOString()
  };
}

export function isValidWorkspaceDocument(value: unknown): value is WorkspaceDocument {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.schemaVersion !== WORKSPACE_SCHEMA_VERSION) return false;
  if (typeof candidate.activeWorldId !== 'string' || !candidate.activeWorldId.trim()) return false;
  if (typeof candidate.updatedAt !== 'string' || Number.isNaN(Date.parse(candidate.updatedAt))) return false;
  if (!Array.isArray(candidate.worlds) || candidate.worlds.length < 1 || candidate.worlds.length > MAX_WORLDS_PER_WORKSPACE) return false;

  const ids = new Set<string>();
  for (const world of candidate.worlds) {
    if (!isValidWorldDocument(world) || ids.has(world.id)) return false;
    ids.add(world.id);
  }
  return ids.has(candidate.activeWorldId);
}

export function parseWorkspaceDocument(serialized: string): WorkspaceDocument {
  if (serialized.length > MAX_WORKSPACE_CHARACTERS) {
    throw new RangeError('Workspace file exceeds the 5 MB safety limit.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error('Workspace file contains invalid JSON.');
  }
  if (!isValidWorkspaceDocument(parsed)) {
    throw new Error('This file is not a supported ASTRIX Pocket Worlds workspace.');
  }
  return cloneWorkspace(parsed);
}

export function serializeWorkspaceDocument(workspace: WorkspaceDocument): string {
  if (!isValidWorkspaceDocument(workspace)) {
    throw new Error('Cannot save an invalid workspace.');
  }
  const serialized = JSON.stringify(workspace);
  if (serialized.length > MAX_WORKSPACE_CHARACTERS) {
    throw new RangeError('Workspace exceeds the 5 MB local storage safety limit.');
  }
  return serialized;
}

export class WorldCollectionStore {
  private stores = new Map<string, WorldDocumentStore>();
  private activeWorldId: string;

  constructor(initial: WorkspaceDocument = createWorkspace()) {
    if (!isValidWorkspaceDocument(initial)) throw new Error('Initial workspace is invalid.');
    for (const world of initial.worlds) this.stores.set(world.id, new WorldDocumentStore(world));
    this.activeWorldId = initial.activeWorldId;
  }

  get activeId(): string {
    return this.activeWorldId;
  }

  get size(): number {
    return this.stores.size;
  }

  list(): WorldDocument[] {
    return [...this.stores.values()].map((store) => store.getSnapshot());
  }

  getActiveStore(): WorldDocumentStore {
    const store = this.stores.get(this.activeWorldId);
    if (!store) throw new Error('Active world is missing from the workspace.');
    return store;
  }

  getActiveWorld(): WorldDocument {
    return this.getActiveStore().getSnapshot();
  }

  select(id: string): boolean {
    if (!this.stores.has(id) || id === this.activeWorldId) return false;
    this.activeWorldId = id;
    return true;
  }

  create(name: string, id: string): WorldDocument | undefined {
    if (this.stores.size >= MAX_WORLDS_PER_WORKSPACE) return undefined;
    if (this.stores.has(id)) return undefined;
    const world = createWorldDocument({ id, name });
    this.stores.set(id, new WorldDocumentStore(world));
    this.activeWorldId = id;
    return cloneWorld(world);
  }

  rename(id: string, name: string): boolean {
    return this.stores.get(id)?.rename(name) ?? false;
  }

  duplicate(id: string, newId: string, newName?: string): WorldDocument | undefined {
    if (this.stores.size >= MAX_WORLDS_PER_WORKSPACE || this.stores.has(newId)) return undefined;
    const source = this.stores.get(id)?.getSnapshot();
    if (!source || !newId.trim() || newId.length > 128) return undefined;

    const name = newName ?? (source.name.length > 57 ? source.name.slice(0, 57) + ' Copy' : source.name + ' Copy');
    if (!name.trim() || name.length > 64) return undefined;
    const copy: WorldDocument = {
      ...cloneWorld(source),
      id: newId,
      name: name.trim(),
      updatedAt: new Date().toISOString()
    };
    this.stores.set(newId, new WorldDocumentStore(copy));
    this.activeWorldId = newId;
    return cloneWorld(copy);
  }

  delete(id: string, fallbackId?: string): boolean {
    if (!this.stores.has(id) || this.stores.size <= 1) return false;
    this.stores.delete(id);
    if (this.activeWorldId === id) {
      this.activeWorldId = fallbackId && this.stores.has(fallbackId)
        ? fallbackId
        : this.stores.keys().next().value as string;
    }
    return true;
  }

  toDocument(): WorkspaceDocument {
    const document: WorkspaceDocument = {
      schemaVersion: WORKSPACE_SCHEMA_VERSION,
      activeWorldId: this.activeWorldId,
      worlds: this.list(),
      updatedAt: new Date().toISOString()
    };
    if (!isValidWorkspaceDocument(document)) throw new Error('Workspace failed validation before saving.');
    return document;
  }

  replace(document: WorkspaceDocument): void {
    if (!isValidWorkspaceDocument(document)) throw new Error('Cannot replace with an invalid workspace.');
    const next = new Map<string, WorldDocumentStore>();
    for (const world of document.worlds) next.set(world.id, new WorldDocumentStore(world));
    this.stores = next;
    this.activeWorldId = document.activeWorldId;
  }
}

function cloneWorld(world: WorldDocument): WorldDocument {
  return {
    ...world,
    tiles: world.tiles.map((row) => [...row]),
    decorations: world.decorations.map((decoration) => ({
      ...decoration,
      locked: decoration.locked ?? false
    }))
  };
}

function cloneWorkspace(workspace: WorkspaceDocument): WorkspaceDocument {
  return {
    ...workspace,
    worlds: workspace.worlds.map(cloneWorld)
  };
}
