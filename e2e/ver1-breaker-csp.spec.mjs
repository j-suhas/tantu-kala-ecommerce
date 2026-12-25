// VER-1 breaker, finding C1: the production build, served with the real public/_headers (CSP),
// must still run its scripts. The other e2e specs run without a CSP, so this is the only place the
// shipped headers meet the shipped pages.
// Run: TK_UAT_SLOT=4 npx playwright test e2e/ver1-breaker-csp.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, extname, normalize } from 'node:path';
import { FAKE } from '../playwright.config.mjs';
import { buildProblem } from '../scripts/uat/built-site.mjs';

const ROOT = process.cwd();
// Its own folder, one per slot, never dist/: a test build must not be something that could be deployed.
const OUT = `uat/csp-${new URL(FAKE).port}`;
const DIST = join(ROOT, OUT);
// Nothing listens here. Without an override the build would carry the live order script's address.
const DEAD_ORDER_URL = 'http://127.0.0.1:9/exec';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };

/** The `/*` block of the build's _headers (what Cloudflare serves: public/_headers plus the script hashes the build adds), as a header map. */
function headersFile() {
  const out = {};
  for (const line of readFileSync(join(DIST, '_headers'), 'utf8').split(/\r?\n/)) {
    const m = /^\s+([A-Za-z-]+):\s*(.+)$/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

let server;
let base;
test.beforeAll(async () => {
  // A fresh production build, so the test never runs against a stale one.
  execFileSync(process.execPath, [join(ROOT, 'node_modules', 'astro', 'astro.js'), 'build', '--outDir', OUT], {
    stdio: 'ignore',
    env: { ...process.env, PUBLIC_ORDER_WEBHOOK_URL: DEAD_ORDER_URL, PUBLIC_API_URL: DEAD_ORDER_URL },
  });
  execFileSync(process.execPath, [join(ROOT, 'scripts', 'csp-hashes.mjs'), OUT], { stdio: 'ignore' });
  expect(buildProblem(DIST, DEAD_ORDER_URL), 'the test build could send a real order').toBeNull();
  const hdr = headersFile();
  server = createServer((req, res) => {
    let p = normalize(decodeURIComponent((req.url || '/').split('?')[0])).replace(/^([/\\])+/, '');
    let file = join(DIST, p);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) { res.writeHead(404, hdr); res.end('not found'); return; }
    res.writeHead(200, { ...hdr, 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(async () => {
  if (server) await new Promise((ok) => server.close(ok));
  rmSync(DIST, { recursive: true, force: true });
});

test.beforeEach(async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', 'one project is enough');
});

test('FINDING C1: the shop filter island starts under the shipped Content-Security-Policy', async ({ page }) => {
  const violations = [];
  page.on('console', (m) => { if (/Content Security Policy|Refused to execute inline script/i.test(m.text())) violations.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/shop/`, { waitUntil: 'networkidle' });
  // The sort box sits in the island and stays hidden until the island is ready (FilterBar.tsx).
  // On a phone the filter panel starts closed, so open it first (the sort box is inside).
  await page.getByText('Filter and sort').click();
  await expect(page.locator('#fb-sort'), `island never started; console: ${violations.join(' | ')}`).toBeVisible({ timeout: 5000 });
  expect(violations).toEqual([]);
});

test('FINDING C1b: no page of the production build breaks the shipped Content-Security-Policy', async ({ page }) => {
  const { readdirSync } = await import('node:fs');
  const pages = [];
  const walk = (dir, rel) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name), `${rel}${e.name}/`);
      else if (e.name === 'index.html') pages.push(rel);
    }
  };
  walk(DIST, '/');
  const bad = {};
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) (bad[page.url()] ||= []).push(m.text().slice(0, 140));
  });
  for (const p of pages) await page.goto(`${base}${p}`, { waitUntil: 'networkidle' });
  console.log('CSP pages checked', pages.length, 'pages with violations', Object.keys(bad).length, JSON.stringify(Object.keys(bad).map((u) => u.replace(base, ''))));
  expect(Object.keys(bad).map((u) => u.replace(base, ''))).toEqual([]);
});

test('FINDING C1c: in production a second filter chip lands on a page that ignores it', async ({ page }) => {
  await page.goto(`${base}/shop/rakhis/`, { waitUntil: 'networkidle' });
  await page.locator('summary[data-testid="filter-toggle"]').click();
  const chip = page.locator('[data-testid="chip-occasion-raksha-bandhan"]');
  const href = await chip.getAttribute('href');
  console.log('C1c chip href', href);
  await chip.click();
  await page.waitForLoadState('networkidle');
  const live = (await page.locator('[data-testid="live"]').textContent()).trim();
  const cards = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
  const selected = await page.locator('[aria-current="true"].sh-chip').count();
  console.log('C1c after click:', page.url().replace(base, ''), '|', live, '| visible cards', cards, '| chips marked selected', selected);
  // Whatever the URL says, the heading numbers, the chips and the cards must agree with it.
  const claimed = Number((/Showing\s+(\d+)/.exec(live) || [])[1]);
  expect(cards).toBe(claimed);
  expect(selected, 'the page URL asks for two filters but the page marks none, or shows all pieces').toBeGreaterThan(0);
});

test('control: the header cart badge, product page and cart run under the shipped CSP', async ({ page }) => {
  const violations = [];
  page.on('console', (m) => { if (/Content Security Policy|Refused to execute/i.test(m.text())) violations.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/products/flower-rakhi-red-mustard/`, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await expect(page.locator('#cart-count')).toHaveText('1');
  await page.goto(`${base}/cart/`, { waitUntil: 'networkidle' });
  await expect(page.getByTestId('bag-line')).toHaveCount(1);
  await expect(page.getByTestId('place-order')).toBeEnabled();
  expect(violations).toEqual([]);
});
