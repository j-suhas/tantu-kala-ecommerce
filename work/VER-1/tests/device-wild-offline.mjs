// VER-1 device tester: wildcard round 2 (offline after submit). Run: TK_UAT_SLOT=2 npx playwright test e2e/ver1-device-wild.spec.mjs --project=desktop
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

test('W2 offline after submit: tap "I have paid" with no network', async ({ browser, baseURL, request }) => {
  await request.post(`${FAKE}/__reset`);
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, baseURL });
  const page = await ctx.newPage();
  await page.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
  page.on('close', () => console.log('W2 page closed'));
  await page.goto('/products/evil-eye-flower-rakhi-blue/');
  await page.locator('#add-btn').click();
  await page.goto('/cart/');
  await page.fill('input[name="name"]', 'सुषमा जयभाये');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const btns = await page.locator('#pay-section button, #pay-section a').evaluateAll((els) => els.map((e) => `${e.tagName} ${e.id} "${e.innerText.trim().slice(0, 30)}" ${e.getAttribute('href') || ''}`));
  console.log('W2 pay controls', JSON.stringify(btns));
  await ctx.setOffline(true);
  const paid = page.locator('#ive-paid');
  console.log('W2 paid btn count', await paid.count());
  await paid.click({ timeout: 5000 }).catch((e) => console.log('W2 click err', String(e).slice(0, 120)));
  await new Promise((r) => setTimeout(r, 2000));
  console.log('W2 pages open', ctx.pages().length);
  for (const pg of ctx.pages()) console.log('W2 text', JSON.stringify((await pg.innerText('body').catch(() => 'n/a')).replace(/\s+/g, ' ').slice(-400)));
  await ctx.setOffline(false);
  const st = await (await request.get(`${FAKE}/api/state`)).json();
  console.log('W2 status in sheet', st.orders[0] && st.orders[0]['Status']);
  await ctx.close();
});
