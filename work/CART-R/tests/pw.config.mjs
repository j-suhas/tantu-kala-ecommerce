// Probe-only config: same server and projects as the repo config, but looks for specs in this folder.
import base from '../../../playwright.config.mjs';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: /focus-probe\.spec\.mjs/,
  outputDir: '../../../test-results/probe',
  reporter: [['list']],
  webServer: { ...base.webServer, cwd: '../../..' },
});
