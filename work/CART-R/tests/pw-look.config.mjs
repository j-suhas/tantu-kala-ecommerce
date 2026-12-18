// Look-tester config: same server and projects as the repo config, specs from this folder only.
import base from '../../../playwright.config.mjs';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: /look-(shots|probe|probe2|probe3)\.spec\.mjs/,
  outputDir: '../../../test-results/look',
  reporter: [['list']],
  webServer: { ...base.webServer, cwd: '../../..' },
});
