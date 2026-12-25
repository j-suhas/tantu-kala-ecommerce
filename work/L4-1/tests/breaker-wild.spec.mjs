// tk-test-breaker, L4-1 part A, wildcard rounds: the record field by field (dark, calm), and a person who taps everything twice.
import { expect, test } from '@playwright/test';
import { EMAIL, PHONE, URL, colourAt, creates, fill, id, no, pick, picked, picture, pretend, uploads } from './help.mjs';

const root = (page) => page.locator('#request');

test.describe('data, dark mode, calm motion', () => {
  test.use({ colorScheme: 'dark', reducedMotion: 'reduce' });
  test('every field arrives as typed, cleaned once, the same in the repeat after a reload; photos in the order on the screen', async ({ page, context }) => {
    const server = await pretend(context, () => 'lost');
    await page.goto(URL);
    await fill(page, {
      description: '  <b>Line one</b> & "two"\n=SUM(1)\n\u202Eसुहास 👩‍👩‍👧 שלום  ', quantity: ' 12 ', occasion: '\u200FBirthday ', neededBy: '2030-02-28',
      budget: '₹1,000 to ₹2,000', name: ' सुहास  O’Neil ', phone: '+91 90000-00001', email: ` ${EMAIL} `,
    });
    await pick(page, await picture('1.jpg', '#ff0000'), await picture('2.jpg', '#00ff00'), await picture('3.jpg', '#0000ff'));
    await picked(page, 3);
    await id(page, 'remove-photo').nth(1).click();
    await pick(page, await picture('4.jpg', '#ffff00'));
    await picked(page, 3);
    await page.screenshot({ path: test.info().outputPath('dark.png'), fullPage: true });
    await id(page, 'send').click();
    await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
    const expected = {
      type: 'custom', description: '<b>Line one</b> & "two"\n=SUM(1)\nसुहास 👩‍👩‍👧 שלום', quantity: 12, occasion: 'Birthday', neededBy: '2030-02-28',
      budget: '₹1,000 to ₹2,000', contact: { name: 'सुहास  O’Neil', phone: PHONE, email: EMAIL }, photoCount: 3,
    };
    expect(creates(server)[0].payload).toEqual(expected);
    expect(await root(page).locator('b:text("Line one")').count()).toBe(0); // the words are text, not markup
    server.plan = () => undefined;
    await id(page, 'retry').click();
    await expect(id(page, 'request-sent')).toContainText('3 photos received.', { timeout: 20_000 });
    for (const m of creates(server)) expect({ key: m.key, payload: m.payload }).toEqual({ key: creates(server)[0].key, payload: expected });
    const shots = await Promise.all(uploads(server).map((m) => colourAt(m.payload.base64, 50, 50)));
    expect(shots.map((c) => c.map((v) => (v > 127 ? 1 : 0)).join(''))).toEqual(['100', '001', '110']);
  });
});

for (const viewport of [{ width: 1366, height: 768 }, { width: 360, height: 800 }]) test.describe(`taps everything twice, ${viewport.width} px`, () => {
  test.use({ viewport });
  const twice = async (page, target) => {
    await target.scrollIntoViewIfNeeded();
    const b = await target.boundingBox();
    for (let i = 0; i < 2; i++) {
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(140);
    }
  };
  test('each button, two real taps at the same place 140 ms apart: nothing is doubled, skipped or left', async ({ page, context }) => {
    const server = await pretend(context, () => 'lost');
    const pages = [];
    let step = 'before';
    context.on('page', (p) => pages.push(step));
    await page.goto(URL);
    await fill(page);
    await pick(page, await picture(), await picture('b.jpg', '#6b7a5e'));
    await picked(page, 2);
    await twice(page, id(page, 'send'));
    await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
    expect(creates(server)).toHaveLength(2); // one send with its own second try
    await twice(page, id(page, 'change'));
    console.log('   "Change" twice ends on:', page.url(), await root(page).locator('> *').getAttribute('data-testid'));
    await expect(id(page, 'request-form')).toBeVisible();
    await expect(id(page, 'photo')).toHaveCount(2);
    await twice(page, id(page, 'send'));
    await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
    server.plan = (m) => (m.action === 'request.uploadPhoto' ? no('SERVER') : undefined);
    await twice(page, id(page, 'retry'));
    await expect(id(page, 'request-photos')).toBeVisible({ timeout: 20_000 });
    const before = uploads(server).length;
    step = 'retry-photo';
    await twice(page, id(page, 'retry-photo').first());
    await expect(id(page, 'request-photos')).toBeVisible({ timeout: 20_000 });
    console.log('   "Retry photo 1" twice, quick answers: uploads', uploads(server).length - before);
    step = 'finish';
    await twice(page, id(page, 'finish'));
    await page.waitForTimeout(700);
    console.log('   "Finish" twice ends on:', page.url(), 'new tabs:', JSON.stringify(pages));
    expect(server.requests).toHaveLength(1);
    expect(pages).toHaveLength(0);
    await expect(id(page, 'request-sent')).toBeVisible();
  });
  test('"Remove" twice takes away one photo', async ({ page, context }) => {
    await pretend(context);
    await page.goto(URL);
    for (const c of ['#b5603a', '#6b7a5e', '#3a5fb5']) await pick(page, await picture('a.jpg', c));
    await picked(page, 3);
    await twice(page, id(page, 'remove-photo').first());
    const left = await id(page, 'photo').count();
    console.log('   "Remove" twice on photo 1 of 3 leaves', left);
    expect(left).toBe(2);
  });
});

test('junk in the tab memory never gives an empty page or a false "saved"', async ({ page, context }) => {
  await pretend(context);
  await page.goto(URL);
  const p = { type: 'custom', description: 'x', contact: { name: 'ab', phone: PHONE }, photoCount: 0 };
  const junk = ['{', '5', '"x"', '[]', '{}', 'null', '{"saved":{}}', '{"saved":{"requestId":"RQ-1","photos":1,"received":0}}',
    JSON.stringify({ saved: { requestId: 'RQ-261224-ABCD', photos: 1, received: 5 } }), JSON.stringify({ message: { key: 'x', payload: p, why: 'unknown' } }),
    JSON.stringify({ message: { key: 'A'.repeat(22), payload: { ...p, contact: null }, why: 'unknown' } }), JSON.stringify({ message: { key: 'A'.repeat(22), payload: null, why: 'unknown' } }),
    JSON.stringify({ message: { key: 'A'.repeat(22), payload: { ...p, description: { a: 1 } }, why: 'constructor' } })];
  for (const j of junk) {
    await page.evaluate((v) => sessionStorage.setItem('tk_request_v1', v), j);
    await page.reload();
    await expect(id(page, 'request-form'), j).toBeVisible();
  }
});
