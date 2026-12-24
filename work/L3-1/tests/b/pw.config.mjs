// L3-1 part B, device tester. From the repo root:
//   npx playwright test -c work/L3-1/tests/b/pw.config.mjs
// Uses the builder's serve.mjs with slot 26: 'site' on 4581, 'whatsapp' on 4582, the local fake on 9047.
import { devices } from '@playwright/test';

const phone = (width, height) => ({ ...devices['Pixel 7'], viewport: { width, height } });
export const SITE_URL = 'http://localhost:4581';
export const FAKE = 'http://localhost:9047';

export default {
  testDir: '.',
  outputDir: '../../../../test-results/l3-1-device',
  timeout: 60_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: SITE_URL, trace: 'off' },
  projects: [
    { name: 'android-small', use: phone(360, 800) },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: { command: 'node work/L3-1/e2e-proposed/serve.mjs', cwd: '../../../..', url: SITE_URL, reuseExistingServer: true, timeout: 240_000, env: { TK_UAT_SLOT: '26' } },
};
