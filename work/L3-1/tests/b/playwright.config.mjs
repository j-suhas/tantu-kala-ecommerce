// npx playwright test -c work/L3-1/tests/b/playwright.config.mjs
// Slot 27: 'site' 4591, 'whatsapp' 4592, a word nobody knows 4593, the local fake 9057.
import { devices } from '@playwright/test';

export const SITE_URL = 'http://localhost:4591';
export const WHATSAPP_URL = 'http://localhost:4592';
export const TYPO_URL = 'http://localhost:4593';
export const FAKE = 'http://localhost:9057';
const phone = { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } };

export default {
  testDir: '.',
  outputDir: '../../../../test-results/l3-1-breaker',
  timeout: 60_000,
  workers: 2,
  // The tests of one file share the fake's sheet, so only files run side by side. See "fake" in the names.
  retries: 0,
  reporter: [['list']],
  use: { baseURL: SITE_URL, trace: 'off', actionTimeout: 10_000 },
  projects: [
    { name: 'android', use: phone },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
  webServer: { command: 'node work/L3-1/tests/b/serve.mjs', cwd: '../../../..', url: 'http://localhost:4593', reuseExistingServer: true, timeout: 300_000, env: { TK_UAT_SLOT: '27' } },
};
