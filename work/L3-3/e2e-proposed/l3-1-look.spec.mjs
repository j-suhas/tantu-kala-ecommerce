// L3-1 part B: every state at the widths that matter, also with text twice as large, and one picture of each at
// 360 and 1280 px in work/L3-1/screens/ (only with TK_SHOTS=1).
import { test, expect } from '@playwright/test';
import { WHATSAPP_URL } from '../playwright.config.mjs';
import { NO, answer, closeNetwork, festival, fill, putBag, saved, useFixture } from './bag-shop.mjs';

const id = (page, name) => page.getByTestId(name);
const bag = (...slugs) => slugs.map((s) => ({ slug: s, qty: 1, ...(s === 'own' && { personalisation: { initials: 'AB', colour: 'Red' } }) }));
const send = (reply) => async (page) => {
  await answer(page, reply);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'place-order').click();
};
const code = (c) => async (page) => {
  await id(page, 'code').fill(c);
  await id(page, 'code-apply').click();
};
/** Delivery free from 900, and a bag that has reached it: "FREE over ₹900" ran off the old cart (tester). */
const from900 = (shop) => ((shop.settings.shipping.freeAbove = 900), shop);
const prices = NO({
  code: 'PRICE_CHANGED', message: 'x', retryable: false,
  detail: { totals: { itemsSubtotal: 800, discount: 160, delivery: 0, wrapFee: 0, total: 640 }, lines: [{ index: 0, slug: 'full-500', unitPrice: 600, lineTotal: 600 }, { index: 1, slug: 'full-200', unitPrice: 200, lineTotal: 200 }], offerLabel: '20% off full-price pieces, on orders of ₹500 or more', codeStatus: null },
});

const STATES = {
  '01-ready': { lines: bag('own', 'full-200'), do: async (p) => { await fill(p); await id(p, 'gift-wrap').check(); } },
  '02-long-names-90000': { lines: [{ slug: 'full-1000', qty: 25 }, ...bag('own')].slice(0, 1) },
  '03-free-from-900': { lines: bag('full-1000', 'full-500'), change: from900 },
  '04-not-yet-free-900': { lines: bag('full-500'), change: from900 },
  '05-empty': { lines: [] },
  '06-sold-out': { lines: bag('full-500', 'sold') },
  '07-choices-missing': { lines: [{ slug: 'own', qty: 1 }] },
  '08-code-applied': { lines: bag('full-500'), do: code('SAMPLE30') },
  '09-code-unknown': { lines: bag('full-500'), do: code('NOTHERE') },
  '10-bulk': { lines: [{ slug: 'full-200', qty: 10 }] },
  '11-quote': { lines: [{ slug: 'full-200', qty: 26 }] },
  '12-form-errors': { lines: bag('full-500'), do: async (p) => { await id(p, 'field-phone').fill('12345'); await id(p, 'place-order').click(); } },
  '13-placing': { lines: bag('full-500'), do: async (p) => { await send({ wait: 60_000, ok: true })(p); await expect(id(p, 'placing')).toBeVisible(); } },
  '14-prices-changed': { lines: bag('full-500', 'full-200'), do: async (p) => { await send(prices)(p); await expect(p.getByRole('alert')).toBeVisible(); } },
  '15-failed-retry': { lines: bag('full-500'), do: async (p) => { await send(NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }))(p); await expect(id(p, 'retry')).toBeVisible(); } },
  '16-refused': { lines: bag('full-500'), do: async (p) => { await send(NO({ code: 'SERVER', message: 'x', retryable: false }))(p); await expect(id(p, 'place-failed')).toBeVisible(); } },
  '17-placed': { lines: bag('full-500'), do: async (p) => { await send(saved())(p); await expect(id(p, 'order-screen')).toBeVisible(); } },
  '18-expired': { lines: bag('full-500'), do: async (p) => { await send(saved('Expired'))(p); await expect(id(p, 'order-screen')).toBeVisible(); } },
  '19-whatsapp-only': { lines: bag('full-500', 'full-200'), url: `${WHATSAPP_URL}/cart/` },
  '21-may-miss-festival': { lines: bag('full-500'), change: (shop) => ((shop.festivals = [festival()]), shop) },
  '20-loading': { lines: bag('full-500'), do: null, noScript: true },
};

/** What sticks out of the screen, or is cut off inside its own box. */
const tooWide = () => {
  const wide = document.documentElement.clientWidth;
  const out = [];
  if (document.documentElement.scrollWidth > wide) out.push(`page ${document.documentElement.scrollWidth} > ${wide}`);
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.co-unseen, .co-trap, .skip-link, noscript, style, script')) continue;
    const box = el.getBoundingClientRect();
    if (box.width && (box.right > wide + 0.5 || box.left < -0.5)) out.push(`${el.tagName}.${el.className} ${Math.round(box.left)}..${Math.round(box.right)}`);
    if (['BUTTON', 'A', 'DD', 'DT'].includes(el.tagName) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth) out.push(`cut: ${el.tagName} ${el.textContent.slice(0, 40)}`);
  }
  return out;
};
/** "WhatsApp" on two lines, cut inside the word (D7). */
const broken = () => {
  const out = [];
  const walk = document.createTreeWalker(document.querySelector('#checkout'), NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode()); )
    for (const m of node.data.matchAll(/WhatsApp/g)) {
      const range = document.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + 8);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(node.data);
    }
  return out;
};
const small = () =>
  [...document.querySelectorAll('button, input, textarea, a[href]')]
    .filter((el) => !el.closest('.co-trap, .skip-link, noscript'))
    .map((el) => [el, el.getBoundingClientRect()])
    .filter(([, b]) => b.width && (b.width < 44 || b.height < 44))
    .map(([el, b]) => `${el.tagName} ${el.textContent.slice(0, 30)} ${Math.round(b.width)}x${Math.round(b.height)}`);

for (const [name, s] of Object.entries(STATES))
  test(`${name}: fits 320, 360, 412 and 1280 px, also with text twice as large`, async ({ page }, info) => {
    await closeNetwork(page);
    await useFixture(page, s.change);
    await putBag(page, s.lines);
    if (s.noScript) await page.route('**/_astro/*.js', (r) => r.abort());
    await page.goto(s.url ?? '/cart/');
    await expect(page.locator('h1:visible')).toHaveCount(1);
    await s.do?.(page);
    for (const text of ['100%', '200%'])
      for (const width of [320, 360, 412, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
        expect(await page.evaluate(tooWide), `${width} px, text ${text}`).toEqual([]);
        expect(await page.evaluate(broken), `${width} px, text ${text}`).toEqual([]);
        expect(await page.evaluate(small), `${width} px, text ${text}`).toEqual([]);
        if (process.env.TK_SHOTS && info.project.name === 'android-small' && ((text === '100%' && (width === 360 || width === 1280)) || (width === 320 && text === '200%')))
          await page.screenshot({ path: `work/L3-1/screens/${name}-${width}${text === '200%' ? '-text200' : ''}.jpg`, type: 'jpeg', quality: 60, fullPage: true, scale: 'css' });
      }
  });

test('nothing moves for someone who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await closeNetwork(page);
  await useFixture(page);
  await putBag(page, bag('full-500'));
  await page.goto('/cart/');
  await STATES['13-placing'].do(page);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
});
