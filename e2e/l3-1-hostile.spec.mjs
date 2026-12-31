// breaker, L3-1 B, question 4: hostile and unusual text wherever it is shown again.
import { test, expect } from '@playwright/test';
import { NO, answer, closeNetwork, fill, openBag, saved, storage } from './bag-shop.mjs';

const id = (page, name) => page.getByTestId(name);
const TAG = '<img src=x onerror="window.__hit=1"><script>window.__hit=1</script>';
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
test.beforeEach(async ({ page }) => {
  await closeNetwork(page);
  page.on('dialog', (d) => { throw new Error(`dialog ${d.message()}`); });
});

const NAMES = {
  marathi: 'सुहास क्षीरसागर', tamil: 'அன்பு', cluster: 'श्री ऋषिकेश', apostrophe: "D'Souza-Rao Jr.", spaces: '   Asha   Rao ', long: 'क'.repeat(50),
};
for (const [what, name] of Object.entries(NAMES))
  test(`the name "${what}" is taken, sent and shown whole after a failure`, async ({ page }) => {
    const sent = await answer(page, NO({ code: 'SERVER', message: 'x', retryable: false }));
    await openBag(page, [{ slug: 'full-500', qty: 1 }]);
    await fill(page, { name, phone: '+91 90000-00001', address: 'घर क्र. १२, नमुना गल्ली, 🏠 पुणे', pincode: '411 038', note: 'राखी 🎁\nदुसरी ओळ', giftMessage: 'शुभेच्छा 👩‍👩‍👧 ❤️' });
    await expect(id(page, 'field-city')).toHaveValue('Sample City');
    await id(page, 'place-order').click();
    await expect(id(page, 'place-failed')).toBeVisible();
    const p = sent[0].payload;
    expect(p.customer.name).toBe(name.trim());
    expect(p.customer.phone).toBe('9000000001');
    expect(p.customer.pincode).toBe('411038');
    expect(p.giftMessage).toBe('शुभेच्छा 👩‍👩‍👧 ❤️');
    expect(p.note).toBe('राखी 🎁\nदुसरी ओळ');
    await expect(id(page, 'sent-order')).toContainText(name.trim().split(' ')[0]);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });

test('tags, bidirectional signs and 500 signs without a space in every field: text only, nothing runs, nothing sticks out', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const sent = await answer(page, NO({ code: 'SERVER', message: TAG, retryable: false }));
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  await fill(page, { name: 'W'.repeat(50), phone: '9000000001', address: `${TAG}${'x'.repeat(200)}`, pincode: '411038', note: 'M'.repeat(500), giftMessage: `\u202E${TAG}\u2066${'g'.repeat(300)}` });
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'field-city').fill(`${TAG}`.slice(0, 60));
  await id(page, 'field-state').fill('S'.repeat(60));
  await expect.poll(() => sideways(page)).toBeLessThanOrEqual(0);
  await id(page, 'place-order').click();
  await expect(id(page, 'place-failed')).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  expect(sent[0].payload.giftMessage).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/);
  expect(await page.evaluate(() => window.__hit)).toBeUndefined();
  await expect(page.locator('#checkout img[src="x"], #checkout script')).toHaveCount(0);
});

test('names, labels, options and offer labels from the shop data', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await answer(page, saved());
  const long = 'N'.repeat(500);
  await openBag(page, [{ slug: 'own', qty: 1, personalisation: { initials: '<b>', colour: TAG } }, { slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 1 }], (s) => {
    s.products.find((p) => p.slug === 'own').name = `${TAG} "quoted" & \u202Ebackwards`;
    const own = s.products.find((p) => p.slug === 'own');
    own.personalisation[0].label = TAG;
    own.personalisation[1].options.push(TAG);
    s.products.find((p) => p.slug === 'full-500').name = long;
    s.settings.offers.auto[0].label = `${TAG}${'O'.repeat(200)}`;
    return s;
  });
  await expect(id(page, 'bag-line')).toHaveCount(3);
  console.log('own line:', (await id(page, 'bag-line').first().innerText()).slice(0, 300));
  console.log('sideways in the bag:', await sideways(page));
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => window.__hit)).toBeUndefined();
  await expect(page.locator('#checkout script')).toHaveCount(0);
});

test('a hostile pincode service: tags and huge names never run and never fill the form', async ({ page }) => {
  await page.unrouteAll();
  const replies = [[{ Status: 'Success', PostOffice: [{ District: 'x'.repeat(5000), State: 'y' }] }], [{ Status: 'Success', PostOffice: [{ District: { a: 1 }, State: [] }] }], 'junk', null, { a: 1 }];
  let n = 0;
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ json: replies[n++ % replies.length] }));
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  for (const pin of ['411001', '411002', '411003', '411004', '411005']) {
    await id(page, 'field-pincode').fill(pin);
    await expect(page.locator('#co-pincode-hint')).toContainText("couldn't look this up");
    await expect(id(page, 'field-city')).toHaveValue('');
    await id(page, 'field-pincode').fill('');
    await page.waitForTimeout(30);
  }
});

test('a pincode corrected while the lookup is down or slow: the city of the old pincode does not go with the new one', async ({ page }) => {
  const sent = await answer(page, saved());
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.route(/postalpincode/, (r) => r.abort());
  await id(page, 'field-pincode').fill('700001');
  await page.waitForTimeout(900);
  console.log('hint:', await page.locator('#co-pincode-hint').innerText(), '| city:', await id(page, 'field-city').inputValue());
  await id(page, 'place-order').click();
  await page.waitForTimeout(600);
  console.log('sent:', JSON.stringify(sent.map((b) => [b.payload.customer.pincode, b.payload.customer.city, b.payload.customer.state])));
  for (const b of sent) expect(b.payload.customer.city).not.toBe('Sample City');
});

test('a message of the server at line 1 does not move to another piece when line 1 is removed', async ({ page }) => {
  await answer(page, NO({ code: 'INVALID_FIELD', message: TAG, retryable: false, field: 'items[0].qty' }));
  await openBag(page, [{ slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 1 }]);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'place-order').click();
  await expect(id(page, 'bag-line').first()).toContainText('Please check this piece');
  await id(page, 'line-remove').first().click();
  await expect(id(page, 'bag-line')).toHaveCount(1);
  console.log('left line:', (await id(page, 'bag-line').innerText()).replace(/\s+/g, ' '), '| notice:', (await page.getByRole('alert').allInnerTexts()).join('|').replace(/\s+/g, ' '));
  await expect(id(page, 'bag-line')).not.toContainText('Please check this piece');
});

test('the page is loaded again and she corrects the pincode, the lookup works: the city follows', async ({ page }) => {
  await page.unrouteAll();
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [r.request().url().endsWith('411038') ? { District: 'Old City', State: 'Old State' } : { District: 'New City', State: 'New State' }] }] }));
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  await id(page, 'field-pincode').fill('411038');
  await expect(id(page, 'field-city')).toHaveValue('Old City');
  await id(page, 'field-pincode').fill('700001');
  await expect(id(page, 'field-city')).toHaveValue('New City'); // without a load it follows
  await id(page, 'field-pincode').fill('411038');
  await expect(id(page, 'field-city')).toHaveValue('Old City');
  await page.reload();
  await id(page, 'field-pincode').fill('700001');
  await page.waitForTimeout(1200);
  console.log('after a load:', await id(page, 'field-pincode').inputValue(), await id(page, 'field-city').inputValue(), '| hint:', await page.locator('#co-pincode-hint').innerText());
  await expect(id(page, 'field-city')).toHaveValue('New City');
});

test('after a failure and "Back to your cart and details" she corrects the pincode: the city follows', async ({ page }) => {
  await page.unrouteAll();
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [r.request().url().endsWith('411038') ? { District: 'Old City', State: 'Old State' } : { District: 'New City', State: 'New State' }] }] }));
  const sent = await answer(page, NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }), saved());
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Old City');
  await id(page, 'place-order').click();
  await id(page, 'back-to-details').click();
  await id(page, 'field-pincode').fill('700001');
  await page.waitForTimeout(1200);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  const { pincode, city, state } = sent[1].payload.customer;
  console.log('ordered to:', pincode, city, state);
  expect(city).toBe('New City');
});
