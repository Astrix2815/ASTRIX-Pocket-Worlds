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
  const creatorCloudSync=page.locator('#creator-cloud-sync-save');
  await expect(creatorCloudSync).toBeVisible();
  await expect(creatorCloudSync).toBeDisabled();
  await expect(creatorCloudSync).toHaveText('Sync Studio metadata to cloud');
  await page.locator('#app-language-select').selectOption('vi');
  await expect(creatorCloudSync).toHaveText('Đồng bộ dữ liệu Studio lên cloud');
  await page.locator('#app-language-select').selectOption('en');
  await page.locator('#creator-memory-title').fill('Market morning');
  await page.locator('#creator-memory-caption').fill('A real screenshot from Nexus City.');
  await page.locator('#creator-save-memory').click();
  await page.locator('#creator-clip-title').fill('A quiet city moment');
  await page.locator('#creator-record-clip').click();
  const clip=page.locator('.creator-clip-card video').first();
  await expect(clip).toBeVisible({timeout: 25_000});
  await expect(clip).toHaveAttribute('src', /^blob:/);
  await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.videoWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('link', { name: 'Download video' })).toBeVisible();
  page.once('dialog', dialogEvent => dialogEvent.accept());
  await page.getByRole('button', { name: 'Delete clip' }).click();
  await expect(page.locator('.creator-clip-card')).toHaveCount(0);


  const photo=page.locator('.creator-photo-card').first();
  await expect(photo).toBeVisible();
  await expect(photo.locator('img')).toHaveAttribute('src', /^blob:/);
  await expect.poll(() => photo.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const cloudLibrary=page.getByRole('button',{name:'Open private cloud library'});
  await expect(cloudLibrary).toBeVisible();
  const cloudBackup=photo.getByRole('button',{name:'Back up photo privately'});
  await expect(cloudBackup).toBeVisible();
  await expect(cloudBackup).toBeDisabled();
  await expect(cloudBackup).toHaveAttribute('title',/configure private cloud image storage/);
  await photo.locator('.creator-photo-caption').fill('Edited market memory');
  await photo.locator('.creator-photo-audience').selectOption('public');
  await photo.getByRole('button', { name: 'Save changes' }).click();
  await expect(photo.locator('.creator-photo-audience')).toHaveValue('public');
  const album=page.locator('.creator-album-card').first();
  await expect(album).toBeVisible();
  await album.locator('select').selectOption('public');
  await expect(album.locator('select')).toHaveValue('public');
  page.once('dialog', dialogEvent => dialogEvent.accept());
  await photo.getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('.creator-photo-card')).toHaveCount(0);
  await expect(page.locator('.creator-album-card')).toHaveCount(0);
});
