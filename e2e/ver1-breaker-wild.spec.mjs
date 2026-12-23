// VER-1 breaker wildcards.
// W1 (edge charter, iPhone WebKit 390x844, gift sender, network goes away after submit):
//   TK_UAT_SLOT=4 npx playwright test e2e/ver1-breaker-wild.spec.mjs --project=iphone -g W1
// W2 (visual charter, desktop 1366x768, Marathi long one-line address, backend delayed 5 s):
//   TK_UAT_SLOT=4 npx playwright test e2e/ver1-breaker-wild.spec.mjs --project=desktop -g W2
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = '/products/flower-rakhi-red-mustard/';
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();

test.beforeEach(async ({ request, context }) => {
  await request.post(`${FAKE}/__reset`);
  await context.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function toCart(page) {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
}
async function fill(page, v) {
  await page.fill('input[name="name"]', v.name);
  await page.fill('input[name="phone"]', v.phone ?? '9000000001');
  await page.fill('[name="address"]', v.address ?? '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', v.pincode ?? '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue(/.+/, { timeout: 8000 }).catch(() => {});
  if (v.city) await page.fill('input[name="city"]', v.city);
  if (v.note) await page.fill('[name="note"]', v.note);
}

test.describe('W1 edge, gift sender, iPhone, offline after submit', () => {
  test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'iphone', 'iPhone WebKit only'));

  test('W1a: every input the form accepts is recorded by the script (a client yes and a server no loses the order)', async ({ page, request }) => {
    test.setTimeout(240_000);
    const cases = [
      { n: 'name 2 chars', v: { name: 'UA' } },
      { n: 'name 50 chars', v: { name: 'UAT ' + 'a'.repeat(46) } },
      { n: 'name 51 chars (refused)', v: { name: 'UAT ' + 'a'.repeat(47) }, refused: true },
      { n: 'name with matras', v: { name: 'सुहास जयभाये' } },
      { n: 'name apostrophe hyphen', v: { name: "UAT D'Souza-Rai" } },
      { n: 'phone +91 spaces', v: { name: 'UAT Pone', phone: '+91 90000 00001' } },
      { n: 'phone 0 prefix', v: { name: 'UAT Ptwo', phone: '09000000001' } },
      { n: 'phone dashes', v: { name: 'UAT Pthree', phone: '90000-00001' } },
      { n: 'phone 5xxxxxxxxx (refused)', v: { name: 'UAT Pfour', phone: '5000000001' }, refused: true },
      { n: 'pincode 000000 (refused)', v: { name: 'UAT Pinzero', pincode: '000000' }, refused: true },
      { n: 'address exactly 10', v: { name: 'UAT Aten', address: '1234567890' } },
      { n: 'address 9 (refused)', v: { name: 'UAT Anine', address: '123456789' }, refused: true },
      { n: 'address with newline', v: { name: 'UAT Anewline', address: 'Flat 4, Rose Apts\nNear the temple, Kothrud' } },
      { n: 'note emoji + Marathi + gift text', v: { name: 'UAT Gift', note: 'Bhaucha rakhi 🎁 सप्रेम भेट, deliver before 28 Aug' } },
      { n: 'city typed by hand (other state than pincode)', v: { name: 'UAT City', city: 'Delhi' } },
    ];
    let accepted = 0;
    for (const c of cases) {
      await request.post(`${FAKE}/__reset`);
      await toCart(page);
      await fill(page, c.v);
      await page.locator('#submit-btn').click();
      await page.waitForTimeout(700);
      const onPay = await page.locator('#pay-section').isVisible();
      const rows = (await state(request)).orders.length;
      console.log('W1a', c.n.padEnd(48), 'pay screen:', onPay, '| rows:', rows);
      if (c.refused) expect(onPay, `${c.n} should be refused`).toBe(false);
      else {
        accepted++;
        expect(onPay, `${c.n} should reach the pay screen`).toBe(true);
        expect(rows, `${c.n}: customer saw the pay screen but the sheet has ${rows} rows`).toBe(1);
      }
    }
    expect(accepted).toBeGreaterThan(8);
  });

  test('W1b: network gone right after Place order: pay screen amount is right, reload keeps it, nothing private stored', async ({ page, context, request }) => {
    await toCart(page);
    await fill(page, { name: 'UAT Gift Sender', note: 'gift for my brother in Delhi' });
    await context.route(`${FAKE}/**`, (r) => r.abort());
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible();
    const amt = await page.locator('#pay-amount').textContent();
    expect(amt).toContain('72');
    expect((await state(request)).orders).toHaveLength(0); // known and out of R1: reply never read (R3)
    await context.setOffline(true);
    await page.reload().catch(() => {});
    await context.setOffline(false);
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    // After a reload the customer sees the same pay screen, same amount.
    await expect(page.locator('#pay-section')).toBeVisible();
    expect(await page.locator('#pay-amount').textContent()).toBe(amt);
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    expect(stored).not.toMatch(/Gift Sender|Delhi|brother|9000000001/);
  });
});

test.describe('W2 visual, Marathi long address, desktop, backend delayed 5 s', () => {
  test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop', 'desktop only'));

  test('W2: no sideways scroll, nothing cut, pay screen at once while the backend sleeps', async ({ page, context, request }) => {
    await context.route(`${FAKE}/**`, async (r) => { await new Promise((ok) => setTimeout(ok, 5000)); await r.continue(); });
    await toCart(page);
    const long = 'फ्लॅट क्रमांक ४०२ गुलमोहर अपार्टमेंट्स शिवाजीनगर गावठाण जवळ कोथरूड पुणे महाराष्ट्र '.repeat(8).trim();
    await fill(page, { name: 'सुहास जयभाये', address: long, note: 'कृपया राखी २० ऑगस्टपूर्वी पाठवा' });
    const overflowForm = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: 'test-results/ver1-w2-cart-desktop.png', fullPage: true });
    const t0 = Date.now();
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible({ timeout: 3000 });
    const shownIn = Date.now() - t0;
    const overflowPay = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: 'test-results/ver1-w2-pay-desktop.png', fullPage: true });
    console.log('W2', JSON.stringify({ overflowForm, overflowPay, payScreenMs: shownIn, long: long.length }));
    expect(overflowForm).toBeLessThanOrEqual(0);
    expect(overflowPay).toBeLessThanOrEqual(0);
    await expect.poll(async () => (await state(request)).orders.length, { timeout: 15000 }).toBe(1);
    const row = (await state(request)).orders[0];
    expect(row.Address).toContain(long.slice(0, 40));
    expect(row['Match?']).toBe('YES');
  });
});
