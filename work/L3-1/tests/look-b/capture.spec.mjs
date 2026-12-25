// Look tester: one picture of each state at 360 and 1280 px, the main ones also at 320 px with text twice as
// large, plus the visible text and a few measurements, into test-results/look-b-shots/ (not committed).
import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { WHATSAPP_URL } from './look.config.mjs';
import { NO, WHO, answer, closeNetwork, festival, fill, putBag, saved, useFixture } from './help.mjs';

const DIR = 'test-results/look-b-shots';
mkdirSync(DIR, { recursive: true });
const id = (p, n) => p.getByTestId(n);
const bag = (...s) => s.map((x) => (typeof x === 'string' ? { slug: x, qty: 1, ...(x === 'own' && { personalisation: { initials: 'AB', colour: 'Red' } }) } : x));
const press = async (p) => { await p.waitForTimeout(800); await id(p, 'place-order').click(); };
const filled = async (p) => { await fill(p); await expect(id(p, 'field-city')).toHaveValue('Sample City'); };
const send = (...replies) => async (p) => { const sent = await answer(p, ...replies); await filled(p); await press(p); return sent; };
const code = (c) => async (p) => { await id(p, 'code').fill(c); await id(p, 'code-apply').click(); };
const PRICES = (total) => NO({ code: 'PRICE_CHANGED', message: 'x', retryable: false, detail: { totals: { itemsSubtotal: 800, discount: 160, delivery: 0, wrapFee: 0, total }, lines: [{ index: 0, slug: 'full-500', unitPrice: 600, lineTotal: 600 }, { index: 1, slug: 'full-200', unitPrice: 200, lineTotal: 200 }], offerLabel: '20% off full-price pieces, on orders of ₹500 or more', codeStatus: null } });
const BUSY = NO({ code: 'RATE_LIMITED', message: 'x', retryable: true });
const placedThen = (status) => async (p) => { await send(saved(status))(p); await expect(id(p, 'order-screen')).toBeVisible(); };
const main = true;

const STATES = {
  ready: { main, lines: bag('own', 'full-200'), do: async (p) => { await filled(p); await id(p, 'field-giftMessage').fill('Happy birthday'); await id(p, 'gift-wrap').check(); } },
  'long-names-big': { main, lines: bag({ slug: 'full-1000', qty: 9 }, { slug: 'sale-200', qty: 1 }) },
  'free-900': { lines: bag('full-1000'), change: (s) => ((s.settings.shipping.freeAbove = 900), s) },
  'not-free': { lines: bag('full-200') },
  empty: { main, lines: [] },
  'sold-out': { main, lines: bag('full-500', 'sold') },
  'only-sold': { lines: bag('sold') },
  'gone-piece': { lines: bag('full-500', 'no-such-piece') },
  'choices-missing': { lines: [{ slug: 'own', qty: 1 }] },
  'stock-over': { lines: bag({ slug: 'two-left', qty: 3 }) },
  'code-applied': { main, lines: bag('full-500'), do: code('SAMPLE30') },
  'code-ship': { lines: bag('full-200'), do: code('SAMPLESHIP') },
  'code-notbetter': { lines: bag('full-500'), do: code('SAMPLE5') },
  'code-unknown': { main, lines: bag('full-500'), do: code('NOTHERE') },
  'code-ended': { lines: bag('full-500'), do: code('SAMPLEOLD') },
  'code-min': { lines: bag('full-500'), do: code('SAMPLEBIG') },
  'code-sale': { lines: bag('sale-200'), do: code('SAMPLE30') },
  'code-bad-shape': { lines: bag('full-500'), do: code('a!') },
  'code-unapplied': { lines: bag('full-500'), do: async (p) => { await filled(p); await id(p, 'code').fill('SAMPLE30'); await press(p); } },
  bulk: { main, lines: bag({ slug: 'full-200', qty: 10 }) },
  quote: { main, lines: bag({ slug: 'full-200', qty: 26 }) },
  'quote-large': { lines: bag('big') },
  'errors-all': { main, lines: bag('full-500'), do: async (p) => { await press(p); await expect(p.getByRole('alert')).toBeVisible(); } },
  'errors-one': { lines: bag('full-500'), do: async (p) => { await fill(p, { ...WHO, phone: '12345' }); await press(p); } },
  'gift-limit': { lines: bag('full-500'), do: async (p) => { await id(p, 'field-giftMessage').fill('a'.repeat(500)); } },
  'pin-failed': { lines: bag('full-500'), pin: 'down', do: async (p) => { await id(p, 'field-pincode').fill('411038'); await p.waitForTimeout(1200); } },
  placing: { main, lines: bag('full-500'), do: async (p) => { await send({ wait: 80_000, ok: true })(p); await expect(id(p, 'placing')).toBeVisible(); } },
  'prices-changed': { main, lines: bag('full-500', 'full-200'), do: async (p) => { await send(PRICES(640))(p); await expect(p.getByRole('alert')).toBeVisible(); } },
  'total-changed': { main, lines: bag('full-500'), do: async (p) => { await filled(p); await p.evaluate(() => { const b = JSON.parse(localStorage.getItem('tk_cart_v2')); b.push({ slug: 'full-200', qty: 1 }); localStorage.setItem('tk_cart_v2', JSON.stringify(b)); }); await p.evaluate(() => document.querySelector('[data-testid=place-order]').click()); await p.waitForTimeout(500); } },
  'field-error': { lines: bag('full-500'), do: async (p) => { await send(NO({ code: 'INVALID_FIELD', field: 'customer.phone', message: 'x', retryable: false }))(p); await expect(p.getByRole('alert')).toBeVisible(); } },
  'item-error': { lines: bag('full-500'), do: async (p) => { await send(NO({ code: 'INVALID_FIELD', field: 'items[0].qty', message: 'x', retryable: false }))(p); await expect(p.getByRole('alert')).toBeVisible(); } },
  'server-gone': { main, lines: bag('full-500', 'full-200'), do: async (p) => { await send(NO({ code: 'UNAVAILABLE', message: 'x', retryable: false, detail: { slugs: ['full-200'] } }))(p); await expect(p.getByRole('alert')).toBeVisible(); } },
  'server-quote': { lines: bag('full-500'), do: async (p) => { await send(NO({ code: 'QUOTE_REQUIRED', message: 'x', retryable: false, detail: { reason: 'quantity' } }))(p); await expect(id(p, 'quote-only')).toBeVisible(); } },
  'failed-busy': { main, lines: bag('full-500', 'full-200'), do: async (p) => { await send(BUSY)(p); await expect(id(p, 'retry')).toBeVisible(); } },
  'failed-offline': { main, lines: bag('full-500'), do: async (p) => { await send('offline')(p); await expect(id(p, 'retry')).toBeVisible({ timeout: 60_000 }); } },
  'failed-wa-opened': { lines: bag('full-500'), do: async (p) => { await send(BUSY)(p); await p.context().route(/wa\.me/, (r) => r.abort()); const pop = p.waitForEvent('popup'); await id(p, 'whatsapp-order').click(); await (await pop).close(); await expect(id(p, 'sent-on-whatsapp')).toBeVisible(); } },
  'retrying': { main, lines: bag('full-500', 'full-200'), do: async (p) => { await send(BUSY, { wait: 80_000, ok: true })(p); await p.waitForTimeout(800); await id(p, 'retry').click(); await expect(id(p, 'sending-again')).toBeVisible(); } },
  refused: { main, lines: bag('full-500'), do: async (p) => { await send(NO({ code: 'SERVER', message: 'x', retryable: false }))(p); await expect(id(p, 'place-failed')).toBeVisible(); } },
  'known-key': { main, lines: bag('full-500'), do: async (p) => { await send(NO({ code: 'INVALID_FIELD', field: 'key', message: 'x', retryable: false }))(p); await expect(id(p, 'another-order')).toBeVisible(); } },
  'after-back': { lines: bag('full-500'), do: async (p) => { await send(BUSY)(p); await id(p, 'back-to-details').click(); } },
  placed: { main, lines: bag('own', 'full-200'), do: placedThen('Placed') },
  'placed-gone-home': { main, lines: bag('full-500'), do: async (p) => { await placedThen('Placed')(p); await p.reload(); await expect(id(p, 'order-screen')).toBeVisible(); } },
  'placed-still-in-bag': { lines: bag('full-500'), do: async (p) => { await placedThen('Placed')(p); await p.evaluate(() => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'full-200', qty: 2 }]))); await p.reload(); await expect(id(p, 'order-screen')).toBeVisible(); } },
  'old-order-link': { main, lines: bag('full-500'), do: async (p) => { await placedThen('Placed')(p); await p.evaluate(() => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'full-200', qty: 2 }]))); await p.reload(); await id(p, 'leave-order').click(); await expect(id(p, 'last-order')).toBeVisible(); } },
  claimed: { lines: bag('full-500'), do: placedThen('Payment claimed') },
  paid: { lines: bag('full-500'), do: placedThen('Paid') },
  expired: { lines: bag('full-500'), do: placedThen('Expired') },
  cancelled: { lines: bag('full-500'), do: placedThen('Cancelled') },
  closed: { lines: bag('full-500'), do: async (p) => { await placedThen('Placed')(p); await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('tk_last_order_v2')); const old = 5 * 864e5; for (const k of Object.keys(o)) { if (typeof o[k] === 'number' && o[k] > 1e12) o[k] -= old; else if (typeof o[k] === 'string' && /^\d{4}-\d\d-\d\dT/.test(o[k])) o[k] = new Date(Date.parse(o[k]) - old).toISOString(); } localStorage.setItem('tk_last_order_v2', JSON.stringify(o)); }); await p.reload(); } },
  'another-tab': { main, lines: bag('full-500'), do: async (p) => { const other = await p.context().newPage(); await closeNetwork(other); await answer(other, saved()); await useFixture(other); await filled(p); await other.goto('/cart/'); await filled(other); await press(other); await expect(id(other, 'order-screen')).toBeVisible(); await expect(p.locator('#co-problem')).toBeVisible(); await other.close(); } },
  'wa-only': { main, lines: bag('own', 'full-200'), url: `${WHATSAPP_URL}/cart/` },
  'wa-only-empty': { lines: [], url: `${WHATSAPP_URL}/cart/` },
  'wa-only-sold': { lines: bag('full-500', 'sold'), url: `${WHATSAPP_URL}/cart/` },
  'wa-only-quote': { lines: bag({ slug: 'full-200', qty: 26 }), url: `${WHATSAPP_URL}/cart/` },
  festival: { main, lines: bag('full-500'), change: (s) => ((s.festivals = [festival()]), s) },
  loading: { main, lines: bag('full-500'), noScript: true },
};

const measure = () => {
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const bgOf = (el) => { for (; el; el = el.parentElement) { const c = rgb(getComputedStyle(el).backgroundColor); if (c.length === 3 || c[3] > 0.5) return c.slice(0, 3); } return [250, 243, 231]; };
  const low = [];
  const small = [];
  const wide = document.documentElement.clientWidth;
  const over = document.documentElement.scrollWidth > wide ? [`page ${document.documentElement.scrollWidth}>${wide}`] : [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.co-unseen, .co-trap, .skip-link, noscript, style, script')) continue;
    const box = el.getBoundingClientRect();
    if (!box.width) continue;
    if (box.right > wide + 0.5 || box.left < -0.5) over.push(`${el.tagName}.${el.className}`);
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').trim() || (el.tagName === 'INPUT' ? el.value : '');
    if (text) {
      const cs = getComputedStyle(el);
      const [a, b] = [lum(rgb(cs.color).slice(0, 3)), lum(bgOf(el))].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      const size = parseFloat(cs.fontSize);
      const need = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5;
      if (ratio < need) low.push(`${el.tagName}.${el.className} "${text.slice(0, 40)}" ${ratio.toFixed(2)}`);
      if (size < 12) low.push(`font ${size}px "${text.slice(0, 30)}"`);
    }
    if (el.matches('button, input, textarea, a[href]') && !el.matches('[type=checkbox]') && (box.width < 43.5 || box.height < 43.5)) small.push(`${el.tagName} ${el.textContent.slice(0, 30)} ${Math.round(box.width)}x${Math.round(box.height)}`);
  }
  return { low, small, over };
};

for (const [name, s] of Object.entries(STATES))
  test(name, async ({ page }) => {
    await closeNetwork(page, s.pin);
    await useFixture(page, s.change);
    await putBag(page, s.lines);
    if (s.noScript) await page.route('**/_astro/*.js', (r) => r.abort());
    await page.goto(s.url ?? '/cart/');
    await expect(page.locator('h1:visible')).toHaveCount(1);
    await s.do?.(page);
    await page.waitForTimeout(400);
    const out = { name };
    out.focus = await page.evaluate(() => { const e = document.activeElement; return e && e !== document.body ? `${e.tagName}#${e.id}.${e.className} outline=${getComputedStyle(e).outlineStyle}` : 'body'; });
    out.text = await page.evaluate(() => document.querySelector('main').innerText);
    const shots = [[360, '100%'], [1280, '100%'], ...(s.main ? [[320, '200%']] : [])];
    for (const [width, size] of shots) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((t) => (document.documentElement.style.fontSize = t), size);
      await page.waitForTimeout(150);
      out[`${width}@${size}`] = await page.evaluate(measure);
      await page.screenshot({ path: `${DIR}/${name}-${width}${size === '200%' ? 'x2' : ''}.png`, fullPage: true, scale: 'css' });
    }
    writeFileSync(`${DIR}/${name}.json`, JSON.stringify(out, null, 1));
  });
