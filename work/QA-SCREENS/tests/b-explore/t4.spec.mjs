// A publish at each moment: the old files answer 404, or 200 with a page of HTML.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, SHOTS, claimed, order, record, reopen, useFixture, putBag } from './kit.mjs';
test.beforeEach(({ page }) => closeNetwork(page));
const text = async (page) => (await page.locator('body').innerText()).replace(/\n+/g, ' / ');
const gone = (page, mode, files = /\/_astro\/.*\.(js|css)$/) => page.route(files, (r) => mode === 404
  ? r.fulfill({ status: 404, contentType: 'text/html', body: '<!doctype html><h1>Not found</h1>' })
  : r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>Tantu Kala</title><h1>Home</h1>' }));
for (const mode of [404, 200]) {
  test(`${mode}: gone before the page's own files`, async ({ page }) => {
    await useFixture(page); await putBag(page, [{ slug: 'full-500', qty: 1 }]);
    await gone(page, mode, /\/_astro\/.*\.js$/);
    await page.goto('/cart/');
    await page.waitForTimeout(16_000);
    console.log(mode, 'ALL JS GONE:', (await text(page)).slice(0, 500));
  });
  test(`${mode}: gone after the first file`, async ({ page }) => {
    await useFixture(page); await putBag(page, [{ slug: 'full-500', qty: 1 }]);
    await gone(page, mode, /\/_astro\/(mount|Placed|browser|checkout-store).*\.js$/);
    await page.goto('/cart/'); await page.waitForTimeout(1500);
    console.log(mode, 'MOUNT GONE:', (await text(page)).slice(0, 500));
  });
  test(`${mode}: gone with the form open, order, claim, qr, reload`, async ({ page }) => {
    const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    const sent = await server(page, { claim: [claimed()] });
    await openBag(page, [{ slug: 'full-500', qty: 1 }]);
    await page.waitForTimeout(800);
    await gone(page, mode);
    await fill(page); await settled(page);
    await id(page, 'place-order').click(); await page.waitForTimeout(2500);
    console.log(mode, 'ORDERED', sent.create.length, (await text(page)).slice(0, 400));
    if (await id(page, 'show-qr').count()) { await id(page, 'show-qr').click(); await page.waitForTimeout(900); console.log(mode, 'QR', await page.locator('.co-more').innerText()); }
    else console.log(mode, 'QR there', await id(page, 'qr').count());
    await settled(page);
    await id(page, 'ive-paid').click(); await page.waitForTimeout(1200);
    console.log(mode, 'CLAIMED', sent.claim.length, (await text(page)).slice(0, 300), errs);
  });
  test(`${mode}: only the pay screen gone, press`, async ({ page }) => {
    const sent = await server(page, {});
    await gone(page, mode, /\/_astro\/Placed.*\.js$/);
    await openBag(page, [{ slug: 'full-500', qty: 1 }]);
    await fill(page); await settled(page);
    await id(page, 'place-order').click(); await page.waitForTimeout(1500);
    console.log(mode, 'PLACED GONE', sent.create.length, (await page.locator('#co-problem').innerText()).replace(/\n+/g, ' / '), '| whatsapp', await id(page, 'whatsapp-bag').getAttribute('href'));
  });
  test(`${mode}: only the QR maker gone, press`, async ({ page }) => {
    const sent = await server(page, {});
    await gone(page, mode, /\/_astro\/browser.*\.js$/);
    await openBag(page, [{ slug: 'full-500', qty: 1 }]);
    await fill(page); await settled(page);
    await id(page, 'place-order').click(); await page.waitForTimeout(1500);
    console.log(mode, 'QR MAKER GONE', sent.create.length, (await text(page)).slice(0, 700));
  });
  test(`${mode}: unpaid order, all gone but first`, async ({ page }) => {
    await gone(page, mode, /\/_astro\/Placed.*\.js$/);
    await reopen(page, record({ hours: 20 })); await page.waitForTimeout(1500);
    console.log(mode, 'UNPAID', (await text(page)).slice(0, 500));
  });
  test(`${mode}: product page after a publish`, async ({ page }) => {
    await page.goto('/shop/'); const href = await page.getByTestId('product-card').first().locator('a').first().getAttribute('href');
    await page.goto(href); await page.waitForTimeout(500); await gone(page, mode);
    await page.locator('#add-btn').click(); await page.waitForTimeout(500);
    console.log(mode, 'ADD', await page.locator('#cart-count').innerText(), (await page.locator('#add-btn').innerText()));
  });
}
