// The owner works in the Sheet while customers are on the page.
import { test, expect, id, menu, mails, DAY, HOUR } from './kit.mjs';
import { mine } from './sums.mjs';
import { day } from './open-bag.mjs';
import { picture, pick, picked } from './photos.mjs';
/** Other made-up numbers, made from the documented test number as phoneOf in tests/gs/old-kit.mjs does. */
const nr = (i) => String(9000000001 + i - 1);
const main = async (page) => (await page.locator('main').innerText()).replace(/\n+/g, ' | ');
const fill = async (page, more = {}) => { for (const [k, v] of Object.entries({ description: 'Sample idea', name: 'Asha Sample', phone: '9000000001', ...more })) await id(page, `field-${k}`).fill(v); };
const linkIn = (w) => /http:\/\/localhost\S+/.exec(w.join('\n'))?.[0];
test('she sorts Requests, or quotes, while the photos come', async ({ page, s }) => {
  s.seed('Requests', { id: 'RQ-261230-AAAA', key: 'k1', type: 'custom', createdAt: new Date(), name: 'Bina Sample', phone: `+91${nr(2)}`, description: 'other', photoCount: 0, status: 'New' });
  s.plan = (m, n) => { if (m.action !== 'request.uploadPhoto') return; if (n === 1) { const { rows } = s.sheet('Requests'); rows.push(rows.splice(1, 1)[0]); } if (n === 2) { console.log(menu(s, 'quoteRequest', 'Requests', s.rows('Requests').find((r) => r.name === 'Asha Sample').id, '900', '89', 'YES').at(-1).slice(0, 120)); } if (n === 3) s.sheet('Requests').rows.splice(1, 0, s.sheet('Requests').rows.pop()); };
  await page.goto('/custom-order/'); await fill(page); await pick(page, await picture('1.jpg', '#aa3311'), await picture('2.jpg', '#11aa33'), await picture('3.jpg', '#1133aa')); await picked(page, 3); await id(page, 'send').click(); await expect(id(page, 'request-sent')).toBeVisible();
  console.log(s.rows('Requests').map((r) => [r.id, r.name, r.photosFolderUrl, r.photoCount, r.status, r.orderRef]), s.g.drive.map((f) => f.name));
});
test('bulk: numbers of the cart and of all, then quote and pay', async ({ page, s, web }) => {
  const slugs = web.feed().products.map((p) => p.slug);
  await page.addInitScript((l) => localStorage.setItem('tk_cart_v2', JSON.stringify(l)), [{ slug: slugs[0], name: 'x', price: 1, qty: 30 }, { slug: slugs[1], name: 'x', price: 1, qty: 2 }]);
  await page.goto('/cart/'); await page.waitForTimeout(600); console.log('cart', (await main(page)).slice(0, 700));
  await page.goto('/bulk-order/'); await fill(page, { quantity: '100', company: 'Sample Office', address: '12 Sample Lane, Sample Area', pincode: '411038', budget: '₹5000' }); await id(page, 'send').click(); await expect(id(page, 'request-sent')).toBeVisible();
  const r = s.rows('Requests')[0]; console.log(r.cart, '|', r.quantity, r.company, r.address, r.pincode, r.city); console.log(mails(s)[0].body);
  const w = menu(s, 'quoteRequest', 'Requests', r.id, '4500', '0', 'YES'); console.log(w.join('\n---\n')); console.log(s.rows('OrderItems'));
  await page.goto(linkIn(w)); await page.waitForTimeout(900); console.log((await main(page)).slice(0, 300));
});
test('off-site orders: windows, sums, link, status page, morning email', async ({ page, s, web }) => {
  const feed = web.feed(); const named = (i) => feed.products[i].name; const go = (...a) => menu(s, 'logOffsiteOrder', null, null, ...a);
  const O = [['at the price of the shop', [[0, 2]], ['2', `2 ${named(0)}`, 'Asha Sample', '9000000001', '12 Sample Lane, Sample Area, Pune 411038', '6', 'wrap; message आईला प्रेम; note gate', ''], { wrap: true }], ['a big one', [[1, 4]], ['1', `4 ${named(1)}`, 'Bina Sample', `+91 ${nr(2).slice(0, 5)}-${nr(2).slice(5)}`, '12 Sample Lane, Sample Area, Pune, pin 411038', ''], {}], ['six of one piece', [[2, 6]], ['1', `6 ${named(2)}`, 'Dina Sample', nr(6), '12 Sample Lane, Sample Area, Pune, pin 411038', ''], {}]];
  for (const [name, bag, answers, more] of O) {
    const w = go(...answers); const o = s.rows('Orders').at(-1); const want = mine(feed, bag.map(([i, qty]) => ({ slug: feed.products[i].slug, qty })), { ...more, day: day() });
    console.log(`\n${name}: mine ${JSON.stringify(want)} sheet ${[o?.itemsSubtotal, o?.discount, o?.delivery, o?.wrapFee, o?.total, o?.status, o?.channel, o?.phone, o?.pincode, o?.city]}\n${w.slice(-2).join('\n---\n')}`); expect.soft(o?.total, name).toBe(want.total);
  }
  const w = go('3', 'other 3 blue crochet dolls', 'Chitra Sample', nr(3), '', '450', '0', 'special colour', '', '', 'YES'); console.log('\nother:\n' + w.join('\n---\n')); const o = s.rows('Orders').at(-1);
  const link = linkIn(w) ?? linkIn(menu(s, 'makePaymentLink', 'Orders', o.ref)); console.log(link); await page.goto(link); await page.waitForTimeout(900); console.log('pay page', (await main(page)).slice(0, 420));
  await page.goto('/order-status/'); const f = page.locator('main input:visible'); await f.nth(0).fill(o.ref.toLowerCase().replace(/-/g, ' ')); await f.nth(1).fill(nr(3)); await page.getByRole('button', { name: /check status/i }).click(); await page.waitForTimeout(1200); console.log('status', (await main(page)).slice(0, 400));
  s.offset = DAY; s.g.now = Date.now() + DAY; s.g.mail.length = 0; s.ctx.dailyJob(); console.log(mails(s).map((m) => m.body).join('\n'));
});
