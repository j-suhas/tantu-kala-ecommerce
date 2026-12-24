// npx playwright test -c work/L3-1/e2e-proposed/playwright.config.mjs
import { devices } from '@playwright/test';

const phone = (width, height) => ({ ...devices['Pixel 7'], viewport: { width, height } });
export const SITE_URL = 'http://localhost:4571';
export const WHATSAPP_URL = 'http://localhost:4572';
export const FAKE = 'http://localhost:9037';

export default {
  testDir: '.',
  outputDir: '../../../test-results/l3-1',
  timeout: 45_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: SITE_URL, trace: 'off' },
  projects: [
    { name: 'android-small', use: phone(360, 800) },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: 'node work/L3-1/e2e-proposed/serve.mjs', cwd: '../../..', url: SITE_URL, reuseExistingServer: false, timeout: 240_000, env: { TK_UAT_SLOT: '25' } },
};
