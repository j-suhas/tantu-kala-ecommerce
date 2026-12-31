import { test, expect, id, menu, mails, DAY, HOUR, rupees } from './kit.mjs';
import { picture, pick, picked } from './photos.mjs';
const show = (l, x) => console.log(`\n#### ${l}\n${typeof x === 'string' ? x : JSON.stringify(x, null, 1)}`);
const main = (page) => page.locator('main').innerText();
export async function ask(page, s, more = {}) {
  await page.goto('/custom-order/');
  for (const [k, v] of Object.entries({ description: 'A blue peacock', quantity: '2', name: 'Asha Sample', phone: '9000000001', ...more })) await id(page, `field-${k}`).fill(v);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible({ timeout: 30_000 });
  return s.rows('Requests').at(-1);
}
const linkIn = (w) => /http:\/\/localhost\S+/.exec(w.join('\n'))?.[0];
const order = (s, ref) => s.rows('Orders').find((o) => o.ref === ref);
const last = (w) => w.at(-1);
const see = async (page, link) => { await page.goto('about:blank'); await page.goto(link); await page.waitForTimeout(1200); return (await main(page)).slice(0, 420).replace(/\n+/g, ' | '); };
const quote = (s, r, price = '1200', ...more) => { const w = menu(s, 'quoteRequest', 'Requests', r.id, price, '100', 'YES', ...more); return { w, link: linkIn(w), ref: s.rows('Orders').at(-1).ref }; };
const setStatus = (s, tab, key, v) => { const n = s.sheet(tab).rows.findIndex((r) => r[0] === key) + 1; s.edit(tab, n, 'status', [[v]]); };

test('ship without address', async ({ page, s }) => {
  const r = await ask(page, s); const q = quote(s, r);
  show('paid', last(menu(s, 'markPaid', 'Orders', q.ref, '600112345678')));
  show('ship', menu(s, 'markShipped', 'Orders', q.ref, '1', 'EA123456789IN', 'YES').join('\n---\n'));
  show('order', order(s, q.ref));
});
test('expired, replaced, cancelled', async ({ page, s }) => {
  const r = await ask(page, s); const a = quote(s, r);
  show('open', await see(page, a.link));
  // replaced while the page is open
  const b = quote(s, s.rows('Requests')[0], '1500', 'YES');
  show('requote windows', b.w.join('\n---\n'));
  show('orders', s.rows('Orders').map((o) => [o.ref, o.status, o.total, o.key, o.ownerNotes]));
  show('page still open after replace', (await main(page)).slice(0, 300).replace(/\n+/g, ' | '));
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); await page.waitForTimeout(1500);
  show('.. after coming back to the tab', (await main(page)).slice(0, 300).replace(/\n+/g, ' | '));
  show('old link', await see(page, a.link)); show('new link', await see(page, b.link));
  s.offset = 9 * DAY; s.g.now = Date.now() + s.offset; s.ctx.dailyJob(); show('day 9', [order(s, b.ref).status, await see(page, b.link)]);
  s.offset = 11 * DAY; s.g.now = Date.now() + s.offset; s.g.mail.length = 0; s.ctx.dailyJob();
  show('day 11', [order(s, b.ref).status, s.rows('Requests')[0].status, await see(page, b.link)]);
  show('mail day 11', mails(s).map((m) => m.body).join('\n==\n'));
  show('she paid the expired one', menu(s, 'markPaid', 'Orders', b.ref, '600112345678', 'YES').join('\n---\n'));
  show('orders', [s.rows('Orders').map((o) => [o.ref, o.status, o.total]), s.rows('Requests')[0].status]);
  show('paid old link too (money for the cancelled one)', menu(s, 'markPaid', 'Orders', a.ref, '600112345679', 'YES').join('\n---\n'));
  show('orders', [s.rows('Orders').map((o) => [o.ref, o.status, o.total]), s.rows('Requests')[0].status]);
});
test('she cancels by hand, then the customer wants it after all', async ({ page, s }) => {
  const r = await ask(page, s); const a = quote(s, r);
  setStatus(s, 'Orders', a.ref, 'Cancelled');
  show('request', s.rows('Requests')[0].status); show('link', await see(page, a.link));
  const b = quote(s, s.rows('Requests')[0], '1100'); show('requote', b.w.join('\n---\n'));
  show('orders', [s.rows('Orders').map((o) => [o.ref, o.status, o.total]), s.rows('Requests')[0].status]);
  setStatus(s, 'Requests', r.id, 'Declined'); show('declined; the link', [await see(page, b.link), order(s, b.ref).status]);
});
test('status page with the wrong number', async ({ page, s }) => {
  const r = await ask(page, s);
  await page.goto('/order-status/');
  const inputs = page.locator('main input:visible'); await inputs.nth(0).fill(r.id); await inputs.nth(1).fill('9000000001');
  await page.getByRole('button', { name: /check status/i }).click(); await page.waitForTimeout(1500); show('status', await main(page));
});
