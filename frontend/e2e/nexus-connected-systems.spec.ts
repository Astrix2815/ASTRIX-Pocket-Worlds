import { expect, test } from '@playwright/test';

test('opens Museum, co-op and Astral Arcade directly from offline Nexus City play mode', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-preview-mode', 'city');

  const gates = page.locator('#play-connected-systems');
  await expect(gates).toBeVisible();
  await expect(page.locator('#play-museum-open')).toBeVisible();
  await expect(page.locator('#play-coop-open')).toBeVisible();
  await expect(page.locator('#play-astrix-arcade-open')).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath('nexus-city-connected-systems.png'),
    animations: 'disabled'
  });

  const languageSelect = page.locator('#app-language-select');
  const localizedLabels = [
    ['vi', 'Bảo tàng ASTRIX', 'Hoạt động hợp tác · 2–8 người chơi', 'Mở Astral Arcade'],
    ['ja', 'ASTRIXミュージアム', '協力アクティビティ · 2～8人', 'Astral Arcadeを開く'],
    ['zh-CN', 'ASTRIX 收藏馆', '合作活动 · 2–8 名玩家', '打开 Astral Arcade'],
    ['hi', 'ASTRIX संग्रहालय', 'सहकारी गतिविधियाँ · 2–8 खिलाड़ी', 'Astral Arcade खोलें'],
    ['ko', 'ASTRIX 박물관', '협동 활동 · 2–8명', 'Astral Arcade 열기']
  ] as const;
  for (const [language, museumLabel, coopLabel, arcadeLabel] of localizedLabels) {
    await languageSelect.selectOption(language);
    await expect(page.locator('#play-museum-open')).toHaveText(museumLabel);
    await expect(page.locator('#play-coop-open')).toHaveText(coopLabel);
    await expect(page.locator('#play-astrix-arcade-open')).toHaveText(arcadeLabel);
  }
  await languageSelect.selectOption('en');

  await page.locator('#play-museum-open').click();
  const museum = page.locator('#play-museum-dialog');
  await expect(museum).toBeVisible();
  await expect(page.locator('#play-museum-title')).toHaveText('ASTRIX Curio Museum');
  await page.locator('#play-museum-close').click();
  await expect(museum).toBeHidden();

  await page.locator('#play-coop-open').click();
  const coop = page.locator('#play-coop-dialog');
  await expect(coop).toBeVisible();
  await expect(page.locator('#coop-title')).toBeVisible();
  await page.locator('#coop-close').click();
  await expect(coop).toBeHidden();

  await page.locator('#play-astrix-arcade-open').click();
  const arcade = page.locator('#play-astrix-arcade-dialog');
  await expect(arcade).toBeVisible();
  await expect(page.locator('#astrix-arcade-title')).toHaveText('Astral Arcade');
  await expect(page.locator('#astrix-arcade-status')).not.toBeEmpty();
  await expect(page.locator('#astrix-arcade-note')).toContainText('Python');
  await expect(page.locator('#astrix-arcade-game option')).toHaveCount(4);
  await expect(page.locator('#astrix-arcade-difficulty option')).toHaveCount(6);
  await page.locator('#astrix-arcade-close').click();
  await expect(arcade).toBeHidden();

  expect(pageErrors).toEqual([]);
});
