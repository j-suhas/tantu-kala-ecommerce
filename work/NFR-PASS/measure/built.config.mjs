// e2e/nfr-pass.spec.mjs against the built site that serve.mjs serves at 4551, without the servers of the suite.
// npx playwright test -c work/NFR-PASS/measure/built.config.mjs
import { devices } from '@playwright/test';

export default {
  testDir: '../../../e2e',
  testMatch: 'nfr-pass.spec.mjs',
  outputDir: '../../../test-results/nfr-pass-23',
  timeout: 45_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4551' },
  projects: [{ name: 'android-small', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } } }],
};
