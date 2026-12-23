// Probe: do the class names checkout.ts now sets exist in the built CSS? (computed colours of the toned bits)
import { test } from '@playwright/test';

test('tones from script-set classes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('s')) {
      sessionStorage.setItem('s', '1');
      localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: 'crescent-evil-eye-rakhi-navy', name: 'Crescent Evil Eye Rakhi', price: 162, qty: 1 }]));
    }
  });
  await page.goto('/cart/');
  const col = (sel) => page.locator(sel).first().evaluate((e) => { const c = getComputedStyle(e); return { color: c.color, bg: c.backgroundColor, deco: c.textDecorationLine }; });
  console.log('TONE ' + JSON.stringify({
    freeWord: await col('#shipping span.font-semibold'),
    was: await col('#shipping span.line-through'),
    total: await col('#total'),
  }));
  await page.fill('input[name="pincode"]', '411038');
  await page.waitForTimeout(600);
  console.log('TONE pinhint-ok ' + JSON.stringify({ text: await page.locator('#pin-hint').innerText(), cls: await page.locator('#pin-hint').getAttribute('class'), ...(await col('#pin-hint')) }));
  console.log('TONE city-locked ' + JSON.stringify({ cls: await page.locator('#city').getAttribute('class'), ...(await col('#city')) }));
  await page.fill('input[name="pincode"]', '999999');
  await page.waitForTimeout(600);
  console.log('TONE pinhint-bad ' + JSON.stringify({ text: await page.locator('#pin-hint').innerText(), cls: await page.locator('#pin-hint').getAttribute('class'), ...(await col('#pin-hint')) }));
});
