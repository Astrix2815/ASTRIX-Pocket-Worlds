import { expect, test } from '@playwright/test';

test('shows the Nexus City daily activity board on desktop and mobile', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await page.clock.setFixedTime(new Date('2026-12-28T05:00:00.000Z'));

  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-preview-mode', 'city');

  const widget = page.locator('#play-daily-board-widget');
  const toggle = page.locator('#play-daily-board-toggle');
  const panel = page.locator('#play-daily-board-panel');
  const cards = page.locator('.play-daily-board-card');

  await expect(widget).toBeVisible();
  await expect(toggle).toContainText('Daily ideas');
  await expect(panel).toBeHidden();

  await toggle.click();
  await expect(panel).toBeVisible();
  await expect(page.locator('#play-daily-board-title')).toHaveText('Today in Nexus City');
  await expect(page.locator('#play-daily-board-date')).toHaveText('2026-12-28');
  await expect(cards).toHaveCount(3);
  await expect(page.locator('#play-daily-board-note')).toContainText('signed-in accounts sync completed rotating missions');

  await page.screenshot({
    path: testInfo.outputPath('nexus-city-daily-board-en.png'),
    animations: 'disabled'
  });

  await page.locator('#app-language-select').selectOption('vi');
  await expect(toggle).toContainText('Hoạt động hôm nay');
  await expect(page.locator('#play-daily-board-title')).toHaveText('Hôm nay ở Nexus City');
  await expect(page.locator('#play-daily-board-note')).toContainText('tài khoản đã đăng nhập sẽ đồng bộ nhiệm vụ hoàn thành');

  await page.screenshot({
    path: testInfo.outputPath('nexus-city-daily-board-vi.png'),
    animations: 'disabled'
  });
  await expect(cards).toHaveCount(3);

  await toggle.click();
  await expect(panel).toBeHidden();
  await page.locator('#play-mode-button').click();
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'false');
  await expect(widget).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('records a collected hidden-find material drop in the daily gathering mission', async ({ page }) => {
  test.setTimeout(120_000);
  // This town date deterministically selects gather-materials for the explore slot.
  await page.clock.setFixedTime(new Date('2026-12-30T05:00:00.000Z'));
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  const toggle = page.locator('#play-daily-board-toggle');
  await toggle.click();
  const mission = page.locator('.play-daily-board-card').filter({ hasText: 'Gather a few materials' });
  await expect(mission).toBeVisible();
  await expect(mission.locator('.play-daily-board-progress')).toContainText('0/3');

  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('astrix:nexus-world-action', {
      detail: {
        activityId: 'hidden-object-hunt',
        targetId: 'hidden-find-01',
        actionId: 'collect:hidden-find-01'
      }
    }));
    window.dispatchEvent(new CustomEvent('astrix:daily-activity-action', {
      detail: {
        activityIds: ['gather-materials'],
        targetId: 'hidden-find-01',
        actionId: 'collect:hidden-find-01'
      }
    }));
  });
  await expect(mission.locator('.play-daily-board-progress')).toContainText('1/3');
  const lifeMission = page.locator('.play-life-progress-row').filter({ hasText: 'Collect 3 different finds' });
  await expect(lifeMission.locator('.play-life-progress-value')).toHaveText('1 / 3');
  await expect(lifeMission.locator('progress')).toHaveAttribute('value', '1');
  await page.reload();
  await toggle.click();
  const restoredMission = page.locator('.play-daily-board-card').filter({ hasText: 'Gather a few materials' });
  await expect(restoredMission.locator('.play-daily-board-progress')).toContainText('1/3');
  const restoredLifeMission = page.locator('.play-life-progress-row').filter({ hasText: 'Collect 3 different finds' });
  await expect(restoredLifeMission.locator('.play-life-progress-value')).toHaveText('1 / 3');
});


test('tracks distinct shop visits in the daily board and restores them after reload', async ({ page }) => {
  test.setTimeout(120_000);
  // 2027-01-03 deterministically selects browse-shops for the cozy slot.
  await page.clock.setFixedTime(new Date('2027-01-03T05:00:00.000Z'));
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  const toggle = page.locator('#play-daily-board-toggle');
  await toggle.click();
  const mission = page.locator('.play-daily-board-card').filter({ hasText: 'Visit a couple of shops' });
  await expect(mission).toBeVisible();
  await expect(mission.locator('.play-daily-board-progress')).toContainText('0/2');

  await page.evaluate(() => {
    const recordShop = (buildingId: string, actionId: string) => {
      window.dispatchEvent(new CustomEvent('astrix:daily-activity-action', {
        detail: { activityIds: ['browse-shops'], targetId: buildingId, actionId }
      }));
      window.dispatchEvent(new CustomEvent('astrix:city-economy-open', {
        detail: { buildingId }
      }));
    };
    recordShop('city-building-market-hall-01', 'shop:market-hall:01');
    recordShop('city-building-market-hall-01', 'shop:market-hall:02');
  });
  await expect(mission.locator('.play-daily-board-progress')).toContainText('1/2');

  // Reload with a partially completed objective. A fresh action ID for the
  // same shop must not count again because the target ledger is persisted.
  await page.reload();
  await toggle.click();
  const restoredPartial = page.locator('.play-daily-board-card').filter({ hasText: 'Visit a couple of shops' });
  await expect(restoredPartial.locator('.play-daily-board-progress')).toContainText('1/2');
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('astrix:daily-activity-action', {
      detail: {
        activityIds: ['browse-shops'],
        targetId: 'city-building-market-hall-01',
        actionId: 'shop:market-hall:after-reload'
      }
    }));
  });
  await expect(restoredPartial.locator('.play-daily-board-progress')).toContainText('1/2');

  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('astrix:daily-activity-action', {
      detail: {
        activityIds: ['browse-shops'],
        targetId: 'city-building-general-store-03',
        actionId: 'shop:general-store:01'
      }
    }));
  });
  await expect(mission.locator('.play-daily-board-progress')).toContainText('2/2');
  const lifeShops = page.locator('.play-life-progress-row').filter({ hasText: 'Visit 2 different shops' });
  await expect(lifeShops.locator('.play-life-progress-value')).toHaveText('Complete');
  await page.reload();
  await toggle.click();
  const restored = page.locator('.play-daily-board-card').filter({ hasText: 'Visit a couple of shops' });
  await expect(restored.locator('.play-daily-board-progress')).toContainText('2/2');
  const restoredLifeShops = page.locator('.play-life-progress-row').filter({ hasText: 'Visit 2 different shops' });
  await expect(restoredLifeShops.locator('.play-life-progress-value')).toHaveText('Complete');
});
