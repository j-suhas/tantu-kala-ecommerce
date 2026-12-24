// TK_UAT_SLOT=27 npx playwright test -c work/L3-1/tests/look-b/look.config.mjs
import { devices } from '@playwright/test';

export const SITE_URL = 'http://localhost:4591';
export const WHATSAPP_URL = 'http://localhost:4592';
export const FAKE = 'http://localhost:9057';

export default {
  testDir: '.',
  outputDir: '../../../../test-results/l3-1-look-b',
  timeout: 90_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, baseURL: SITE_URL, trace: 'off' },
  webServer: { command: 'node work/L3-1/e2e-proposed/serve.mjs', cwd: '../../../..', url: SITE_URL, reuseExistingServer: false, timeout: 420_000, env: { TK_UAT_SLOT: '27' } },
};
