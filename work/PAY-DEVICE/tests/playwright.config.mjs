// /pay/ and /order-status/ are closed in the normal build, so these tests open them for themselves (explore/serve-open.mjs).
// TK_UAT_SLOT=21 npx playwright test -c work/PAY-DEVICE/tests/playwright.config.mjs
import { devices } from '@playwright/test';

const slot = Number(process.env.TK_UAT_SLOT || 21);
export const SITE_URL = `http://localhost:${4321 + slot * 10}`;
export const FAKE = `http://localhost:${8787 + slot * 10}`;
export default {
  testDir: '.', outputDir: `../../../test-results/pay-device-${slot}`, timeout: 60_000, expect: { timeout: 10_000 }, workers: 1, retries: 0,
  reporter: [['list']],
  use: { baseURL: SITE_URL },
  projects: [
    { name: 'android-small', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: { command: 'node work/PAY-DEVICE/explore/serve-open.mjs', cwd: '../../..', url: SITE_URL, reuseExistingServer: true, timeout: 240_000, env: { TK_UAT_SLOT: String(slot) } },
};
