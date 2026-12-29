import { expect, test } from '@playwright/test';

test('opens the Astral Arcade launcher and handles an unconfigured cloud bridge safely', async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');

  const open = page.locator('#play-astrix-arcade-open');
  await expect(open).toBeVisible();
  await open.click();

  const dialog = page.locator('#play-astrix-arcade-dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#astrix-arcade-title')).toHaveText('Astral Arcade');
  await expect(page.locator('#astrix-arcade-game')).toBeVisible();
  await expect(page.locator('#astrix-arcade-difficulty')).toBeVisible();
  await expect(page.locator('#astrix-arcade-status')).not.toBeEmpty();
  await expect(page.locator('#astrix-arcade-note')).toContainText('Python');
  expect(pageErrors).toEqual([]);
});
