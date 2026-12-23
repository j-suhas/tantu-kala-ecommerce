// Playwright config (kit v4). Dev-only (ADR-006 / D-84 as amended): never shipped to customers.
// Starts the site + local fake Apps Script itself via scripts/uat/uat.mjs.
//
// Full list, for the release pass: `npm run test:e2e` with CI unset. All four projects, one worker.
// Pull request (CI set): `CI=1 npm run test:e2e`. Several workers, a shorter project list (below),
// and the built site instead of the development server (uat.mjs).
//
// Slots: slot n uses site port 4321+10n and fake port 8787+10n. Parallel test agents set
// TK_UAT_SLOT=1..49 (anything else is an error). In CI each worker gets its own slot (TK_UAT_SLOT + its parallel index), so its
// own site and fake sheet: no test can see or clear another worker's orders.
import { defineConfig, devices } from '@playwright/test';
import { cpus } from 'node:os';
import { slotFrom } from './scripts/uat/slot.mjs';

const CI = Boolean(process.env.CI);
// One shared fake sheet is reset per test, so without a slot per worker the count stays at 1.
const workers = CI ? Math.min(4, cpus().length) : 1;
const first = slotFrom(process.env.TK_UAT_SLOT, workers - 1);
// Set by Playwright inside each worker (which loads this file again); unset in the main process.
const index = CI ? Number(process.env.TEST_PARALLEL_INDEX ?? 0) : 0;
if (index >= workers) throw new Error(`Only ${workers} test servers are started: do not raise --workers.`);
const slot = first + index;

const siteOf = (n) => `http://localhost:${4321 + n * 10}`;
export const FAKE = `http://localhost:${8787 + slot * 10}`;

const server = (n) => ({
  command: 'node scripts/uat/uat.mjs --ci --offline',
  url: siteOf(n),
  reuseExistingServer: false, // never test another worktree's server by accident
  timeout: 180_000, // in CI each server builds the site first
  env: { TK_UAT_SLOT: String(n) },
});

const phone = (width, height) => ({ ...devices['Pixel 7'], viewport: { width, height } });
const all = [
  { name: 'android', use: { ...devices['Pixel 7'] } }, // 412 × 915, Chromium
  { name: 'android-small', use: phone(360, 800) },
  { name: 'iphone', use: { ...devices['iPhone 14'] } }, // WebKit
  { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
];

// The pull-request list. Names are spec file names without ".spec.mjs"; "*" matches the rest of a name.
//
// A NEW SPEC RUNS ON ANDROID-SMALL AND NOWHERE ELSE unless its name matches a pattern below. Add it to
// iphone if it touches orders, storage or input. tests/uat/ci-projects.test.mjs fails until it is on
// that list or in NOT_ON_IPHONE, and also if a test for one project only is not run on that project.
export const CI_SPECS = {
  // The smallest common phone and the project most tests are written for. No filter: every test file.
  'android-small': null,
  // WebKit, the only other browser engine. Where the engine changes the result: placing and paying an
  // order (money, number inputs, storage, network failure), adding to the cart, what a visit stores,
  // the device and data testers' specs (keyboard, focus, fonts, pasted and Devanagari text) and the
  // wildcard rounds.
  iphone: [
    'core-order', 'cart-r', '*-device*', '*-data*', '*-journey*', '*-wild*', 'sd1-breaker',
    'fix1-look', 'l1-2-product', 'l7-1-seo', 'r1-parity', 'r2-harden',
  ],
  // Same engine as android-small; what differs is the wide screen and the mouse: the order path, the
  // device specs, the wildcard rounds (one is desktop only) and the shop filter panel.
  desktop: ['core-order', '*-device*', '*-wild*', 'l1-1b-shop'],
  // 412 px. Only the spec that sets its own widths and skips on every other project.
  android: ['cart-r-device-layout'],
};
// Specs that use the cart, storage, a form or the order sheet and have nothing to run on iPhone.
export const NOT_ON_IPHONE = {
  '00-slots': 'sends its orders straight to the fake sheet, no browser',
  'cart-r-look': 'skips itself outside Chromium',
  'f3-look': 'its tests skip themselves outside android-small',
  'fix1-breaker': 'skips itself outside android-small',
  'fix1-checkout': 'skips itself outside android-small',
  'ver1-breaker': 'skips itself outside android-small',
  'ver1-breaker-csp': 'skips itself outside android-small',
};
const pattern = (name) => new RegExp(`(^|[\\\\/])${name.replaceAll('*', '[\\w-]*')}\\.(spec|test)\\.[cm]?[jt]sx?$`);
const ciProjects = Object.entries(CI_SPECS).map(([name, specs]) => ({
  ...all.find((p) => p.name === name),
  ...(specs ? { testMatch: specs.map(pattern) } : {}),
}));

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  // A hang guard, not a check. With several workers on a busy machine the slowest tests (every page
  // of the build under the CSP) pass alone in 30 s and need more than 45.
  timeout: CI ? 90_000 : 45_000,
  workers,
  retries: 0, // a flaky test is a finding, not something to retry away
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { baseURL: siteOf(slot), trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: CI ? ciProjects : all,
  webServer: Array.from({ length: workers }, (_, i) => server(first + i)),
});
