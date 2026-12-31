import { test, expect, id, menu, mails, DAY, HOUR, rupees } from './kit.mjs';
import { picture, pick, picked } from './photos.mjs';
const show = (l, x) => console.log(`\n#### ${l}\n${typeof x === 'string' ? x : JSON.stringify(x, null, 1)}`);
const main = (page) => page.locator('main').innerText();
async function ask(page, s, more = {}) {
  await page.goto('/custom-order/');
  for (const [k, v] of Object.entries({ description: 'A blue peacock', quantity: '2', name: 'Asha Sample', phone: '9000000001', ...more })) await id(page, `field-${k}`).fill(v);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible({ timeout: 30_000 });
  return s.rows('Requests').at(-1);
}
const linkIn = (w) => /http:\/\/localhost\S+/.exec(w.join('\n'))?.[0];
const order = (s, ref) => s.rows('Orders').find((o) => o.ref === ref);

test('life', async ({ page, s }) => {
  const r = await ask(page, s);
  const w = menu(s, 'quoteRequest', 'Requests', r.id, '1200', '100', 'YES', '');
  show('quote windows', w.join('\n---\n'));
  show('order', s.rows('Orders')); show('items', s.rows('OrderItems')); show('request', s.rows('Requests')[0].status + ' ' + s.rows('Requests')[0].orderRef);
  const link = linkIn(w); const ref = s.rows('Orders')[0].ref;
  await page.goto(link); await page.waitForTimeout(1500);
  show('pay page', page.url() + '\n' + await main(page));
  await page.screenshot({ path: 'test-results/c-pay.png', fullPage: true });
  const upi = await page.locator('a[href^="upi:"]').getAttribute('href'); show('upi', upi);
  show('mails', mails(s).map((m) => m.subject + '\n' + m.body).join('\n=====\n'));
  show('mark paid', menu(s, 'markPaid', 'Orders', ref, '600112345678', 'YES', 'YES').join('\n---\n'));
  show('status', [order(s, ref), s.rows('Requests')[0].status]);
  show('shipped', menu(s, 'markShipped', 'Orders', ref, 'Blue Dart', 'BD12345', 'YES', 'YES').join('\n---\n'));
  show('status', [order(s, ref)]);
  await page.goto(link); await page.waitForTimeout(1500); show('pay page after shipped', await main(page));
  await page.goto('/order-status/'); await page.waitForTimeout(800); show('status page', await main(page));
  s.g.quiet = 1; s.g.now += DAY; s.offset = DAY; s.g.mail.length = 0; s.ctx.dailyJob(); show('morning mail', mails(s).map((m) => m.subject + '\n' + m.body).join('\n=====\n'));
  expect(s.broken).toEqual([]);
});
