// Last days and midnights of quotes and orders, seen from the customer's page and the owner's lists.
import { test, expect, id, menu, mails, DAY, HOUR, india } from './kit.mjs';
import { open } from './open-bag.mjs';
const main = async (page) => (await page.locator('main').innerText()).replace(/\n+/g, ' | ');
const at = (s, t) => { s.base = india(t); s.offset = 0; s.g.now = s.base; };
const linkIn = (w) => /http:\/\/localhost\S+/.exec(w.join('\n'))?.[0];
const see = async (page, link) => { await page.goto('about:blank'); await page.goto(link); await page.waitForTimeout(900); return (await main(page)).slice(0, 130); };
const job = (s, name = 'dailyJob') => { s.g.mail.length = 0; s.ctx[name](); return mails(s).map((m) => m.body).join('\n'); };
async function ask(page, s, more = {}) {
  await page.goto('/custom-order/');
  for (const [k, v] of Object.entries({ description: 'A blue peacock', name: 'Asha Sample', phone: '9000000001', ...more })) await id(page, `field-${k}`).fill(v);
  await id(page, 'send').click(); await expect(id(page, 'request-sent')).toBeVisible({ timeout: 20_000 }); return s.rows('Requests').at(-1);
}
test('a request and its quote over New Year', async ({ page, s }) => {
  at(s, '2026-12-31T23:59:58'); s.plan = (m, n) => (n === 1 ? 'lost' : undefined);
  await page.goto('/custom-order/'); for (const [k, v] of Object.entries({ description: 'A blue peacock', name: 'Asha Sample', phone: '9000000001' })) await id(page, `field-${k}`).fill(v);
  await id(page, 'send').click(); at(s, '2027-01-01T00:00:04'); await expect(id(page, 'request-sent')).toBeVisible({ timeout: 20_000 });
  const [r, two] = s.rows('Requests'); expect(two).toBeUndefined(); console.log('request', r.id, r.createdAt.toISOString());
  at(s, '2027-01-01T00:05:00'); const w = menu(s, 'quoteRequest', 'Requests', r.id, '1200', '0', 'YES'); const link = linkIn(w); const o = s.rows('Orders')[0];
  console.log('quote', o.ref, o.quoteValidUntil, w.at(-1));
  for (const t of ['2027-01-11T23:59:30', '2027-01-12T00:00:30']) { at(s, t); console.log(t, s.rows('Orders')[0].status, await see(page, link)); }
  at(s, '2027-01-12T00:05:00'); console.log('make the link at 00:05', menu(s, 'makePaymentLink', 'Orders', o.ref).at(-1));
  at(s, '2027-01-12T09:15:00'); const m = job(s); console.log(s.rows('Orders')[0].status, s.rows('Requests')[0].status, m);
});
test('an order of 23:59 whose answer is lost, and 72 hours', async ({ page, s, web }) => {
  at(s, '2026-12-31T23:59:58'); s.plan = (m, n) => (n === 1 ? 'lost' : undefined);
  await open(page, [{ slug: web.feed().products[0].slug, qty: 1 }]);
  await id(page, 'place-order').click(); at(s, '2027-01-01T00:00:20');
  await expect(id(page, 'ive-paid')).toBeVisible({ timeout: 20_000 }); const o = s.rows('Orders'); expect(o).toHaveLength(1); console.log(o[0].ref, o[0].createdAt.toISOString(), o[0].total);
  at(s, '2027-01-01T09:15:00'); console.log('1 Jan', job(s)); at(s, '2027-01-02T09:15:00'); console.log('2 Jan', job(s)); at(s, '2027-01-03T09:15:00'); job(s); console.log('3 Jan', s.rows('Orders')[0].status);
  at(s, '2027-01-04T09:15:00'); console.log('4 Jan', job(s), s.rows('Orders')[0].status);
  s.sent.length = 0; await page.waitForTimeout(800); await id(page, 'ive-paid').click(); await page.waitForTimeout(1500); console.log('paid after it closed', (await main(page)).slice(0, 500), s.rows('Orders')[0].status, s.rows('Orders')[0].claimedAt);
  at(s, '2027-01-05T09:15:00'); console.log('5 Jan', job(s));
});
for (const [zone, off] of [['America/Los_Angeles', 0], ['Pacific/Kiritimati', 0], ['Asia/Kolkata', -2 * DAY], ['Asia/Kolkata', 2 * DAY]]) test.describe(`${zone} ${off / DAY}`, () => {
  test.use({ timezoneId: zone });
  test('needed by, the first day that can be chosen', async ({ page, s }) => {
    at(s, '2027-01-01T00:10:00'); await page.clock.install({ time: s.base + off }); await page.goto('/custom-order/');
    const f = id(page, 'field-neededBy'); const res = [];
    for (const d of ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']) { await f.fill(d); await f.blur(); await page.waitForTimeout(80); res.push(`${d} ${(await f.getAttribute('aria-invalid')) === 'true' ? 'no' : 'ok'}`); }
    console.log(zone, off / DAY, 'min', await f.getAttribute('min'), res.join(', '));
  });
});
