// Runs the L8-2 browser specs against an already served build on slot 16 (no node_modules in this worktree).
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: '../../../e2e', testMatch: /l8-2-.*\.spec\.mjs/, outputDir: '../../../test-results/l8-2-run', workers: 1, reporter: 'list',
  use: { ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, baseURL: 'http://localhost:4481' },
});
