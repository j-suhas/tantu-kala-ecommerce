// Look tester: what the screen shows right after a press (not the full page), the focus ring by keyboard, the
// header of the rest of the site, and the states the first run missed. Pictures go to test-results/look-b-shots/.
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { NO, WHO, answer, closeNetwork, fill, putBag, saved, useFixture } from './help.mjs';

const DIR = 'test-results/look-b-shots';
mkdirSync(DIR, { recursive: true });
const id = (p, n) => p.getByTestId(n);
const A = [{ slug: 'full-500', qty: 1 }];
const AB = [...A, { slug: 'full-200', qty: 1 }];
const open = async (page, lines = A) => { await closeNetwork(page); await useFixture(page); await putBag(page, lines); await page.goto('/cart/'); await expect(page.locator('h1:visible')).toHaveCount(1); };
const filled = async (p) => { await fill(p); await expect(id(p, 'field-city')).toHaveValue('Sample City'); };
const press = async (p) => { await p.waitForTimeout(800); await id(p, 'place-order').click(); };
const view = async (p, name) => { await p.waitForTimeout(900); await p.screenshot({ path: `${DIR}/view-${name}.png` }); };
const PRICES = NO({ code: 'PRICE_CHANGED', message: 'x', retryable: false, detail: { totals: { itemsSubtotal: 800, discount: 160, delivery: 0, wrapFee: 0, total: 640 }, lines: [{ index: 0, slug: 'full-500', unitPrice: 600, lineTotal: 600 }, { index: 1, slug: 'full-200', unitPrice: 200, lineTotal: 200 }], offerLabel: '20% off full-price pieces, on orders of ₹500 or more', codeStatus: null } });
const GONE = NO({ code: 'UNAVAILABLE', message: 'x', retryable: false, detail: { slugs: ['full-200'] } });

test('after a press with nothing filled', async ({ page }) => {
  await open(page);
  await press(page);
  await view(page, 'errors');
  await page.locator('#co-problem a').first().click();
  await view(page, 'errors-jump');
});

for (const [name, reply] of [['prices', PRICES], ['gone', GONE]])
  test(`after the answer: ${name}`, async ({ page }) => {
    await open(page, AB);
    await answer(page, reply);
    await filled(page);
    await press(page);
    await expect(page.getByRole('alert')).toBeVisible();
    await view(page, name);
  });

test('after the answer: placed, and the gap above a failure notice', async ({ page }) => {
  await open(page);
  await answer(page, NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }), saved('Payment claimed'));
  await filled(page);
  await press(page);
  await expect(id(page, 'retry')).toBeVisible();
  await view(page, 'failed');
  const gap = async () => page.evaluate(() => Math.round(document.querySelector('.co-notice').getBoundingClientRect().top - document.querySelector('h1').getBoundingClientRect().bottom));
  const at360 = await gap();
  await page.setViewportSize({ width: 1280, height: 800 });
  console.log('gap between heading and failure notice: 360 px =', at360, ' 1280 px =', await gap());
  await page.setViewportSize({ width: 360, height: 800 });
  await id(page, 'retry').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  await view(page, 'claimed');
});

test('another tab ordered, this tab keeps a bag, and an empty bag', async ({ page }) => {
  await open(page);
  await filled(page);
  const other = await page.context().newPage();
  await answer(other, saved());
  await open(other);
  await filled(other);
  await press(other);
  await expect(id(other, 'order-screen')).toBeVisible();
  await expect(page.locator('#co-problem')).toBeVisible();
  await view(page, 'another-tab-empty');
  await page.evaluate((l) => localStorage.setItem('tk_cart_v2', JSON.stringify(l)), AB);
  await page.reload();
  await view(page, 'another-tab-reload');
});

test('focus ring by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, AB);
  const stops = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { what: `${e.tagName} ${e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 25)}`, ring: s.outlineStyle !== 'none' ? `${s.outlineWidth} ${s.outlineColor}` : 'NONE', inside: e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().bottom <= innerHeight }; });
    stops.push(`${i + 1}. ${at.what} | ${at.ring}${at.inside ? '' : ' | OFF SCREEN'}`);
    if (['BUTTON code-apply', 'INPUT gift-wrap', 'BUTTON One more', 'BUTTON place-order'].includes(at.what) && !stops.includes(at.what)) { stops.push(at.what); await page.screenshot({ path: `${DIR}/view-focus-${at.what.split(' ')[1].replace(/\W/g, '')}.png` }); }
    if (at.what === 'BUTTON place-order') break;
  }
  console.log(stops.join('\n'));
});

test('the header of the rest of the site', async ({ page }) => {
  await closeNetwork(page);
  for (const [name, url] of [['home', '/'], ['shop', '/shop/'], ['contact', '/contact/']]) {
    await page.goto(url);
    await view(page, `site-${name}`);
  }
});
