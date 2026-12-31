// TK_UAT_SLOT=26 npx playwright test -c work/QA-SCREENS/tests/c/playwright.config.mjs   (first: node work/QA-SCREENS/tests/c/build.mjs . c26)
import { devices } from '@playwright/test';
const phone = (width, height, more = {}) => ({ ...devices['Pixel 7'], viewport: { width, height }, ...more });
export default {
  testDir: '.', outputDir: '../../../../test-results/c26', workers: 1, retries: 0, timeout: 60_000, expect: { timeout: 12_000 },
  reporter: [['list']],
  use: { baseURL: `http://localhost:${4321 + Number(process.env.TK_UAT_SLOT ?? 26) * 10}`, trace: 'off' },
  projects: [
    { name: 'small', use: phone(360, 800) },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
  ],
};
