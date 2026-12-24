import { defineConfig } from '@playwright/test';

const baseURL = process.env.PREVIEW_BASE_URL;
if (!baseURL || !baseURL.startsWith('https://')) {
  throw new Error('PREVIEW_BASE_URL must be an HTTPS Cloudflare Preview URL.');
}

export default defineConfig({
  testDir: './e2e',
  testMatch: 'editor.spec.ts',
  grep: /opens the direct city Preview as a playable, immersive world on desktop and mobile/,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'preview-desktop-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 1440, height: 960 }
      }
    },
    {
      name: 'preview-mobile-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true
      }
    }
  ]
});
