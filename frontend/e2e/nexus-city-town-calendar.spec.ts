import { expect, test } from '@playwright/test';

test('shows the upcoming Nexus City town calendar on desktop and mobile', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await page.clock.setFixedTime(new Date('2026-03-15T05:00:00.000Z'));

  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-preview-mode', 'city');

  const widget = page.locator('#play-town-calendar-widget');
  const toggle = page.locator('#play-town-calendar-toggle');
  const panel = page.locator('#play-town-calendar-panel');
  const bloomlight = page.locator('[data-event-id="festival-2026-03-20-bloomlight"]');

  await expect(widget).toBeVisible();
  await expect(toggle).toContainText('Town calendar');
  await expect(panel).toBeHidden();

  await toggle.click();
  await expect(panel).toBeVisible();
  await expect(page.locator('#play-town-calendar-title')).toHaveText('Coming up in Nexus City');
  await expect(page.locator('#play-town-calendar-range')).toHaveText('2026-03-15 — 2026-03-28');
  await expect(bloomlight).toBeVisible();
  await expect(bloomlight).toContainText('Bloomlight Gathering');
  await expect(bloomlight).toContainText('Meadow Homes');
  await page.screenshot({
    path: testInfo.outputPath('nexus-city-town-calendar-en.png'),
    animations: 'disabled'
  });

  await page.locator('#app-language-select').selectOption('vi');
  await expect(toggle).toContainText('Lịch thị trấn');
  await expect(page.locator('#play-town-calendar-title')).toHaveText('Sắp diễn ra ở Nexus City');
  await expect(page.locator('[data-event-id="festival-2026-03-20-bloomlight"]')).toContainText('Lễ hội Ánh Hoa');
  await expect(page.locator('#play-town-calendar-note')).toContainText('UTC+7');
  await page.screenshot({
    path: testInfo.outputPath('nexus-city-town-calendar-vi.png'),
    animations: 'disabled'
  });

  await toggle.click();
  await expect(panel).toBeHidden();
  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await expect(widget).toBeHidden();
  expect(pageErrors).toEqual([]);
});
