// R1-PARITY: the design points of the PR #79 review (22 Dec), one test per item.
// Run: TK_UAT_SLOT=6 npx playwright test e2e/r1-parity.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';

const PDP = '/products/evil-eye-flower-rakhi-blue/';

test('PAR-1 breadcrumb starts at the same x as the page content at 390 and 1280 px', async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [path, below] of [['/shop/', 'h1'], ['/about/', 'h1'], ['/contact/', 'h1'], ['/cart/', 'h1'], [PDP, '#gallery']]) {
      await page.goto(path);
      const d = await page.evaluate((sel) => {
        const r = document.createRange();
        r.selectNodeContents(document.querySelector('.crumbs a'));
        return Math.abs(r.getBoundingClientRect().left - document.querySelector(sel).getBoundingClientRect().left);
      }, below);
      expect(d, `${path} at ${width} px`).toBeLessThanOrEqual(1);
    }
  }
});

test('PAR-2 "Made to order" or "Sold out" everywhere, no day count, three fact rows', async ({ page }) => {
  for (const path of ['/', '/shop/', PDP]) {
    await page.goto(path);
    const texts = await page.locator('.sh-avail, [data-testid="status"]').allInnerTexts();
    expect(texts.length).toBeGreaterThan(3);
    for (const t of texts) expect(t, path).toMatch(/^(Made to order|Sold out)$/);
  }
  await expect(page.getByTestId('facts').locator('dt')).toHaveText(['Size', 'Delivery', 'Shipping']);
  expect(await page.locator('main').innerText()).not.toMatch(/\d+\s*(to|-|–)?\s*\d*\s*days/i);
});

test('PAR-4 the logo is 26 px Fraunces', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  const f = await page.locator('.logo').evaluate((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).fontFamily]);
  expect(f[0]).toBe('26px');
  expect(f[1]).toMatch(/^"?Fraunces/);
});

test('PAR-5 nothing floats over the cart form; the total above the button is the total', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto(PDP);
  await page.locator('#add-btn').click();
  await page.goto('/cart/');
  await expect(page.locator('#submit-total')).toHaveText(await page.locator('#total').innerText());
  await page.locator('.ct-qty').fill('4');
  await expect(page.locator('#submit-total')).toHaveText(await page.locator('#total').innerText());
  await page.locator('.ct-form h2').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const floating = await page.evaluate(() =>
    [...document.querySelectorAll('main *')].filter((e) => {
      const cs = getComputedStyle(e);
      return (cs.position === 'fixed' || cs.position === 'sticky') && e.getClientRects().length > 0;
    }).map((e) => e.id || e.className));
  expect(floating).toEqual([]);
});

test('PAR-6 one card, no Add button on cards', async ({ page }) => {
  for (const path of ['/', '/shop/', PDP]) {
    await page.goto(path);
    expect(await page.getByTestId('product-card').count(), path).toBeGreaterThan(3);
    await expect(page.locator('[data-testid="product-card"] button'), path).toHaveCount(0);
  }
});

test('PAR-7 footer has the three mockup groups and every link opens', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('.site-footer h2')).toHaveText(['Shop', 'Tantu Kala', 'Say hello']);
  const hrefs = await page.locator('.site-footer a[href^="/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href').split('#')[0]));
  for (const h of hrefs) expect((await request.get(h)).status(), h).toBe(200);
});

test('PAR-8 "Start a custom order" leads to the contact box, and its button opens WhatsApp', async ({ page }) => {
  for (const [path, sel] of [['/', '[data-testid="story-custom"]'], ['/about/', '[data-testid="about-custom"]'], [PDP, '.custom a']]) {
    await page.goto(path);
    await expect(page.locator(sel)).toHaveText('Start a custom order');
    await expect(page.locator(sel)).toHaveAttribute('href', '/contact/#custom');
  }
  await page.goto('/contact/#custom');
  await expect(page.locator('#custom')).toBeInViewport();
  await expect(page.getByTestId('contact-custom')).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=/);
});

test('PAR-10 no emoji or tick marks in the page text', async ({ page }) => {
  for (const path of ['/', '/shop/', PDP, '/cart/', '/about/', '/contact/', '/shipping-returns/']) {
    await page.goto(path);
    const t = await page.evaluate(() => document.body.textContent);
    expect(t.match(/[\p{Extended_Pictographic}\u2713\u2714]/gu)?.filter((c) => !'©®™'.includes(c)) ?? [], path).toEqual([]);
  }
});
