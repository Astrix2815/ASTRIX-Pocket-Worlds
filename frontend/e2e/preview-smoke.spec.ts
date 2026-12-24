import { expect, test } from '@playwright/test';

test('deployed Nexus City Preview starts, moves and returns to Build on desktop and mobile', async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-preview-mode', 'city');
  await expect(page.locator('#play-hud')).toBeVisible();
  await expect(page.locator('#play-lobby-presence')).toBeVisible();
  await expect(page.locator('#play-position')).not.toBeEmpty();

  const initialPosition = await page.locator('#play-position').textContent();
  if (testInfo.project.name === 'mobile-chromium') {
    await page.locator('[data-play-move="up"]').click();
  } else {
    await page.keyboard.press('ArrowUp');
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

  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await expect(page.locator('html')).not.toHaveAttribute('data-preview-mode', 'city');
  await expect(page.locator('.editor-toolbar')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
