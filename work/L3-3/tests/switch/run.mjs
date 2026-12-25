// tk-test-breaker, L3-3 part B: points 5 and 6 of the brief. The built site and the real .gs files; only the Sheet is made up.
//   node work/L3-3/tests/switch/shop.mjs uat/sw-all all http://localhost:8947/exec      (and uat/sw-zero zero ...)
//   node work/L3-3/tests/switch/run.mjs
import { chromium, devices } from '@playwright/test';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { createStaticServer } from '../../../../scripts/uat/static-server.mjs';
import { readyScript, SETUP } from '../../../../tests/gs/harness.mjs';
import { readQr } from '../../../../e2e/qr-read.mjs';

const SITE = 'http://localhost:4481';
let s;
const fresh = (dir) => {
  s = readyScript({ props: { ...SETUP, OWNER_EMAIL: 'owner (fake)', NOTIFY_EMAIL: 'owner (fake)' }, now: Date.now() });
  s.g.site = { code: 200, text: readFileSync(`${dir}/pricing.json`, 'utf8') };
};
const post = (body) => { s.g.now = Date.now(); return s.post(body); };
const script = createServer(async (q, r) => {
  let body = ''; for await (const c of q) body += c;
  r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  try { r.end(JSON.stringify(post(body))); } catch (e) { console.log('  SCRIPT', String(e).slice(0, 300)); r.end('{}'); }
});
await new Promise((r) => script.listen(8947, '127.0.0.1', r));
const browser = await chromium.launch();
const rupees = (t) => Number(String(t).replace(/[^\d]/g, ''));
async function open(dir) {
  const site = createStaticServer(dir); await new Promise((r) => site.listen(4481, '127.0.0.1', r)); fresh(dir);
  const c = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  await c.route(/^https?:\/\/(?!localhost)/, (r) => (r.request().url().includes('postalpincode') ? r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Sample City', State: 'Sample State' }] }] }) : r.abort()));
  const page = await c.newPage();
  page.on('pageerror', (e) => console.log('  PAGE ERROR', String(e)));
  return { page, id: (n) => page.getByTestId(n), end: async () => { await c.close(); site.closeAllConnections(); await new Promise((r) => site.close(r)); } };
}

console.log('== the whole path');
{
  const { page, id, end } = await open('uat/sw-all');
  await page.goto(`${SITE}/`);
  console.log('  offer bar:', (await page.locator('body').innerText()).match(/.*No code needed.*/)?.[0] ?? 'none');
  const sale = JSON.parse(readFileSync('uat/sw-all/pricing.json', 'utf8')).products.find((p) => p.discountPercent === 10 && p.status === 'available');
  await page.locator(`a[href="/products/${sale.slug}/"]`).first().click().catch(() => page.goto(`${SITE}/products/${sale.slug}/`));
  await page.waitForURL(`**/products/${sale.slug}/`);
  await page.locator('#qty-inc').click(); await page.locator('#add-btn').click();
  await page.goto(`${SITE}/products/full-price/`); await page.locator('#add-btn').click();
  await page.locator('#cart-link').click();
  for (const [k, v] of Object.entries({ name: 'Sample Customer', phone: '9000000001', address: '12 Sample Lane, Sample Area', pincode: '411038' })) await id(`field-${k}`).fill(v);
  await page.waitForFunction(() => document.querySelector('[data-testid=field-city]').value === 'Sample City');
  await id('gift-wrap').check();
  await id('code').fill('sample30'); await id('code-apply').click(); await page.waitForTimeout(900);
  const unit = Math.ceil((sale.price * 90) / 100);
  const want = unit * 2 + 500 - 150 + 30; // delivery is free from 599
  const cart = rupees(await id('sum-total').innerText()); const button = rupees(await id('place-order').innerText());
  await id('place-order').click(); await id('order-screen').waitFor({ timeout: 15000 }); await page.waitForTimeout(900);
  const link = new URL(await id('pay-app').getAttribute('href'));
  if (!(await id('qr').isVisible())) await id('show-qr').click(); await id('qr').waitFor();
  const code = new URL(readQr(await id('qr').screenshot({ animations: 'disabled' })));
  const [row] = s.rows('Orders'); const mail = s.g.mail.map((m) => `${m.subject}\n${m.body}`).join('\n');
  console.log('  by hand', want, { cart, button, screen: rupees(await id('pay-total').innerText()), upi: link.searchParams.get('am'), qr: code.searchParams.get('am'), sheet: [row.itemsSubtotal, row.discount, row.delivery, row.wrapFee, row.total], email: JSON.stringify(s.g.mail).match(/[^\\"]*704[^\\"]*/g) });
  console.log('  same payee, note and number:', link.searchParams.get('pa') === code.searchParams.get('pa'), link.searchParams.get('tn') === code.searchParams.get('tn'), (await id('order-ref').innerText()) === row.ref, String(link.searchParams.get('tn')).includes(row.ref), 'mails', s.g.mail.length);
  await id('ive-paid').click(); await page.waitForTimeout(1200); console.log('  after "I\'ve paid":', s.rows('Orders')[0].status, '|', await page.locator('h1').innerText());
  s.g.now = Date.now(); s.g.active = { tab: 'Orders', row: 2 }; s.g.answers = ['600112345678']; s.g.dialogs.length = 0; s.ctx.markPaid();
  console.log('  Mark paid:', s.g.dialogs.map((d) => (d.text.match(/₹[\d,]+/g) ?? []).join(' ')).filter(Boolean), '->', s.rows('Orders')[0].status, s.rows('Orders')[0].total, s.rows('Orders').length, 'row');
  await page.reload(); await page.waitForTimeout(800); console.log('  after a reload: upi links', await page.locator('a[href^="upi:"]').count(), '|', await page.locator('h1').innerText());
  await end();
}
console.log('== stock 0');
for (const dir of ['uat/sw-all', 'uat/sw-zero']) {
  const { page, id, end } = await open(dir);
  const feed = JSON.parse(readFileSync(`${dir}/pricing.json`, 'utf8'));
  await page.goto(`${SITE}/`);
  console.log(` ${dir}: offer bar`, (await page.locator('body').innerText()).match(/.*No code needed.*/)?.[0] ?? 'none', '| festival line', /Fixture festival line/.test(await page.content()), '| /occasions/diwali/', existsSync(`${dir}/occasions/diwali/index.html`));
  for (const slug of ['zero-available', 'zero-to-order']) {
    await page.goto(`${SITE}/products/${slug}/`);
    const own = { button: await page.locator('#add-btn').count(), soldOut: /Sold out/i.test(await page.locator('[data-testid="product-page"]').innerText()), ld: /schema\.org\/(InStock|OutOfStock)/.exec(await page.content())?.[1] };
    await page.goto(`${SITE}/shop/`); const card = (await page.getByTestId('product-card').filter({ has: page.locator(`a[href="/products/${slug}/"]`) }).first().innerText()).replace(/\n+/g, ' / ');
    await page.goto(`${SITE}/robots.txt`); await page.evaluate((x) => { localStorage.clear(); localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: x, qty: 1 }])); }, slug); await page.goto(`${SITE}/cart/`); await id('bag-line').waitFor();
    const cart = /sold out/i.test(await id('bag-line').innerText());
    const p = feed.products.find((x) => x.slug === slug);
    const total = p.price >= 500 ? Math.ceil(p.price * 0.8) + (p.price * 0.8 >= 599 ? 0 : 89) : p.price + 89; // as the page would have asked while there was stock
    const reply = post({ v: 1, action: 'order.create', key: `AAAAAAAAAAAAAAAAAAAA${slug === 'zero-available' ? 'AA' : 'BB'}`, buildId: feed.buildId, hp: '', payload: { items: [{ slug, qty: 1 }], customer: { name: 'Sample Customer', phone: '9000000001', address: '12 Sample Lane, Sample Area', pincode: '411038', city: 'Sample City', state: 'Sample State' }, giftWrap: false, clientTotals: { itemsSubtotal: p.price, discount: p.price - Math.ceil(p.price * 0.8), delivery: p.price * 0.8 >= 599 ? 0 : 89, wrapFee: 0, total } } });
    console.log('  ', slug, own, '| card:', card, '| cart says sold out:', cart, '| price list:', p.status, '| script:', reply.ok ? `SAVED ${reply.data.total}` : JSON.stringify(reply.error));
  }
  await end();
}
await browser.close(); script.close(); process.exit(0);
