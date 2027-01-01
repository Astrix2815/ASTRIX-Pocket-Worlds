import { expect, test } from '@playwright/test';

test('Creator Studio captures real screenshots and manages photo privacy and albums', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?preview=city');
  await expect(page.locator('#play-position')).toBeVisible();
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('astrix:creator-studio-open', {
      detail: {
        worldId: 'astrix-multiverse-lobby',
        sceneId: 'city-building-artisan-guild-12',
        worldTimeMs: Date.parse('2027-01-01T10:00:00.000Z')
      }
    }));
  });
  const dialog=page.locator('#play-creator-dialog');
  await expect(dialog).toBeVisible();
  await page.locator('#creator-memory-title').fill('Market morning');
  await page.locator('#creator-memory-caption').fill('A real screenshot from Nexus City.');
  await page.locator('#creator-save-memory').click();
  const photo=page.locator('.creator-photo-card').first();
  await expect(photo).toBeVisible();
  await expect(photo.locator('img')).toHaveAttribute('src', /^blob:/);
  await expect(photo.locator('img')).toHaveJSProperty('complete', true);
  await photo.locator('.creator-photo-caption').fill('Edited market memory');
  await photo.locator('.creator-photo-audience').selectOption('public');
  await photo.getByRole('button', { name: 'Save changes' }).click();
  await expect(photo.locator('.creator-photo-audience')).toHaveValue('public');
  const album=page.locator('.creator-album-card').first();
  await expect(album).toBeVisible();
  await album.locator('select').selectOption('public');
  await expect(album.locator('select')).toHaveValue('public');
  await photo.getByRole('button', { name: 'Delete' }).click();
  page.once('dialog', dialogEvent => dialogEvent.accept());
  // If the browser asks for confirmation after the click, accept it above.
  await expect(page.locator('.creator-photo-card')).toHaveCount(0);
  await expect(page.locator('.creator-album-card')).toHaveCount(0);
});
