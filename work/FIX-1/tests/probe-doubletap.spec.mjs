// Probe (not a permanent test): what does the second finger tap land on after "Place order"?
// Copy to e2e/ to run: the Playwright testDir is e2e.
import { test } from '@playwright/test';
import { FAKE } from '../../../playwright.config.mjs';

for (const gap of [60, 150, 300, 500]) {
  test(`double tap gap ${gap} ms`, async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'android-small');
    await request.post(`${FAKE}/__reset`);
    await page.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
    await page.goto('/products/flower-rakhi-red-mustard/', { waitUntil: 'networkidle' });
    await page.locator('#add-btn').click();
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    await page.fill('input[name="name"]', 'UAT Tester');
    await page.fill('input[name="phone"]', '9000000001');
    await page.fill('[name="address"]', '12 Test Lane, Kothrud');
    await page.fill('input[name="pincode"]', '411038');
    await page.waitForFunction(() => document.querySelector('input[name="city"]').value === 'Pune');
    await page.locator('#submit-btn').scrollIntoViewIfNeeded();
    const box = await page.locator('#submit-btn').boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(gap);
    const under = await page.evaluate(([px, py]) => {
      const e = document.elementFromPoint(px, py);
      return e ? (e.id || e.tagName) + ' | ' + (e.textContent || '').trim().slice(0, 40) : 'none';
    }, [x, y]);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(1500);
    const s = await (await request.get(`${FAKE}/api/state`)).json();
    console.log(`GAP ${gap}: second tap landed on [${under}] | placed visible=${await page.locator('#placed').isVisible()} | url=${page.url()} | rows=${s.orders.length} status=${s.orders[0]?.Status}`);
  });
}
