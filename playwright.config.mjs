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
  // The smallest common phone and the project most tests are written for: every test file but those of NOT_IN_CI.
  'android-small': null,
  // WebKit, the only other browser engine. Where the engine changes the result: placing and paying an
  // order (money, number inputs, storage, network failure), adding to the cart, what a visit stores,
  // the device and data testers' specs (keyboard, focus, fonts, pasted and Devanagari text) and the
  // wildcard rounds.
  iphone: [
    'core-order', '*-device*', '*-data*', '*-journey*', '*-wild*', 'l1-2-product', 'l7-1-seo', 'r1-parity',
    'l3-1-bag', 'l3-1-press', 'l3-3-pay', 'l3-3-tabs', 'rob-1-network',
  ],
  // Same engine as android-small; what differs is the wide screen and the mouse: an order from the cart to the sheet,
  // the pay screen (the QR code comes first: l3-3-device-ways, l3-3-device-publish, qa-buy-device) and the other device specs.
  desktop: ['core-order', '*-device*', '*-wild*'],
  // 412 px. Only the spec that sets its own widths and skips on every other project.
  android: ['cart-r-device-layout'],
};
// ---- Left out of the pull-request list, with the reason ----
// The job on GitHub ends at 20 minutes and took 17 to 20 (31 Dec 2026). Out went what looks only, and what another project
// of the list proves already. Seconds: added up over its tests in run 52974405388. All of it stays in the full list (CI
// unset), which has to run before a release. These names win over the patterns above.
/** On no project: how a page looks. No money, no order, no customer data. */
export const NOT_IN_CI = {
  'l3-3-look': '74 s; the states of the pay screen at four widths and two text sizes; what they say is tested in l3-3-pay',
  'l3-1-look': '31 s; the same for the cart; what it says is tested in l3-1-bag and l3-1-journey',
  'home-hero': '30 s; the picture of the home page at every width',
};
/** Same engine as android-small, where they run. */
export const NOT_ON_DESKTOP = {
  'l3-1-wild': '58 s; two wildcard rounds on phones',
  'shop-fix-device': '46 s; the controls of the shop pages, most without a rule of their own for a wide screen',
  'shop-fix-made-up-device': '32 s and a build; the same with made-up pieces',
  'l2-1-device': '23 s and two builds; the festival band',
  'l3-3-device-beside': 'sets its own wide screens on android-small',
  'l3-3-device-translated': 'the rule is in the code of the page, not in the device',
  'l3-3-device-twice': 'slow; presses are made in the page, so mouse and finger are the same there',
};
/** Specs that use the cart, storage, a form or the order sheet and do not run on iPhone, and slow ones without an order. */
export const NOT_ON_IPHONE = {
  'shop-fix-device': '76 s; the controls of the shop pages; l1-2-product and l3-1-bag add to the cart on iphone',
  'shop-fix-made-up-device': '63 s and a build; the same with made-up pieces',
  'l2-1-device': '61 s and two builds; the festival band',
  'l8-2-device': '18 s; the policy pages',
  'r1-parity': '15 s; compares pages with their drawings',
  'l3-3-device-beside': 'the form with two columns, on computers and tablets',
  'l3-3-device-translated': 'the translation of Chrome; qa-buy-device has the amounts of a translated page on iphone',
  'l3-3-device-twice': 'slow; every state of "Place order" pressed twice; l3-1-press presses twice on iphone',
  '00-slots': 'sends its orders straight to the fake sheet, no browser',
  'nfr-pass': 'reads the accessibility tree of Chromium and skips itself outside android-small',
  'f3-look': 'its tests skip themselves outside android-small',
  'l3-1-hostile': 'nonsense in the data and the fields; l3-1-bag and l3-1-journey type into every field on iphone',
  'l3-1-memory': 'starts a Chromium of its own',
  'l3-1-money': 'sums in the page; l3-1-journey and l3-3-pay compare every amount on iphone',
  'l3-1-orders': 'repeats of the order path with several tabs; l3-3-tabs runs on iphone',
  'l3-1-privacy': 'what storage holds; l3-3-pay reads it on iphone',
  'l3-1-tabs': 'two tabs, slow; l3-3-tabs has two tabs on iphone',
  'l3-1-switch': 'no path to an order; l3-1-bag has the whatsapp page on iphone',
  'l3-3-breaker': 'the hard cases of l3-3-pay, which runs on iphone',
  'l3-3-breaker-owner': 'the owner in the Sheet; the phone has no part in it',
  'ver1-breaker': 'skips itself outside android-small',
  'ver1-breaker-csp': 'skips itself outside android-small',
};
const pattern = (name) => new RegExp(`(^|[\\\\/])${name.replaceAll('*', '[\\w-]*')}\\.(spec|test)\\.[cm]?[jt]sx?$`);
const LEFT_OUT = { iphone: NOT_ON_IPHONE, desktop: NOT_ON_DESKTOP };
const ciProjects = Object.entries(CI_SPECS).map(([name, specs]) => ({
  ...all.find((p) => p.name === name),
  ...(specs ? { testMatch: specs.map(pattern) } : {}),
  testIgnore: Object.keys({ ...NOT_IN_CI, ...LEFT_OUT[name] }).map(pattern),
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
