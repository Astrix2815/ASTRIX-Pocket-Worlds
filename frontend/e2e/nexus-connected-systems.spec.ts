import { expect, test } from '@playwright/test';

test('town calendar can route to a gathering and preselect its multiplayer meetup', async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.setFixedTime(new Date('2026-12-30T02:00:00.000Z'));
  await page.goto('/?preview=city');
  await page.locator('#app-language-select').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');

  await page.locator('#play-town-calendar-toggle').click();
  const gathering = page.locator('[data-event-id="midweek-market:2026-12-30"]');
  await expect(gathering).toBeVisible();
  const hostMeetup = gathering.getByRole('button', { name: 'Host meetup' });
  await expect(hostMeetup).toBeVisible();
  await hostMeetup.click();

  const coop = page.locator('#play-coop-dialog');
  await expect(coop).toBeVisible();
  await expect(page.locator('#coop-activity-select')).toHaveValue('scavenger-relay');
  await page.locator('#coop-close').click();
  await expect(coop).toBeHidden();

  const before = await page.locator('#play-position').innerText();
  await gathering.getByRole('button', { name: 'Visit area' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-play-navigation-state', 'active');
  await expect.poll(() => page.locator('#play-position').innerText(), { timeout: 7_000 }).not.toBe(before);
});

test('opens Museum, co-op and Astral Arcade directly from offline Nexus City play mode', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-play-mode', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-world-projection-mode', 'isometric');
  await expect(page.locator('html')).toHaveAttribute('data-world-projection-style', 'astrix-soft-isometric-2.5d');
  await expect(page.locator('html')).toHaveAttribute('data-world-projection-tile-size', '64x32');
  await expect(page.locator('html')).toHaveAttribute('data-world-projection-world-id', 'astrix-multiverse-lobby');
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
  const sessionCopy = [
    ['en', 'Shared activity', 'Start shared activity', 'Contributions are recorded automatically'],
    ['vi', 'Hoạt động chung', 'Bắt đầu hoạt động chung', 'Đóng góp được tự động ghi nhận'],
    ['ja', '共有アクティビティ', '共有アクティビティを開始', '準備完了後にマーカーを通過するか指定エモート'],
    ['zh-CN', '共享活动', '开始共享活动', '准备就绪后，走过标记站点或做出指定表情'],
    ['hi', 'साझा गतिविधि', 'साझा गतिविधि शुरू करें', 'तैयार होने के बाद चिह्नित स्टेशन से गुजरने'],
    ['ko', '공동 활동', '공동 활동 시작', '준비 완료 후 표시된 스테이션을 지나가거나']
  ] as const;
  for (const [language, title, start, footnote] of sessionCopy) {
    await languageSelect.selectOption(language);
    await expect(page.locator('#coop-session-title')).toHaveText(title);
    await expect(page.locator('#coop-start-session')).toHaveText(start);
    await expect(page.locator('#coop-session-footnote')).toContainText(footnote);
  }
  await languageSelect.selectOption('en');
  const initialPosition = await page.locator('#play-position').innerText();
  await page.evaluate(() => {
    window.addEventListener('astrix:coop-navigate-station', (event) => {
      (window as unknown as { __coopNavigationTarget?: unknown }).__coopNavigationTarget =
        (event as CustomEvent).detail;
    }, { once: true });
    window.dispatchEvent(new CustomEvent('astrix:coop-session-state', { detail: {
      sessionId: 'e2e-navigation-session',
      activityId: 'garden-tending',
      state: 'active',
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
      isHost: true,
      selfJoined: true,
      selfReady: true,
      participants: [{ playerId: 'e2e-player', displayName: 'Local player', ready: true }],
      objectives: [{
        id: 'garden-station-e2e',
        contributions: 0,
        required: 2,
        complete: false,
        selfContributed: false,
        station: { x: 65, y: 50, radius: 1, actionType: 'move' }
      }]
    }}));
  });
  const navigateToStation = page.getByRole('button', { name: 'Go to station' });
  await expect(navigateToStation).toBeVisible();
  await expect(navigateToStation).toBeEnabled();
  await navigateToStation.click();
  await expect(page.locator('html')).toHaveAttribute('data-coop-navigation-state', 'active');
  await expect.poll(async () => page.locator('#play-position').innerText(), { timeout: 6_000 })
    .not.toBe(initialPosition);
  const navigationTarget = await page.evaluate(() =>
    (window as unknown as { __coopNavigationTarget?: unknown }).__coopNavigationTarget
  );
  expect(navigationTarget).toEqual({ x: 65, y: 50, radius: 1, source: 'coop', label: 'objective station' });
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
  const accountDialog = page.locator('#account-dialog');
  if (await accountDialog.evaluate((element) => (element as HTMLDialogElement).open)) {
    await page.locator('#account-close-button').click();
    await expect(accountDialog).toBeHidden();
  }
  await page.locator('#astrix-arcade-close').click();
  await expect(arcade).toBeHidden();
  expect(pageErrors).toEqual([]);

  expect(pageErrors).toEqual([]);
});
