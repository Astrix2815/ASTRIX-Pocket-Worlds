import { expect, test } from '@playwright/test';

test('renders all six internal realm gates with distinct destinations', async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');

  const open = page.locator('#play-nexus-realm-open');
  await expect(open).toBeVisible();
  await open.click();

  const dialog = page.locator('#play-nexus-realm-dialog');
  await expect(dialog).toBeVisible();
  const cards = dialog.locator('.nexus-realm-card');
  await expect(cards).toHaveCount(6);
  await expect(dialog.locator('.nexus-realm-card-title')).toHaveText([
    'Astral Garden',
    'Urban Anomaly',
    'Resonance Wilds',
    'Industrial Enclave',
    'Celestial Archive',
    'Dreaming Frontier'
  ]);
  await expect(dialog.locator('.nexus-realm-enter')).toHaveCount(6);
  await expect(dialog.locator('.nexus-realm-card-meta')).toHaveCount(6);
  await expect(dialog.locator('.nexus-realm-card-activities')).toHaveCount(6);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(pageErrors).toEqual([]);
});
