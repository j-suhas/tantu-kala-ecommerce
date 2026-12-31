// The pages and states that scan.mjs and probe.mjs visit, on an Android phone identity.
import { chromium, devices } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { contrast, hydrated, misfits, motion, smallTargets, structure, unnamed, unseenFocus } from '../../../e2e/nfr-scan.mjs';
import { load, PHONE } from '../../../tests/contracts/load.mjs';

const SITE = 'http://localhost:4551';
const REQUEST = 'http://localhost:4553';
const STATUS = 'http://localhost:4554';
const PAY = 'http://localhost:4555';
const API = 'http://localhost:9017/exec';
const all = JSON.parse(readFileSync('src/data/products.json', 'utf8'));
const onSale = all.filter((p) => p.status === 'available');
const sold = all.find((p) => p.status !== 'available' && p.status !== 'hidden');
const long = [...onSale].sort((a, b) => b.name.length - a.name.length);
const bag = [...long.slice(0, 2), onSale[0]].map((p) => ({ slug: p.slug, name: p.name, price: p.price, qty: 1 }));
const record = () => ({ ref: 'TK-000000-FAKA', total: 489, status: 'Placed', claimToken: 'FAKE-claim-token-00001', serverTime: new Date().toISOString(), firstSent: Date.now() });
const reply = (file, id) => load(file).cases.find((c) => c.id === id).reply;

const id = (p, n) => p.getByTestId(n);
/** Presses until the sign of it shows: the pages take no press right after a change. */
async function press(page, button, sign) {
  for (let i = 0; i < 20; i++) {
    await button.click({ timeout: 5000 }).catch(() => {});
    if (await sign.first().waitFor({ timeout: 700 }).then(() => true, () => false)) return;
  }
  throw new Error('the press never showed');
}

export const STATES = [
  { name: 'home', url: `${SITE}/` },
  { name: 'home, menu open', url: `${SITE}/`, do: (p) => id(p, 'menu-button').click() },
  { name: 'shop', url: `${SITE}/shop/` },
  { name: 'shop, filters open', url: `${SITE}/shop/`, do: async (p) => { await hydrated(p); await id(p, 'filter-toggle').click(); } },
  { name: 'type rakhis', url: `${SITE}/shop/rakhis/` },
  { name: 'type jewellery', url: `${SITE}/shop/jewellery/` },
  { name: 'type gifts', url: `${SITE}/shop/gifts-combos/` },
  { name: 'festival raksha bandhan', url: `${SITE}/occasions/raksha-bandhan/` },
  { name: 'festival diwali (no pieces)', url: `${SITE}/occasions/diwali/` },
  { name: 'festival navratri (no pieces)', url: `${SITE}/occasions/navratri/` },
  { name: 'product', url: `${SITE}/products/${long[0].slug}/` },
  { name: 'product, added to cart', url: `${SITE}/products/${long[0].slug}/`, do: async (p) => { await p.locator('#add-btn:not([disabled])').click(); } },
  ...(sold ? [{ name: 'product, sold out', url: `${SITE}/products/${sold.slug}/` }] : []),
  { name: 'cart, empty', url: `${SITE}/cart/`, ready: '#checkout h1' },
  { name: 'cart, 3 pieces', url: `${SITE}/cart/`, store: { tk_cart_v2: bag }, ready: '[data-testid="bag-line"]' },
  { name: 'cart, form errors', url: `${SITE}/cart/`, store: { tk_cart_v2: bag }, ready: '[data-testid="bag-line"]', do: (p) => press(p, id(p, 'place-order'), p.locator('[aria-invalid="true"]')) },
  {
    name: 'cart, order failed', url: `${SITE}/cart/`, store: { tk_cart_v2: bag }, ready: '[data-testid="bag-line"]', api: () => 'offline',
    do: async (p) => {
      for (const [f, v] of Object.entries({ name: 'Sample Customer', phone: PHONE, address: '12 Sample Lane, Sample Area', pincode: '411038', city: 'Sample City' })) await id(p, `field-${f}`).fill(v).catch(() => {});
      await id(p, 'field-state').fill('Sample State').catch(() => id(p, 'field-state').selectOption({ index: 1 }).catch(() => {}));
      await press(p, id(p, 'place-order'), id(p, 'retry'));
    },
  },
  { name: 'pay screen', url: `${SITE}/cart/`, store: { tk_cart_v2: [], tk_last_order_v2: record() }, ready: '[data-testid="order-screen"]' },
  { name: 'pay screen, code shown', url: `${SITE}/cart/`, store: { tk_cart_v2: [], tk_last_order_v2: record() }, ready: '[data-testid="order-screen"]', do: (p) => press(p, id(p, 'show-qr'), id(p, 'qr')) },
  { name: 'about', url: `${SITE}/about/` },
  { name: 'contact', url: `${SITE}/contact/` },
  { name: 'privacy', url: `${SITE}/privacy/` },
  { name: 'terms', url: `${SITE}/terms/` },
  { name: 'shipping and returns', url: `${SITE}/shipping-returns/` },
  { name: 'not found', url: `${SITE}/404.html` },
  { name: 'custom order (closed today)', url: `${REQUEST}/custom-order/`, ready: '[data-testid="request-form"]' },
  { name: 'custom order, errors (closed today)', url: `${REQUEST}/custom-order/`, ready: '[data-testid="request-form"]', do: (p) => press(p, id(p, 'send'), p.locator('[aria-invalid="true"]')) },
  { name: 'bulk order (closed today)', url: `${REQUEST}/bulk-order/`, store: { tk_cart_v2: bag }, ready: '[data-testid="request-form"]' },
  { name: 'bulk order, errors (closed today)', url: `${REQUEST}/bulk-order/`, store: { tk_cart_v2: bag }, ready: '[data-testid="request-form"]', do: (p) => press(p, id(p, 'send'), p.locator('[aria-invalid="true"]')) },
  { name: 'order status (closed today)', url: `${STATUS}/order-status/`, ready: '[data-testid="check"]:not([disabled])' },
  { name: 'order status, errors (closed today)', url: `${STATUS}/order-status/`, ready: '[data-testid="check"]:not([disabled])', do: (p) => press(p, id(p, 'check'), p.locator('[aria-invalid="true"]')) },
  {
    name: 'order status, shipped (closed today)', url: `${STATUS}/order-status/`, ready: '[data-testid="check"]:not([disabled])',
    api: () => ({ ok: true, data: { status: 'Shipped', updatedAt: '2026-01-01T06:30:00.000Z', courier: 'Sample Courier', trackingNumber: 'SAMPLE000000IN' }, serverTime: '2026-01-01T06:30:00.000Z' }),
    do: async (p) => { await id(p, 'field-ref').fill('TK-000000-FAKA'); await id(p, 'field-phone').fill(PHONE); await press(p, id(p, 'check'), id(p, 'status-title')); },
  },
  { name: 'payment link (closed today)', url: `${PAY}/pay/#ref=TK-000000-FAKA&t=FAKE-pay-token-0000001`, api: () => reply('order.payInfo', 'unpaid order'), ready: '[data-testid="pay-total"]' },
  { name: 'payment link, wrong (closed today)', url: `${PAY}/pay/#ref=TK-000000-FAKA&t=FAKE-pay-token-0000009`, api: () => reply('order.payInfo', 'wrong token'), ready: 'h1' },
];

export const WIDTHS = [[320, '100%'], [360, '100%'], [390, '100%'], [412, '100%'], [430, '100%'], [320, '200%'], [360, '200%']];

export async function visit(browser, s, { scheme = 'light' } = {}) {
  const context = await browser.newContext({ userAgent: devices['Pixel 7'].userAgent, viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce', colorScheme: scheme });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  await context.route(/^https?:\/\/(?!localhost)/, (r) => (r.request().url().startsWith('https://api.postalpincode.in/') ? r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Sample City', State: 'Sample State' }] }] }) : r.abort()));
  await context.route(API, (r) => {
    const what = s.api ? s.api() : 'offline';
    return what === 'offline' ? r.abort() : r.fulfill({ json: what });
  });
  if (s.store)
    await page.addInitScript((store) => {
      if (sessionStorage.getItem('nfr-stored')) return;
      sessionStorage.setItem('nfr-stored', '1');
      for (const [k, v] of Object.entries(store)) localStorage.setItem(k, JSON.stringify(v));
    }, s.store);
  await page.goto(s.url);
  if (s.ready) await page.locator(s.ready).first().waitFor({ timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await s.do?.(page);
  return { context, page, errors };
}

