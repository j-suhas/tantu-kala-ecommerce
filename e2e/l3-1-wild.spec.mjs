// breaker, L3-1 B, wildcard rounds. pick.mjs --seed L3-1-B --tester tk-test-breaker:
// 1 devices, older relative typing in Marathi, 412x915, offline after submit. 2 perf, careful buyer, 360x800, offline after submit.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { NO, answer, closeNetwork, fill, openBag, rupees, saved } from './bag-shop.mjs';

const id = (page, name) => page.getByTestId(name);
const AB = [{ slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 1 }];
const AJI = { name: 'सौ. सुमती क्षीरसागर', phone: '+91 90000 00001', address: 'घर क्रमांक १२, नमुना सोसायटी, दुसरा मजला, नमुना मंदिराजवळ, जुनी पेठ, ' + 'नमुना '.repeat(20), pincode: '४११०३८', note: 'सुमन साठी', giftMessage: 'खूप खूप शुभेच्छा 🎁' };
test.beforeEach(({ page }) => closeNetwork(page));

test('wildcard 1: Marathi digits in the pincode and phone get a message that helps, then offline after the press, then one order', async ({ page, context }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const sent = await answer(page, 'offline', 'offline', saved());
  await openBag(page, AB);
  await fill(page, { ...AJI, phone: '९०००००००१' });
  await id(page, 'place-order').click();
  const text = (await page.locator('.co-err').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  console.log('messages:', text);
  expect(text.join(' ')).toContain('0 to 9');
  expect(sent).toHaveLength(0);
  await fill(page, { phone: AJI.phone, pincode: '411038' });
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'place-order').click();
  await expect(id(page, 'retry')).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await id(page, 'retry').click();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  expect(new Set(sent.map((b) => JSON.stringify(b))).size).toBe(1);
  expect(sent[0].payload.customer.name).toBe(AJI.name);
  expect(sent[0].payload.customer.address).toBe(AJI.address.trim());
});

test('wildcard 1: 200% text, dark, landscape and less motion on the failure screen: the buttons stay in reach', async ({ page }) => {
  await answer(page, 'offline');
  await openBag(page, AB);
  await fill(page, { ...AJI, pincode: '411038' });
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'place-order').click();
  await expect(id(page, 'retry')).toBeVisible({ timeout: 20_000 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.addStyleTag({ content: 'html{font-size:200%!important}' });
  for (const [width, height] of [[412, 915], [915, 412], [320, 700]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
    for (const b of ['retry', 'whatsapp-order']) {
      const box = await id(page, b).boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  }
});

test('wildcard 2: slow phone and 3G, reads the total twice; numbers on the screen agree everywhere', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  await answer(page, 'offline', 'offline', saved());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 60_000, uploadThroughput: 40_000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => {
    window.shift = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.shift += e.value; })).observe({ type: 'layout-shift', buffered: true });
  });
  const start = Date.now();
  await openBag(page, AB);
  await expect(id(page, 'place-order')).toBeVisible({ timeout: 30_000 });
  const ready = Date.now() - start;
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  const sums = async () => Object.fromEntries(await Promise.all(['sum-pieces', 'sum-offer', 'sum-delivery', 'sum-total'].map(async (n) => [n, rupees(await id(page, n).innerText())])));
  const s = await sums();
  expect(s['sum-pieces'] - s['sum-offer'] + s['sum-delivery']).toBe(s['sum-total']);
  expect(rupees(await id(page, 'place-order').innerText())).toBe(s['sum-total']);
  console.log(`button ready after ${ready} ms (3G, 4x slower CPU), layout shift ${(await page.evaluate(() => window.shift)).toFixed(3)}`, s);
  await id(page, 'place-order').click();
  await expect(id(page, 'retry')).toBeVisible({ timeout: 30_000 });
  await expect(id(page, 'sent-order')).toContainText(`₹${s['sum-total']}`);
  await id(page, 'retry').click();
  await expect(id(page, 'order-total')).toHaveText(`₹${s['sum-total']}`, { timeout: 30_000 });
});

test('wildcard 2: a server that takes 20 s twice: the page says to wait, stays alive and ends at "do not pay"', async ({ page }) => {
  test.setTimeout(100_000);
  await answer(page, (b) => ({ ...saved()(b), wait: 20_000 }));
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  const start = Date.now();
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toContainText('keep this page open');
  await expect(id(page, 'field-name')).toBeDisabled();
  await expect(id(page, 'place-failed')).toContainText("don't pay yet", { timeout: 45_000 });
  console.log('gave up after', Date.now() - start, 'ms');
});

test('"A piece sold out. Remove it": the message goes once she removed it', async ({ page }) => {
  await answer(page, NO({ code: 'UNAVAILABLE', message: 'x', retryable: false, detail: { slugs: ['full-500'] } }));
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'place-order').click();
  await expect(page.getByRole('alert')).toContainText('sold out');
  await id(page, 'line-remove').first().click();
  await expect(id(page, 'bag-line')).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('the hidden field gets filled (a browser may do that): no order, WhatsApp, and the next press works', async ({ page }) => {
  const sent = await answer(page, ({ hp, payload }) => (hp ? { ok: true, data: {} } : saved()({ payload })));
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.evaluate(() => { document.querySelector('[name=website]').value = 'Sample Company'; });
  await id(page, 'place-order').click();
  await expect(id(page, 'place-failed')).toBeVisible();
  console.log('hidden field filled:', (await id(page, 'place-failed').innerText()).replace(/\s+/g, ' ').slice(0, 170));
  await id(page, 'back-to-details').click();
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(sent.map((b) => b.hp)).toEqual(['Sample Company', '']);
});
