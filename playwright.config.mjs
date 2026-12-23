// Playwright config (kit v4). Dev-only (ADR-006 / D-84 as amended): never shipped to customers.
// Starts the site + local fake Apps Script itself via scripts/uat/uat.mjs. Parallel test agents set
// TK_UAT_SLOT=1..9 so each gets its own ports (site 4321+10n, fake 8787+10n).
import { defineConfig, devices } from '@playwright/test';

const slot = Math.max(0, Math.min(9, Number(process.env.TK_UAT_SLOT ?? 0) || 0));
const site = `http://localhost:${4321 + slot * 10}`;
export const FAKE = `http://localhost:${8787 + slot * 10}`;

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  timeout: 45_000,
  workers: 1, // one shared fake sheet, reset per test: parallel runs would wipe each other's orders
  retries: 0, // a flaky test is a finding, not something to retry away
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { baseURL: site, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'] } }, // 412 × 915, Chromium
    { name: 'android-small', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } }, // WebKit
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: {
    command: 'node scripts/uat/uat.mjs --ci --offline',
    url: site,
    reuseExistingServer: false, // never test another worktree's server by accident
    timeout: 90_000,
    env: { TK_UAT_SLOT: String(slot) },
  },
});
