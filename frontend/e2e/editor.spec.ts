import { expect, test, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import sharp from 'sharp';
import {
  createAvatarWalkabilityGrid,
  isAvatarCellWalkableInGrid,
  type AvatarDirection,
  type AvatarPosition
} from '../src/core/world-avatar';
import { createMultiverseLobbyWorld } from '../src/game/multiverse-lobby';

const NEXUS_CITY_TEST_GRID = createAvatarWalkabilityGrid(createMultiverseLobbyWorld());
const NEXUS_CITY_REVIEW_CAPTURE_TARGETS: readonly { id: string; x: number; y: number; via?: AvatarPosition }[] = [
  { id: 'central-atrium', x: 64, y: 64 },
  { id: 'market-street', x: 58, y: 16 },
  { id: 'meadow-homes', x: 16, y: 20 },
  { id: 'riverside', x: 37, y: 106, via: { x: 40, y: 92 } },
  { id: 'whispering-woods', x: 100, y: 100 },
  { id: 'observatory-hill', x: 96, y: 20 }
] as const;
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

async function seedWorldWithNpcs(
  page: Page,
  residents: Array<{ id: string; x: number; y: number }>
): Promise<void> {
  await page.addInitScript((entries) => {
    const now = new Date().toISOString();
    const worldId = 'e2e-social-hangout-world';
    const world = {
      schemaVersion: 1,
      id: worldId,
      name: 'E2E Social Hangout Meadow',
      width: 32,
      height: 20,
      tiles: Array.from({ length: 20 }, () => Array<string>(32).fill('grass')),
      decorations: entries.map((resident, index) => ({
        id: 'e2e-hangout-npc-' + index,
        type: resident.id,
        x: resident.x,
        y: resident.y,
        rotation: 0,
        scale: 1,
        locked: false
      })),
      updatedAt: now
    };
    const workspace = { schemaVersion: 1, activeWorldId: worldId, worlds: [world], updatedAt: now };
    localStorage.setItem('astrix-pocket-worlds:workspace:v1', JSON.stringify(workspace));
  }, residents);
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
  await page.mouse.move(startX + 32, startY + 16, { steps: 5 });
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
  expect(moved?.x).toBe(initial.x + 1);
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
  await expect(page.locator('html')).toHaveAttribute('data-world-projection-surface','editor');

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
  await expect(page.locator('html')).toHaveAttribute('data-world-projection-surface','play');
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
  await expect(page.locator('html')).toHaveAttribute('data-world-projection-surface','editor');
  await expect(page.locator('#play-hud')).toBeHidden();
  await expect(page.locator('#game-canvas canvas')).toBeVisible();
});

test('shares a group hangout with nearby residents and persists each resident memory', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem('astrix-pocket-worlds:language:v1', 'vi'));
  await seedWorldWithNpcs(page, [
    { id:'npc_mira', x:17, y:10 },
    { id:'npc_pip', x:16, y:11 },
    { id:'npc_mochi', x:17, y:11 }
  ]);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#play-mode-button').click();
  await expect(page.locator('#play-hud')).toBeVisible();
  if(testInfo.project.name==='mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');
  await expect(page.locator('#play-npc-actions')).toBeVisible();
  const groupActions=page.locator('.play-npc-group-actions');
  await groupActions.locator('summary').click();
  await groupActions.locator('[data-npc-interaction="group-picnic"]').click();
  await expect(page.locator('#play-status')).toContainText('Bạn đã tham gia buổi picnic nhóm');
  const groupSave=await page.evaluate(()=>{
    const save=JSON.parse(localStorage.getItem('astrix-pocket-worlds:player-save:v8')??'{}');
    const ids=['npc_mira','npc_pip','npc_mochi'];
    return ids.map(id=>({
      id,
      rapport:save.npcChat?.conversations?.[id]?.rapport??0,
      friendship:save.friendAdventure?.friendship?.[id]??0,
      dailyHangouts:save.npcChat?.conversations?.[id]?.dailyHangouts??null
    }));
  });
  expect(groupSave).toHaveLength(3);
  for(const resident of groupSave){
    expect(resident.rapport).toBe(2);
    expect(resident.friendship).toBe(2);
    expect(resident.dailyHangouts?.kinds).toContain('picnic');
  }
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
  const bondsAfterChat = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('astrix-pocket-worlds:player-save:v8') ?? '{}');
    return {
      friendship: save.friendAdventure?.friendship?.npc_mira ?? 0,
      rapport: save.npcChat?.conversations?.npc_mira?.rapport ?? 0
    };
  });
  expect(bondsAfterChat.friendship).toBe(bondsAfterChat.rapport);
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('Mira');
  await page.locator('[data-npc-hangout="picnic"]').click();
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('picnic');
  await expect(page.locator('#play-npc-chat-rapport')).not.toHaveText('New hello');
  const bondsAfterPicnic = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('astrix-pocket-worlds:player-save:v8') ?? '{}');
    return {
      friendship: save.friendAdventure?.friendship?.npc_mira ?? 0,
      rapport: save.npcChat?.conversations?.npc_mira?.rapport ?? 0
    };
  });
  expect(bondsAfterPicnic.friendship).toBeGreaterThan(0);
  expect(bondsAfterPicnic.friendship).toBe(bondsAfterPicnic.rapport);
  const photoDownload = page.waitForEvent('download');
  await page.locator('[data-npc-hangout="photo"]').click();
  const photo = await photoDownload;
  expect(photo.suggestedFilename()).toMatch(/astrix-pocket-worlds-.*-memory\.png$/);
  const bondsAfterPhoto = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('astrix-pocket-worlds:player-save:v8') ?? '{}');
    return {
      friendship: save.friendAdventure?.friendship?.npc_mira ?? 0,
      rapport: save.npcChat?.conversations?.npc_mira?.rapport ?? 0
    };
  });
  expect(bondsAfterPhoto.friendship).toBe(bondsAfterPhoto.rapport);
  expect(bondsAfterPhoto.friendship).toBeGreaterThan(bondsAfterPicnic.friendship);

  const readNpcRapport = async () => page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    const save = raw ? JSON.parse(raw) : {};
    return save.npcChat?.conversations?.npc_mira?.rapport ?? 0;
  });
  let expectedRapport = bondsAfterPhoto.rapport;

  // A tea date alone does not unlock the relationship milestone.
  await page.locator('[data-npc-hangout="tea-date"]').click();
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('hẹn hò uống trà');
  await expect.poll(readNpcRapport).toBe(expectedRapport + 2);
  expectedRapport += 2;
  await expect(page.locator('[data-npc-date-invite]')).toBeHidden();

  // Wait for each scene action to persist before starting the next one.
  await page.locator('[data-npc-hangout="stargazing"]').click();
  await expect.poll(readNpcRapport).toBe(expectedRapport + 2);
  expectedRapport += 2;
  await page.locator('[data-npc-hangout="stroll"]').click();
  await expect.poll(readNpcRapport).toBe(expectedRapport + 2);
  expectedRapport += 2;
  await page.locator('[data-npc-hangout="dance"]').click();
  await expect.poll(readNpcRapport).toBe(expectedRapport + 2);
  expectedRapport += 2;

  // Different conversation topics each award their first-discovery bond point.
  await page.locator('#play-npc-chat-input').fill('hom nay ban the nao?');
  await page.locator('#play-npc-chat-send').click();
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('hom nay ban the nao?');
  await expect.poll(readNpcRapport).toBe(expectedRapport + 1);
  expectedRapport += 1;
  await page.locator('#play-npc-chat-input').fill('ke minh nghe mot cau chuyen nhe');
  await page.locator('#play-npc-chat-send').click();
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('ke minh nghe mot cau chuyen nhe');
  await expect.poll(readNpcRapport).toBe(expectedRapport + 1);
  expectedRapport += 1;
  expect(expectedRapport).toBeGreaterThanOrEqual(14);

  await page.locator('[data-play-emote="wave"]').click();
  await expect(page.locator('#play-status')).toContainText('vẫy tay chào lại');
  await expect(page.locator('[data-npc-date-invite]')).toBeVisible();
  await page.locator('[data-npc-date-invite]').click();
  await expect(page.locator('#play-npc-chat-rapport')).toHaveText('Đang hẹn hò');
  await expect(page.locator('[data-npc-date-invite]')).toBeDisabled();
  const datingSave = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('astrix-pocket-worlds:player-save:v8') ?? '{}');
    const memory = save.npcChat?.conversations?.npc_mira;
    return {
      friendship: save.friendAdventure?.friendship?.npc_mira ?? 0,
      rapport: memory?.rapport ?? 0,
      sharedMoments: memory?.sharedMoments ?? []
    };
  });
  expect(datingSave.friendship).toBe(datingSave.rapport);
  expect(datingSave.sharedMoments).toEqual(expect.arrayContaining(['tea-date', 'special-date']));
  expect(datingSave.rapport).toBeGreaterThanOrEqual(16);
  await expect(page.locator('#play-world-atmosphere')).not.toBeEmpty();
  await expect(page.locator('#play-atmosphere-overlay')).toBeVisible();

  await page.locator('#play-npc-chat-clear').click();
  await expect(page.locator('#play-npc-chat-transcript')).toContainText('Chào hỏi, hỏi điều bạn tò mò');
  const savedChat = await page.evaluate(() => localStorage.getItem('astrix-pocket-worlds:player-save:v8'));
  expect(savedChat).not.toBeNull();
  const clearedMemory = JSON.parse(savedChat ?? '{}').npcChat.conversations.npc_mira;
  expect(clearedMemory).toMatchObject({
    recentMessages: [],
    lastIntent: null,
    recentIntents: []
  });
  expect(clearedMemory.rapport).toBeGreaterThan(0);
  expect(clearedMemory.playerLikes.length).toBeGreaterThan(0);
  expect(clearedMemory.sharedMoments).toEqual(expect.arrayContaining(['picnic', 'photo', 'tea-date', 'special-date']));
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
  await expect(page.locator('#play-npc-chat-rapport')).toHaveText('Đang hẹn hò');
  await expect(page.locator('[data-npc-date-invite]')).toBeDisabled();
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
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    return raw ? (JSON.parse(raw) as { profile: { avatarImageId: string | null; displayName: string } }).profile : null;
  });
  expect(selectedAvatar?.avatarImageId).toBeTruthy();

  const renameDialog = page.waitForEvent('dialog').then((dialog) => dialog.accept('Mira'));
  await page.locator('#player-name-button').click();
  await renameDialog;
  await expect(page.locator('#player-name-button')).toHaveText('Player: Mira');
  const originalProfile = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    return raw ? (JSON.parse(raw) as { profile: { avatarImageId: string | null; displayName: string } }).profile : null;
  });
  expect(originalProfile?.displayName).toBe('Mira');
  expect(originalProfile?.avatarImageId).toBeTruthy();

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-avatar-loaded', 'true');
  await expect(page.locator('#play-player-name')).toHaveText('Playing as Mira');

  const beforeMove = await page.evaluate(() => {
    const workspaceRaw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    const profileRaw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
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
    const profileRaw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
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

  // Character Studio lives in the editor asset sidebar, which is intentionally
  // hidden during Play Mode. Return to the editor before testing that UI.
  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  const studio = page.locator('#player-character-studio');
  await expect(studio).toBeVisible();
  await studio.locator('input[name="name"]').fill('Mây');
  await studio.locator('textarea[name="concept"]').fill('A gentle cloud fox who enjoys quiet gardens.');
  await studio.locator('#player-character-save').click();
  await expect(studio.locator('#player-character-cards')).toContainText('Mây');
  await expect(studio.locator('#player-character-cards .player-character-active')).toBeVisible();

  const profileAfterCreate = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return null;
    const save = JSON.parse(raw) as {
      profile: { avatarImageId: string | null; displayName: string };
      activePlayerCharacterId: string | null;
      playerCharacters: { characters: Array<{ id: string; name: string }> };
    };
    return {
      profile: save.profile,
      activeId: save.activePlayerCharacterId,
      characters: save.playerCharacters.characters
    };
  });
  // Entering Play Mode legitimately persists the initial position in this world.
  // Character creation must leave the player's identity and imported avatar untouched.
  expect(originalProfile).not.toBeNull();
  if (!originalProfile) throw new Error('The original player profile was not saved.');
  expect(profileAfterCreate?.profile.displayName).toBe(originalProfile.displayName);
  expect(profileAfterCreate?.profile.avatarImageId).toBe(originalProfile.avatarImageId);
  expect(profileAfterCreate?.activeId).toBe(profileAfterCreate?.characters[0]?.id);
  expect(profileAfterCreate?.characters[0]?.name).toBe('Mây');

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-player-character-id', profileAfterCreate?.activeId ?? '');
  await expect(page.locator('#play-player-name')).toHaveText('Playing as Mây');
  await expect(page.locator('#player-name-button')).toHaveText('Player: Mira');

  await page.locator('#play-mode-button').click();
  const acceptDelete = page.waitForEvent('dialog').then((dialog) => dialog.accept());
  await studio.locator('button[data-action="delete"]').click();
  await acceptDelete;
  await expect(studio.locator('#player-character-cards')).toContainText('No characters yet.');
  const profileAfterDelete = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return null;
    const save = JSON.parse(raw) as {
      profile: {
        avatarImageId: string | null;
        displayName: string;
        worldPositions: Record<string, { x: number; y: number }>;
      };
      activePlayerCharacterId: string | null;
      playerCharacters: { characters: unknown[] };
    };
    return {
      profile: save.profile,
      activeId: save.activePlayerCharacterId,
      characterCount: save.playerCharacters.characters.length
    };
  });
  // Deleting the custom character must not roll back the player's safe world position.
  expect(profileAfterDelete?.profile.displayName).toBe(originalProfile.displayName);
  expect(profileAfterDelete?.profile.avatarImageId).toBe(originalProfile.avatarImageId);
  expect(profileAfterDelete?.profile.worldPositions['local-world']).toEqual(afterMove);
  expect(profileAfterDelete?.activeId).toBeNull();
  expect(profileAfterDelete?.characterCount).toBe(0);
  await expect(page.locator('#character-image-grid')).toContainText('player-avatar.png');

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-avatar-loaded', 'true');
  await expect(page.locator('#play-player-name')).toHaveText('Playing as Mira');
});




test('creates a player-owned character, saves it and uses its fine-voxel avatar in Play Mode', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  const studio = page.locator('#player-character-studio');
  await expect(studio).toBeVisible();
  await expect(studio.locator('#player-character-preview-label')).toHaveText(/Live preview/i);
  await expect(studio.locator('#player-character-preview-hint')).toContainText('customize');
  const liveCanvas = studio.locator('#player-character-live-canvas');
  await expect(liveCanvas).toBeVisible();
  const initialPreview = await liveCanvas.evaluate((canvas) => {
    const context = (canvas as HTMLCanvasElement).getContext('2d');
    if (!context) return 0;
    const pixels = context.getImageData(0, 0, 48, 96).data;
    let hash = 2166136261;
    for (const value of pixels) hash = Math.imul(hash ^ value, 16777619);
    return hash >>> 0;
  });

  await studio.locator('textarea[name="concept"]').fill('A small quiet cloud fox who loves sketching, wears oversized mint clothes and collects little stars.');
  await studio.locator('#player-character-concept-draft').click();
  await expect(studio.locator('input[name="name"]')).toHaveValue('Cloud Fox');
  await expect(studio.locator('select[name="bodyBase"]')).toHaveValue('petite');
  await expect(studio.locator('select[name="outfit"]')).toHaveValue('5');
  await expect(studio.locator('input[name="outfitColour"]')).toHaveValue('#7bc8a4');
  await expect(studio.locator('#player-character-status')).toContainText('Concept draft filled in');
  const unsavedDraftCount = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return -1;
    return JSON.parse(raw).playerCharacters.characters.length;
  });
  expect(unsavedDraftCount).toBe(0);

  await studio.locator('input[name="name"]').fill('Mây');
  await studio.locator('textarea[name="concept"]').fill('A gentle cloud fox who loves mint tea and quiet gardens.');
  await studio.locator('textarea[name="bio"]').fill('A quiet traveller from a sleepy cloud village.');
  await studio.locator('input[name="traits"]').fill('gentle, curious');
  await studio.locator('input[name="hobbies"]').fill('sketching, stargazing');
  await studio.locator('input[name="likes"]').fill('mint tea, quiet gardens');
  await studio.locator('input[name="dislikes"]').fill('loud alarms');
  await studio.locator('textarea[name="background"]').fill('Once travelled between little cloud villages.');
  await studio.locator('textarea[name="greeting"]').fill('Hello! Shall we watch the stars?');
  await studio.locator('select[name="bodyBase"]').selectOption('petite');
  await studio.locator('select[name="hair"]').selectOption({ value: '12' });
  await studio.locator('select[name="outfit"]').selectOption({ value: '5' });
  await studio.locator('input[name="hairColour"]').evaluate((element) => {
    const input = element as HTMLInputElement;
    input.value = '#9a80b4';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await studio.locator('input[name="outfitColour"]').evaluate((element) => {
    const input = element as HTMLInputElement;
    input.value = '#77b89a';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect.poll(async () => liveCanvas.evaluate((canvas) => {
    const context = (canvas as HTMLCanvasElement).getContext('2d');
    if (!context) return 0;
    const pixels = context.getImageData(0, 0, 48, 96).data;
    let hash = 2166136261;
    for (const value of pixels) hash = Math.imul(hash ^ value, 16777619);
    return hash >>> 0;
  })).not.toBe(initialPreview);
  await studio.locator('#player-character-save').click();
  await expect(studio.locator('#player-character-cards')).toContainText('Mây');
  await expect(studio.locator('#player-character-count')).toHaveText('1 / 3');

  const saved = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return null;
    const value = JSON.parse(raw) as {
      schemaVersion: number;
      playerCharacters: { characters: Array<{
        id:string;name:string;bio:string;concept:string;background:string;greeting:string;
        personality:{traits:string[];hobbies:string[];likes:string[];dislikes:string[]};
        appearance:{style:{hair:number;outfit:number}}
      }> };
      activePlayerCharacterId: string | null;
    };
    return {
      schemaVersion: value.schemaVersion,
      activeId: value.activePlayerCharacterId,
      characters: value.playerCharacters.characters
    };
  });
  expect(saved?.schemaVersion).toBe(8);
  expect(saved?.characters).toHaveLength(1);
  expect(saved?.characters[0]).toMatchObject({
    name: 'Mây',
    bio: 'A quiet traveller from a sleepy cloud village.',
    background: 'Once travelled between little cloud villages.',
    greeting: 'Hello! Shall we watch the stars?',
    personality: {
      traits: ['gentle', 'curious'],
      hobbies: ['sketching', 'stargazing'],
      likes: ['mint tea', 'quiet gardens'],
      dislikes: ['loud alarms']
    },
    appearance: { style: { hair: 12, outfit: 5 } }
  });
  expect(saved?.activeId).toBe(saved?.characters[0]?.id);

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-player-character-id', saved?.activeId ?? '');
  await expect(page.locator('#play-player-name')).toHaveText('Playing as Mây');

  // Direct Nexus City Preview loads the same selected character from Player Save.
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-preview-mode', 'city');
  await expect(page.locator('html')).toHaveAttribute('data-player-character-id', saved?.activeId ?? '');
  await moveNexusPreviewTo(page, 6, 9);
  if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-avatar', 'player-character');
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
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    const workspaceRaw = localStorage.getItem('astrix-pocket-worlds:workspace:v1');
    if (!raw || !workspaceRaw) return null;
    const save = JSON.parse(raw) as { schemaVersion: number; inventory: { items: Record<string, number>; harvestedNodes: string[] } };
    const workspace = JSON.parse(workspaceRaw) as { worlds: Array<{ id: string; inventory?: unknown }> };
    return {
      save,
      worldContainsPlayerInventory: workspace.worlds.some((world) => Object.prototype.hasOwnProperty.call(world, 'inventory'))
    };
  });
  expect(persisted?.save.schemaVersion).toBe(8);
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
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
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
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    return raw ? (JSON.parse(raw) as { friendAdventure: { activeQuest: { friendId: string; progress: number } | null; friendship: Record<string, number>; seeds: number } }).friendAdventure : null;
  });
  expect(saved).toMatchObject({
    activeQuest: { friendId: 'npc_mira', progress: 0 },
    friendship: { npc_mira: 3 },
    seeds: 6
  });
});


test('counts distinct NPC hangouts toward a persistent social request', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await seedWorldWithNpcs(page, [
    { id: 'npc_aster', x: 15, y: 10 },
    { id: 'npc_pip', x: 18, y: 10 },
    { id: 'npc_mira', x: 16, y: 13 }
  ]);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#app-language-select').selectOption('en');
  await page.locator('#play-mode-button').click();
  await expect(page.locator('#play-hud')).toBeVisible();

  const move = async (direction: 'left' | 'right' | 'up' | 'down') => {
    await page.evaluate((value) => {
      window.dispatchEvent(new CustomEvent('astrix:play-move', { detail: value }));
    }, direction);
    await page.waitForTimeout(60);
  };
  const interact = async () => {
    if (testInfo.project.name === 'mobile-chromium') await page.locator('#play-interact-button').click();
    else await page.keyboard.press('e');
  };
  const readProgress = async () => page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return null;
    const save = JSON.parse(raw) as {
      friendAdventure?: {
        activeQuest?: { friendId: string; progress: number; visitedTargetIds: string[] } | null;
      };
    };
    return save.friendAdventure?.activeQuest ?? null;
  });
  const readBond = async (friendId: string) => page.evaluate((id) => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    const save = raw ? JSON.parse(raw) : {};
    return save.friendAdventure?.friendship?.[id] ?? 0;
  }, friendId);

  // The player starts at 16,10. Aster is one tile left and is the quest giver.
  await move('left');
  await interact();
  await expect(page.locator('#play-dialogue')).toBeVisible();
  await expect(page.locator('#play-dialogue-speaker')).toContainText('Aster');
  await expect(page.locator('#play-friend-quest-area')).toBeVisible();
  await expect(page.locator('#play-friend-quest-status')).toContainText('hang out with 2 different friends');
  await page.locator('#play-friend-quest-button').click();
  await expect(page.locator('#play-friend-quest-status')).toContainText('0 / 2');

  // A picnic with Pip advances Aster's request, but repeating Pip cannot farm it.
  await move('right');
  await move('right');
  await expect(page.locator('[data-npc-interaction="picnic"]')).toBeVisible();
  await page.locator('[data-npc-interaction="picnic"]').click();
  await expect.poll(readProgress).toMatchObject({
    friendId: 'npc_aster',
    progress: 1,
    visitedTargetIds: ['npc_pip']
  });
  await expect.poll(() => readBond('npc_pip')).toBe(2);
  await page.locator('[data-npc-interaction="picnic"]').click();
  await expect.poll(readProgress).toMatchObject({
    friendId: 'npc_aster',
    progress: 1,
    visitedTargetIds: ['npc_pip']
  });
  await expect.poll(() => readBond('npc_pip')).toBe(2);

  // Stargazing with Mira is a second distinct resident and completes the request.
  await move('left');
  await move('down');
  await move('down');
  await expect(page.locator('[data-npc-interaction="stargazing"]')).toBeVisible();
  await page.locator('[data-npc-interaction="stargazing"]').click();
  await expect.poll(readProgress).toMatchObject({
    friendId: 'npc_aster',
    progress: 2,
    visitedTargetIds: ['npc_pip', 'npc_mira']
  });
  await expect.poll(() => readBond('npc_mira')).toBe(2);

  // Return to Aster to verify the completed objective is shown in the real UI.
  await move('up');
  await move('up');
  await move('left');
  await interact();
  await expect(page.locator('#play-friend-quest-status')).toContainText('2 / 2');
  const saved = await readProgress();
  expect(saved?.friendId).toBe('npc_aster');
  expect(saved?.progress).toBe(2);
});

test('mini-map opens and estate purchase, materials and house construction persist in Player Save v8', async ({ page }) => {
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
  // Make this visual smoke deterministic even when the browser/device locale is Vietnamese.
  await page.locator('#app-language-select').selectOption('en');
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
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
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
  expect(persisted?.save.schemaVersion).toBe(8);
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
  await expect(page.locator('#play-player-name')).toBeVisible();
  await expect(page.locator('#play-position')).toBeVisible();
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
  // Nexus City uses UTC+7. Freeze at Monday lunch so the central residents
  // occupy their authored social stations and business-hour tests stay stable.
  await page.clock.setFixedTime(new Date('2026-12-21T05:30:00.000Z'));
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
  // Direct Preview must not inherit the previous user's/browser language.
  // Use the application control so DOM and Phaser copy switch together.
  await page.locator('#app-language-select').selectOption('en');
  await expect(page.locator('#play-mode-button')).toHaveText('Back to Build');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-preview-mode', 'city');
  // Keep the CSS display ratio aligned with the renderer backing buffer.
  // A forced 100% width/height can stretch pixel-art actors on portrait screens.
  await expect.poll(async () => {
    const canvas = page.locator('#game-canvas canvas');
    return canvas.evaluate((element: HTMLCanvasElement) => element.getBoundingClientRect().height);
  }, {
    message: 'Phaser ScaleManager should refresh the city canvas after Preview layout changes.',
    timeout: 5_000
  }).toBeGreaterThanOrEqual((page.viewportSize()?.height ?? 0) * 0.65);
  const canvasGeometry = await page.locator('#game-canvas canvas').evaluate((canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    return {
      backingAspect: canvas.width / canvas.height,
      displayedAspect: rect.width / rect.height,
      displayWidth: rect.width,
      displayHeight: rect.height
    };
  });
  expect(canvasGeometry.backingAspect).toBeGreaterThan(0);
  expect(canvasGeometry.displayWidth).toBeGreaterThan(0);
  expect(canvasGeometry.displayHeight).toBeGreaterThan(0);
  expect(Math.abs(canvasGeometry.displayedAspect / canvasGeometry.backingAspect - 1)).toBeLessThan(0.02);
  const previewViewport = page.viewportSize();
  expect(previewViewport).not.toBeNull();
  if (!previewViewport) throw new Error('Preview has no viewport dimensions.');
  const workspaceBox = await page.locator('.workspace').boundingBox();
  expect(workspaceBox).not.toBeNull();
  if (!workspaceBox) throw new Error('Fullscreen Nexus workspace has no layout box.');
  expect(workspaceBox.height).toBeGreaterThanOrEqual(previewViewport.height * 0.99);
  const canvasWrapBox = await page.locator('.canvas-wrap').boundingBox();
  expect(canvasWrapBox).not.toBeNull();
  if (!canvasWrapBox) throw new Error('Fullscreen Nexus canvas wrap has no layout box.');
  expect(canvasWrapBox.height).toBeGreaterThanOrEqual(previewViewport.height * 0.99);

  if (testInfo.project.name === 'mobile-chromium') {
    expect(
      canvasGeometry.displayHeight,
      'The mobile Nexus playfield should fill most of the available vertical screen.'
    ).toBeGreaterThanOrEqual(previewViewport.height * 0.65);
  }
  await expect(page.locator('#play-hud')).toBeVisible();
  const dailyBoard = page.locator('#play-daily-board-widget');
  const dailyBoardToggle = page.locator('#play-daily-board-toggle');
  const dailyBoardToggleLabel = page.locator('#play-daily-board-toggle-label');
  const dailyBoardPanel = page.locator('#play-daily-board-panel');
  const dailyBoardCards = page.locator('#play-daily-board-activities .play-daily-board-card');
  const dailyBoardDate = page.locator('#play-daily-board-date');
  await expect(dailyBoard).toBeVisible();
  await expect(dailyBoardToggleLabel).toHaveText('📋 Daily ideas');
  await dailyBoardToggle.click();
  await expect(dailyBoardPanel).toBeVisible();
  await expect.poll(() => dailyBoardCards.count()).toBeGreaterThanOrEqual(3);
  await expect(dailyBoardDate).toHaveText('2026-12-21');
  await expect(page.locator('#play-daily-board-note')).toContainText('signed-in accounts sync completed rotating missions');
  const townClockLabel = page.locator('#play-world-clock-label');
  const townSleepButton = page.locator('#play-world-clock-sleep');
  await expect(page.locator('#play-world-clock-tools')).toBeVisible();
  await expect(townClockLabel).toContainText('2026-12-21 · 12:30');
  const initialTownTime = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return 0;
    return (JSON.parse(raw) as { worldClock?: { worldTimeMs?: number } }).worldClock?.worldTimeMs ?? 0;
  });
  // Active tick cadence is covered by the pure WorldClock unit tests. The browser
  // integration checks a deterministic player-initiated sleep transition instead
  // of relying on CI machine frame timing.
  await page.locator('#app-language-select').selectOption('vi');
  await expect(townClockLabel).toContainText('Giờ trong thị trấn');
  await expect(townSleepButton).toHaveText('Ngủ đến sáng');
  await expect(dailyBoardToggleLabel).toHaveText('📋 Hoạt động hôm nay');
  await expect(page.locator('#play-daily-board-note')).toContainText('tài khoản đã đăng nhập sẽ đồng bộ nhiệm vụ hoàn thành');
  await townSleepButton.click();
  await expect(townClockLabel).toContainText('2026-12-22 · 06:00');
  await expect(dailyBoardDate).toHaveText('2026-12-22');
  // The remainder of this smoke test asserts English HUD/lobby copy.
  await page.locator('#app-language-select').selectOption('en');
  await expect(townClockLabel).toContainText('Town time');
  await expect(townSleepButton).toHaveText('Sleep until morning');
  await expect(dailyBoardToggleLabel).toHaveText('📋 Daily ideas');
  const sleptClock = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    return raw ? (JSON.parse(raw) as { schemaVersion: number; worldClock: { worldTimeMs: number } }) : null;
  });
  expect(sleptClock?.schemaVersion).toBe(8);
  expect(sleptClock?.worldClock.worldTimeMs).toBeGreaterThan(initialTownTime);
  await expect(page.locator('#play-lobby-presence')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-nexus-bridge-art','2');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-fixture-renderer','hand-authored-2px-pixel-fixtures');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-raster-tree-art','0/24');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-code-tree-art','24/24');
  // Outdoor architecture is assembled from the reviewed Magnific source atlas.
  // Require all twenty assigned building cells to crop successfully so a missing
  // atlas or accidental fallback cannot silently turn the city into placeholder art.
  await expect(page.locator('html')).toHaveAttribute(
    'data-nexus-city-building-renderer',
    'code-blueprint'
  );
  await expect(page.locator('html')).toHaveAttribute(
    'data-nexus-city-building-code-blueprint-coverage',
    '20/20'
  );
  await expect(page.locator('html')).toHaveAttribute(
    'data-nexus-city-building-source-art-coverage',
    '0/20'
  );
  await expect(page.locator('html')).toHaveAttribute(
    'data-nexus-city-building-raster-display-coverage',
    '0/20'
  );
  // The reviewed runtime atlases are actual inputs to Nexus Play Mode. Each
  // request must succeed; this also prevents CI from passing with missing art.
  expect(atlasResponses).toHaveLength(2);
  expect(atlasResponses.every((response) => response.status === 200)).toBe(true);
  expect(atlasResponses.map((response) => new URL(response.url).pathname)).toEqual(expect.arrayContaining([
    '/images/nexus-city/source-atlases/generated-20261228/nature-props-atlas.jpg',
    '/images/nexus-city/source-atlases/generated-20261228/paths-bridges-atlas.jpg'
  ]));
  await expect.poll(async()=>Number(await page.locator('html').getAttribute('data-nexus-module-components')),{timeout:10_000}).toBe(0);
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-interior-art-coverage','20/20');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-interior-renderer','20-unique-2px-pixel-rooms');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-outdoor-art-mode','code-drawn-buildings-and-environment');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-npc-quality-residents','80');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-npc-quality-districts','6');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-npc-quality-schedules','80/80');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-npc-quality-birthdays','80/80');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-npc-quality-blocked-art','0');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-npc-quality-source-art','24');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-npc-quality-native-identity-redraws','27');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-npc-quality-native-procedural-fallbacks','29');
  // NPC source-rig and native-fallback coverage is asserted after the city interactions below.
  if(testInfo.project.name==='desktop-chromium'){
    // Audit the 80 source sheets already compiled by build-npc-sprites.mjs.
    // Originals remain available for visual identity review; the live city
    // uses native identity redraws until every source-to-NPC mapping is cleared.
    const npcReportPath=resolve(process.cwd(),'public/images/npc-character-sprites/npc-art-build-report.json');
    const npcReport=JSON.parse(await readFile(npcReportPath,'utf8')) as {
      characters:Array<{
        id:string;sourceFile:string;sourceTier:string;sourceLayout?:string;
        directionsFound:number;expressionsFound:number;actionsFound:number;
        fallbackEmotionFrames:number[];fallbackActionFrames:number[];
      }>;
    };
    const npcSourceManifest=JSON.parse(await readFile(
      resolve(process.cwd(),'..','images','npc-character-sheets','production-source-manifest.json'),'utf8'
    )) as {
      sourceCount:number;
      confirmedMappings:Array<{id:string;name:string;sourceFile:string}>;
      nativeFallbackIds:string[];
    };
    expect(npcSourceManifest.sourceCount).toBe(64);
    expect(npcSourceManifest.confirmedMappings).toHaveLength(64);
    expect(npcSourceManifest.nativeFallbackIds).toHaveLength(16);
    const sourceResidentIds=npcSourceManifest.confirmedMappings.map(item=>item.id);
    const fallbackResidentIds=npcSourceManifest.nativeFallbackIds;
    expect(new Set(sourceResidentIds).size).toBe(64);
    expect(new Set(fallbackResidentIds).size).toBe(16);
    expect(new Set([...sourceResidentIds,...fallbackResidentIds]).size).toBe(80);
    expect(npcReport.characters).toHaveLength(npcSourceManifest.sourceCount);
    expect(npcReport.characters.map(character=>character.id).sort()).toEqual([...sourceResidentIds].sort());
    const xmlSafe=(value:string):string=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const npcSourceCells:Buffer[]=[];
    for(let start=0;start<npcReport.characters.length;start+=8){
      const batch=await Promise.all(npcReport.characters.slice(start,start+8).map(async(character)=>{
        const sourcePath=resolve(process.cwd(),'..','images',character.sourceFile);
        const thumbnail=await sharp(sourcePath).resize(192,122,{
          fit:'contain',background:{r:32,g:34,b:56,alpha:1}
        }).png().toBuffer();
        const label=Buffer.from(
          '<svg width="210" height="60" xmlns="http://www.w3.org/2000/svg">'+
          '<rect width="210" height="60" fill="#202238"/>'+
          '<text x="8" y="14" fill="#f3f1ff" font-size="11" font-family="monospace">'+xmlSafe(character.id)+'</text>'+
          '<text x="8" y="28" fill="#a7a9c2" font-size="9" font-family="monospace">'+xmlSafe(basename(character.sourceFile)+' · '+character.sourceTier)+'</text>'+
          '<text x="8" y="42" fill="#d7d2ef" font-size="9" font-family="monospace">views '+character.directionsFound+' · expressions '+character.expressionsFound+'/8 · actions '+character.actionsFound+'/8</text>'+
          '<text x="8" y="55" fill="#c5a5ff" font-size="9" font-family="monospace">fallback E/A '+character.fallbackEmotionFrames.length+'/'+character.fallbackActionFrames.length+'</text>'+
          '</svg>'
        );
        return sharp({
          create:{width:210,height:184,channels:4,background:{r:32,g:34,b:56,alpha:1}}
        }).composite([{input:thumbnail,left:9,top:4},{input:label,left:0,top:124}]).png().toBuffer();
      }));
      npcSourceCells.push(...batch);
    }
    const npcSourceColumns=10,npcSourceCellWidth=210,npcSourceCellHeight=184;
    const npcSourceLayers=npcSourceCells.map((input,index)=>({
      input,left:(index%npcSourceColumns)*npcSourceCellWidth,
      top:Math.floor(index/npcSourceColumns)*npcSourceCellHeight
    }));
    await sharp({
      create:{
        width:npcSourceColumns*npcSourceCellWidth,
        height:Math.ceil(npcSourceCells.length/npcSourceColumns)*npcSourceCellHeight,
        channels:4,background:{r:16,g:17,b:27,alpha:1}
      }
    }).composite(npcSourceLayers).png().toFile(testInfo.outputPath('nexus-city-npc-source-contact-sheet.png'));

    // Preview the compiled source-derived runtime rigs beside their showcase,
    // front and walk frames. Nexus City currently uses the native fallback;
    // this sheet lets us judge the existing rig output before considering it.
    const npcRigCells:Buffer[]=[];
    for(let start=0;start<npcReport.characters.length;start+=8){
      const batch=await Promise.all(npcReport.characters.slice(start,start+8).map(async(character)=>{
        const spritePath=resolve(process.cwd(),'public/images/npc-character-sprites',character.id+'-production.webp');
        const thumbnails=await Promise.all([0,1,15].map(frame=>sharp(spritePath)
          .extract({left:frame*128,top:0,width:128,height:128})
          .resize(64,64,{kernel:'nearest'}).png().toBuffer()));
        const labels=Buffer.from(
          '<svg width="240" height="40" xmlns="http://www.w3.org/2000/svg">'+
          '<rect width="240" height="40" fill="#202238"/>'+
          '<text x="8" y="15" fill="#f3f1ff" font-size="11" font-family="monospace">'+xmlSafe(character.id)+'</text>'+
          '<text x="8" y="30" fill="#a7a9c2" font-size="9" font-family="monospace">showcase · front · walk</text>'+
          '</svg>'
        );
        return sharp({
          create:{width:240,height:112,channels:4,background:{r:32,g:34,b:56,alpha:1}}
        }).composite([
          {input:labels,left:0,top:0},
          {input:thumbnails[0]!,left:12,top:43},
          {input:thumbnails[1]!,left:88,top:43},
          {input:thumbnails[2]!,left:164,top:43}
        ]).png().toBuffer();
      }));
      npcRigCells.push(...batch);
    }
    const npcRigColumns=8,npcRigCellWidth=240,npcRigCellHeight=112;
    const npcRigLayers=npcRigCells.map((input,index)=>({
      input,left:(index%npcRigColumns)*npcRigCellWidth,
      top:Math.floor(index/npcRigColumns)*npcRigCellHeight
    }));
    await sharp({
      create:{
        width:npcRigColumns*npcRigCellWidth,
        height:Math.ceil(npcRigCells.length/npcRigColumns)*npcRigCellHeight,
        channels:4,background:{r:16,g:17,b:27,alpha:1}
      }
    }).composite(npcRigLayers).png().toFile(testInfo.outputPath('nexus-city-npc-compiled-rig-contact-sheet.png'));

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
        // The manifest's declared layout is authoritative. A PixAI quadrant
        // has a quadrant field, never a Magnific 10×5 cellIndex.
        const isGrid=item.source.layout==='10x5';
        const sourceWidth=isGrid?Math.floor(source.width/10):Math.floor(source.width/2);
        const sourceHeight=isGrid?Math.floor(source.height/5):Math.floor(source.height/2);
        const sourceIndex=isGrid?(item.source.cellIndex??0):(item.source.quadrant??0);
        const sourceX=isGrid?(sourceIndex%10)*sourceWidth:(sourceIndex%2)*sourceWidth;
        const sourceY=isGrid?Math.floor(sourceIndex/10)*sourceHeight:Math.floor(sourceIndex/2)*sourceHeight;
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

  // Only twenty-four exact, review-cleared source rigs load at runtime. The
  // remaining fifty-six residents use the shared native renderer (27 identity
  // redraws + 29 procedural residents); all eighty identities remain present.
  await expect.poll(() => npcArtResponses.length, { timeout: 15_000 }).toBe(24);
  expect(npcArtResponses.map((item) => item.status)).toEqual(Array(24).fill(200));
  expect(new Set(npcArtResponses.map((item) => new URL(item.url).pathname)).size).toBe(24);
  await expect(page.locator('html')).toHaveAttribute('data-npc-art-mode','mixed-reviewed-source-rigs');
  await expect(page.locator('html')).toHaveAttribute('data-npc-source-art-state','24/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-native-fallback-state','56/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-native-renderer-state','56/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-reviewed-source-art-reference-state','24/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-native-procedural-style-state','29/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-source-art-display-scale','0.8235');
  await expect(page.locator('html')).toHaveAttribute('data-npc-native-renderer-scale','3');
  await expect(page.locator('html')).toHaveAttribute('data-npc-native-fallback-display-scale','3');
  await expect(page.locator('html')).toHaveAttribute('data-npc-art-state','80/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-reference-profile-state','40/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-native-identity-redraw-state','27/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-verified-reference-source-state','12/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-supplemental-reference-source-state','16/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-reference-art-review-required-state','5/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-runtime-mapped-source-state','12/80');
  await expect(page.locator('html')).toHaveAttribute('data-npc-provisional-source-mapping-state','40/80');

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

  // Build a visual index of the artwork already stored in this repository.
  // These sheets expose source boundaries and candidate cells; they do not create,
  // edit, or replace any artwork and must never be used to remap IDs automatically.
  if(testInfo.project.name==='desktop-chromium'){
    const existingSourceAtlases=[
      {id:'pixai-complete-0',path:'/images/nexus-city/source-atlases/from-PixAI-2092839781952793032-0.png',layout:'2×2 completed buildings',columns:2,rows:2},
      {id:'pixai-complete-1',path:'/images/nexus-city/source-atlases/from-PixAI-2092839781952793032-1.png',layout:'2×2 completed buildings',columns:2,rows:2},
      {id:'pixai-complete-2',path:'/images/nexus-city/source-atlases/from-PixAI-2092839781952793032-2.png',layout:'2×2 completed buildings',columns:2,rows:2},
      {id:'pixai-complete-3',path:'/images/nexus-city/source-atlases/from-PixAI-2092839781952793032-3.png',layout:'2×2 completed buildings',columns:2,rows:2},
      {id:'pixai-modules-0',path:'/images/nexus-city/source-atlases/from-PixAI-2092832707994616112-0.png',layout:'modular architecture parts'},
      {id:'pixai-modules-1',path:'/images/nexus-city/source-atlases/from-PixAI-2092832707994616112-1.png',layout:'modular architecture parts'},
      {id:'pixai-modules-2',path:'/images/nexus-city/source-atlases/from-PixAI-2092832707994616112-2.png',layout:'modular architecture parts'},
      {id:'pixai-modules-3',path:'/images/nexus-city/source-atlases/from-PixAI-2092832707994616112-3.png',layout:'modular architecture parts'},
      {id:'magnific-buildings',path:'/images/nexus-city/source-atlases/magnific/buildings.jpg',layout:'10×5 building cells',columns:10,rows:5},
      {id:'magnific-nature',path:'/images/nexus-city/source-atlases/magnific/props-nature.jpg',layout:'nature silhouettes'},
      {id:'magnific-ground',path:'/images/nexus-city/source-atlases/magnific/ground-tiles.jpg',layout:'9×5 ground tiles',columns:9,rows:5},
      {id:'magnific-paths',path:'/images/nexus-city/source-atlases/magnific/paths.jpg',layout:'14×8 path tiles',columns:14,rows:8},
      {id:'magnific-elevation',path:'/images/nexus-city/source-atlases/magnific/elevation-waterfalls-bridges.jpg',layout:'8×4 elevation tiles',columns:8,rows:4},
      {id:'magnific-biomes',path:'/images/nexus-city/source-atlases/magnific/biome-tiles.jpg',layout:'15×8 biome tiles',columns:15,rows:8},
      {id:'magnific-vfx',path:'/images/nexus-city/source-atlases/magnific/vfx-effects.jpg',layout:'7×4 VFX cells',columns:7,rows:4},
      {id:'magnific-interiors',path:'/images/nexus-city/source-atlases/magnific/general-store-interiors.jpg',layout:'5×3 interior cells',columns:5,rows:3},
      {id:'gemini-weather-01',path:'/images/nexus-city/source-atlases/gemini-city-atlas-01.png',layout:'6×9 seasonal effects',columns:6,rows:9},
      {id:'gemini-ui-02',path:'/images/nexus-city/source-atlases/gemini-city-atlas-02.png',layout:'UI and icon reference'}
    ];
    const sourceResponses=await Promise.all(existingSourceAtlases.map(item=>page.request.get(item.path)));
    expect(sourceResponses.every(response=>response.status()===200)).toBe(true);
    const sourceOverview=await page.evaluate(async(items)=>{
      const columns=3,cellWidth=600,cellHeight=340;
      const canvas=document.createElement('canvas');
      canvas.width=columns*cellWidth;
      canvas.height=Math.ceil(items.length/columns)*cellHeight;
      const context=canvas.getContext('2d');
      if(!context)throw new Error('Could not create existing source-art overview.');
      context.fillStyle='#10111b';context.fillRect(0,0,canvas.width,canvas.height);
      for(let index=0;index<items.length;index++){
        const item=items[index]!;
        const image=new Image();image.src=item.path;await image.decode();
        const x=(index%columns)*cellWidth,y=Math.floor(index/columns)*cellHeight;
        context.fillStyle='#202238';context.fillRect(x+4,y+4,cellWidth-8,cellHeight-8);
        context.fillStyle='#f3f1ff';context.font='bold 15px monospace';
        context.fillText(item.id,x+14,y+25,cellWidth-28);
        context.fillStyle='#a7a9c2';context.font='11px monospace';
        context.fillText(item.layout+' · '+image.naturalWidth+'×'+image.naturalHeight,x+14,y+43,cellWidth-28);
        const maxWidth=cellWidth-32,maxHeight=cellHeight-68;
        const scale=Math.min(maxWidth/image.naturalWidth,maxHeight/image.naturalHeight);
        const drawWidth=image.naturalWidth*scale,drawHeight=image.naturalHeight*scale;
        const drawX=x+(cellWidth-drawWidth)/2,drawY=y+54+(maxHeight-drawHeight)/2;
        context.imageSmoothingEnabled=false;
        context.drawImage(image,drawX,drawY,drawWidth,drawHeight);
        if(item.columns&&item.rows){
          context.save();
          context.strokeStyle='rgba(255,235,150,.9)';context.lineWidth=1;
          for(let column=0;column<=item.columns;column++){
            const gx=drawX+drawWidth*column/item.columns;
            context.beginPath();context.moveTo(gx,drawY);context.lineTo(gx,drawY+drawHeight);context.stroke();
          }
          for(let row=0;row<=item.rows;row++){
            const gy=drawY+drawHeight*row/item.rows;
            context.beginPath();context.moveTo(drawX,gy);context.lineTo(drawX+drawWidth,gy);context.stroke();
          }
          context.restore();
        }
      }
      return canvas.toDataURL('image/png');
    },existingSourceAtlases);
    await writeFile(testInfo.outputPath('nexus-city-existing-source-atlas-overview.png'),Buffer.from(sourceOverview.split(',')[1]??'','base64'));

    // Contact sheet of every existing PixAI finished-building quadrant (4 atlases × 4 cells).
    const pixaiBuildingCells=await page.evaluate(async(items)=>{
      const cells:Array<{id:string;quadrant:number;image:HTMLImageElement;sx:number;sy:number;sw:number;sh:number}>=[];
      for(const item of items){
        const image=new Image();image.src=item.path;await image.decode();
        const sw=image.naturalWidth/2,sh=image.naturalHeight/2;
        for(let quadrant=0;quadrant<4;quadrant++){
          cells.push({id:item.id,quadrant,image,sx:(quadrant%2)*sw,sy:Math.floor(quadrant/2)*sh,sw,sh});
        }
      }
      const columns=4,cellWidth=280,cellHeight=250;
      const canvas=document.createElement('canvas');canvas.width=columns*cellWidth;canvas.height=Math.ceil(cells.length/columns)*cellHeight;
      const context=canvas.getContext('2d');if(!context)throw new Error('Could not create PixAI building-cell sheet.');
      context.fillStyle='#10111b';context.fillRect(0,0,canvas.width,canvas.height);context.imageSmoothingEnabled=false;
      cells.forEach((cell,index)=>{
        const x=(index%columns)*cellWidth,y=Math.floor(index/columns)*cellHeight;
        context.fillStyle='#262a3e';context.fillRect(x+3,y+3,cellWidth-6,cellHeight-6);
        const maxWidth=cellWidth-20,maxHeight=cellHeight-52,scale=Math.min(maxWidth/cell.sw,maxHeight/cell.sh);
        const w=cell.sw*scale,h=cell.sh*scale;
        context.drawImage(cell.image,cell.sx,cell.sy,cell.sw,cell.sh,x+(cellWidth-w)/2,y+8+(maxHeight-h)/2,w,h);
        context.fillStyle='#f3f1ff';context.font='11px monospace';
        context.fillText(cell.id+' · q'+cell.quadrant,x+8,y+cellHeight-28,cellWidth-16);
        context.fillStyle='#a7a9c2';context.font='9px monospace';
        context.fillText('original source quadrant',x+8,y+cellHeight-14,cellWidth-16);
      });
      return canvas.toDataURL('image/png');
    },existingSourceAtlases.filter(item=>item.id.startsWith('pixai-complete-')));
    await writeFile(testInfo.outputPath('nexus-city-pixai-existing-building-cells.png'),Buffer.from(pixaiBuildingCells.split(',')[1]??'','base64'));

    // Contact sheet of all 50 existing Magnific building-atlas cells, indexed from 0.
    const magnificBuildingCells=await page.evaluate(async(path)=>{
      const image=new Image();image.src=path;await image.decode();
      const columns=10,rows=5,cellWidth=176,cellHeight=170,padding=8;
      const canvas=document.createElement('canvas');canvas.width=columns*cellWidth;canvas.height=rows*cellHeight;
      const context=canvas.getContext('2d');if(!context)throw new Error('Could not create Magnific building-cell sheet.');
      context.fillStyle='#10111b';context.fillRect(0,0,canvas.width,canvas.height);context.imageSmoothingEnabled=false;
      for(let index=0;index<columns*rows;index++){
        const column=index%columns,row=Math.floor(index/columns);
        const sx=column*image.naturalWidth/columns,sy=row*image.naturalHeight/rows;
        const sw=image.naturalWidth/columns,sh=image.naturalHeight/rows;
        const x=column*cellWidth,y=row*cellHeight;
        context.fillStyle='#262a3e';context.fillRect(x+2,y+2,cellWidth-4,cellHeight-4);
        context.drawImage(image,sx,sy,sw,sh,x+padding,y+padding,cellWidth-padding*2,cellHeight-34);
        context.fillStyle='#f3f1ff';context.font='12px monospace';
        context.fillText('Magnific cell '+String(index).padStart(2,'0'),x+padding,y+cellHeight-15,cellWidth-padding*2);
      }
      return canvas.toDataURL('image/png');
    },'/images/nexus-city/source-atlases/magnific/buildings.jpg');
    await writeFile(testInfo.outputPath('nexus-city-magnific-existing-building-cells.png'),Buffer.from(magnificBuildingCells.split(',')[1]??'','base64'));
  }

  // Capture each district at a real playable camera position, not just the spawn tile.
  const districtShots=NEXUS_CITY_REVIEW_CAPTURE_TARGETS.map((district)=>({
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
  await moveNexusPreviewTo(page, 6, 9);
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
  const interiorCameraZoom=Number(await page.locator('html').getAttribute('data-nexus-interior-camera-zoom'));
  expect(interiorCameraZoom).toBeGreaterThan(0);
  expect(interiorUiScale).toBeGreaterThan(0);
  // The HUD inverse-scales against the actual camera zoom; its screen size must remain constant on both devices.
  expect(interiorUiScale*Math.max(0.5,interiorCameraZoom)).toBeCloseTo(1,2);
  const renderedRoomWidth=Number(await page.locator('html').getAttribute('data-nexus-interior-room-width'));
  const renderedRoomHeight=Number(await page.locator('html').getAttribute('data-nexus-interior-room-height'));
  const renderedPanelHeight=Number(await page.locator('html').getAttribute('data-nexus-interior-panel-height'));
  expect(renderedRoomWidth/renderedRoomHeight).toBeCloseTo(4/3,2);
  expect(renderedRoomHeight).toBeLessThanOrEqual(viewport.height*0.55);
  expect(renderedPanelHeight).toBeLessThanOrEqual(viewport.height-24);
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-kind','cottage');
  const walkableCells=Number(await page.locator('html').getAttribute('data-nexus-interior-walkable-cells'));
  expect(walkableCells).toBeGreaterThan(35);
  const cityPositionBeforeRoom=await page.locator('#play-position').textContent();
  const roomXBefore=Number(await page.locator('html').getAttribute('data-nexus-interior-x'));
  const roomYBefore=Number(await page.locator('html').getAttribute('data-nexus-interior-y'));
  expect(roomXBefore).toBe(128);
  expect(roomYBefore).toBe(144);
  for(let step=0;step<3;step++){
    if(testInfo.project.name==='mobile-chromium'){
      await page.locator('[data-play-move="right"]').click();
    }else{
      await page.keyboard.press('ArrowRight');
    }
    await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-x',String(144+(step*16)));
  }
  if(testInfo.project.name==='mobile-chromium'){
    await page.locator('[data-play-move="up"]').click();
  }else{
    await page.keyboard.press('ArrowUp');
  }
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-x','176');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-y','128');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-facing','up');
  await expect(page.locator('#play-position')).toHaveText(cityPositionBeforeRoom??'');
  if(testInfo.project.name==='mobile-chromium')await page.locator('#play-interact-button').click();
  else await page.keyboard.press('e');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-last-action','table');
  await page.locator('#game-canvas canvas').screenshot({
    path:testInfo.outputPath('nexus-city-home-interior.png'),timeout:15_000
  });
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-nexus-interior');
  await expect(page.locator('#play-position')).toHaveText(cityPositionBeforeRoom??'');

  // Verify that Nexus City service panels run the offline transaction path in
  // Preview: gather once, buy/sell existing material packs, and fulfil a fixed
  // daily order without changing the Player Save schema.
  const openCityService=async(buildingId:string,interactionId:string,title:string,interactionTitle:string)=>{
    await page.evaluate((detail)=>window.dispatchEvent(new CustomEvent('astrix:city-economy-open',{detail})),{
      buildingId,interactionId,title,interactionTitle
    });
    await expect(page.locator('#play-city-economy-panel')).toBeVisible();
  };
  const cityService=page.locator('#play-city-economy-panel');
  await openCityService('city-building-greenhouse-02','seedling','Glasshouse Conservatory','Seedling beds');
  await cityService.getByRole('button',{name:/Gather today.s materials/i}).click();
  await expect(page.locator('#play-city-economy-status')).toContainText('Gathering complete');
  await expect(cityService.getByRole('button',{name:/Gather today.s materials/i})).toBeDisabled();

  await openCityService('city-building-forest-cabin-17','herbs','Pinecrest A-Frame','Forest herbs');
  await cityService.getByRole('button',{name:/Gather today.s materials/i}).click();
  await expect(page.locator('#play-city-economy-status')).toContainText('Gathering complete');

  await openCityService('city-building-forest-cabin-18','herbal-shelf','Herbalist Cabin','Herbal shelf');
  await cityService.getByRole('button',{name:/Gather today.s materials/i}).click();
  await expect(page.locator('#play-city-economy-status')).toContainText('Gathering complete');

  await openCityService('city-building-market-workshop-05','counter','Market Hall','Shop counter');
  const woodPurchase=cityService.getByRole('button',{name:/Buy 10 Meadow wood.*8 coins/i});
  await expect(woodPurchase).toBeEnabled();
  await woodPurchase.click();
  await expect(page.locator('#play-city-economy-coins')).toHaveText('2,392');
  await expect(page.locator('#play-city-economy-status')).toContainText('Market purchase complete');

  await openCityService('city-building-market-workshop-05','ledger','Market Hall','Shop ledger');
  const woodSale=cityService.getByRole('button',{name:/Sell 10 Meadow wood.*4 coins/i});
  await expect(woodSale).toBeEnabled();
  await woodSale.click();
  await expect(page.locator('#play-city-economy-coins')).toHaveText('2,396');
  await expect(page.locator('#play-city-economy-status')).toContainText('Market sale complete');

  await openCityService('city-building-market-workshop-07','oven','Village Bakery','Bread oven');
  const bakeryOrder=cityService.getByRole('button',{name:/Complete Morning bakery order.*42 coins/i});
  await expect(bakeryOrder).toBeEnabled();
  await bakeryOrder.click();
  await expect(page.locator('#play-city-economy-coins')).toHaveText('2,438');
  await expect(page.locator('#play-city-economy-status')).toContainText('Town order fulfilled');
  await expect(bakeryOrder).toBeDisabled();

  await openCityService('city-building-greenhouse-02','seedling','Glasshouse Conservatory','Seedling beds');
  await expect(cityService.getByRole('button',{name:/Gather today.s materials/i})).toBeDisabled();
  await expect(cityService).toContainText('already gathered from this spot today');
  await page.locator('#play-city-economy-close').click();
  await expect(cityService).toBeHidden();

  // The fixed Monday 12:30 city clock places regular-shift resident npc_poppy
  // at the central social station (60,66). Stand on the adjacent open tile so
  // the NPC remains interactable without sharing the same cell.
  await moveNexusPreviewTo(page,60,65);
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
    const raw = window.localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    return raw ? JSON.parse(raw) as { npcChat?: { conversations?: Record<string,{rapport?:number;sharedMoments?:string[]}> } } : {};
  });
  const picnicMemories = Object.values(picnicSave.npcChat?.conversations ?? {});
  expect(picnicMemories.some((memory) => memory.sharedMoments?.includes('picnic'))).toBe(true);
  expect(picnicMemories.some((memory) => (memory.rapport ?? 0) >= 2)).toBe(true);
  await page.locator('[data-npc-interaction="stargazing"]').click();
  const stargazingSave = await page.evaluate(() => {
    const raw = window.localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    return raw ? JSON.parse(raw) as { npcChat?: { conversations?: Record<string,{rapport?:number;sharedMoments?:string[]}> } } : {};
  });
  expect(Object.values(stargazingSave.npcChat?.conversations ?? {}).some((memory) => memory.sharedMoments?.includes('stargazing'))).toBe(true);
  await page.locator('[data-npc-interaction="joke"]').click();
  await expect(page.locator('#play-status')).not.toHaveText('Explore your world.');
  await expect(page.locator('[data-npc-interaction="details"]')).toBeVisible();
  await page.locator('[data-npc-interaction="details"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-npc-details-state','open');
  await expect(page.locator('html')).toHaveAttribute('data-npc-details-art-mode','native-reference-redraw');
  await expect(page.locator('#play-status')).toContainText('shows you a few favourite details');

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await expect(page.locator('html')).not.toHaveAttribute('data-preview-mode', 'city');
  await expect(page.locator('.editor-toolbar')).toBeVisible();
  await expect(dailyBoard).toBeHidden();
  expect(pageErrors).toEqual([]);
});
test('claims the Snowglow gift only during the UTC+7 festival window on desktop and mobile', async ({page})=>{
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date('2026-12-20T10:30:00.000Z'));
  await page.addInitScript(()=>{
    window.localStorage.clear();
  });
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready','true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode','true');
  await expect(page.locator('#play-hud')).toBeVisible();
  await page.evaluate(()=>{
    window.dispatchEvent(new CustomEvent('astrix:city-economy-open',{detail:{
      buildingId:'city-building-riverside-inn-13',
      interactionId:'hearth',
      title:'Willowbank Inn',
      interactionTitle:'Hearth'
    }}));
  });
  const panel=page.locator('#play-city-economy-panel');
  await expect(panel).toBeVisible();
  const gift=panel.getByRole('button',{name:/Warm-drink sharing/i});
  await expect(gift).toBeEnabled();
  await gift.click();
  await expect(page.locator('#play-city-economy-status')).toContainText('Festival gift collected');
  await expect(page.locator('#play-city-economy-coins')).toHaveText('2,400');
  await expect(panel.getByRole('button',{name:/Warm-drink sharing/i})).toBeDisabled();

  const save=await page.evaluate(()=>{
    const raw=window.localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    return raw?JSON.parse(raw) as {inventory:{items:Record<string,number>;harvestedNodes:string[]}}:null;
  });
  expect(save?.inventory.items).toEqual({petal:1,glass_bead:3});
  expect(save?.inventory.harvestedNodes).toContain('nexus-city:festival:2026-12-20:snowglow:city-building-riverside-inn-13:hearth');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode','true');
});


test('keeps unfinished game destinations closed without changing the city position or Player Save',async({page})=>{
  test.setTimeout(120_000);
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready','true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode','true');
  await expect(page.locator('#play-position')).toBeVisible();

  const seeded=await page.evaluate(()=>{
    const key='astrix-pocket-worlds:player-save:v8';
    const raw=window.localStorage.getItem(key);
    if(!raw)throw new Error('Preview did not initialise Player Save v8.');
    const save=JSON.parse(raw) as {profile:{worldPositions:Record<string,{x:number;y:number}>}};
    save.profile.worldPositions['astrix-multiverse-lobby']={x:51,y:48};
    window.localStorage.setItem(key,JSON.stringify(save));
    return save.profile.worldPositions['astrix-multiverse-lobby'];
  });
  expect(seeded).toEqual({x:51,y:48});
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode','true');
  await expect(page.locator('#play-position')).toHaveText('Position 52, 49');

  await page.evaluate(()=>{
    window.addEventListener('astrix:lobby-gateway',(event)=>{
      (window as unknown as {__lastLobbyGateway?:unknown}).__lastLobbyGateway=(event as CustomEvent).detail;
    });
  });
  await page.keyboard.press('e');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode','true');
  await expect(page.locator('html')).toHaveAttribute('data-world-projection-world-id','astrix-multiverse-lobby');
  await expect(page.locator('#play-position')).toHaveText('Position 52, 49');
  const gateway=await page.evaluate(()=> (window as unknown as {__lastLobbyGateway?:{id:string;destinationReady:boolean;message:string}}).__lastLobbyGateway);
  expect(gateway).toMatchObject({id:'genshin',destinationReady:false});
  expect(gateway?.message).toContain('Gateway preview only');

  const saved=await page.evaluate(()=>{
    const raw=window.localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if(!raw)throw new Error('Player Save v8 disappeared after gateway interaction.');
    const value=JSON.parse(raw) as {profile:{worldPositions:Record<string,{x:number;y:number}>}};
    return {
      city:value.profile.worldPositions['astrix-multiverse-lobby'],
      destination:value.profile.worldPositions['astrix-destination-genshin']
    };
  });
  expect(saved).toEqual({city:{x:51,y:48},destination:undefined});
});


test('plants, waters over two town days and harvests the garden planter',async({page})=>{
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date('2027-01-10T03:00:00.000Z'));
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode','true',{timeout:30_000});
  const openPotting=()=>page.evaluate(()=>{
    window.dispatchEvent(new CustomEvent('astrix:city-economy-open',{detail:{
      buildingId:'city-building-garden-house-19',
      interactionId:'potting',
      title:'Sunroom Garden House',
      interactionTitle:'Potting table'
    }}));
  });
  await openPotting();
  const panel=page.locator('#play-city-economy-panel');
  const status=page.locator('#play-city-economy-status');
  await panel.getByRole('button',{name:/Gather today/}).click();
  await panel.getByRole('button',{name:'Plant a seed'}).click();
  await expect(status).toContainText('Seed planted');
  await panel.getByRole('button',{name:'Water the planter'}).click();
  await expect(status).toContainText('Planter watered');
  await expect(panel.getByRole('button',{name:'Water the planter'})).toBeDisabled();

  await page.locator('#play-world-clock-sleep').click();
  await expect(page.locator('#play-world-clock-label')).toContainText('2027-01-11 · 06:00');
  // The open service panel must react to the simulated day change without
  // requiring the player to close and reopen the building interaction.
  await expect(panel.getByRole('button',{name:'Water the planter'})).toBeEnabled();
  await panel.getByRole('button',{name:'Water the planter'}).click();
  await panel.getByRole('button',{name:'Harvest the planter'}).click();
  await expect(status).toContainText('Harvest complete');
  await expect(panel.getByRole('button',{name:'Plant a seed'})).toBeEnabled();

  const saved=await page.evaluate(()=>{
    const raw=window.localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    return raw?JSON.parse(raw) as {
      inventory:{items:Record<string,number>;harvestedNodes:string[]};
      farm:{planters:Record<string,unknown>}
    }:null;
  });
  // Two gathered seeds, one planted, one returned by the harvest. Crop lifecycle
  // belongs to Farm v1, never to the bounded daily-gather history.
  expect(saved?.inventory.items).toEqual({seed:2,petal:3,leaf:2});
  expect(saved?.farm.planters).toEqual({});
  expect(saved?.inventory.harvestedNodes.some(key=>key.includes(':crop:'))).toBe(false);
});


test('Worldseed Garden plants into Player Save v8 and survives a reload', async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date('2027-03-20T08:00:00.000Z'));
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true', { timeout: 30_000 });
  await page.locator('#app-language-select').selectOption('en');

  const openGarden = () => page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('astrix:worldseed-open'));
  });
  await openGarden();
  const dialog = page.locator('#play-worldseed-dialog');
  await expect(dialog).toBeVisible();
  const firstPlot = page.locator('#play-worldseed-plots .worldseed-plot-card').first();
  await firstPlot.getByRole('button', { name: 'Plant seed' }).click();
  await expect(page.locator('#play-worldseed-status')).toContainText('Seed planted');

  const saved = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) throw new Error('Worldseed action did not write Player Save v8.');
    return JSON.parse(raw) as {
      schemaVersion: number;
      worldSystems: {
        worldseedGarden: { plots: Record<string, { speciesId: string | null }> };
        worldseedJournal: unknown[];
      };
    };
  });
  expect(saved.schemaVersion).toBe(8);
  expect(saved.worldSystems.worldseedGarden.plots['worldseed-bed-01']?.speciesId).toBe('lumen-petal');
  expect(saved.worldSystems.worldseedJournal).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('astrix:nexus-worldseed-garden:v1'))).toBeNull();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await openGarden();
  await expect(dialog).toBeVisible();
  await expect(page.locator('#play-worldseed-plots .worldseed-plot-card').first()).toContainText('Lumen Petal');
  await expect(page.locator('#play-worldseed-plots .worldseed-plot-card').first().getByRole('button', { name: 'Water' })).toBeVisible();
});

test('opens the six internal Nexus realm gates and saves a separate realm position', async ({ page }, testInfo) => {
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  const travelButton = page.locator('#play-nexus-realm-open');
  await expect(travelButton).toBeVisible();
  await travelButton.click();

  const dialog = page.locator('#play-nexus-realm-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.nexus-realm-card')).toHaveCount(6);
  const garden = dialog.locator('.nexus-realm-card').filter({ hasText: 'Astral Garden' });
  await expect(garden).toBeVisible();
  await garden.getByRole('button', { name: 'Enter realm' }).click();

  await expect(dialog).not.toBeVisible();
  await expect(page.locator('#play-position')).toBeVisible();
  await expect(page.locator('#play-position')).toContainText('Position');
  const before = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return null;
    const save = JSON.parse(raw) as { profile: { worldPositions: Record<string, { x: number; y: number }> } };
    return save.profile.worldPositions['astrix-nexus-realm-astral-garden'] ?? null;
  });
  expect(before).not.toBeNull();

  if (testInfo.project.name === 'mobile-chromium') {
    await page.locator('[data-play-move="right"]').click();
  } else {
    await page.keyboard.press('ArrowRight');
  }
  await expect.poll(async () => page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return null;
    const save = JSON.parse(raw) as { profile: { worldPositions: Record<string, { x: number; y: number }> } };
    return save.profile.worldPositions['astrix-nexus-realm-astral-garden'] ?? null;
  })).not.toEqual(before);

  const savedPositions = await page.evaluate(() => {
    const raw = localStorage.getItem('astrix-pocket-worlds:player-save:v8');
    if (!raw) return null;
    const save = JSON.parse(raw) as { profile: { worldPositions: Record<string, { x: number; y: number }> } };
    return save.profile.worldPositions;
  });
  expect(savedPositions?.['astrix-nexus-realm-astral-garden']).toBeTruthy();
  expect(savedPositions?.['astrix-multiverse-lobby']).toBeTruthy();
});


test('captures the six-district 2px code-blueprint building experiment', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'The desktop runtime sheet is the comparison baseline; mobile coverage remains in the normal preview test.');
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 960 });
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/?preview=city&buildingArt=blueprint');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await page.locator('#app-language-select').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-preview-mode', 'city');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-building-renderer', 'code-blueprint');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-building-code-blueprint-coverage', '20/20');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-city-building-raster-display-coverage', '0/20');
  for (const district of NEXUS_CITY_REVIEW_CAPTURE_TARGETS) {
    await moveNexusPreviewTo(page, district.x, district.y, district.via);
    await page.locator('#game-canvas canvas').screenshot({
      path: testInfo.outputPath('nexus-city-blueprint-' + district.id + '.png'),
      timeout: 15_000
    });
  }
  expect(pageErrors).toEqual([]);
});

