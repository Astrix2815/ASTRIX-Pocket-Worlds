import { expect, test } from '@playwright/test';

const TOKEN = 'a'.repeat(64);
const GALLERY_IDS = [
  'starbound-atlas',
  'chronicles-beyond-time',
  'relics-of-the-abyss',
  'echoes-of-eternity',
  'genesis-remnants',
  'heirlooms-of-the-firmament'
] as const;

const PUBLIC_VIEW = {
  schemaVersion: 1,
  source: 'astrix-museum-public-view',
  title: 'ASTRIX Curio Museum',
  createdAt: '2026-12-29T03:00:00.000Z',
  expiresAt: '2027-01-05T03:00:00.000Z',
  galleries: GALLERY_IDS.map((id, index) => ({
    id,
    title: ['The Starbound Atlas', 'Chronicles Beyond Time', 'Relics of the Abyss',
      'Echoes of Eternity', 'Genesis Remnants', 'Heirlooms of the Firmament'][index]!,
    items: index === 0
      ? [{ id: 'CUR-001', name: 'The Atlas of Dying Stars', description: 'A keepsake from the archive.', pedestalIndex: 0 }]
      : []
  }))
};

test('opens a read-only public Curio visitor page from a bearer link without an account session', async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  let requested = '';
  let authorization = '';

  await page.route(/\/api\/pocket-worlds\/museum\/visitor$/, async (route) => {
    requested = route.request().url();
    authorization = route.request().headers()['authorization'] ?? '';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'cache-control': 'no-store' },
      body: JSON.stringify(PUBLIC_VIEW)
    });
  });

  await page.goto('/?museum-share=' + TOKEN);
  const dialog = page.locator('#play-museum-visitor-dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#play-museum-visitor-title')).toHaveText('ASTRIX Curio Museum');
  await expect(page.locator('#play-museum-visitor-status')).toHaveText('Visitor view · only displayed Curios are shown · 1');
  await expect(page.locator('#play-museum-visitor-status')).not.toHaveAttribute('data-state', 'error');
  await expect(page.locator('.play-museum-visitor-gallery')).toHaveCount(6);
  await expect(page.locator('.play-museum-visitor-item')).toHaveCount(1);
  await expect(page.locator('.play-museum-visitor-item')).toContainText('The Atlas of Dying Stars');
  expect(requested).toContain('/api/pocket-worlds/museum/visitor');
  expect(authorization).toBe('Bearer ' + TOKEN);
  await expect.poll(() => new URL(page.url()).searchParams.has('museum-share')).toBe(false);
  expect(pageErrors).toEqual([]);
});
