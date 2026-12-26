import { expect, test, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import {
  createAvatarWalkabilityGrid,
  isAvatarCellWalkableInGrid,
  type AvatarDirection,
  type AvatarPosition
} from '../src/core/world-avatar';
import { createMultiverseLobbyWorld, NEXUS_CITY_PREVIEW_DISTRICTS } from '../src/game/multiverse-lobby';
import { getNexusCityBuildingArtCoverage } from '../src/game/nexus-building-sprites';

const NEXUS_CITY_TEST_GRID = createAvatarWalkabilityGrid(createMultiverseLobbyWorld());
const NEXUS_CITY_TEST_DIRECTIONS: readonly { direction: AvatarDirection; dx: number; dy: number }[] = [
  { direction: 'right', dx: 1, dy: 0 },
  { direction: 'down', dx: 0, dy: 1 },
  { direction: 'left', dx: -1, dy: 0 },
  { direction: 'up', dx: 0, dy: -1 }
];

function findNexusPreviewPath(start: AvatarPosition, goal: AvatarPosition, extraBlocked: ReadonlySet<number>): AvatarDirection[] | undefined {
  const width = NEXUS_CITY_TEST_GRID.width;
  const startKey = start.y * width + start.x;
  const goalKey = goal.y * width + goal.x;
  if (startKey === goalKey) return [];
  if (!isAvatarCellWalkableInGrid(NEXUS_CITY_TEST_GRID, goal) || extraBlocked.has(goalKey)) return undefined;

  const queue: AvatarPosition[] = [start];
  const parent = new Map<number, { previous: number; direction: AvatarDirection }>();
  const visited = new Set<number>([startKey]);
  let cursor = 0;
  while (cursor < queue.length) {
    const current = queue[cursor++];
    if (!current) continue;
    const currentKey = current.y * width + current.x;
    for (const step of NEXUS_CITY_TEST_DIRECTIONS) {
      const next = { x: current.x + step.dx, y: current.y + step.dy };
      const key = next.y * width + next.x;
      if (visited.has(key) || extraBlocked.has(key) || !isAvatarCellWalkableInGrid(NEXUS_CITY_TEST_GRID, next)) continue;
      visited.add(key);
      parent.set(key, { previous: currentKey, direction: step.direction });
      if (key === goalKey) {
        const path: AvatarDirection[] = [];
        let trace = goalKey;
        while (trace !== startKey) {
          const link = parent.get(trace);
          if (!link) return undefined;
          path.push(link.direction);
          trace = link.previous;
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return undefined;
}

async function readNexusPlayerPosition(page: Page): Promise<AvatarPosition> {
  const text = await page.locator('#play-position').textContent();
  const match = /Position\s+(\d+),\s*(\d+)/i.exec(text ?? '');
  if (!match) throw new Error('Nexus Preview did not publish a player position.');
  return { x: Number(match[1]) - 1, y: Number(match[2]) - 1 };
}



async function movePlayerThroughFirstOpenDirection(page: Page): Promise<boolean> {
  const position = page.locator('#play-position');
  const initial = await position.textContent();
  // Use the same one-step event emitted by the on-screen D-pad. It is handled
  // by PlayScene directly and does not depend on canvas keyboard focus.
  for (const direction of ['right', 'down', 'left', 'up'] as const) {
    await page.evaluate((value) => {
      window.dispatchEvent(new CustomEvent('astrix:play-move', { detail: value }));
    }, direction);
    await page.waitForTimeout(40);
    if ((await position.textContent()) !== initial) return true;
  }
  return false;
}

async function moveNexusPreviewTo(
  page: Page,
  x: number,
  y: number,
  via?: AvatarPosition
): Promise<void> {
  const goals = via ? [via, { x, y }] : [{ x, y }];
  for (const goal of goals) {
    const temporarilyBlocked = new Set<number>();
    let reached = false;
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const current = await readNexusPlayerPosition(page);
      if (current.x === goal.x && current.y === goal.y) {
        reached = true;
        break;
      }
      const path = findNexusPreviewPath(current, goal, temporarilyBlocked);
      if (!path) throw new Error('No connected Nexus City route from ' +
        current.x + ',' + current.y + ' to ' + goal.x + ',' + goal.y +
        '. Temporarily blocked: ' + [...temporarilyBlocked].join(','));
      const result = await page.evaluate((directions) => {
        const read = (): AvatarPosition => {
          const text = document.querySelector('#play-position')?.textContent ?? '';
          const match = /Position\s+(\d+),\s*(\d+)/i.exec(text);
          if (!match) throw new Error('Nexus Preview did not publish a player position.');
          return { x: Number(match[1]) - 1, y: Number(match[2]) - 1 };
        };
        const deltas: Record<AvatarDirection, { x: number; y: number }> = {
          up: { x: 0, y: -1 }, right: { x: 1, y: 0 },
          down: { x: 0, y: 1 }, left: { x: -1, y: 0 }
        };
        for (const direction of directions) {
          const before = read();
          const delta = deltas[direction];
          const attempted = { x: before.x + delta.x, y: before.y + delta.y };
          window.dispatchEvent(new CustomEvent('astrix:play-move', { detail: direction }));
          const after = read();
          if (after.x === before.x && after.y === before.y) {
            return { blocked: true, position: after, attempted, direction };
          }
        }
        return { blocked: false, position: read(), attempted: null };
      }, path);
      if (result.blocked && result.attempted) {
        temporarilyBlocked.add(result.attempted.y * NEXUS_CITY_TEST_GRID.width + result.attempted.x);
        continue;
      }
      if (result.position.x === goal.x && result.position.y === goal.y) {
        reached = true;
        break;
      }
    }
    const finalPosition = await readNexusPlayerPosition(page);
    expect(finalPosition, 'Nexus Preview should reach ' + goal.x + ',' + goal.y).toEqual(goal);
    expect(reached, 'Nexus Preview route to ' + goal.x + ',' + goal.y + ' should complete').toBe(true);
  }
  await page.waitForTimeout(100);
}

async function seedWorldWithNpc(page: Page, npcId: string): Promise<void> {
  await page.addInitScript((type) => {
    const now = new Date().toISOString();
    const worldId = 'e2e-social-world';
    const world = {
      schemaVersion: 1,
      id: worldId,
      name: 'E2E Social Meadow',
      width: 32,
      height: 20,
      tiles: Array.from({ length: 20 }, () => Array<string>(32).fill('grass')),
      decorations: [{ id: 'e2e-npc', type, x: 16, y: 10, rotation: 0, scale: 1, locked: false }],
      updatedAt: now
    };
    const workspace = { schemaVersion: 1, activeWorldId: worldId, worlds: [world], updatedAt: now };
    localStorage.setItem('astrix-pocket-worlds:workspace:v1', JSON.stringify(workspace));
  }, npcId);
}

async function seedWorldWithDecoration(page: Page, type: 'tree' | 'flower' | 'house'): Promise<void> {
  await page.addInitScript((decorationType) => {
    const now = new Date().toISOString();
    const worldId = 'e2e-inventory-world';
    const world = {
      schemaVersion: 1,
      id: worldId,
      name: 'E2E Inventory Meadow',
      width: 32,
      height: 20,
      tiles: Array.from({ length: 20 }, () => Array<string>(32).fill('grass')),
      decorations: [{ id: 'e2e-resource-node', type: decorationType, x: 16, y: 10, rotation: 0, scale: 1, locked: false }],
      updatedAt: now
    };
    const workspace = { schemaVersion: 1, activeWorldId: worldId, worlds: [world], updatedAt: now };
    localStorage.setItem('astrix-pocket-worlds:workspace:v1', JSON.stringify(workspace));
  }, type);
}

test('starts a usable editor at this viewport and keeps controls operable', async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page).toHaveTitle('ASTRIX Pocket Worlds');

  const canvas = page.locator('#game-canvas canvas');
  await expect(canvas).toBeVisible();
  const canvasSize = await canvas.evaluate((element) => ({
    width: (element as HTMLCanvasElement).width,
    height: (element as HTMLCanvasElement).height,
    rect: element.getBoundingClientRect().toJSON()
  }));
  expect(canvasSize.width).toBeGreaterThan(0);
  expect(canvasSize.height).toBeGreaterThan(0);
  expect(canvasSize.rect.width).toBeGreaterThan(200);
  expect(canvasSize.rect.height).toBeGreaterThan(100);

  const isMobile = testInfo.project.name === 'mobile-chromium';
  const worldSidebar = page.locator('.world-sidebar');
  if (isMobile) {
    await expect(worldSidebar).toBeHidden();
  } else {
    await expect(worldSidebar).toBeVisible();
  }

  await page.locator('[data-category="nature"]').click();
  await expect(page.locator('[data-asset-kind="decoration"][data-asset-id="tree"]'))
    .toHaveAttribute('aria-pressed', 'true');

  await page.locator('[data-tool="erase"]').click();
  await expect(page.locator('[data-tool="erase"]')).toHaveAttribute('aria-pressed', 'true');
  expect(pageErrors).toEqual([]);
});

test('paints a tile, supports undo/redo, saves locally and exports JSON', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  const canvas = page.locator('#game-canvas canvas');
  await expect(canvas).toBeVisible();

  await page.locator('[data-asset-id="water"]').click();
  const canvasBox = await canvas.boundingBox();
  expect(canvasBox).not.toBeNull();
  if (!canvasBox) throw new Error('Editor canvas has no browser layout box.');

  const tapX = canvasBox.x + canvasBox.width / 2;
  const tapY = canvasBox.y + canvasBox.height / 2;
  if (testInfo.project.name === 'mobile-chromium') {
    await page.touchscreen.tap(tapX, tapY);
  } else {
    await page.mouse.click(tapX, tapY);
  }

  const undoButton = page.locator('#undo-button');
  const redoButton = page.locator('#redo-button');
  await expect(undoButton).toBeEnabled();

  await page.locator('#save-button').click();
  const saved = await page.evaluate(() => {
    const serialized = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!serialized) return null;
    const workspace = JSON.parse(serialized) as {
      activeWorldId: string;
      worlds: Array<{ id: string; schemaVersion: number; tiles: string[][] }>;
    };
    return workspace.worlds.find((world) => world.id === workspace.activeWorldId) ?? null;
  });
  expect(saved?.schemaVersion).toBe(1);
  expect(saved?.tiles.flat()).toContain('water');

  await undoButton.click();
  await expect(undoButton).toBeDisabled();
  await expect(redoButton).toBeEnabled();
  await page.locator('#save-button').click();
  const afterUndo = await page.evaluate(() => {
    const serialized = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!serialized) return null;
    const workspace = JSON.parse(serialized) as {
      activeWorldId: string;
      worlds: Array<{ id: string; tiles: string[][] }>;
    };
    return workspace.worlds.find((world) => world.id === workspace.activeWorldId) ?? null;
  });
  expect(afterUndo?.tiles.flat()).not.toContain('water');

  await redoButton.click();
  await page.locator('#save-button').click();
  const afterRedo = await page.evaluate(() => {
    const serialized = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!serialized) return null;
    const workspace = JSON.parse(serialized) as {
      activeWorldId: string;
      worlds: Array<{ id: string; tiles: string[][] }>;
    };
    return workspace.worlds.find((world) => world.id === workspace.activeWorldId) ?? null;
  });
  expect(afterRedo?.tiles.flat()).toContain('water');

  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export-button').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.astrix-world\.json$/);
});


test('creates isolated worlds, renames and duplicates them, then survives reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('#world-select option')).toHaveCount(1);

  await page.locator('#create-world').click();
  await expect(page.locator('#world-select option')).toHaveCount(2);
  const createdId = await page.locator('#world-select').inputValue();
  await expect(page.locator('#world-name')).toHaveText('New World 2');

  const renameDialog = page.waitForEvent('dialog').then((dialog) => dialog.accept('Moon Garden'));
  await page.locator('#rename-world').click();
  await renameDialog;
  await expect(page.locator('#world-name')).toHaveText('Moon Garden');

  await page.locator('#duplicate-world').click();
  await expect(page.locator('#world-select option')).toHaveCount(3);
  await expect(page.locator('#world-name')).toHaveText('Moon Garden Copy');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');

  await expect(page.locator('#world-select option')).toHaveCount(3);
  await expect(page.locator('#world-name')).toHaveText('Moon Garden Copy');

  const workspaceBackup = await page.evaluate(() => localStorage.getItem('astrix-pocket-worlds:workspace:v1'));
  expect(workspaceBackup).not.toBeNull();
  const backupDownloadPromise = page.waitForEvent('download');
  await page.locator('#workspace-export-button').click();
  const backupDownload = await backupDownloadPromise;
  expect(backupDownload.suggestedFilename()).toBe('astrix-pocket-worlds-workspace.astrix-workspace.json');

  const deleteDialog = page.waitForEvent('dialog').then((dialog) => dialog.accept());
  await page.locator('#delete-world').click();
  await deleteDialog;
  await expect(page.locator('#world-select option')).toHaveCount(2);
  await expect(page.locator('#world-name')).toHaveText('Little Meadow');

  await page.locator('#import-file').evaluate((element, serialized) => {
    const input = element as HTMLInputElement;
    const file = new File(
      [serialized],
      'workspace-backup.astrix-workspace.json',
      { type: 'application/json' }
    );
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, workspaceBackup ?? '{}');
  await expect(page.locator('#world-select option')).toHaveCount(3);
  await expect(page.locator('#world-name')).toHaveText('Moon Garden Copy');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('#world-select option')).toHaveCount(3);
  await expect(page.locator('#world-name')).toHaveText('Moon Garden Copy');
  expect(createdId).not.toBe('');
});

test('selects a decoration and exposes object editing controls', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('[data-category="nature"]').click();
  const canvas = page.locator('#game-canvas canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Editor canvas has no layout bounds.');

  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  await page.mouse.click(centerX, centerY);

  await page.locator('[data-tool="select"]').click();
  // The first object is painted into the world-space center tile.
  await page.mouse.click(centerX, centerY);
  await expect(page.locator('#object-inspector')).toBeVisible();
  await expect(page.locator('#object-name')).toHaveText('Tree');
  await page.locator('[data-object-action="rotate-right"]').click();
  await expect(page.locator('#object-details')).toContainText('90°');
  await page.locator('[data-object-action="scale-up"]').click();
  await expect(page.locator('#object-details')).toContainText('1.1×');
  await page.locator('[data-object-action="scale-down"]').click();
  await expect(page.locator('#object-details')).toContainText('1.0×');
  await page.locator('[data-object-action="toggle-lock"]').click();
  await expect(page.locator('#object-lock-state')).toHaveText('LOCKED');
  await expect(page.locator('[data-object-action="delete"]')).toBeDisabled();
  await page.locator('[data-object-action="toggle-lock"]').click();
  await page.locator('[data-object-action="duplicate"]').click();
  await expect(page.locator('#object-details')).toBeVisible();
  await page.locator('[data-object-action="delete"]').click();
  await expect(page.locator('#object-inspector')).toBeHidden();
  const remainingObjects = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!raw) return -1;
    const workspace = JSON.parse(raw) as {
      activeWorldId: string;
      worlds: Array<{ id: string; decorations: unknown[] }>;
    };
    return workspace.worlds.find((world) => world.id === workspace.activeWorldId)?.decorations.length ?? -1;
  });
  expect(remainingObjects).toBe(1);
});


test('drags a selected object to another grid cell and persists the snapped move', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-chromium', 'Pointer drag is covered by the desktop mouse path; mobile tap is covered above.');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('[data-category="nature"]').click();
  const canvas = page.locator('#game-canvas canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Editor canvas has no layout bounds.');

  const startX = bounds.x + bounds.width / 2;
  const startY = bounds.y + bounds.height / 2;
  await page.mouse.click(startX, startY);
  await page.locator('#save-button').click();

  const initial = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!raw) return null;
    const workspace = JSON.parse(raw) as {
      activeWorldId: string;
      worlds: Array<{ id: string; decorations: Array<{ x: number; y: number }> }>;
    };
    return workspace.worlds.find((world) => world.id === workspace.activeWorldId)?.decorations[0] ?? null;
  });
  expect(initial).not.toBeNull();
  if (!initial) throw new Error('Initial object was not autosaved.');

  await page.locator('[data-tool="select"]').click();
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 64, startY, { steps: 5 });
  await page.mouse.up();

  const moved = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!raw) return null;
    const workspace = JSON.parse(raw) as {
      activeWorldId: string;
      worlds: Array<{ id: string; decorations: Array<{ x: number; y: number }> }>;
    };
    return workspace.worlds.find((world) => world.id === workspace.activeWorldId)?.decorations[0] ?? null;
  });
  expect(moved).not.toBeNull();
  expect(moved?.x).toBe(initial.x + 2);
  expect(moved?.y).toBe(initial.y);

  await page.locator('#undo-button').click();
  const afterUndo = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!raw) return null;
    const workspace = JSON.parse(raw) as {
      activeWorldId: string;
      worlds: Array<{ id: string; decorations: Array<{ x: number; y: number }> }>;
    };
    return workspace.worlds.find((world) => world.id === workspace.activeWorldId)?.decorations[0] ?? null;
  });
  expect(afterUndo).toMatchObject({ x: initial.x, y: initial.y });
});


test('Character Studio imports real PNG files, rejects spoofed files and persists the library', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  const input = page.locator('#character-image-file');

  await input.evaluate((element) => {
    const imageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z/D/PwMDAwMTAxQAAC4IAwGyw9v6AAAAAElFTkSuQmCC';
    const binary = atob(imageBase64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const file = new File([bytes], 'tiny-character.png', { type: 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const fileInput = element as HTMLInputElement;
    fileInput.files = transfer.files;
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#character-image-grid')).toContainText('tiny-character.png');
  await expect(page.locator('#character-image-count')).toHaveText('1 / 20');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('#character-image-grid')).toContainText('tiny-character.png');

  await input.evaluate((element) => {
    const file = new File(['<svg></svg>'], 'spoofed.svg', { type: 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const fileInput = element as HTMLInputElement;
    fileInput.files = transfer.files;
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#character-image-status')).toContainText('Unsupported image');
  await expect(page.locator('#character-image-count')).toHaveText('1 / 20');
  await page.getByRole('button', { name: 'Remove tiny-character.png' }).click();
  await expect(page.locator('#character-image-count')).toHaveText('0 / 20');
});


test('Character Studio erases and restores background pixels, saves edits separately and exports transparent PNG', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  const input = page.locator('#character-image-file');
  await input.evaluate((element) => {
    const imageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z/D/PwMDAwMTAxQAAC4IAwGyw9v6AAAAAElFTkSuQmCC';
    const binary = atob(imageBase64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const file = new File([bytes], 'cutout-test.png', { type: 'image/png' });
    const transfer = new DataTransfer(); transfer.items.add(file);
    const fileInput = element as HTMLInputElement; fileInput.files = transfer.files;
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#character-image-grid')).toContainText('cutout-test.png');
  await page.getByRole('button', { name: 'Remove background' }).click();
  await expect(page.locator('#character-cutout-dialog')).toBeVisible();
  await page.locator('#character-brush-size').evaluate((element) => {
    const slider = element as HTMLInputElement;
    slider.value = '180';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const canvas = page.locator('#character-cutout-canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Character cutout canvas has no layout bounds.');
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.locator('#character-cutout-save').click();
  await expect(page.locator('#character-cutout-status')).toContainText('saved locally');
  const erasedAlpha = await canvas.evaluate((element) => {
    const target = element as HTMLCanvasElement;
    return target.getContext('2d')?.getImageData(1, 1, 1, 1).data[3] ?? -1;
  });
  expect(erasedAlpha).toBe(0);
  const exportPromise = page.waitForEvent('download');
  await page.locator('#character-cutout-export').click();
  const download = await exportPromise;
  expect(download.suggestedFilename()).toBe('cutout-test-transparent.png');
  await page.locator('#character-brush-restore').click();
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  const restoredAlpha = await canvas.evaluate((element) => {
    const target = element as HTMLCanvasElement;
    return target.getContext('2d')?.getImageData(1, 1, 1, 1).data[3] ?? -1;
  });
  expect(restoredAlpha).toBe(255);
  await page.locator('#character-cutout-reset').click();
  await expect(page.locator('#character-cutout-status')).toContainText('Restored the untouched original');
  await page.locator('#character-cutout-close').click();
  await expect(page.locator('#character-cutout-dialog')).not.toBeVisible();
  await expect(page.locator('#character-image-grid')).toContainText('cutout-test.png');
});


test('Image Companion inspects a local source image without uploading it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#character-image-file').evaluate((element) => {
    const imageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z/D/PwMDAwMTAxQAAC4IAwGyw9v6AAAAAElFTkSuQmCC';
    const binary = atob(imageBase64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'companion-test.png', { type: 'image/png' }));
    const input = element as HTMLInputElement;
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#character-image-grid')).toContainText('companion-test.png');
  await page.getByRole('button', { name: 'Analyze companion-test.png' }).click();
  const report = page.locator('.character-image-analysis').filter({ hasText: 'Edge looks fairly uniform' });
  await expect(report).toBeVisible();
  await expect(report).toContainText('Transparency 0%');
  await expect(report).toContainText('Edge uniformity 100%');
});


test('Character Studio magic erase removes a connected background color and keeps the original safe', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#character-image-file').evaluate((element) => {
    const imageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z/D/PwMDAwMTAxQAAC4IAwGyw9v6AAAAAElFTkSuQmCC';
    const binary = atob(imageBase64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'magic-fill-test.png', { type: 'image/png' }));
    const input = element as HTMLInputElement;
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#character-image-grid')).toContainText('magic-fill-test.png');
  await page.getByRole('button', { name: 'Remove background' }).click();
  await page.locator('#character-fill-mode').click();
  await expect(page.locator('#character-fill-mode')).toHaveAttribute('aria-pressed', 'true');
  const canvas = page.locator('#character-cutout-canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Magic erase canvas has no layout bounds.');
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  const alpha = await canvas.evaluate((element) => {
    const target = element as HTMLCanvasElement;
    return target.getContext('2d')?.getImageData(1, 1, 1, 1).data[3] ?? -1;
  });
  expect(alpha).toBe(0);
  await expect(page.locator('#character-cutout-status')).toContainText('Magic erase removed');
  await page.locator('#character-cutout-reset').click();
  const restoredAlpha = await canvas.evaluate((element) => {
    const target = element as HTMLCanvasElement;
    return target.getContext('2d')?.getImageData(1, 1, 1, 1).data[3] ?? -1;
  });
  expect(restoredAlpha).toBe(255);
});


test('Character Studio auto edge erase removes a dominant border background locally', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#character-image-file').evaluate((element) => {
    const imageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z/D/PwMDAwMTAxQAAC4IAwGyw9v6AAAAAElFTkSuQmCC';
    const binary = atob(imageBase64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'auto-edge-test.png', { type: 'image/png' }));
    const input = element as HTMLInputElement;
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#character-image-grid')).toContainText('auto-edge-test.png');
  await page.getByRole('button', { name: 'Remove background' }).click();
  await expect(page.locator('#character-cutout-dialog')).toBeVisible();
  const canvas = page.locator('#character-cutout-canvas');
  await canvas.evaluate((element) => {
    const target = element as HTMLCanvasElement;
    target.width = 5;
    target.height = 5;
    const context = target.getContext('2d');
    if (!context) throw new Error('Canvas context unavailable');
    const image = context.createImageData(5, 5);
    for (let y = 0; y < 5; y += 1) for (let x = 0; x < 5; x += 1) {
      const offset = (y * 5 + x) * 4;
      const subject = x >= 1 && x <= 3 && y >= 1 && y <= 3;
      image.data.set(subject ? [220, 45, 45, 255] : [30, 140, 190, 255], offset);
    }
    context.putImageData(image, 0, 0);
  });
  await page.getByRole('button', { name: 'Auto edge erase' }).click();
  const alpha = await canvas.evaluate((element) => {
    const target = element as HTMLCanvasElement;
    const context = target.getContext('2d');
    if (!context) return null;
    return {
      background: context.getImageData(0, 0, 1, 1).data[3],
      subject: context.getImageData(2, 2, 1, 1).data[3]
    };
  });
  expect(alpha).toEqual({ background: 0, subject: 255 });
  await expect(page.locator('#character-cutout-status')).toContainText('border-connected pixels');
});

test('Character Studio runs the pinned MODNet model in a browser Worker and preserves the original', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Run one cold browser model inference per CI workflow; mobile hardware quality is a separate release gate.');
  test.setTimeout(240_000);

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');

  await page.locator('#character-image-file').evaluate(async (element) => {
    const width = 128;
    const height = 128;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not create the model-smoke fixture.');

    const pixels = new Uint8ClampedArray(width * height * 4);
    const centerX = width / 2;
    const headCenterY = 42;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4;
        const wave = Math.round(4 * Math.sin(x * 0.13) + 3 * Math.cos(y * 0.17));
        pixels[offset] = 116 + wave;
        pixels[offset + 1] = 158 + wave;
        pixels[offset + 2] = 184 + wave;
        pixels[offset + 3] = 255;

        const head = ((x - centerX) / 23) ** 2 + ((y - headCenterY) / 29) ** 2 <= 1;
        const shoulders = ((x - centerX) / 46) ** 2 + ((y - 111) / 34) ** 2 <= 1 && y >= 82;
        if (head || shoulders) {
          const texture = ((x * 17 + y * 29) % 7) - 3;
          pixels[offset] = head ? 205 + texture : 52 + texture;
          pixels[offset + 1] = head ? 151 + texture : 94 + texture;
          pixels[offset + 2] = head ? 120 + texture : 132 + texture;
        }
      }
    }
    context.putImageData(new ImageData(pixels, width, height), 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Could not encode the model-smoke fixture.')), 'image/png');
    });
    const file = new File([blob], 'modnet-browser-smoke.png', { type: 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const input = element as HTMLInputElement;
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  await expect(page.locator('#character-image-grid')).toContainText('modnet-browser-smoke.png', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Remove background' }).click();
  await expect(page.locator('#character-cutout-dialog')).toBeVisible();
  await expect(page.locator('#character-ai-remove')).toBeEnabled();

  await page.locator('#character-ai-remove').click();
  const status = page.locator('#character-ai-status');
  await expect(status).toContainText('AI foreground preview ready', { timeout: 210_000 });
  await expect(status).toContainText(/WebGPU|WASM CPU/);

  const matte = await page.locator('#character-cutout-canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not inspect the alpha matte.');
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const alphaValues = new Set<number>();
    let opaquePixels = 0;
    let transparentPixels = 0;
    for (let pixel = 0; pixel < canvas.width * canvas.height; pixel += 1) {
      const alpha = data[pixel * 4 + 3];
      alphaValues.add(alpha);
      if (alpha >= 220) opaquePixels += 1;
      if (alpha <= 24) transparentPixels += 1;
    }
    return { alphaLevels: alphaValues.size, opaquePixels, transparentPixels };
  });
  expect(matte.alphaLevels).toBeGreaterThan(1);
  expect(matte.opaquePixels).toBeGreaterThan(0);
  expect(matte.transparentPixels).toBeGreaterThan(0);

  await page.locator('#character-cutout-reset').click();
  await expect(page.locator('#character-cutout-status')).toContainText('Restored the untouched original');
  const originalAlpha = await page.locator('#character-cutout-canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    return context?.getImageData(64, 64, 1, 1).data[3] ?? -1;
  });
  expect(originalAlpha).toBe(255);
  await page.locator('#character-cutout-close').click();
  await expect(page.locator('#character-image-grid')).toContainText('modnet-browser-smoke.png');
});

test('Play Mode lets the player explore, interact and return to building on desktop and mobile', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');

  await page.locator('[data-category="nature"]').click();
  const canvas = page.locator('#game-canvas canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Editor canvas has no layout bounds.');
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;

  if (testInfo.project.name === 'mobile-chromium') {
    await page.touchscreen.tap(centerX, centerY);
  } else {
    await page.mouse.click(centerX, centerY);
  }
  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('#play-hud')).toBeVisible();

  if (testInfo.project.name === 'mobile-chromium') {
    await page.locator('#play-interact-button').click();
  } else {
    await page.keyboard.press('e');
  }
  await expect(page.locator('#play-status')).toContainText('quiet tree');

  const initialPosition = await page.locator('#play-position').textContent();
  if (testInfo.project.name === 'mobile-chromium') {
    await page.locator('[data-play-move="right"]').click();
  } else {
    // A nearby decoration can block one side of the spawn tile. Probe the four
    // cardinal directions with real held-key input and require one safe route.
    expect(await movePlayerThroughFirstOpenDirection(page)).toBe(true);
  }
  await expect(page.locator('#play-position')).not.toHaveText(initialPosition ?? '');

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await expect(page.locator('#play-hud')).toBeHidden();
  await expect(page.locator('#game-canvas canvas')).toBeVisible();
});

test('places and talks to the first world NPC in Play Mode', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem('astrix-pocket-worlds:language:v1', 'vi'));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('[data-category="nature"]').click();
  const npc = page.locator('[data-asset-kind="decoration"][data-asset-id="npc"]');
  await expect(npc).toBeVisible();
  await npc.click();

  const canvas = page.locator('#game-canvas canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Editor canvas has no browser layout bounds.');
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  if (testInfo.project.name === 'mobile-chromium') await page.touchscreen.tap(centerX, centerY);
  else await page.mouse.click(centerX, centerY);

  await page.locator('#play-mode-button').click();
  await expect(page.locator('#play-hud')).toBeVisible();
  if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');
  await expect(page.locator('#play-status')).toContainText('Mira:');
  await expect(page.locator('#play-status')).toContainText('Hi, traveler!');
  await expect(page.locator('#play-npc-chat')).toBeVisible();
  await expect(page.locator('#play-npc-ai-toggle')).toBeVisible();
  await expect(page.locator('#play-npc-ai-status')).not.toBeEmpty();
  await expect(page.locator('#play-npc-ai-toggle')).toHaveText('Tải AI về thiết bị');
  await page.locator('#play-npc-chat-input').fill('I like blueberry pie.');
  await page.locator('#play-npc-chat-send').click();
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('blueberry pie');
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('Mira');
  await page.locator('[data-npc-hangout="picnic"]').click();
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('picnic');
  await expect(page.locator('#play-npc-chat-rapport')).not.toHaveText('New hello');
  const photoDownload = page.waitForEvent('download');
  await page.locator('[data-npc-hangout="photo"]').click();
  const photo = await photoDownload;
  expect(photo.suggestedFilename()).toMatch(/astrix-pocket-worlds-.*-memory\.png$/);
  await page.locator('[data-play-emote="wave"]').click();
  await expect(page.locator('#play-status')).toContainText('vẫy tay chào lại');
  await page.locator('#play-npc-chat-input').fill('bn oi, mik thik di picnic nha');
  await page.locator('#play-npc-chat-send').click();
  await expect(page.locator('.play-npc-chat-prompts button').first()).toHaveText('Bạn khỏe không?');
  await page.locator('[data-play-emote="wave"]').click();
  await expect(page.locator('#play-status')).toContainText('vẫy tay chào lại');
  await expect(page.locator('#play-world-atmosphere')).not.toBeEmpty();
  await expect(page.locator('#play-atmosphere-overlay')).toBeVisible();

  await page.locator('#play-npc-chat-clear').click();
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('Chào hỏi, hỏi điều bạn tò mò');
  const savedChat = await page.evaluate(() => localStorage.getItem('astrix-pocket-worlds:player-save:v4'));
  expect(savedChat).not.toBeNull();
  expect(JSON.parse(savedChat ?? '{}').npcChat.conversations).not.toHaveProperty('npc_mira');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#play-mode-button').click();
  // Wait for the Phaser scene to attach its interaction listener before
  // dispatching a synthetic event; mobile scene startup can take an extra frame.
  await expect(page.locator('#play-hud')).toBeVisible();
  await expect(page.locator('#play-status')).toContainText('Explore your world');
  // Exercise the interaction event directly after reload. Keyboard and mobile
  // tap behavior are covered by the earlier interaction checks in this test;
  // this assertion focuses on restored NPC chat state without focus timing.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('astrix:play-interact')));
  await expect(page.locator('#play-npc-chat')).toBeVisible();
  await expect(page.locator('.play-npc-chat-heading > strong')).toHaveText('Trò chuyện tự do');
  await expect(page.locator('.play-npc-chat-prompts button').first()).toHaveText('Bạn khỏe không?');
});

test('Character Studio avatar and player name persist with the last safe position per world', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');

  await page.locator('#character-image-file').evaluate((element) => {
    const imageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z/D/PwMDAwMTAxQAAC4IAwGyw9v6AAAAAElFTkSuQmCC';
    const binary = atob(imageBase64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'player-avatar.png', { type: 'image/png' }));
    const input = element as HTMLInputElement;
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#character-image-grid')).toContainText('player-avatar.png');
  await page.getByRole('button', { name: 'Use as player avatar' }).click();

  const selectedAvatar = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    return raw ? (JSON.parse(raw) as { profile: { avatarImageId: string | null; displayName: string } }).profile : null;
  });
  expect(selectedAvatar?.avatarImageId).toBeTruthy();

  const renameDialog = page.waitForEvent('dialog').then((dialog) => dialog.accept('Mira'));
  await page.locator('#player-name-button').click();
  await renameDialog;
  await expect(page.locator('#player-name-button')).toHaveText('Player: Mira');

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-avatar-loaded', 'true');
  await expect(page.locator('#play-player-name')).toHaveText('Playing as Mira');

  const beforeMove = await page.evaluate(() => {
    const workspaceRaw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    const profileRaw = localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    if (!workspaceRaw || !profileRaw) return null;
    const workspace = JSON.parse(workspaceRaw) as { activeWorldId: string };
    const save = JSON.parse(profileRaw) as { profile: { worldPositions: Record<string, { x: number; y: number }> } };
    return save.profile.worldPositions[workspace.activeWorldId] ?? null;
  });
  expect(beforeMove).not.toBeNull();
  if (!beforeMove) throw new Error('Initial player position was not saved.');

  if (testInfo.project.name === 'mobile-chromium') {
    await page.locator('[data-play-move="right"]').click();
  } else {
    // Try the four cardinal routes because the saved spawn can sit beside
    // houses or decorations; collision must block objects, not strand the player.
    expect(await movePlayerThroughFirstOpenDirection(page)).toBe(true);
  }

  const afterMove = await page.evaluate(() => {
    const workspaceRaw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    const profileRaw = localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    if (!workspaceRaw || !profileRaw) return null;
    const workspace = JSON.parse(workspaceRaw) as { activeWorldId: string };
    const save = JSON.parse(profileRaw) as { profile: { worldPositions: Record<string, { x: number; y: number }> } };
    return save.profile.worldPositions[workspace.activeWorldId] ?? null;
  });
  expect(afterMove).not.toBeNull();
  const travelledCells = Math.abs((afterMove?.x ?? beforeMove.x) - beforeMove.x) +
    Math.abs((afterMove?.y ?? beforeMove.y) - beforeMove.y);
  expect(travelledCells).toBeGreaterThan(0);
  expect(travelledCells).toBeLessThanOrEqual(2);

  const savedPositionText = 'Position ' + ((afterMove?.x ?? 0) + 1) + ', ' + ((afterMove?.y ?? 0) + 1);
  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await page.locator('#play-mode-button').click();
  await expect(page.locator('#play-position')).toHaveText(savedPositionText);
  await expect(page.locator('html')).toHaveAttribute('data-avatar-loaded', 'true');
});



test('offers all 80 distinct pixel friends and preserves a placed friend in the world document', async ({ page }) => {
  test.setTimeout(120_000);
  await seedWorldWithNpc(page, 'npc_pip');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('[data-category="characters"]').click();
  const friends = ["npc_mira","npc_pip","npc_mochi","npc_lumi","npc_fern","npc_bram","npc_nori","npc_tofu","npc_kiko","npc_puddle","npc_wisp","npc_sunny","npc_biscuit","npc_pebble","npc_berry","npc_clover","npc_miso","npc_button","npc_sprout","npc_bubbles","npc_comet","npc_maple","npc_cocoa","npc_daisy","npc_socks","npc_marsh","npc_tinsel","npc_ginger","npc_peko","npc_soda","npc_lilac","npc_oreo","npc_moonie","npc_rusty","npc_poppy","npc_sprinkles","npc_kiwi","npc_snowdrop","npc_taffy","npc_rocket","npc_mint","npc_doodle","npc_pancake","npc_ripple","npc_fable","npc_coral","npc_waffle","npc_finch","npc_ember","npc_mallow","npc_sushi","npc_tulip","npc_zuzu","npc_bean","npc_captain","npc_locket","npc_fizz","npc_sable","npc_momo","npc_peep","npc_acorn","npc_moth","npc_bloop","npc_kumo","npc_aster","npc_velvet","npc_saffron","npc_quill","npc_iris","npc_orbit","npc_marina","npc_thistle","npc_cinder","npc_postmark","npc_echo","npc_fennel","npc_sol","npc_mistral","npc_peri","npc_emberly"];
  const visibleFriendCards = await page.locator('[data-asset-id^="npc_"]').evaluateAll((elements) =>
    elements.map((element) => ({
      id: (element as HTMLElement).dataset.assetId ?? '',
      visible: !(element as HTMLElement).hidden && (element as HTMLElement).getClientRects().length > 0
    }))
  );
  expect(visibleFriendCards).toHaveLength(80);
  expect(visibleFriendCards.map((item) => item.id).sort()).toEqual([...friends].sort());
  expect(visibleFriendCards.every((item) => item.visible)).toBe(true);

  const isPipSaved = async () => page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!raw) return false;
    const workspace = JSON.parse(raw) as { activeWorldId: string; worlds: Array<{ id: string; decorations: Array<{ type: string }> }> };
    return workspace.worlds.find((world) => world.id === workspace.activeWorldId)?.decorations.some((decoration) => decoration.type === 'npc_pip') ?? false;
  });
  await expect.poll(isPipSaved).toBe(true);
  await page.locator('#save-button').click();
  await expect(page.locator('#save-state')).toContainText('Workspace autosaved in this browser.');
  await expect.poll(isPipSaved).toBe(true);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect.poll(isPipSaved).toBe(true);
});

test('filters the expanded 80-friend roster by name', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('[data-category="characters"]').click();
  await page.locator('#friend-search').fill('moon');
  await expect(page.locator('[data-asset-id="npc_moonie"]')).toBeVisible();
  await expect(page.locator('[data-asset-id="npc_mira"]')).toBeHidden();
});


test('gathers world resources into the separate player save, keeps nodes one-time and localizes the bag', async ({ page }, testInfo) => {
  await seedWorldWithDecoration(page, 'tree');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#app-language-select').selectOption('vi');
  await page.locator('#play-mode-button').click();
  await expect(page.locator('#play-hud')).toBeVisible();

  const inventoryToggle = page.locator('#play-inventory-toggle');
  await expect(inventoryToggle).toContainText('Túi đồ');
  await inventoryToggle.click();
  await expect(page.locator('#play-inventory-panel')).toBeVisible();
  await expect(page.locator('#play-inventory-title')).toHaveText('Túi đồ');

  if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');
  await expect(page.locator('#play-status')).toContainText('Đã nhặt');
  await expect(page.locator('#play-inventory-items')).toContainText('Gỗ đồng cỏ');
  await expect(page.locator('#play-inventory-items')).toContainText('Lá non');

  const persisted = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    const workspaceRaw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!raw || !workspaceRaw) return null;
    const save = JSON.parse(raw) as { schemaVersion: number; inventory: { items: Record<string, number>; harvestedNodes: string[] } };
    const workspace = JSON.parse(workspaceRaw) as { worlds: Array<{ id: string; inventory?: unknown }> };
    return {
      save,
      worldContainsPlayerInventory: workspace.worlds.some((world) => Object.prototype.hasOwnProperty.call(world, 'inventory'))
    };
  });
  expect(persisted?.save.schemaVersion).toBe(4);
  expect(persisted?.save.inventory.items).toMatchObject({ wood: 1, leaf: 1 });
  expect(persisted?.save.inventory.harvestedNodes).toContain('e2e-inventory-world/e2e-resource-node');
  expect(persisted?.worldContainsPlayerInventory).toBe(false);

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#app-language-select').selectOption('vi');
  await page.locator('#play-mode-button').click();
  await expect(page.locator('#play-hud')).toBeVisible();
  await expect(page.locator('#play-inventory-toggle')).toContainText('2/24');
  if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');
  await expect(page.locator('#play-status')).toContainText('đã thu thập');
  await expect(page.locator('#play-inventory-toggle')).toContainText('2/24');
});

test('character dialogue advances through personal and ambient lines on desktop and mobile', async ({ page }, testInfo) => {
  await seedWorldWithNpc(page, 'npc_mira');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#play-mode-button').click();
  await expect(page.locator('#play-hud')).toBeVisible();

  const interact = async () => {
    if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
    else await page.keyboard.press('e');
  };

  await interact();
  await expect(page.locator('#play-dialogue')).toBeVisible();
  await expect(page.locator('#play-dialogue-speaker')).toHaveText('Mira');
  await expect(page.locator('#play-dialogue-progress')).toContainText('1 / 4');
  await interact();
  await expect(page.locator('#play-dialogue-progress')).toContainText('2 / 4');
  await expect(page.locator('#play-dialogue-line')).toContainText('little map');
  await interact();
  await expect(page.locator('#play-dialogue-progress')).toContainText('3 / 4');
  await interact();
  await expect(page.locator('#play-dialogue-progress')).toContainText('4 / 4');
  await interact();
  await expect(page.locator('#play-dialogue-progress')).toContainText('1 / 4');
});

test('storytellers can tell cross-game character stories without assigning a quest', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await seedWorldWithNpc(page, 'npc_fable');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#play-mode-button').click();
  // Play Mode is a Phaser scene transition. Wait for its HUD to become visible
  // before sending keyboard input, rather than racing the scene startup.
  await expect(page.locator('#play-hud')).toBeVisible();
  if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');

  await expect(page.locator('#play-dialogue')).toBeVisible();
  await expect(page.locator('#play-friend-quest-area')).toBeHidden();
  await expect(page.locator('#play-story-entry')).toBeVisible();
  await page.locator('#play-story-open').click();
  await expect(page.locator('#play-story-picker')).toBeVisible();
  await page.locator('#play-story-game').selectOption({ label: 'Genshin Impact' });
  await page.locator('#play-story-character').selectOption('genshin-zhongli');
  await page.locator('#play-story-begin').click();

  await expect(page.locator('#play-story-view')).toBeVisible();
  await expect(page.locator('#play-story-title')).toContainText('Zhongli');
  await expect(page.locator('#play-story-chapter-progress')).toContainText('Part 1 / 3');
  await page.locator('#play-story-next').click();
  await expect(page.locator('#play-story-chapter-progress')).toContainText('Part 2 / 3');
  await page.locator('#play-story-next').click();
  await expect(page.locator('#play-story-chapter-progress')).toContainText('Part 3 / 3');
  await page.locator('#play-story-next').click();

  await expect(page.locator('#play-story-choices')).toBeVisible();
  await page.locator('[data-story-choice="0"]').click();
  await expect(page.locator('#play-story-response')).toContainText('Fable smiles');
  await page.locator('#play-story-another').click();
  await expect(page.locator('#play-story-picker')).toBeVisible();
  await page.locator('#play-story-surprise').click();
  await expect(page.locator('#play-story-view')).toBeVisible();
  await expect(page.locator('#play-story-chapter-progress')).toContainText('Part 1 / 3');
  await expect(page.locator('#play-story-title')).not.toBeEmpty();
  await page.locator('#play-story-close').click();
  await expect(page.locator('#play-story-view')).toBeHidden();
  await expect(page.locator('#play-story-entry')).toBeVisible();

  const saved = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    return raw ? (JSON.parse(raw) as { storybook: { schemaVersion: number; completedStoryIds: string[]; storiesHeard: number } }).storybook : null;
  });
  expect(saved).toMatchObject({
    schemaVersion: 1,
    completedStoryIds: ['genshin-zhongli'],
    storiesHeard: 1
  });
});

test('friends offer persistent quests, favorite gifts and meaningful reply choices', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('[data-category="nature"]').click();
  await page.locator('[data-asset-id="npc"]').click();
  await page.locator('[data-tool="paint"]').click();
  const canvas = page.locator('#game-canvas canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Editor canvas has no layout bounds.');
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  if (testInfo.project.name === 'mobile-chromium') await page.touchscreen.tap(centerX, centerY);
  else await page.mouse.click(centerX, centerY);

  await page.locator('#play-mode-button').click();
  await expect(page.locator('#play-hud')).toBeVisible();
  if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');

  await expect(page.locator('#play-dialogue')).toBeVisible();
  await expect(page.locator('#play-friend-tools')).toBeVisible();
  await expect(page.locator('#play-friendship-state')).toContainText('8 Star Seeds');
  await page.locator('#play-friend-quest-button').click();
  await expect(page.locator('#play-friend-quest-status')).toContainText('interact with 2 trees');
  await expect(page.locator('#play-friend-quest-status')).toContainText('0 / 2');
  await expect(page.locator('#play-friend-quest-button')).toBeDisabled();

  await page.locator('#play-friend-gift-select').selectOption('pressed-flower');
  await page.locator('#play-friend-gift-button').click();
  await expect(page.locator('#play-friendship-state')).toContainText('Bond 2 / 20');
  await expect(page.locator('#play-friendship-state')).toContainText('6 Star Seeds');

  await page.locator('[data-friend-reply="listen"]').click();
  await expect(page.locator('#play-friendship-state')).toContainText('Bond 3 / 20');
  await expect(page.locator('[data-friend-reply="listen"]')).toBeDisabled();

  const saved = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    return raw ? (JSON.parse(raw) as { friendAdventure: { activeQuest: { friendId: string; progress: number } | null; friendship: Record<string, number>; seeds: number } }).friendAdventure : null;
  });
  expect(saved).toMatchObject({
    activeQuest: { friendId: 'npc_mira', progress: 0 },
    friendship: { npc_mira: 3 },
    seeds: 6
  });
});


test('mini-map opens and estate purchase, materials and house construction persist in Player Save v4', async ({ page }) => {
  // This integration test drives a fresh 80-resident city, four real material
  // transactions, construction, and a persisted-save read on both viewports.
  // Keep the desktop runner's slower full-window renderer from cutting it off.
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const trace: Array<{ type: string; detail: unknown; timestamp: number }> = [];
    const originalDispatch = EventTarget.prototype.dispatchEvent;
    EventTarget.prototype.dispatchEvent = function (event: Event): boolean {
      if (['astrix:play-state', 'astrix:estate-action', 'astrix:estate-result', 'astrix:play-exit', 'astrix:play-start', 'astrix:lobby-start', 'astrix:play-map-request'].includes(event.type)) {
        trace.push({
          type: event.type,
          detail: event instanceof CustomEvent ? event.detail : null,
          timestamp: Math.round(performance.now())
        });
      }
      return originalDispatch.call(this, event);
    };
    Object.defineProperty(window, '__astrixEstateTrace', { value: trace, configurable: true });
  });
  // Fix the city routine to its lunch/social phase so residents gather at the tested plaza tile.
  await page.clock.setFixedTime(new Date('2026-12-25T12:30:00.000Z'));
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('#play-hud')).toBeVisible();

  const mapToggle = page.locator('#play-minimap-toggle');
  const mapPanel = page.locator('#play-minimap-panel');
  await expect(mapToggle).toBeVisible();
  await expect(mapPanel).toBeHidden();
  await mapToggle.click();
  await expect(mapPanel).toBeVisible();
  await expect(page.locator('#play-minimap-canvas')).toBeVisible();
  await expect(mapToggle).toHaveAttribute('aria-expanded', 'true');
  const mapOpenReachedScene = await page.evaluate(() => {
    const entries = (window as unknown as { __astrixEstateTrace?: Array<{ type: string; detail: unknown }> }).__astrixEstateTrace ?? [];
    return entries.filter((item) => item.type === 'astrix:play-map-request').slice(-1)[0]
      ?.detail as { open?: boolean } | undefined;
  });
  expect(mapOpenReachedScene?.open).toBe(true);
  await mapToggle.click();
  await expect(mapPanel).toBeHidden();
  await expect(mapToggle).toHaveAttribute('aria-expanded', 'false');
  const mapCloseReachedScene = await page.evaluate(() => {
    const entries = (window as unknown as { __astrixEstateTrace?: Array<{ type: string; detail: unknown }> }).__astrixEstateTrace ?? [];
    return entries.filter((item) => item.type === 'astrix:play-map-request').slice(-1)[0]
      ?.detail as { open?: boolean } | undefined;
  });
  expect(mapCloseReachedScene?.open).toBe(false);

  // Open a known reserved lot through the same app event used by the nearby
  // interaction prompt; all purchase/build actions still pass through PlayScene.
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('astrix:estate-open', {
      detail: { plotId: 'lot-northwest' }
    }));
  });
  await expect(page.locator('#play-estate-panel')).toBeVisible();
  const estatePanelIsAtDocumentRoot = await page.locator('#play-estate-panel')
    .evaluate((element) => element.parentElement === document.body);
  expect(estatePanelIsAtDocumentRoot).toBe(true);
  await expect(page.locator('#play-estate-coins')).toHaveText('2,400');

  await page.locator('#play-estate-buy-plot-button').click();
  await expect(page.locator('#play-estate-status')).toContainText('Land purchased');
  await expect(page.locator('#play-estate-buy-plot-button')).toBeDisabled();
  await expect(page.locator('#play-estate-panel')).toBeVisible();
  await expect(page.locator('#play-estate-material-select')).toBeVisible();

  const clickEstateButtonAtActualHitTarget = async (selector: string) => {
    const button = page.locator(selector);
    // Scroll the selected control itself into the modal viewport. Scrolling
    // the whole panel to its bottom can hide an earlier control such as Buy
    // Materials above the separate Build section.
    await button.evaluate((element) => element.scrollIntoView({
      block: 'center',
      inline: 'nearest'
    }));
    await expect(button).toBeVisible();
    const point = await button.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const hitTarget = document.elementFromPoint(x, y);
      return {
        x,
        y,
        receivesPointer: hitTarget === element || (hitTarget !== null && element.contains(hitTarget))
      };
    });
    expect(point.receivesPointer).toBe(true);
    // Use a real browser mouse input at the current hit-tested button center.
    // Avoid Playwright's repeated scroll/stability wait for this nested scroller.
    await page.mouse.click(point.x, point.y);
  };

  const orders = [
    { material: 'wood', packs: '4' },
    { material: 'leaf', packs: '1' },
    { material: 'thread', packs: '1' },
    { material: 'glass_bead', packs: '1' }
  ];
  for (const order of orders) {
    await page.locator('#play-estate-material-select').selectOption(order.material);
    const beforePackState = await page.evaluate(() => ({
      playMode: document.documentElement.dataset.playMode,
      panelHidden: document.querySelector<HTMLElement>('#play-estate-panel')?.hidden,
      panelConnected: document.querySelector<HTMLElement>('#play-estate-panel')?.isConnected,
      packDisabled: document.querySelector<HTMLSelectElement>('#play-estate-pack-select')?.disabled,
      trace: (window as unknown as { __astrixEstateTrace?: Array<{ type: string; detail: unknown; timestamp: number }> }).__astrixEstateTrace?.slice(-12) ?? []
    }));
    console.log('ASTRIX_ESTATE_BEFORE_PACK', JSON.stringify(beforePackState));
    await page.locator('#play-estate-pack-select').selectOption(order.packs);
    const estateDomState = await page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>('#play-estate-panel');
      const buyButton = document.querySelector<HTMLButtonElement>('#play-estate-buy-materials-button');
      return {
        panelFound: Boolean(panel),
        panelConnected: Boolean(panel?.isConnected),
        panelHidden: Boolean(panel?.hidden),
        parentIsBody: panel?.parentElement === document.body,
        buyButtonFound: Boolean(buyButton),
        buyButtonConnected: Boolean(buyButton?.isConnected),
        appConnected: Boolean(document.querySelector('#app')?.isConnected)
      };
    });
    expect(estateDomState, 'estate panel should remain mounted after selecting a material and pack').toMatchObject({
      panelFound: true,
      panelConnected: true,
      panelHidden: false,
      parentIsBody: true,
      buyButtonFound: true,
      buyButtonConnected: true
    });
    await clickEstateButtonAtActualHitTarget('#play-estate-buy-materials-button');
    await expect(page.locator('#play-estate-status')).toContainText('Materials purchased');
    const afterPurchaseState = await page.evaluate(() => ({
      playMode: document.documentElement.dataset.playMode,
      panelHidden: document.querySelector<HTMLElement>('#play-estate-panel')?.hidden,
      panelConnected: document.querySelector<HTMLElement>('#play-estate-panel')?.isConnected,
      currentPanelParent: document.querySelector<HTMLElement>('#play-estate-panel')?.parentElement?.tagName,
      trace: (window as unknown as { __astrixEstateTrace?: Array<{ type: string; detail: unknown; timestamp: number }> }).__astrixEstateTrace?.slice(-18) ?? []
    }));
    console.log('ASTRIX_ESTATE_AFTER_PURCHASE', JSON.stringify(afterPurchaseState));
    await expect(page.locator('#play-estate-panel')).toBeVisible();
    await expect(page.locator('#play-estate-material-select')).toBeVisible();
  }

  await page.locator('#play-estate-style-select').selectOption('observatory');
  const buildButton = page.locator('#play-estate-build-button');
  await expect(page.locator('#play-estate-panel')).toBeVisible();
  await expect(buildButton).toBeEnabled();
  await clickEstateButtonAtActualHitTarget('#play-estate-build-button');
  await expect(page.locator('#play-estate-status')).toContainText('Your house is built');
  await expect(page.locator('#play-estate-build-button')).toBeDisabled();

  const persisted = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    const workspaceRaw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!raw || !workspaceRaw) return null;
    const save = JSON.parse(raw) as {
      schemaVersion: number;
      estate: { coins: number; ownedPlots: string[]; buildings: Array<{ plotId: string; style: string }> };
      inventory: { items: Record<string, number> };
    };
    const workspace = JSON.parse(workspaceRaw) as {
      worlds: Array<{ id: string; decorations: Array<{ id: string }> }>;
    };
    return {
      save,
      sharedWorldContainsPrivateHouse: workspace.worlds.some((world) =>
        world.decorations.some((item) => item.id.startsWith('estate-house-'))
      )
    };
  });
  expect(persisted?.save.schemaVersion).toBe(4);
  expect(persisted?.save.estate.ownedPlots).toContain('lot-northwest');
  expect(persisted?.save.estate.buildings).toContainEqual({
    plotId: 'lot-northwest',
    style: 'observatory',
    builtAt: expect.any(String)
  });
  expect(persisted?.save.estate.coins).toBe(1_887);
  expect(persisted?.save.inventory.items).toEqual({});
  expect(persisted?.sharedWorldContainsPrivateHouse).toBe(false);
});

test('multiverse central lobby opens and returns safely on desktop and mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('#multiverse-lobby-button')).toBeEnabled();

  await page.locator('#multiverse-lobby-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('#play-hud')).toBeVisible();
  await expect(page.locator('#play-world-atmosphere')).not.toBeEmpty();
  await expect(page.locator('#play-position')).not.toBeEmpty();

  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await expect(page.locator('#world-name')).toHaveText('Little Meadow');
  await expect(page.locator('#multiverse-lobby-button')).toBeEnabled();
});

test('keeps voice controls inside the multiverse lobby and never requests the microphone automatically', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    (window as unknown as { __micPermissionRequests: number }).__micPermissionRequests = 0;
    const media = navigator.mediaDevices;
    if (media) {
      Object.defineProperty(media, 'getUserMedia', {
        configurable: true,
        value: async () => {
          (window as unknown as { __micPermissionRequests: number }).__micPermissionRequests += 1;
          throw new Error('Microphone should only be requested after the player opts in.');
        }
      });
    }
  });

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('#play-voice-chat')).toBeHidden();
  await expect(page.locator('#play-lobby-presence')).toBeHidden();

  await page.locator('#multiverse-lobby-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('#play-voice-chat')).toBeVisible();
  await expect(page.locator('#play-voice-chat')).not.toHaveAttribute('open');
  await page.locator('#play-voice-chat > summary').click();
  await expect(page.locator('#play-lobby-presence')).toBeVisible();
  await expect(page.locator('#play-lobby-status')).toContainText('Online lobby is not configured yet.');
  await expect(page.locator('#play-lobby-count')).toHaveText('1 / 32');
  await expect(page.locator('#play-lobby-presence')).not.toHaveAttribute('open');
  await page.locator('#play-lobby-presence > summary').click();
  await expect(page.locator('#play-lobby-create')).toBeEnabled();
  await expect(page.locator('#play-lobby-join')).toBeEnabled();
  await expect(page.locator('#play-lobby-copy')).toBeEnabled();
  await page.locator('#play-lobby-create').click();
  await expect(page.locator('#play-lobby-room-code')).toHaveValue(/^[a-hj-np-z2-9]{8}$/);
  await expect(page.locator('#play-lobby-status')).toContainText('Online lobby is not configured yet.');
  await expect(page.locator('#play-voice-status')).toContainText('Voice is not configured yet.');
  await page.locator('#app-language-select').selectOption('vi');
  await expect(page.locator('#play-lobby-presence strong')).toHaveText('Sảnh trung tâm');
  await expect(page.locator('#play-lobby-status')).toContainText('Sảnh trực tuyến chưa được cấu hình.');
  await page.locator('#app-language-select').selectOption('en');
  await expect(page.locator('#play-voice-join')).toBeEnabled();
  await expect(page.locator('#play-voice-mute')).toBeDisabled();
  await expect(page.locator('#play-voice-leave')).toBeDisabled();

  const permissionRequests = await page.evaluate(() =>
    (window as unknown as { __micPermissionRequests: number }).__micPermissionRequests
  );
  expect(permissionRequests).toBe(0);

  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await expect(page.locator('#play-voice-chat')).toBeHidden();
  await expect(page.locator('#play-lobby-presence')).toBeHidden();
});

test('switches the saved game language across all six ASTRIX locales', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  const languagePicker = page.locator('#app-language-select');
  await expect(languagePicker.locator('option')).toHaveCount(6);

  await languagePicker.selectOption('hi');
  await expect(page.locator('#play-mode-button')).toHaveText('खेलें');
  await expect(page.locator('#player-save-cloud-title')).toHaveText('प्लेयर सेव · क्लाउड सिंक');
  await languagePicker.selectOption('ko');
  await expect(page.locator('#play-mode-button')).toHaveText('플레이');
  await expect(page.locator('#player-save-cloud-title')).toHaveText('플레이어 저장 · 클라우드 동기화');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('#app-language-select')).toHaveValue('ko');
  await expect(page.locator('#play-mode-button')).toHaveText('플레이');
});

test('keeps local play available when cloud account configuration is disabled in CI', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('astrix-pocket-worlds:language:v1', 'en');
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');

  await expect(page.locator('#account-button')).toBeVisible();
  await expect(page.locator('#player-save-cloud-title')).toHaveText('PLAYER SAVE · CLOUD SYNC');
  await expect(page.locator('#player-save-cloud-status')).toContainText('Sign in');
  await expect(page.locator('#player-save-cloud-refresh')).toBeDisabled();
  await expect(page.locator('#player-save-cloud-upload')).toBeDisabled();
  await expect(page.locator('#player-save-cloud-download')).toBeDisabled();
  await expect(page.locator('#cloud-save-button')).toBeDisabled();
  await expect(page.locator('#cloud-status')).toContainText('not configured');

  await page.locator('#account-button').click();
  await expect(page.locator('#account-dialog')).toBeVisible();
  await expect(page.locator('#account-email')).toBeVisible();
  await expect(page.locator('#account-password')).toBeVisible();
  await page.locator('#account-close-button').click();
  await expect(page.locator('#account-dialog')).toBeHidden();

  await expect(page.locator('#cloud-save-button')).toBeDisabled();
  await expect(page.locator('#game-canvas canvas')).toBeVisible();
});


test('account dialog exposes Discord-first login and keeps email as a fallback', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#account-button').click();
  await expect(page.locator('#account-dialog')).toBeVisible();
  await expect(page.locator('#account-discord-button')).toBeVisible();
  await expect(page.locator('#account-discord-button')).toBeDisabled();
  await expect(page.locator('#account-email')).toBeVisible();
  await expect(page.locator('#account-password')).toBeVisible();
  await expect(page.locator('#account-signin-button')).toBeVisible();
  await expect(page.locator('#account-social-note')).toContainText('Online sign-in is not configured for this build');
});


test('opens the direct city Preview as a playable, immersive world on desktop and mobile', async ({ page }, testInfo) => {
  // Rendering the full 120×120 city plus its raster atlas textures is heavier
  // on the desktop Chromium runner than the smaller editor smoke tests.
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  const atlasResponses: Array<{ url: string; status: number }> = [];
  const npcArtResponses: Array<{ url: string; status: number }> = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('response', (response) => {
    const url = response.url();
    if (url.includes('/images/nexus-city/source-atlases/')) {
      atlasResponses.push({ url, status: response.status() });
    }
    if (url.includes('/images/npc-character-sheets/') || url.includes('/images/npc-character-sprites/')) {
      npcArtResponses.push({ url, status: response.status() });
    }
  });

  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-preview-mode', 'city');
  await expect(page.locator('#play-hud')).toBeVisible();
  await expect(page.locator('#play-lobby-presence')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-nexus-bridge-art','2');
  await expect.poll(() => atlasResponses.length, { timeout: 15_000 }).toBe(17);
  expect(atlasResponses.map((item) => item.status)).toEqual(Array(17).fill(200));
  await expect.poll(async()=>Number(await page.locator('html').getAttribute('data-nexus-module-components')),{timeout:10_000}).toBeGreaterThan(0);
  expect(new Set(atlasResponses.map((item) => new URL(item.url).pathname)).size).toBe(17);
  await expect.poll(() => npcArtResponses.length, { timeout: 15_000 }).toBe(80);
  expect(npcArtResponses.map((item) => item.status)).toEqual(Array(80).fill(200));
  expect(new Set(npcArtResponses.map((item) => new URL(item.url).pathname)).size).toBe(80);
  await expect(page.locator('html')).toHaveAttribute('data-npc-art-state', '80/80');
  const npcArtAssetPaths = ["/images/npc-character-sprites/npc_mira-production.webp","/images/npc-character-sprites/npc_pip-production.webp","/images/npc-character-sprites/npc_mochi-production.webp","/images/npc-character-sprites/npc_lumi-production.webp","/images/npc-character-sprites/npc_comet-production.webp","/images/npc-character-sprites/npc_maple-production.webp","/images/npc-character-sprites/npc_cocoa-production.webp","/images/npc-character-sprites/npc_daisy-production.webp","/images/npc-character-sprites/npc_socks-production.webp","/images/npc-character-sprites/npc_marsh-production.webp","/images/npc-character-sprites/npc_tinsel-production.webp","/images/npc-character-sprites/npc_ginger-production.webp","/images/npc-character-sprites/npc_peko-production.webp","/images/npc-character-sprites/npc_soda-production.webp","/images/npc-character-sprites/npc_lilac-production.webp","/images/npc-character-sprites/npc_oreo-production.webp","/images/npc-character-sprites/npc_moonie-production.webp","/images/npc-character-sprites/npc_rusty-production.webp","/images/npc-character-sprites/npc_poppy-production.webp","/images/npc-character-sprites/npc_sprinkles-production.webp","/images/npc-character-sprites/npc_fern-production.webp","/images/npc-character-sprites/npc_bram-production.webp","/images/npc-character-sprites/npc_nori-production.webp","/images/npc-character-sprites/npc_tofu-production.webp","/images/npc-character-sprites/npc_kiko-production.webp","/images/npc-character-sprites/npc_puddle-production.webp","/images/npc-character-sprites/npc_wisp-production.webp","/images/npc-character-sprites/npc_sunny-production.webp","/images/npc-character-sprites/npc_biscuit-production.webp","/images/npc-character-sprites/npc_pebble-production.webp","/images/npc-character-sprites/npc_berry-production.webp","/images/npc-character-sprites/npc_clover-production.webp","/images/npc-character-sprites/npc_miso-production.webp","/images/npc-character-sprites/npc_button-production.webp","/images/npc-character-sprites/npc_sprout-production.webp","/images/npc-character-sprites/npc_bubbles-production.webp","/images/npc-character-sprites/npc_kiwi-production.webp","/images/npc-character-sprites/npc_snowdrop-production.webp","/images/npc-character-sprites/npc_taffy-production.webp","/images/npc-character-sprites/npc_rocket-production.webp","/images/npc-character-sprites/npc_mint-production.webp","/images/npc-character-sprites/npc_doodle-production.webp","/images/npc-character-sprites/npc_pancake-production.webp","/images/npc-character-sprites/npc_ripple-production.webp","/images/npc-character-sprites/npc_fable-production.webp","/images/npc-character-sprites/npc_coral-production.webp","/images/npc-character-sprites/npc_waffle-production.webp","/images/npc-character-sprites/npc_finch-production.webp","/images/npc-character-sprites/npc_ember-production.webp","/images/npc-character-sprites/npc_mallow-production.webp","/images/npc-character-sprites/npc_sushi-production.webp","/images/npc-character-sprites/npc_tulip-production.webp","/images/npc-character-sprites/npc_zuzu-production.webp","/images/npc-character-sprites/npc_bean-production.webp","/images/npc-character-sprites/npc_captain-production.webp","/images/npc-character-sprites/npc_locket-production.webp","/images/npc-character-sprites/npc_fizz-production.webp","/images/npc-character-sprites/npc_sable-production.webp","/images/npc-character-sprites/npc_momo-production.webp","/images/npc-character-sprites/npc_peep-production.webp","/images/npc-character-sprites/npc_acorn-production.webp","/images/npc-character-sprites/npc_moth-production.webp","/images/npc-character-sprites/npc_bloop-production.webp","/images/npc-character-sprites/npc_kumo-production.webp","/images/npc-character-sprites/npc_aster-production.webp","/images/npc-character-sprites/npc_velvet-production.webp","/images/npc-character-sprites/npc_saffron-production.webp","/images/npc-character-sprites/npc_quill-production.webp","/images/npc-character-sprites/npc_iris-production.webp","/images/npc-character-sprites/npc_orbit-production.webp","/images/npc-character-sprites/npc_marina-production.webp","/images/npc-character-sprites/npc_thistle-production.webp","/images/npc-character-sprites/npc_cinder-production.webp","/images/npc-character-sprites/npc_postmark-production.webp","/images/npc-character-sprites/npc_echo-production.webp","/images/npc-character-sprites/npc_fennel-production.webp","/images/npc-character-sprites/npc_sol-production.webp","/images/npc-character-sprites/npc_mistral-production.webp","/images/npc-character-sprites/npc_peri-production.webp","/images/npc-character-sprites/npc_emberly-production.webp"];
  const npcArtAssetChecks = await Promise.all(npcArtAssetPaths.map((assetPath) => page.request.get(assetPath)));
  expect(npcArtAssetChecks).toHaveLength(80);
  expect(npcArtAssetChecks.every((response) => response.status() === 200)).toBe(true);
  const npcBuildReportResponse=await page.request.get('/images/npc-character-sprites/npc-art-build-report.json');
  expect(npcBuildReportResponse.status()).toBe(200);
  const npcBuildReport=await npcBuildReportResponse.json() as {
    characters:Array<{
      id:string;sourceTier:string;sourceLayout:string;lowerPanelsFound:number;lowerPanelColumns:number;
      lowerPanelClassifications:Array<{panelIndex:number;classification:'action'|'expression'|'detail';frameIndex:number;aspectRatio:number;relativeHeight:number;relativeWidth:number;sourceBounds:{left:number;top:number;width:number;height:number}}>;
      expressionsFound:number;actionsFound:number;frameSourcesComplete:boolean;
      fallbackEmotionFrames:number[];fallbackActionFrames:number[];
    }>;
    incompleteCharacters:Array<{id:string;sourceTier:string;missingEmotionFrames:number[];missingActionFrames:number[]}>;
  };
  expect(npcBuildReport.characters).toHaveLength(80);
  const magnificReport=npcBuildReport.characters.filter(item=>item.sourceTier==='magnific-production-sheet');
  expect(magnificReport).toHaveLength(20);
  const auditedLowerPanelRoles:Record<string,{expression:number[];action:number[];detail:number[]}>={
    npc_mira:{expression:[0,1],action:[2,3,4,5],detail:[]},
    npc_pip:{expression:[0,1,2,3,4,5],action:[],detail:[]},
    npc_mochi:{expression:[0,1,3],action:[2,5],detail:[]},
    npc_lumi:{expression:[],action:[0,1,2,3,4],detail:[]},
    npc_fern:{expression:[0,1,2,4],action:[3,5],detail:[]},
    npc_bram:{expression:[0,1,2],action:[3,5],detail:[4]},
    npc_nori:{expression:[],action:[0,1,2,3,4,5,6],detail:[]},
    npc_tofu:{expression:[],action:[0,1,2,3,4],detail:[]},
    npc_kiko:{expression:[],action:[0,1,2,3,4],detail:[]},
    npc_puddle:{expression:[],action:[0,1,2,3,5,6],detail:[]},
    npc_wisp:{expression:[],action:[0,1,2,3,4],detail:[]},
    npc_sunny:{expression:[],action:[0,1,2,3,4,5],detail:[]},
    npc_biscuit:{expression:[0,1,2,3,4,5],action:[],detail:[6]},
    npc_pebble:{expression:[0,1,2,3],action:[],detail:[4]},
    npc_berry:{expression:[0,1,2,3],action:[4],detail:[]},
    npc_clover:{expression:[0,1,2,3],action:[],detail:[4,5,6,7]},
    npc_miso:{expression:[],action:[0,1,2,3,4],detail:[]},
    npc_button:{expression:[],action:[0,1,2,3,4],detail:[]},
    npc_sprout:{expression:[],action:[0,1,2,3,4],detail:[]},
    npc_bubbles:{expression:[],action:[0,1,2,3,4],detail:[]}
  };
  for(const character of magnificReport){
    expect(character.sourceLayout).toMatch(/^magnific-five-view-lower-(5|6|7|8)-panel$/);
    expect(character.lowerPanelColumns).toBeGreaterThanOrEqual(5);
    expect(character.lowerPanelColumns).toBeLessThanOrEqual(8);
    expect(character.lowerPanelsFound).toBeGreaterThanOrEqual(2);
    expect(character.actionsFound).toBeGreaterThanOrEqual(0);
    expect(character.actionsFound).toBeLessThanOrEqual(8);
  }
  // Preserve exact source extraction statistics alongside the screenshots so
  // visual review can distinguish authored poses from same-character fallbacks.
  await writeFile(testInfo.outputPath('npc-art-build-report.json'),JSON.stringify(npcBuildReport,null,2));
  console.log('NPC_ART_BUILD_SOURCE_AUDIT',JSON.stringify({
    total:npcBuildReport.characters.length,
    authoredExpressions:npcBuildReport.characters.reduce((sum,item)=>sum+item.expressionsFound,0),
    authoredActions:npcBuildReport.characters.reduce((sum,item)=>sum+item.actionsFound,0),
    incomplete:npcBuildReport.incompleteCharacters.map(item=>({
      id:item.id,missingExpressions:item.missingEmotionFrames.length,missingActions:item.missingActionFrames.length
    }))
  }));
  if(testInfo.project.name==='desktop-chromium'){
    const contactSheet=await page.evaluate(async({assetPaths,reportCharacters}:{assetPaths:string[];reportCharacters:Array<{id:string;frameSourcesComplete:boolean}>})=>{
      const columns=10,cellWidth=124,cellHeight=128;
      const canvas=document.createElement('canvas');
      canvas.width=columns*cellWidth;
      canvas.height=Math.ceil(assetPaths.length/columns)*cellHeight;
      const context=canvas.getContext('2d');
      if(!context)throw new Error('Could not create NPC art contact sheet.');
      context.imageSmoothingEnabled=false;
      context.fillStyle='#171a29';context.fillRect(0,0,canvas.width,canvas.height);
      const drawSource=(source:HTMLImageElement,frame:number,x:number,y:number,size:number)=>{
        context.drawImage(source,frame*128,0,128,128,x,y,size,size);
      };
      await Promise.all(assetPaths.map(async(assetPath,index)=>{
        const source=new Image();source.src=assetPath;await source.decode();
        const x=(index%columns)*cellWidth,y=Math.floor(index/columns)*cellHeight;
        context.fillStyle='#262a3e';context.fillRect(x+2,y+2,cellWidth-4,cellHeight-4);
        // Showcase, authored front view and waving/action pose. Three views
        // side-by-side expose bad hero crops or action-panel identity drift.
        drawSource(source,0,x+3,y+3,38);
        drawSource(source,1,x+43,y+3,38);
        drawSource(source,17,x+83,y+3,38);
        context.fillStyle='#f0efff';context.font='9px monospace';
        context.fillText(assetPath.split('/').pop()?.replace('-production.webp','')??'npc',x+5,y+53,cellWidth-10);
        const report=reportCharacters.find(item=>item.id===assetPath.split('/').pop()?.replace('-production.webp',''));
        if(report&&!report.frameSourcesComplete){
          context.strokeStyle='#ffad6b';context.lineWidth=2;context.strokeRect(x+2,y+2,cellWidth-4,cellHeight-4);
        }
      }));
      return canvas.toDataURL('image/png');
    },{assetPaths:npcArtAssetPaths,reportCharacters:npcBuildReport.characters});
    await writeFile(testInfo.outputPath('nexus-city-npc-contact-sheet.png'),Buffer.from(contactSheet.split(',')[1]??'','base64'));

    // Magnific source layouts vary by character. Export all 26 compiled frames
    // for those sheets so split panels, partial bodies and fallback slots are
    // visible instead of inferring quality from only showcase/front/wave.
    const magnificCharacters=npcBuildReport.characters.filter(item=>item.sourceTier==='magnific-production-sheet');
    const magnificFrameAudit=await page.evaluate(async({characters}:{characters:Array<{
      id:string;frameSourcesComplete:boolean;sourceLayout:string;lowerPanelsFound:number;lowerPanelColumns:number;
    }>})=>{
      const columns=26,frameSize=42,rowHeight=62,labelWidth=220;
      const canvas=document.createElement('canvas');
      canvas.width=labelWidth+columns*frameSize;
      canvas.height=Math.max(1,characters.length)*rowHeight;
      const context=canvas.getContext('2d');
      if(!context)throw new Error('Could not create Magnific full-frame audit.');
      context.imageSmoothingEnabled=false;
      context.fillStyle='#171a29';context.fillRect(0,0,canvas.width,canvas.height);
      await Promise.all(characters.map(async(character,row)=>{
        const imageElement=new Image();
        imageElement.src='/images/npc-character-sprites/'+character.id+'-production.webp';
        await imageElement.decode();
        const y=row*rowHeight;
        context.fillStyle='#262a3e';context.fillRect(0,y,canvas.width,rowHeight-2);
        context.fillStyle='#f0efff';context.font='10px monospace';
        context.fillText(character.id,5,y+13);
        context.fillStyle='#a7a9c2';context.font='8px monospace';
        context.fillText(character.sourceLayout+' · '+character.lowerPanelsFound+'/'+character.lowerPanelColumns,5,y+26);
        if(!character.frameSourcesComplete){
          context.fillStyle='#ffad6b';
          context.fillText('same-character fallback present',5,y+40);
        }else{
          context.fillStyle='#9bd8a8';
          context.fillText('all slots authored',5,y+40);
        }
        for(let frame=0;frame<26;frame++){
          const x=labelWidth+frame*frameSize;
          context.drawImage(imageElement,frame*128,0,128,128,x,y+2,40,40);
          context.fillStyle='#a7a9c2';context.font='7px monospace';
          context.fillText(String(frame),x+15,y+53);
        }
      }));
      return canvas.toDataURL('image/png');
    },{characters:magnificCharacters});
    await writeFile(testInfo.outputPath('nexus-city-magnific-26-frame-audit.png'),Buffer.from(magnificFrameAudit.split(',')[1]??'','base64'));

    // Keep a visual audit of every building ID against its actual source cell.
    // A 20/20 URL count alone cannot reveal a wrong atlas-to-building assignment.
    const buildingManifestResponse=await page.request.get('/images/nexus-city/buildings/manifest.json');
    expect(buildingManifestResponse.status()).toBe(200);
    const buildingManifest=await buildingManifestResponse.json() as {
      assets:Array<{id:string;name:string;source:{file:string;quadrant?:number;cellIndex?:number;layout:string}|null}>;
    };
    expect(buildingManifest.assets).toHaveLength(20);
    expect(buildingManifest.assets.every((item)=>item.source!==null)).toBe(true);
    const buildingSourceCells=buildingManifest.assets.map((item)=>{
      const source=item.source!;
      return source.file+':'+(source.cellIndex!==undefined?'cell-'+source.cellIndex:'quadrant-'+source.quadrant);
    });
    expect(new Set(buildingSourceCells).size).toBe(20);
    const buildingContactSheet=await page.evaluate(async({assets}:{assets:Array<{
      id:string;name:string;source:{file:string;quadrant?:number;cellIndex?:number;layout:string};
    }>})=>{
      const columns=5,cellWidth=220,cellHeight=212;
      const canvas=document.createElement('canvas');
      canvas.width=columns*cellWidth;
      canvas.height=Math.ceil(assets.length/columns)*cellHeight;
      const context=canvas.getContext('2d');
      if(!context)throw new Error('Could not create building art contact sheet.');
      context.imageSmoothingEnabled=false;
      context.fillStyle='#171a29';context.fillRect(0,0,canvas.width,canvas.height);
      const loaded=new Map<string,HTMLImageElement>();
      await Promise.all(assets.map(async(item)=>{
        if(loaded.has(item.source.file))return;
        const source=new Image();source.src=item.source.file;await source.decode();
        loaded.set(item.source.file,source);
      }));
      assets.forEach((item,index)=>{
        const source=loaded.get(item.source.file);
        if(!source)throw new Error('Missing source atlas: '+item.source.file);
        const sourceWidth=item.source.cellIndex!==undefined?Math.floor(source.width/10):Math.floor(source.width/2);
        const sourceHeight=item.source.cellIndex!==undefined?Math.floor(source.height/5):Math.floor(source.height/2);
        const sourceIndex=item.source.cellIndex??item.source.quadrant??0;
        const sourceX=item.source.cellIndex!==undefined?(sourceIndex%10)*sourceWidth:(sourceIndex%2)*sourceWidth;
        const sourceY=item.source.cellIndex!==undefined?Math.floor(sourceIndex/10)*sourceHeight:Math.floor(sourceIndex/2)*sourceHeight;
        const x=(index%columns)*cellWidth,y=Math.floor(index/columns)*cellHeight;
        context.fillStyle='#262a3e';context.fillRect(x+2,y+2,cellWidth-4,cellHeight-4);
        // Source cells are shown uncropped to expose accidental neighbours,
        // repeated buildings, unwanted paper borders and wrong architecture IDs.
        context.drawImage(source,sourceX,sourceY,sourceWidth,sourceHeight,x+8,y+7,cellWidth-16,cellHeight-42);
        context.fillStyle='#f0efff';context.font='10px monospace';
        context.fillText(item.id,x+8,y+cellHeight-27,cellWidth-16);
        context.fillStyle='#a7a9c2';context.font='8px monospace';
        context.fillText(item.source.file.split('/').pop()+' · '+(item.source.cellIndex!==undefined?'cell '+item.source.cellIndex:'quadrant '+item.source.quadrant),x+8,y+cellHeight-13,cellWidth-16);
      });
      return canvas.toDataURL('image/png');
    },{assets:buildingManifest.assets.map((item)=>({id:item.id,name:item.name,source:item.source!}))});
    await writeFile(testInfo.outputPath('nexus-city-building-contact-sheet.png'),Buffer.from(buildingContactSheet.split(',')[1]??'','base64'));
  }
const mapWidgetBounds = await page.locator('#play-minimap-widget').boundingBox();
  const canvasBounds = await page.locator('#game-canvas canvas').boundingBox();
  expect(mapWidgetBounds).not.toBeNull();
  await expect(page.locator('html')).toHaveAttribute('data-nexus-phaser-map','hidden');
  await expect(page.locator('#play-minimap-toggle')).toBeVisible();
  expect(canvasBounds).not.toBeNull();
  if (!mapWidgetBounds || !canvasBounds) throw new Error('Play HUD map or game canvas has no layout bounds.');
  await expect(page.locator('#play-position')).not.toBeEmpty();
  const hudCopyBounds = await page.locator('.play-hud-copy').boundingBox();
  const viewport = page.viewportSize();
  expect(hudCopyBounds).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (!hudCopyBounds || !viewport) throw new Error('City HUD or viewport has no measurable layout bounds.');
  const isMobile = testInfo.project.name === 'mobile-chromium';
  expect(hudCopyBounds.width).toBeLessThanOrEqual(isMobile ? 250 : 360);
  expect(mapWidgetBounds.x).toBeGreaterThanOrEqual(hudCopyBounds.x + hudCopyBounds.width + 4);
  expect(mapWidgetBounds.y).toBeLessThan(110);
  expect(mapWidgetBounds.x + mapWidgetBounds.width).toBeLessThanOrEqual(viewport.width);
  if (isMobile) {
    const topbarBounds = await page.locator('.topbar').boundingBox();
    expect(topbarBounds).not.toBeNull();
    if (!topbarBounds || !viewport) throw new Error('Mobile city topbar has no measurable layout bounds.');
    expect(topbarBounds.height).toBeLessThanOrEqual(56);
    expect(topbarBounds.x).toBeGreaterThanOrEqual(0);
    expect(topbarBounds.x + topbarBounds.width).toBeLessThanOrEqual(viewport.width);
    await expect(page.locator('.topbar .language-picker')).toBeVisible();
    await expect(page.locator('#app-language-select')).toBeVisible();
    await expect(page.locator('#play-mode-button')).toBeVisible();
    await expect(page.locator('#player-name-button')).toBeHidden();
    await expect(page.locator('#account-button')).toBeHidden();
    expect(hudCopyBounds.y).toBeLessThan(70);
    expect(hudCopyBounds.width).toBeLessThanOrEqual(200);
    const touchBounds=await page.locator('.play-touch-controls').boundingBox();
    expect(touchBounds).not.toBeNull();
    if(!touchBounds)throw new Error('Mobile touch pad has no measurable bounds.');
    expect(touchBounds.x).toBeGreaterThanOrEqual(viewport.width-160);
    expect(touchBounds.y+touchBounds.height).toBeLessThanOrEqual(viewport.height);
    const npcActionTray=page.locator('#play-npc-actions');
    if(await npcActionTray.isVisible()){
      const trayBounds=await npcActionTray.boundingBox();
      expect(trayBounds).not.toBeNull();
      if(!trayBounds)throw new Error('Mobile NPC action tray has no measurable bounds.');
      expect(trayBounds.x).toBeLessThanOrEqual(12);
      expect(trayBounds.y).toBeGreaterThan(viewport.height*0.45);
      expect(trayBounds.x+trayBounds.width).toBeLessThan(touchBounds.x-8);
    }
    const nearbyPrompt=page.locator('#play-nearby-prompt');
    if(await nearbyPrompt.isVisible()){
      const promptBounds=await nearbyPrompt.boundingBox();
      expect(promptBounds).not.toBeNull();
      if(!promptBounds)throw new Error('Mobile interaction prompt has no measurable bounds.');
      expect(promptBounds.x).toBeLessThanOrEqual(12);
      expect(promptBounds.x+promptBounds.width).toBeLessThan(touchBounds.x-8);
    }
  }
  const initialPosition = await page.locator('#play-position').textContent();
  if (testInfo.project.name === 'mobile-chromium') {
    await page.locator('[data-play-move="up"]').click();
  } else {
    // Exercise the same held-direction input used by the on-screen D-pad.
    // This avoids browser page-scroll/focus differences in headless desktop.
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('astrix:play-move-start', { detail: 'right' })));
    await page.waitForTimeout(360);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('astrix:play-move-stop', { detail: 'right' })));
  }
  await expect(page.locator('#play-position')).not.toHaveText(initialPosition ?? 'Position —');
  await expect(page.locator('.world-sidebar')).toBeHidden();
  await expect(page.locator('.asset-sidebar')).toBeHidden();
  await expect(page.locator('.editor-toolbar')).toBeHidden();

  if (testInfo.project.name === 'mobile-chromium') {
    await expect(page.locator('.play-touch-controls')).toBeVisible();
    await expect(page.locator('[data-play-move="up"]')).toBeVisible();
    await expect(page.locator('#play-interact-button')).toBeVisible();
  } else {
    await expect(page.locator('#play-mode-button')).toHaveText('Back to Build');
  }

  // Capture both the live camera and the full 120×120 overview. The minimap
  // is rendered on demand so this also verifies its terrain/decoration data path.
  await page.locator('#game-canvas canvas').screenshot({
    path: testInfo.outputPath('nexus-city-canvas.png'),
    timeout: 15_000
  });
  const overviewToggle = page.locator('#play-minimap-toggle');
  await overviewToggle.click();
  await expect(page.locator('#play-minimap-panel')).toBeVisible();
  const overviewCanvas = page.locator('#play-minimap-canvas');
  await expect(overviewCanvas).toBeVisible();
  await overviewCanvas.screenshot({
    path: testInfo.outputPath('nexus-city-minimap.png'),
    timeout: 15_000
  });
  await overviewToggle.click();
  await expect(page.locator('#play-minimap-panel')).toBeHidden();

  // The long online-room controls must start collapsed so the city remains visible,
  // while the full room and invitation workflow stays reachable on demand.
  const lobbyDetails = page.locator('#play-lobby-presence');
  await expect(lobbyDetails).not.toHaveAttribute('open');
  await expect(lobbyDetails.locator('summary')).toContainText('Central Lobby');
  await lobbyDetails.locator('summary').click();
  await expect(lobbyDetails).toHaveAttribute('open', '');
  await lobbyDetails.locator('summary').click();
  await expect(lobbyDetails).not.toHaveAttribute('open');

  // Inspect the actual generated sprite alpha, not just HTTP 200 or 256×256.
  // These representatives span different PNG layouts and the legacy JPEG sheets.
  const atlasReview = await page.evaluate(async () => {
    const ids = ["npc_mira","npc_pip","npc_mochi","npc_lumi","npc_comet","npc_maple","npc_cocoa","npc_daisy","npc_socks","npc_marsh","npc_tinsel","npc_ginger","npc_peko","npc_soda","npc_lilac","npc_oreo","npc_moonie","npc_rusty","npc_poppy","npc_sprinkles","npc_fern","npc_bram","npc_nori","npc_tofu","npc_kiko","npc_puddle","npc_wisp","npc_sunny","npc_biscuit","npc_pebble","npc_berry","npc_clover","npc_miso","npc_button","npc_sprout","npc_bubbles","npc_kiwi","npc_snowdrop","npc_taffy","npc_rocket","npc_mint","npc_doodle","npc_pancake","npc_ripple","npc_fable","npc_coral","npc_waffle","npc_finch","npc_ember","npc_mallow","npc_sushi","npc_tulip","npc_zuzu","npc_bean","npc_captain","npc_locket","npc_fizz","npc_sable","npc_momo","npc_peep","npc_acorn","npc_moth","npc_bloop","npc_kumo","npc_aster","npc_velvet","npc_saffron","npc_quill","npc_iris","npc_orbit","npc_marina","npc_thistle","npc_cinder","npc_postmark","npc_echo","npc_fennel","npc_sol","npc_mistral","npc_peri","npc_emberly"];
    const reportResponse = await fetch('/images/npc-character-sprites/npc-art-build-report.json');
    if (!reportResponse.ok) throw new Error('NPC atlas build report is missing.');
    const report = await reportResponse.json() as {
      rigSize:number;frameCount:number;paletteColorCount:number;pixelGridSize:number;expressionRig:string;
      legacyReferenceCharacters:string[];magnificProductionCharacters:string[];
      incompleteCharacters:Array<{id:string;sourceTier:string;missingEmotionFrames:number[];missingActionFrames:number[];fallbackEmotionFrames:number[];fallbackActionFrames:number[]}>;
      schemaVersion:number;characters:Array<{id:string;sourceTier:string;sourceLayout:string;lowerPanelColumns:number;lowerPanelsFound:number;lowerPanelClassifications:Array<{panelIndex:number;classification:'action'|'expression'|'detail';frameIndex:number;aspectRatio:number;relativeHeight:number;relativeWidth:number;sourceBounds:{left:number;top:number;width:number;height:number}}>;frameCount:number;directionsFound:number;expressionsFound:number;actionsFound:number;authoredEmotionFrames:number[];authoredActionFrames:number[];portraitEmotionFrames:number[];portraitPanelCandidates:number;detailCalloutsFound:number;detailCalloutSources:Array<{frameIndex:number;method:string;left:number;top:number;width:number;height:number;area:number;colorCount?:number}>;fallbackDetailFrames:number[];frameSourcesComplete:boolean;runtimeEmotionFramesPopulated:boolean;runtimeActionFramesPopulated:boolean;fallbackEmotionFrames:number[];fallbackActionFrames:number[]}>
    };
    const results: Array<{id:string;width:number;height:number}> = [];
    for (const id of ids) {
      const response = await fetch('/images/npc-character-sprites/' + id + '-production.webp');
      if (!response.ok) throw new Error('Could not load generated NPC atlas ' + id + '.');
      const bitmap = await createImageBitmap(await response.blob());
      results.push({id,width:bitmap.width,height:bitmap.height});
      bitmap.close();
    }

    const sampleIds = ['npc_mira','npc_bubbles','npc_sprout','npc_lumi','npc_kiwi'];
    const frameIndices = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25];
    const samples: Array<{id:string;frames:Array<{index:number;source:'source-authored'|'same-character-fallback';opaqueRatio:number;boundsWidth:number;boundsHeight:number;bottom:number;uniqueColorCount:number}>}> = [];
    for (const id of sampleIds) {
      const response = await fetch('/images/npc-character-sprites/' + id + '-production.webp');
      const bitmap = await createImageBitmap(await response.blob());
      const frames = [];
      const characterReport=report.characters.find((item)=>item.id===id);
      if(!characterReport)throw new Error('NPC build report is missing sample character '+id+'.');
      for (const index of frameIndices) {
        const frame = await createImageBitmap(bitmap,index*128,0,128,128);
        const canvas = document.createElement('canvas');
        canvas.width=128;canvas.height=128;
        const context=canvas.getContext('2d',{willReadFrequently:true});
        if(!context)throw new Error('Could not inspect NPC atlas frame '+id+':'+index);
        context.drawImage(frame,0,0);frame.close();
        const pixels=context.getImageData(0,0,128,128).data;
        let opaque=0,minX=128,minY=128,maxX=-1,maxY=-1;
        const colors=new Set<number>();
        for(let y=0;y<128;y++)for(let x=0;x<128;x++){
          const offset=(y*128+x)*4;
          if((pixels[offset+3]??0)<=12)continue;
          opaque++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
          colors.add(((pixels[offset]??0)<<16)|((pixels[offset+1]??0)<<8)|(pixels[offset+2]??0));
        }
        const isFallback=index>=6&&index<=13
          ? characterReport.fallbackEmotionFrames.includes(index-6)
          : index>=14&&index<=21
            ? characterReport.fallbackActionFrames.includes(index-14)
            : false;
        const source:'source-authored'|'same-character-fallback' =
          isFallback?'same-character-fallback':'source-authored';
        frames.push({
          index,
          source,
          opaqueRatio:opaque/(128*128),
          boundsWidth:maxX>=minX?maxX-minX+1:0,
          boundsHeight:maxY>=minY?maxY-minY+1:0,
          bottom:maxY,
          uniqueColorCount:colors.size
        });
      }
      bitmap.close();
      samples.push({id,frames});
    }
    return {report,results,samples};
  });
  expect(atlasReview.report.schemaVersion).toBe(8);
  expect(atlasReview.report.rigSize).toBe(128);
  expect(atlasReview.report.frameCount).toBe(26);
  expect(atlasReview.report.paletteColorCount).toBe(32);
  expect(atlasReview.report.pixelGridSize).toBe(2);
  expect(atlasReview.report.expressionRig).toBe('head-only-overlay-on-independent-head-anchor');
  expect(atlasReview.report.characters).toHaveLength(80);
  expect(atlasReview.report.legacyReferenceCharacters).toHaveLength(0);
  expect(atlasReview.report.magnificProductionCharacters).toHaveLength(20);
  expect(atlasReview.report.incompleteCharacters.every((character)=>character.sourceTier==='magnific-production-sheet')).toBe(true);
  expect(atlasReview.report.characters.filter((character)=>character.sourceTier==='production-sheet')).toHaveLength(60);
  expect(atlasReview.report.characters.filter((character)=>character.sourceTier==='magnific-production-sheet')).toHaveLength(20);
  expect(atlasReview.report.characters.filter((character)=>character.sourceTier==='magnific-production-sheet').every((character)=>character.directionsFound>=4)).toBe(true);
  expect(atlasReview.report.characters.filter((character)=>character.sourceTier==='magnific-production-sheet').every((character)=>/^magnific-five-view-lower-(5|6|7|8)-panel$/.test(character.sourceLayout)&&character.lowerPanelColumns>=5&&character.lowerPanelColumns<=8)).toBe(true);
  expect(atlasReview.report.characters.filter((character)=>character.sourceTier==='production-sheet').every((character) =>
    character.frameSourcesComplete && character.expressionsFound===8 && character.actionsFound===8
  )).toBe(true);
  expect(atlasReview.report.characters.every((character) =>
    character.frameCount===26 && character.runtimeEmotionFramesPopulated && character.runtimeActionFramesPopulated
  )).toBe(true);
  const productionDetailSources=atlasReview.report.characters.filter((character)=>character.sourceTier==='production-sheet');
  const magnificDetailSources=atlasReview.report.characters.filter((character)=>character.sourceTier==='magnific-production-sheet');
  for(const character of magnificDetailSources){
    const expected=auditedLowerPanelRoles[character.id];
    expect(expected,character.id+' must have a reviewed source-panel role map').toBeDefined();
    const panels=character.lowerPanelClassifications;
    expect(panels.length,character.id+' should classify every detected subject cell').toBe(character.lowerPanelsFound);
    for(const role of ['expression','action','detail'] as const){
      expect(panels.filter(panel=>panel.classification===role).map(panel=>panel.panelIndex).sort((a,b)=>a-b))
        .toEqual([...expected[role]].sort((a,b)=>a-b));
    }
    expect(character.actionsFound).toBe(expected.action.length);
    expect(character.expressionsFound).toBe(expected.expression.length);
    expect(character.authoredEmotionFrames.length).toBe(character.expressionsFound);
    expect(character.authoredActionFrames.length).toBe(character.actionsFound);
  }
  expect(getNexusCityBuildingArtCoverage()).toEqual({total:20,raster:20,procedural:0,covered:20});
  expect(atlasReview.results).toHaveLength(80);
  for (const atlas of atlasReview.results) {
    expect(atlas.width,atlas.id+' atlas width').toBe(128*26);
    expect(atlas.height,atlas.id+' atlas height').toBe(128);
  }
  const totalExpressions=atlasReview.report.characters.reduce((sum,character)=>sum+character.expressionsFound,0);
  const totalActions=atlasReview.report.characters.reduce((sum,character)=>sum+character.actionsFound,0);
  const totalDetails=atlasReview.report.characters.reduce((sum,character)=>sum+character.detailCalloutsFound,0);
  expect(totalExpressions).toBeGreaterThanOrEqual(80*5);
  expect(totalActions).toBeGreaterThanOrEqual(80*5);
  // Each Magnific lower panel is assigned exactly once from its isolated
  // subject bounds: portrait crops go to the head-only rig; full-body crops go
  // to the foot-pivot action rig. Detached props cannot be included in either.
  expect(magnificDetailSources.every((character)=>
    character.lowerPanelClassifications.length===character.lowerPanelsFound &&
    character.lowerPanelClassifications.every((panel)=>
      panel.sourceBounds.width>0 && panel.sourceBounds.height>0 &&
      panel.relativeHeight>0.18 && panel.relativeHeight<=0.98 &&
      (panel.classification==='action'
        ? panel.relativeHeight>=0.50 || (panel.relativeHeight>=0.45 && panel.aspectRatio>=1.22)
        : true)
    )
  )).toBe(true);
  expect(magnificDetailSources.some((character)=>character.expressionsFound>0)).toBe(true);
  expect(magnificDetailSources.some((character)=>character.actionsFound>0)).toBe(true);
  expect(productionDetailSources).toHaveLength(60);
  expect(productionDetailSources.every((character)=>character.detailCalloutsFound>=3)).toBe(true);
  // Magnific uses no fixed detail strip; detached accessories are extracted
  // from negative space outside the recognized character silhouettes.
  expect(magnificDetailSources.some((character)=>character.detailCalloutsFound>0)).toBe(true);
  expect(magnificDetailSources.every((character)=>
    character.detailCalloutsFound+character.fallbackDetailFrames.length===4
  )).toBe(true);
  expect(magnificDetailSources.every((character)=>character.detailCalloutSources.every((source)=>
    source.width>=8&&source.height>=8&&source.area>=90&&['detached-accessory-component','authored-lower-panel-detail'].includes(source.method)
  ))).toBe(true);
  expect(totalDetails).toBeGreaterThanOrEqual(60*3);
  for (const sample of atlasReview.samples) {
    expect(sample.frames).toHaveLength(26);
    const showcase=sample.frames.find((frame)=>frame.index===0);
    expect(showcase?.opaqueRatio ?? 0,sample.id+' showcase should retain its complete silhouette').toBeGreaterThan(0.10);
    expect(showcase?.boundsHeight ?? 0,sample.id+' showcase should keep body proportions').toBeGreaterThanOrEqual(70);
    expect(showcase?.bottom ?? 0,sample.id+' feet should align to the shared 128px pivot').toBeGreaterThanOrEqual(112);
    expect(showcase?.bottom ?? 200,sample.id+' should not draw below the rig').toBeLessThanOrEqual(117);
    expect(showcase?.uniqueColorCount ?? 0,sample.id+' should retain readable palette detail').toBeGreaterThan(8);
    expect(showcase?.uniqueColorCount ?? 0,sample.id+' should obey the shared 32-colour palette').toBeLessThanOrEqual(32);
    for(const frame of sample.frames.filter((item)=>item.index>=6&&item.index<=21)){
      expect(frame.opaqueRatio, sample.id+' '+frame.source+' frame '+frame.index+' should be visibly populated').toBeGreaterThan(0.05);
      expect(frame.uniqueColorCount, sample.id+' '+frame.source+' frame '+frame.index+' should retain palette detail').toBeGreaterThan(8);
    }
    const sampleReport=atlasReview.report.characters.find((character)=>character.id===sample.id);
    for(const detail of sample.frames.filter((item)=>item.index>=22&&item.index<=25)){
      const authored=Boolean(sampleReport?.detailCalloutSources.some((source)=>source.frameIndex===detail.index-22));
      if(authored){
        expect(detail.opaqueRatio,sample.id+' detail frame '+detail.index+' should contain an extracted item').toBeGreaterThan(0.015);
        expect(detail.uniqueColorCount,sample.id+' detail frame '+detail.index+' should retain accessory colours').toBeGreaterThan(3);
      }
    }
  }
  await expect(page.locator('#play-emotion-toggle')).toBeVisible();
  await page.locator('#play-emotion-toggle').click();
  const emotionOptions=page.locator('#play-emotion-options');
  await expect(emotionOptions).toBeVisible();
  await expect(emotionOptions.locator('[data-play-emotion]')).toHaveCount(8);
  await emotionOptions.locator('[data-play-emotion="curious"]').click();
  await expect(emotionOptions).toBeHidden();
  const imageRendering = await page.locator('#game-canvas canvas').evaluate((element) => getComputedStyle(element).imageRendering);
  expect(imageRendering).toBe('pixelated');

  // Preserve the uploaded Gemini source atlases in the CI visual artifact so
  // their real cell grids can be reviewed and integrated without guessing.
  if(testInfo.project.name==='desktop-chromium'){
    const atlasPaths=[
      {id:'gemini-01',path:'/images/nexus-city/source-atlases/gemini-city-atlas-01.png'},
      {id:'gemini-02',path:'/images/nexus-city/source-atlases/gemini-city-atlas-02.png'}
    ];
    const atlasMeta=await page.evaluate(async(items)=>{
      const root=document.createElement('div');
      root.id='nexus-atlas-source-review';
      Object.assign(root.style,{
        position:'fixed',left:'0',top:'0',zIndex:'999999',
        display:'flex',flexDirection:'column',gap:'24px',
        padding:'24px',background:'#202238',maxHeight:'100vh',
        overflow:'auto',width:'1840px',boxSizing:'border-box'
      });
      const results=[];
      for(const item of items){
        const image=new Image();
        image.src=item.path;
        await image.decode();
        const scale=Math.min(1,1760/image.naturalWidth);
        image.style.display='block';
        image.style.width=Math.round(image.naturalWidth*scale)+'px';
        image.style.height=Math.round(image.naturalHeight*scale)+'px';
        image.style.imageRendering='pixelated';
        const frame=document.createElement('section');
        frame.id='nexus-atlas-review-'+item.id;
        frame.style.width='max-content';
        frame.style.padding='12px';
        frame.style.background='#10111b';
        frame.style.border='2px solid #9b7bff';
        const title=document.createElement('div');
        title.textContent=item.id+' · '+image.naturalWidth+'×'+image.naturalHeight;
        title.style.cssText='font:16px monospace;color:#f3f1ff;padding-bottom:8px';
        frame.append(title,image);
        root.append(frame);
        results.push({id:item.id,width:image.naturalWidth,height:image.naturalHeight});
      }
      document.body.append(root);
      return results;
    },atlasPaths);
    expect(atlasMeta).toHaveLength(2);
    for(const item of atlasPaths){
      await page.locator('#nexus-atlas-review-'+item.id).screenshot({
        path:testInfo.outputPath('nexus-city-atlas-'+item.id+'.png'),
        timeout:15_000
      });
    }
    await page.locator('#nexus-atlas-source-review').evaluate(element=>element.remove());
  }

  // Capture each district at a real playable camera position, not just the spawn tile.
  const districtShots=NEXUS_CITY_PREVIEW_DISTRICTS.map((district)=>({
    name:district.id,x:district.x,y:district.y,via:district.via
  }));
  for (const district of districtShots) {
    await moveNexusPreviewTo(page, district.x, district.y, district.via);
    await page.locator('#game-canvas canvas').screenshot({
      path: testInfo.outputPath('nexus-city-' + district.name + '.png'),
      timeout: 15_000
    });
  }

  // Enter a residential building and verify that its room is independently walkable.
  // Interior motion is temporary and must never change the saved city coordinates.
  await moveNexusPreviewTo(page,10,6);
  if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior','city-building-cottage-01');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-avatar','astrix-default');
  const roomActorWidth=Number(await page.locator('html').getAttribute('data-nexus-interior-actor-width'));
  const roomActorHeight=Number(await page.locator('html').getAttribute('data-nexus-interior-actor-height'));
  expect(roomActorWidth).toBeGreaterThanOrEqual(18);
  expect(roomActorHeight).toBeGreaterThanOrEqual(36);
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-facing','down');
  await expect(page.locator('.play-hud-copy')).toBeHidden();
  await expect(page.locator('#play-minimap-widget')).toBeHidden();
  await expect(page.locator('#play-nearby-prompt')).toBeHidden();
  await expect(page.locator('#play-npc-actions')).toBeHidden();
  if(testInfo.project.name==='mobile-chromium'){
    await expect(page.locator('.play-touch-controls')).toBeVisible();
    await expect(page.locator('#play-interact-button')).toBeVisible();
    await expect(page.locator('#play-interact-button')).toHaveText('Interact · E');
  }else{
    // Desktop uses WASD / arrows and intentionally has no touch D-pad.
    await expect(page.locator('.play-touch-controls')).toBeHidden();
  }

  const interiorUiScale=Number(await page.locator('html').getAttribute('data-nexus-interior-ui-scale'));
  expect(interiorUiScale).toBeCloseTo(testInfo.project.name==='mobile-chromium'?2:1,2);
  const renderedRoomWidth=Number(await page.locator('html').getAttribute('data-nexus-interior-room-width'));
  const renderedRoomHeight=Number(await page.locator('html').getAttribute('data-nexus-interior-room-height'));
  const renderedPanelHeight=Number(await page.locator('html').getAttribute('data-nexus-interior-panel-height'));
  expect(renderedRoomWidth/renderedRoomHeight).toBeCloseTo(4/3,2);
  expect(renderedRoomHeight).toBeLessThanOrEqual(viewport.height*0.55);
  expect(renderedPanelHeight).toBeLessThanOrEqual(viewport.height-24);
  const cityPositionBeforeRoom=await page.locator('#play-position').textContent();
  const roomXBefore=Number(await page.locator('html').getAttribute('data-nexus-interior-x'));
  const roomYBefore=Number(await page.locator('html').getAttribute('data-nexus-interior-y'));
  if(testInfo.project.name==='mobile-chromium'){
    await page.locator('[data-play-move="right"]').click();
    await page.locator('[data-play-move="down"]').click();
  }else{
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
  }
  await expect.poll(async()=>Number(await page.locator('html').getAttribute('data-nexus-interior-x'))).toBeGreaterThan(roomXBefore);
  await expect.poll(async()=>Number(await page.locator('html').getAttribute('data-nexus-interior-y'))).toBeGreaterThan(roomYBefore);
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-walk-frame',/[0-4]/);
  await expect(page.locator('#play-position')).toHaveText(cityPositionBeforeRoom??'');
  const roomXAfter=Number(await page.locator('html').getAttribute('data-nexus-interior-x'));
  const roomYAfter=Number(await page.locator('html').getAttribute('data-nexus-interior-y'));
  expect(roomXAfter).toBeLessThanOrEqual(214);
  expect(roomYAfter).toBeLessThanOrEqual(178);
  await page.locator('#game-canvas canvas').screenshot({
    path:testInfo.outputPath('nexus-city-home-interior.png'),timeout:15_000
  });
  if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-nexus-interior');
  await expect(page.locator('#play-position')).toHaveText(cityPositionBeforeRoom??'');

  // The central atrium has a resident cluster. Stand on a nearby open tile rather
  // than an NPC's home cell so a wandering resident cannot occupy the test goal.
  // Residents from the central district gather near the south edge of the atrium.
  await moveNexusPreviewTo(page,60,66);
  await expect(page.locator('html')).toHaveAttribute('data-nearby-interaction-type','npc',{timeout:12_000});
  await expect(page.locator('#play-npc-actions')).toBeVisible({timeout:12_000});
  await expect(page.locator('#play-nearby-prompt')).toBeVisible();

  for (const action of ['wave','high-five','hug','dance','compliment','picnic','stargazing','sit-together','work-together','joke','story','details']) {
    await expect(page.locator('[data-npc-interaction="' + action + '"]')).toBeVisible();
  }
  await expect(page.locator('#play-npc-actions')).toHaveCSS('pointer-events','auto');
  await page.locator('[data-npc-interaction="high-five"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-player-emote-icon','🙌');
  await expect(page.locator('#play-status')).not.toHaveText('Explore your world.');
  await page.locator('[data-npc-interaction="picnic"]').click();
  const picnicSave = await page.evaluate(() => {
    const raw = window.localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    return raw ? JSON.parse(raw) as { npcChat?: { conversations?: Record<string,{rapport?:number;sharedMoments?:string[]}> } } : {};
  });
  const picnicMemories = Object.values(picnicSave.npcChat?.conversations ?? {});
  expect(picnicMemories.some((memory) => memory.sharedMoments?.includes('picnic'))).toBe(true);
  expect(picnicMemories.some((memory) => (memory.rapport ?? 0) >= 2)).toBe(true);
  await page.locator('[data-npc-interaction="stargazing"]').click();
  const stargazingSave = await page.evaluate(() => {
    const raw = window.localStorage.getItem('astrix-pocket-worlds:player-save:v4');
    return raw ? JSON.parse(raw) as { npcChat?: { conversations?: Record<string,{rapport?:number;sharedMoments?:string[]}> } } : {};
  });
  expect(Object.values(stargazingSave.npcChat?.conversations ?? {}).some((memory) => memory.sharedMoments?.includes('stargazing'))).toBe(true);
  await page.locator('[data-npc-interaction="joke"]').click();
  await expect(page.locator('#play-status')).not.toHaveText('Explore your world.');
  await expect(page.locator('[data-npc-interaction="details"]')).toBeVisible();
  await page.locator('[data-npc-interaction="details"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-npc-details-state','open');
  await expect(page.locator('#play-status')).toContainText('shows you a few favourite details');

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await expect(page.locator('html')).not.toHaveAttribute('data-preview-mode', 'city');
  await expect(page.locator('.editor-toolbar')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
