import { test } from '@playwright/test';
test.use({ baseURL: 'http://127.0.0.1:4352' });

test('font requests and bytes per page (prod build)', async ({ page, browserName }) => {
  const reqs = [];
  page.on('response', async (r) => { if (r.request().resourceType() === 'font') { let n = 0; try { n = (await r.body()).length; } catch {} reqs.push(`${r.url().split('/').pop()}:${n}`); } });
  await page.goto('/', { waitUntil: 'networkidle' });
  console.log('FONTREQ', browserName, reqs.length, reqs.join(' '));
});

test('cart error contrast (own computation)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/products/moti-bracelet-rakhi-terracotta/');
  await page.locator('#add-btn').click();
  await page.waitForTimeout(300);
  await page.goto('/cart/');
  await page.locator('#submit-btn').click();
  const r = await page.evaluate(() => {
    const chain = (el) => { const out = []; let e = el; while (e) { out.push(getComputedStyle(e).backgroundColor); e = e.parentElement; } return out.filter((c) => c !== 'rgba(0, 0, 0, 0)'); };
    const e = document.querySelector('#err-name'); const rm = document.querySelector('.remove');
    return { err: e && [getComputedStyle(e).color, getComputedStyle(e).fontSize, chain(e)[0], e.innerText], rm: rm && [getComputedStyle(rm).color, getComputedStyle(rm).fontSize, chain(rm)[0]], focus: document.activeElement.name || document.activeElement.id, invalid: document.querySelector('[name=name]').getAttribute('aria-invalid'), desc: document.querySelector('[name=name]').getAttribute('aria-describedby') };
  });
  console.log('ERRCON', JSON.stringify(r));
});
