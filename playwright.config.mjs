// Playwright config (kit v4). Dev-only (ADR-006 / D-84 as amended): never shipped to customers.
// Starts the site + local fake Apps Script itself via scripts/uat/uat.mjs.
//
// Full list, for the release pass: `npm run test:e2e` with CI unset. All four projects, one worker.
// Pull request (CI set): `CI=1 npm run test:e2e`. Several workers and a shorter project list (below).
// Both test the built site, which is what ships. The site with another word at the switch `ordering` is built
// once more, for the first slot (e2e/mode-server.mjs).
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
export const SITE_URL = siteOf(slot);
/** The same site with `ordering: 'whatsapp'`, and with a word nobody knows. All workers share them. */
export const WHATSAPP_URL = `http://localhost:${4322 + first * 10}`;
export const TYPO_URL = `http://localhost:${4323 + first * 10}`;
export const FAKE = `http://localhost:${8787 + slot * 10}`;

const server = (n) => ({
  command: 'node scripts/uat/uat.mjs --ci',
  url: siteOf(n),
  reuseExistingServer: false, // never test another worktree's server by accident
  timeout: 180_000, // each server builds the site first
  env: { TK_UAT_SLOT: String(n), CI: '1' }, // CI: the built site, not the development server
});
const modes = {
  command: 'node e2e/mode-server.mjs',
  url: WHATSAPP_URL,
  reuseExistingServer: false,
  timeout: 180_000,
  env: { TK_UAT_SLOT: String(first) },
};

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
    'core-order', '*-device*', '*-data*', '*-journey*', '*-wild*', 'l1-2-product', 'l7-1-seo', 'r1-parity',
    'l3-1-bag', 'l3-1-press', 'l3-3-pay', 'l3-3-tabs', 'rob-1-network',
  ],
  // Same engine as android-small; what differs is the wide screen and the mouse: the order path, the pay
  // screen (the QR code comes first), the device specs, the wildcard rounds and the shop filter panel.
  desktop: ['core-order', '*-device*', '*-wild*', 'l1-1b-shop', 'l3-3-pay'],
  // 412 px. Only the spec that sets its own widths and skips on every other project.
  android: ['cart-r-device-layout'],
};
// Specs that use the cart, storage, a form or the order sheet and have nothing to run on iPhone.
export const NOT_ON_IPHONE = {
  '00-slots': 'sends its orders straight to the fake sheet, no browser',
  'nfr-pass': 'reads the accessibility tree of Chromium and skips itself outside android-small',
  'f3-look': 'its tests skip themselves outside android-small',
  'l3-1-hostile': 'nonsense in the data and the fields; l3-1-bag and l3-1-journey type into every field on iphone',
  'l3-1-look': 'measures at its own widths; l3-1-device and l3-3-device look on iphone',
  'l3-1-memory': 'starts a Chromium of its own',
  'l3-1-money': 'sums in the page; l3-1-journey and l3-3-pay compare every amount on iphone',
  'l3-1-orders': 'repeats of the order path with several tabs; l3-3-tabs runs on iphone',
  'l3-1-privacy': 'what storage holds; l3-3-pay reads it on iphone',
  'l3-1-tabs': 'two tabs, slow; l3-3-tabs has two tabs on iphone',
  'l3-1-switch': 'no path to an order; l3-1-bag has the whatsapp page on iphone',
  'l3-3-breaker': 'the hard cases of l3-3-pay, which runs on iphone',
  'l3-3-breaker-owner': 'the owner in the Sheet; the phone has no part in it',
  'l3-3-look': 'measures at its own widths; l3-3-device looks on iphone',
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
  webServer: [...Array.from({ length: workers }, (_, i) => server(first + i)), modes],
});
