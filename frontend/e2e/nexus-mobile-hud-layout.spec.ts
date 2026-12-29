import { expect, test } from '@playwright/test';

test('keeps the Nexus Play HUD and expanded daily panels inside the current viewport', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');

  const viewportWidth = page.viewportSize()?.width;
  expect(viewportWidth).toBeGreaterThan(0);
  const hud = page.locator('.play-hud-copy').first();
  await expect(hud).toBeVisible();

  const assertInsideViewport = async () => {
    const bounds = await hud.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(-1);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewportWidth! + 1);
    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(documentWidth).toBeLessThanOrEqual(viewportWidth! + 1);
  };

  await assertInsideViewport();
  const dailyToggle = page.locator('#play-daily-board-toggle');
  if (await dailyToggle.isVisible()) {
    await dailyToggle.click();
    await expect(page.locator('#play-daily-board-panel')).toBeVisible();
    await assertInsideViewport();
  }
  const calendarToggle = page.locator('#play-town-calendar-toggle');
  if (await calendarToggle.isVisible()) {
    await calendarToggle.click();
    await expect(page.locator('#play-town-calendar-panel')).toBeVisible();
    await assertInsideViewport();
  }
  await page.screenshot({
    path: testInfo.outputPath('nexus-mobile-hud-layout.png'),
    animations: 'disabled'
  });
});
