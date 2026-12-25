// NFR-2 and NFR-9 on every page of the shop as it is open today: the checks no other spec makes (contrast outside
// the cart, names, headings, language, target size, focus, motion, 390 and 430 px, 320 px with text twice as large).
// The cart states, the policy pages and the product page have their own specs; this one is the net under all pages.
// The checks themselves are in nfr-scan.mjs; the first test shows that each of them finds a fault put there.
// A test marked `test.fail` stands for a known fault of work/NFR-PASS/report.md: it turns red when the fault is
// repaired, and the mark is then taken off.
import { test, expect } from '@playwright/test';
import { contrast, hydrated, misfits, motion, smallTargets, structure, unnamed, unseenFocus } from './nfr-scan.mjs';
import { ON_SALE, PLAIN, SOLD, line, path } from './shop.mjs';

test.beforeEach(({ browserName }, info) => {
  test.skip(browserName !== 'chromium', 'reads the accessibility tree of Chromium');
  test.skip(info.project.name !== 'android-small', 'sets its own widths, once is enough');
});
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const longest = [...ON_SALE].sort((a, b) => b.name.length - a.name.length)[0];
const bag = PLAIN.slice(0, 3).map((p) => line(p));
const unpaid = { ref: 'TK-000000-FAKA', total: 489, status: 'Placed', claimToken: 'FAKE-claim-token-00001', serverTime: new Date().toISOString(), firstSent: Date.now() };

const keep = (page, store) =>
  page.addInitScript((s) => {
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
  }, store);

/** Opens the page and waits for what shows that it is whole. */
async function open(page, { url, store, ready }) {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  if (store) await keep(page, store);
  await page.goto(url);
  if (ready) await expect(page.locator(ready).first()).toBeVisible();
  await hydrated(page);
  await page.evaluate(() => document.fonts.ready);
}

const PAGES = [
  { name: 'home', url: '/' },
  { name: 'shop', url: '/shop/' },
  { name: 'rakhis', url: '/shop/rakhis/' },
  { name: 'jewellery', url: '/shop/jewellery/' },
  { name: 'gifts and combos', url: '/shop/gifts-combos/' },
  { name: 'an occasion with pieces', url: '/occasions/raksha-bandhan/' },
  { name: 'an occasion without', url: '/occasions/diwali/' },
  { name: 'product', url: longest ? path(longest) : '/shop/' },
  ...(SOLD[0] ? [{ name: 'product sold out', url: path(SOLD[0]) }] : []),
  { name: 'cart empty', url: '/cart/', ready: '#checkout h1' },
  { name: 'cart with pieces', url: '/cart/', store: { tk_cart_v2: bag }, ready: '[data-testid="bag-line"]' },
  { name: 'pay screen', url: '/cart/', store: { tk_cart_v2: [], tk_last_order_v2: unpaid }, ready: '[data-testid="order-screen"]' },
  { name: 'about', url: '/about/' },
  { name: 'contact', url: '/contact/' },
  { name: 'privacy', url: '/privacy/' },
  { name: 'terms', url: '/terms/' },
  { name: 'shipping and returns', url: '/shipping-returns/' },
  { name: 'not found', url: '/no-such-page/', ready: 'h1' },
];
/** Known faults, each with a test of its own below. */
const KNOWN_MOTION = /^transition of .* on (a|button)\.btn$/;
const KNOWN_FIT = /^covered: button\.copy /;

test('each check finds the fault put in front of it', async ({ page }) => {
  await page.setContent(`<!doctype html><html><head><title>t</title><meta name="viewport" content="width=device-width"><style>
    body{margin:0;background:#fff} .pale{color:#bbb} .tiny{width:16px;height:16px;padding:0;font-size:8px}
    .noring:focus{outline:none} .moves{transition:transform .3s} .wide{width:600px}
    .hide{overflow:hidden;width:40px;white-space:nowrap} .under{position:relative;height:60px}
    .under button{width:100px;height:50px} .lid{position:absolute;inset:0;width:200px}
  </style></head><body><main>
    <h1>One</h1><h3>Three</h3><p class="pale">Pale words</p>
    <button class="tiny">a</button><button class="tiny">b</button><button style="width:60px;height:60px"></button>
    <button class="noring" style="width:60px;height:60px">quiet</button>
    <div class="moves">moving</div><div class="hide">a very long word that is cut</div>
    <div class="under"><button>under</button><span class="lid"></span></div><div class="wide">wide</div>
  </main></body></html>`);
  expect((await contrast(page)).join()).toContain('Pale words');
  expect((await unnamed(page)).join()).toContain('button without a name');
  expect(await structure(page)).toEqual(expect.arrayContaining(['no language', 'h3 "Three" after h1']));
  expect((await smallTargets(page, 24, { spacing: true })).join()).toContain('button.tiny');
  expect((await unseenFocus(page)).join()).toContain('no ring: button.noring');
  expect((await motion(page)).join()).toContain('div.moves');
  const fit = (await misfits(page)).join('\n');
  expect(fit).toContain('page is');
  expect(fit).toContain('cut: div.hide');
  expect(fit).toContain('covered: button. "under"');
});

for (const p of PAGES)
  test(`${p.name}: contrast, names, headings, targets, stillness, and the narrowest and widest phones`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, p);
    expect.soft(await contrast(page), 'contrast').toEqual([]);
    expect.soft(await unnamed(page), 'names').toEqual([]);
    expect.soft(await structure(page), 'language, title, headings, ids').toEqual([]);
    expect.soft(await smallTargets(page, 44), 'targets under 44 px').toEqual([]);
    expect.soft((await motion(page)).filter((m) => !KNOWN_MOTION.test(m)), 'moves although less motion was asked for').toEqual([]);
    for (const [width, text] of [[320, '100%'], [390, '100%'], [430, '100%'], [320, '200%']]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
      expect.soft((await misfits(page)).filter((m) => !KNOWN_FIT.test(m)), `${width} px, text ${text}`).toEqual([]);
    }
  });

for (const p of PAGES.filter((x) => ['home', 'shop', 'product', 'cart with pieces', 'contact'].includes(x.name)))
  test(`${p.name}: every stop of the Tab key can be seen`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, p);
    expect(await unseenFocus(page)).toEqual([]);
  });

test('with the keyboard open, the field that is being typed in stays in sight', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page, PAGES.find((p) => p.name === 'cart with pieces'));
  await page.setViewportSize({ width: 360, height: 380 }); // what is left above a phone keyboard
  const fields = page.locator('#checkout [data-testid^="field-"]:is(input, textarea, select):visible');
  const hidden = [];
  for (const field of await fields.all()) {
    await field.focus();
    const seen = await field.evaluate((el) => {
      el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      const b = el.getBoundingClientRect();
      return document.elementFromPoint(b.left + b.width / 2, b.top + Math.min(b.height, innerHeight) / 2) === el;
    });
    if (!seen) hidden.push(await field.getAttribute('data-testid'));
  }
  expect(await fields.count()).toBeGreaterThan(3);
  expect(hidden).toEqual([]);
});

// Known fault (report.md, Major): the word "Copied", not yet shown, lies over the Copy button and takes the tap.
test('contact: the Copy button takes a tap in its middle with text twice as large', async ({ page }) => {
  test.fail();
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page, { url: '/contact/' });
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await page.locator('#copy-email').click({ timeout: 3000 });
});

// Known fault (report.md, Minor): the buttons of the shop still shrink over 0.15 s for someone who asked for less motion.
test('product: no button moves for someone who asked for less motion', async ({ page }) => {
  test.fail();
  await open(page, { url: longest ? path(longest) : '/shop/' });
  expect((await motion(page)).filter((m) => KNOWN_MOTION.test(m))).toEqual([]);
});
