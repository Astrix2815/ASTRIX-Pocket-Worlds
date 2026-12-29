import { expect, test } from '@playwright/test';

const CASES = [
  { language: 'en', title: 'Nexus Realm Gates', enter: 'Enter realm' },
  { language: 'vi', title: 'Cổng Nexus Realm', enter: 'Đi vào realm' },
  { language: 'ja', title: 'ネクサス・レルムゲート', enter: '世界に入る' },
  { language: 'zh-CN', title: 'Nexus 世界之门', enter: '进入世界' },
  { language: 'hi', title: 'नेक्सस रियल्म द्वार', enter: 'संसार में जाएँ' },
  { language: 'ko', title: '넥서스 렐름 게이트', enter: '세계로 들어가기' }
] as const;

test('updates Nexus Realm gates and controls across the six production languages', async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/?preview=city');
  await expect(page.locator('html')).toHaveAttribute('data-editor-ready', 'true');
  await expect(page.locator('#play-nexus-realm-open')).toBeVisible();
  await page.locator('#play-nexus-realm-open').click();

  const dialog = page.locator('#play-nexus-realm-dialog');
  await expect(dialog).toBeVisible();
  for (const item of CASES) {
    await page.locator('#app-language-select').selectOption(item.language);
    await expect(page.locator('#nexus-realm-title')).toHaveText(item.title);
    await expect(dialog.locator('.nexus-realm-enter').first()).toHaveText(item.enter);
    await expect(dialog.locator('.nexus-realm-card')).toHaveCount(6);
  }
  expect(pageErrors).toEqual([]);
});
