import type Phaser from 'phaser';
import './styles.css';
import type { EditorAsset, EditorTool } from './core/world';
import { detectCharacterImageMime, readCharacterImageDimensions, validateCharacterImage, sanitizeCharacterImageName, formatImageBytes } from './core/character-image';
import { deleteCharacterImage, listCharacterImages, saveCharacterImage } from './storage/characterAssetStore';

function dispatch<T>(name: string, detail: T): void {
  window.dispatchEvent(new CustomEvent<T>(name, { detail }));
}

function setPressed(
  buttons: NodeListOf<HTMLButtonElement>,
  activeButton: HTMLButtonElement,
  activeClass: 'tool-button-active' | 'asset-card-active' | 'asset-tab-active'
): void {
  for (const button of buttons) {
    const active = button === activeButton;
    button.classList.toggle(activeClass, active);
    button.setAttribute('aria-pressed', String(active));
  }
}

const gameContainer = document.querySelector<HTMLDivElement>('#game-canvas');
if (!gameContainer) throw new Error('Missing #game-canvas mount element.');

document.documentElement.dataset.editorReady = 'false';
const startupControls = document.querySelectorAll<HTMLButtonElement>(
  '#create-world, #create-world-sidebar, #rename-world, #duplicate-world, #delete-world, ' +
  '#save-button, #export-button, #workspace-export-button, #import-button, [data-tool], [data-asset-kind], [data-category], [data-zoom], [data-object-action]'
);
for (const control of startupControls) control.disabled = true;
const worldSelect = document.querySelector<HTMLSelectElement>('#world-select');
if (worldSelect) worldSelect.disabled = true;

let game: Phaser.Game | undefined;

async function bootGame(): Promise<void> {
  try {
    const [{ default: PhaserRuntime }, { WorldScene }] = await Promise.all([
      import('phaser'),
      import('./game/WorldScene')
    ]);

    game = new PhaserRuntime.Game({
      title: 'ASTRIX Pocket Worlds',
      version: '0.1.0',
      type: PhaserRuntime.AUTO,
      parent: gameContainer,
      width: 1024,
      height: 768,
      backgroundColor: '#192923',
      pixelArt: true,
      disableContextMenu: true,
      fps: { limit: 60 },
      scale: {
        mode: PhaserRuntime.Scale.RESIZE,
        width: 1024,
        height: 768,
        parent: gameContainer,
        autoCenter: PhaserRuntime.Scale.CENTER_BOTH
      },
      scene: [WorldScene]
    });
  } catch (error) {
    console.error('ASTRIX Pocket Worlds failed to start.', error);
    setStatus('The game engine could not start. Refresh this page to try again.');
  }
}

void bootGame();

const toolButtons = document.querySelectorAll<HTMLButtonElement>('[data-tool]');
for (const button of toolButtons) {
  button.addEventListener('click', () => {
    const tool = button.dataset.tool as EditorTool;
    setPressed(toolButtons, button, 'tool-button-active');
    dispatch('astrix:tool-change', tool);
  });
}

const assetButtons = document.querySelectorAll<HTMLButtonElement>('[data-asset-kind]');
for (const button of assetButtons) {
  button.addEventListener('click', () => {
    const kind = button.dataset.assetKind;
    const id = button.dataset.assetId;
    if (!id || (kind !== 'tile' && kind !== 'decoration')) return;
    setPressed(assetButtons, button, 'asset-card-active');
    dispatch('astrix:asset-change', { kind, id } as EditorAsset);
  });
}

const categoryButtons = document.querySelectorAll<HTMLButtonElement>('[data-category]');
const assetGrid = document.querySelector<HTMLDivElement>('#asset-grid');
const assetCatalog = {
  terrain: [
    { kind: 'tile', id: 'grass', label: 'Grass', preview: 'preview-grass' },
    { kind: 'tile', id: 'water', label: 'Water', preview: 'preview-water' },
    { kind: 'tile', id: 'stone', label: 'Stone', preview: 'preview-stone' },
    { kind: 'tile', id: 'sand', label: 'Sand', preview: 'preview-sand' }
  ],
  nature: [
    { kind: 'decoration', id: 'tree', label: 'Tree', preview: 'preview-tree' },
    { kind: 'decoration', id: 'flower', label: 'Flower', preview: 'preview-flower' }
  ],
  buildings: [
    { kind: 'decoration', id: 'house', label: 'House', preview: 'preview-house' }
  ]
} as const;

for (const button of categoryButtons) {
  button.addEventListener('click', () => {
    const category = button.dataset.category as keyof typeof assetCatalog;
    const items = assetCatalog[category];
    if (!items || !assetGrid) return;

    setPressed(categoryButtons, button, 'asset-tab-active');
    assetGrid.replaceChildren();
    for (const item of items) {
      const assetButton = document.createElement('button');
      assetButton.className = 'asset-card';
      assetButton.type = 'button';
      assetButton.dataset.assetKind = item.kind;
      assetButton.dataset.assetId = item.id;
      assetButton.setAttribute('aria-pressed', 'false');

      const preview = document.createElement('span');
      preview.className = 'asset-preview ' + item.preview;
      preview.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = item.label;
      assetButton.append(preview, label);
      assetButton.addEventListener('click', () => {
        const asset = { kind: item.kind, id: item.id } as EditorAsset;
        const currentButtons = assetGrid.querySelectorAll<HTMLButtonElement>('[data-asset-kind]');
        setPressed(currentButtons, assetButton, 'asset-card-active');
        dispatch('astrix:asset-change', asset);
      });
      assetGrid.append(assetButton);
    }

    const firstAssetButton = assetGrid.querySelector<HTMLButtonElement>('[data-asset-kind]');
    const firstItem = items[0];
    if (firstAssetButton && firstItem) {
      setPressed(assetGrid.querySelectorAll<HTMLButtonElement>('[data-asset-kind]'), firstAssetButton, 'asset-card-active');
      dispatch('astrix:asset-change', { kind: firstItem.kind, id: firstItem.id } as EditorAsset);
    }
  });
}

document.querySelector<HTMLButtonElement>('#save-button')?.addEventListener('click', () => dispatch('astrix:world-save', true));

document.querySelector<HTMLButtonElement>('#create-world')?.addEventListener('click', () => dispatch('astrix:world-create', undefined));
document.querySelector<HTMLButtonElement>('#create-world-sidebar')?.addEventListener('click', () => dispatch('astrix:world-create', undefined));
document.querySelector<HTMLButtonElement>('#duplicate-world')?.addEventListener('click', () => {
  const active = document.querySelector<HTMLSelectElement>('#world-select')?.value;
  if (active) dispatch('astrix:world-duplicate', active);
});
document.querySelector<HTMLButtonElement>('#rename-world')?.addEventListener('click', () => {
  const active = document.querySelector<HTMLSelectElement>('#world-select')?.value;
  const currentName = document.querySelector<HTMLElement>('#world-name')?.textContent ?? '';
  if (!active) return;
  const requested = window.prompt('Rename this world (1–64 characters)', currentName);
  if (requested !== null) dispatch('astrix:world-rename', { id: active, name: requested });
});
document.querySelector<HTMLButtonElement>('#delete-world')?.addEventListener('click', () => {
  const active = document.querySelector<HTMLSelectElement>('#world-select')?.value;
  const currentName = document.querySelector<HTMLElement>('#world-name')?.textContent ?? 'this world';
  if (!active) return;
  if (window.confirm('Delete "' + currentName + '" from this browser? This cannot be undone.')) {
    dispatch('astrix:world-delete', active);
  }
});

document.querySelector<HTMLSelectElement>('#world-select')?.addEventListener('change', (event) => {
  const select = event.currentTarget as HTMLSelectElement;
  dispatch('astrix:world-select', select.value);
});

document.querySelectorAll<HTMLButtonElement>('[data-object-action]').forEach((button) => {
  button.addEventListener('click', () => {
    const action = button.dataset.objectAction;
    if (action) dispatch('astrix:object-action', action);
  });
});
document.querySelector<HTMLButtonElement>('#export-button')?.addEventListener('click', () => dispatch('astrix:world-export', true));
document.querySelector<HTMLButtonElement>('#workspace-export-button')?.addEventListener('click', () => dispatch('astrix:workspace-export', true));
document.querySelector<HTMLButtonElement>('#undo-button')?.addEventListener('click', () => dispatch('astrix:world-undo', true));
document.querySelector<HTMLButtonElement>('#redo-button')?.addEventListener('click', () => dispatch('astrix:world-redo', true));

const importInput = document.querySelector<HTMLInputElement>('#import-file');
document.querySelector<HTMLButtonElement>('#import-button')?.addEventListener('click', () => importInput?.click());
importInput?.addEventListener('change', async () => {
  const file = importInput.files?.[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    setStatus('Import rejected: JSON file must be 5 MB or smaller.');
    importInput.value = '';
    return;
  }
  try {
    dispatch('astrix:world-import', await file.text());
  } catch {
    setStatus('Could not read the selected file.');
  } finally {
    importInput.value = '';
  }
});

const characterUploadButton = document.querySelector<HTMLButtonElement>('#character-upload-button');
const characterImageInput = document.querySelector<HTMLInputElement>('#character-image-file');
const characterImageGrid = document.querySelector<HTMLDivElement>('#character-image-grid');
const characterImageStatus = document.querySelector<HTMLElement>('#character-image-status');
const characterImageCount = document.querySelector<HTMLElement>('#character-image-count');
const characterImageObjectUrls = new Set<string>();

function setCharacterImageStatus(message: string, isError = false): void {
  if (!characterImageStatus) return;
  characterImageStatus.textContent = message;
  characterImageStatus.dataset.state = isError ? 'error' : 'ready';
}

async function renderCharacterImages(): Promise<void> {
  if (!characterImageGrid) return;
  for (const url of characterImageObjectUrls) URL.revokeObjectURL(url);
  characterImageObjectUrls.clear();
  try {
    const records = await listCharacterImages();
    if (characterImageCount) characterImageCount.textContent = records.length + ' / 20';
    characterImageGrid.replaceChildren();
    for (const record of records) {
      const card = document.createElement('article');
      card.className = 'character-image-card';
      const preview = document.createElement('img');
      preview.className = 'character-image-preview';
      preview.alt = '';
      preview.loading = 'lazy';
      const objectUrl = URL.createObjectURL(record.blob);
      characterImageObjectUrls.add(objectUrl);
      preview.src = objectUrl;
      const details = document.createElement('div');
      details.className = 'character-image-details';
      const name = document.createElement('strong');
      name.textContent = record.fileName;
      const metadata = document.createElement('small');
      metadata.textContent = record.width + ' × ' + record.height + ' · ' + formatImageBytes(record.byteSize);
      details.append(name, metadata);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'character-image-remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + record.fileName);
      remove.addEventListener('click', async () => {
        remove.disabled = true;
        try {
          await deleteCharacterImage(record.id);
          await renderCharacterImages();
          setCharacterImageStatus('Image removed from this browser.');
        } catch {
          remove.disabled = false;
          setCharacterImageStatus('Could not remove this image. Browser storage may be unavailable.', true);
        }
      });
      card.append(preview, details, remove);
      characterImageGrid.append(card);
    }
    if (records.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'character-image-empty';
      empty.textContent = 'No character images yet.';
      characterImageGrid.append(empty);
    }
  } catch {
    setCharacterImageStatus('Local image storage is unavailable in this browser.', true);
  }
}

characterUploadButton?.addEventListener('click', () => characterImageInput?.click());
characterImageInput?.addEventListener('change', async () => {
  const file = characterImageInput.files?.[0];
  if (!file) return;
  characterUploadButton && (characterUploadButton.disabled = true);
  try {
    if (file.size > 8 * 1024 * 1024) throw new Error('Image rejected: each image must be 8 MB or smaller.');
    const imageBytes = new Uint8Array(await file.arrayBuffer());
    const detectedMime = detectCharacterImageMime(imageBytes.subarray(0, 12));
    if (!detectedMime) throw new Error('Unsupported image. Use a real PNG, JPEG or WebP file.');
    const headerDimensions = readCharacterImageDimensions(imageBytes, detectedMime);
    if (!headerDimensions) throw new Error('Image dimensions could not be verified from the file header.');
    const headerValidation = validateCharacterImage({
      fileName: file.name,
      declaredMime: file.type,
      detectedMime,
      byteSize: file.size,
      width: headerDimensions.width,
      height: headerDimensions.height
    });
    if (!headerValidation.ok) throw new Error(headerValidation.message);
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error('The image could not be decoded. Try exporting it as PNG, JPG or WebP.');
    }
    const decodedValidation = validateCharacterImage({
      fileName: file.name,
      declaredMime: file.type,
      detectedMime,
      byteSize: file.size,
      width: bitmap.width,
      height: bitmap.height
    });
    bitmap.close();
    if (!decodedValidation.ok) throw new Error(decodedValidation.message);
    await saveCharacterImage({
      fileName: sanitizeCharacterImageName(file.name),
      mimeType: decodedValidation.mimeType,
      byteSize: file.size,
      width: decodedValidation.width,
      height: decodedValidation.height,
      blob: file
    });
    await renderCharacterImages();
    setCharacterImageStatus('Image imported safely and saved in this browser.');
  } catch (error) {
    setCharacterImageStatus(error instanceof Error ? error.message : 'Image import failed.', true);
  } finally {
    if (characterUploadButton) characterUploadButton.disabled = false;
    characterImageInput.value = '';
  }
});
void renderCharacterImages();

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-zoom]')) {
  button.addEventListener('click', () => dispatch('astrix:world-zoom', button.dataset.zoom));
}

window.addEventListener('astrix:world-status', (event) => {
  const detail = (event as CustomEvent<{ message: string }>).detail;
  if (detail?.message) setStatus(detail.message);
});
window.addEventListener('astrix:workspace-state', (event) => {
  document.documentElement.dataset.editorReady = 'true';
  for (const control of startupControls) control.disabled = false;
  if (worldSelect) worldSelect.disabled = false;

  const detail = (event as CustomEvent<{
    activeWorldId: string;
    worlds: Array<{ id: string; name: string; updatedAt: string; decorationCount: number }>;
  }>).detail;
  if (!detail) return;

  const select = document.querySelector<HTMLSelectElement>('#world-select');
  const list = document.querySelector<HTMLDivElement>('#world-list');
  const count = document.querySelector<HTMLElement>('#world-count');
  const active = detail.worlds.find((world) => world.id === detail.activeWorldId);
  if (select) {
    select.replaceChildren();
    for (const world of detail.worlds) {
      const option = document.createElement('option');
      option.value = world.id;
      option.textContent = world.name;
      option.selected = world.id === detail.activeWorldId;
      select.append(option);
    }
  }
  if (count) count.textContent = String(detail.worlds.length).padStart(2, '0') + ' WORLDS';
  if (list) {
    list.replaceChildren();
    for (const world of detail.worlds) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'world-card' + (world.id === detail.activeWorldId ? ' world-card-active' : '');
      card.dataset.worldId = world.id;
      card.setAttribute('aria-current', world.id === detail.activeWorldId ? 'page' : 'false');

      const preview = document.createElement('span');
      preview.className = 'world-card-preview';
      preview.setAttribute('aria-hidden', 'true');
      for (let index = 0; index < 3; index += 1) preview.append(document.createElement('i'));

      const copy = document.createElement('span');
      copy.className = 'world-card-copy';
      const title = document.createElement('strong');
      title.textContent = world.name;
      const subtitle = document.createElement('small');
      subtitle.textContent = world.decorationCount + ' decorations';
      copy.append(title, subtitle);

      const activeDot = document.createElement('span');
      activeDot.className = 'active-dot';
      activeDot.setAttribute('aria-hidden', 'true');
      card.append(preview, copy, activeDot);
      card.addEventListener('click', () => dispatch('astrix:world-select', world.id));
      list.append(card);
    }
  }
  if (active) {
    const title = document.querySelector<HTMLElement>('#world-name');
    if (title) title.textContent = active.name;
  }

  const createButtons = [
    document.querySelector<HTMLButtonElement>('#create-world'),
    document.querySelector<HTMLButtonElement>('#create-world-sidebar')
  ];
  for (const button of createButtons) if (button) button.disabled = detail.worlds.length >= 20;

  const deleteButton = document.querySelector<HTMLButtonElement>('#delete-world');
  if (deleteButton) deleteButton.disabled = detail.worlds.length <= 1;
  const renameButton = document.querySelector<HTMLButtonElement>('#rename-world');
  if (renameButton) renameButton.disabled = !active;
  const duplicateButton = document.querySelector<HTMLButtonElement>('#duplicate-world');
  if (duplicateButton) duplicateButton.disabled = detail.worlds.length >= 20;
});

window.addEventListener('astrix:object-selection', (event) => {
  const detail = (event as CustomEvent<{
    id: string; type: string; x: number; y: number; rotation: number; scale: number; locked?: boolean
  } | null>).detail;
  const panel = document.querySelector<HTMLElement>('#object-inspector');
  const name = document.querySelector<HTMLElement>('#object-name');
  const details = document.querySelector<HTMLElement>('#object-details');
  const lockState = document.querySelector<HTMLElement>('#object-lock-state');
  if (!panel) return;
  panel.hidden = !detail;
  if (!detail) return;
  if (name) name.textContent = detail.type.charAt(0).toUpperCase() + detail.type.slice(1);
  if (details) details.textContent = 'Tile ' + (detail.x + 1) + ', ' + (detail.y + 1) + ' · ' + detail.rotation + '° · ' + detail.scale.toFixed(1) + '×';
  if (lockState) lockState.textContent = detail.locked ? 'LOCKED' : 'EDITABLE';

  const lockButton = document.querySelector<HTMLButtonElement>('[data-object-action="toggle-lock"]');
  if (lockButton) lockButton.textContent = detail.locked ? 'Unlock' : 'Lock';
  for (const action of ['rotate-left', 'rotate-right', 'scale-down', 'scale-up', 'duplicate', 'delete']) {
    const button = document.querySelector<HTMLButtonElement>('[data-object-action="' + action + '"]');
    if (button) button.disabled = Boolean(detail.locked);
  }
  if (lockButton) lockButton.disabled = false;
});

window.addEventListener('astrix:world-state', (event) => {
  const detail = (event as CustomEvent<{ name: string; width: number; height: number; decorationCount: number }>).detail;
  if (!detail) return;
  const name = document.querySelector<HTMLElement>('#world-name');
  const dimensions = document.querySelector<HTMLElement>('#world-dimensions');
  const count = document.querySelector<HTMLElement>('#object-count');
  if (name) name.textContent = detail.name;
  if (dimensions) dimensions.textContent = detail.width + ' × ' + detail.height + ' tiles';
  if (count) count.textContent = detail.decorationCount + ' decorations';
});
window.addEventListener('astrix:history-state', (event) => {
  const detail = (event as CustomEvent<{ canUndo: boolean; canRedo: boolean }>).detail;
  const undo = document.querySelector<HTMLButtonElement>('#undo-button');
  const redo = document.querySelector<HTMLButtonElement>('#redo-button');
  if (undo) undo.disabled = !detail?.canUndo;
  if (redo) redo.disabled = !detail?.canRedo;
});
window.addEventListener('astrix:zoom-state', (event) => {
  const detail = (event as CustomEvent<{ zoom: number }>).detail;
  const label = document.querySelector<HTMLElement>('#zoom-level');
  if (label && detail) label.textContent = Math.round(detail.zoom * 100) + '%';
});
window.addEventListener('astrix:tool-shortcut', (event) => {
  const detail = (event as CustomEvent<{ tool: EditorTool }>).detail;
  const button = document.querySelector<HTMLButtonElement>('[data-tool="' + detail?.tool + '"]');
  if (button) {
    setPressed(toolButtons, button, 'tool-button-active');
    dispatch('astrix:tool-change', detail.tool);
  }
});
window.addEventListener('astrix:workspace-export-ready', (event) => {
  const detail = (event as CustomEvent<{ fileName: string; serialized: string }>).detail;
  if (!detail) return;
  const url = URL.createObjectURL(new Blob([detail.serialized], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = detail.fileName + '.astrix-workspace.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  setStatus('Full workspace backup exported.');
});

window.addEventListener('astrix:world-export-ready', (event) => {
  const detail = (event as CustomEvent<{ fileName: string; serialized: string }>).detail;
  if (!detail) return;
  const safeName = detail.fileName.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'world';
  const url = URL.createObjectURL(new Blob([detail.serialized], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName + '.astrix-world.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  setStatus('World JSON exported. Keep a backup somewhere safe.');
});

function setStatus(message: string): void {
  const state = document.querySelector<HTMLElement>('#save-state');
  if (state) state.textContent = message;
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => game?.destroy(true));
}
