// Measures the BUILT site (astro preview on :4352): contrast of the shop colour pairs against their real
// backgrounds, focus rings, tap targets, widths, network JS, and takes screenshots into work/L1-1b/shots/.
// Run: node work/L1-1b/measure.mjs
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BASE = 'http://localhost:4352';
mkdirSync(new URL('./shots/', import.meta.url), { recursive: true });
const shot = (page, name, opts = {}) => page.screenshot({ path: new URL(`./shots/${name}.png`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), ...opts });

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
const js = [];
page.on('response', async (r) => { try { if (r.url().endsWith('.js')) js.push({ url: r.url().split('/').pop(), gz: gzipSync(await r.body(), { level: 9 }).length }); } catch {} });

await page.goto(`${BASE}/shop/`);
await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
await page.waitForTimeout(500);
console.log('JS loaded on /shop/ (gzip bytes):', JSON.stringify(js));
console.log('JS total gzip bytes:', js.reduce((a, b) => a + b.gz, 0));
await shot(page, 'shop-360-top');
await page.getByTestId('filter-toggle').click();
await page.getByTestId('chip-type-jewellery').click();
await page.waitForTimeout(300);
await shot(page, 'shop-360-filter-open');

await page.keyboard.press('Shift'); // a key press makes script focus count as keyboard focus (:focus-visible)
const contrast = await page.evaluate(() => {
  const parse = (s) => { const p = s.match(/[\d.]+/g).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a === 1) return c; } return { r: 250, g: 243, b: 231 }; };
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)]; return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
  const rows = [];
  const text = (name, sel) => { const el = document.querySelector(sel); if (!el) return rows.push({ name, missing: true }); const cs = getComputedStyle(el); rows.push({ name, fg: cs.color, size: cs.fontSize, weight: cs.fontWeight, ratio: cr(parse(cs.color), bgOf(el)) }); };
  text('chip (normal)', '.sh-chip:not(.off):not([aria-current])');
  text('chip selected', '.sh-chip[aria-current="true"]');
  text('chip dimmed', '.sh-chip.off');
  text('summary', '.sh-filters > summary');
  text('label', '.sh-label');
  text('live line', '.sh-live');
  text('card name', '.sh-name');
  text('card price', '.sh-price');
  text('card was-price', '.sh-was');
  text('availability', '.sh-item:not([hidden]) .sh-avail');
  text('sold-out label', '.sh-card.out .sh-avail');
  text('link (custom piece)', '.sh-link');
  text('select', '.sh-select');
  // focus ring colour against the surface it sits on (3:1 needed)
  const ring = (name, sel, host) => { const el = document.querySelector(sel); if (!el) return; el.focus(); const cs = getComputedStyle(el); rows.push({ name: `ring on ${name}`, style: cs.outlineStyle, width: cs.outlineWidth, ratio: cr(parse(cs.outlineColor), bgOf(host ? document.querySelector(host) : el.parentElement)) }); };
  ring('chip', '.sh-chip:not(.off)', '.sh-chips');
  ring('summary', '.sh-filters > summary', 'main');
  ring('card (on ivory page)', '.sh-item:not([hidden]) .sh-card', '.sh-grid');
  ring('select', '.sh-select', '.sh-panel');
  ring('link', '.sh-link', '.sh-panel');
  return rows;
});
console.log('CONTRAST'); for (const r of contrast) console.log(' ', JSON.stringify(r));

const tap = await page.evaluate(() => {
  const h = (s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  const min = (a) => a.length ? [Math.min(...a.map((x) => x[0])), Math.min(...a.map((x) => x[1]))] : null;
  return { chips: min(h('.sh-chip')), summary: min(h('.sh-filters > summary')), select: min(h('.sh-select')), links: min(h('.sh-link')), cards: min(h('.sh-item:not([hidden]) .sh-card')), crumbs: min(h('.crumbs a')) };
});
console.log('TAP TARGETS min [w,h] px at 360:', JSON.stringify(tap));

// focus ring visible check by keyboard on a chip, screenshot
await page.getByTestId('chip-occasion-raksha-bandhan').focus();
await shot(page, 'shop-360-focus');

await page.getByTestId('clear-all').click();
await page.getByTestId('chip-occasion-diwali').click({ force: true });
await shot(page, 'shop-360-dimmed-why');

await page.goto(`${BASE}/shop/?type=jewellery&occasion=diwali`);
await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
await page.waitForTimeout(400);
await shot(page, 'shop-360-empty');
console.log('empty state buttons:', JSON.stringify(await page.locator('[data-testid="empty-state"] a').allInnerTexts()));

await page.goto(`${BASE}/occasions/raksha-bandhan/`);
await shot(page, 'occasion-360');
await page.goto(`${BASE}/occasions/diwali/`);
await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
await shot(page, 'occasion-diwali-360');

// no-JS render of the shop page
const noJs = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, javaScriptEnabled: false });
const p2 = await noJs.newPage();
await p2.goto(`${BASE}/shop/`);
await shot(p2, 'shop-360-nojs');

// widths 320..768 on the built pages and 200% text
for (const w of [320, 360, 412, 768]) {
  await page.setViewportSize({ width: w, height: 800 });
  const out = [];
  for (const path of ['/shop/', '/shop/jewellery/', '/occasions/raksha-bandhan/']) {
    await page.goto(BASE + path);
    await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
    await page.getByTestId('filter-toggle').click();
    out.push(`${path} ${await page.evaluate(() => `${document.documentElement.scrollWidth}/${document.documentElement.clientWidth}`)}`);
  }
  console.log(`WIDTH ${w} scrollW/clientW:`, out.join(' | '));
}
await page.setViewportSize({ width: 360, height: 800 });
await page.goto(`${BASE}/shop/`);
await page.addStyleTag({ content: 'html { font-size: 32px !important; }' });
await page.getByTestId('filter-toggle').click();
console.log('200% text 360 scrollW/clientW:', await page.evaluate(() => `${document.documentElement.scrollWidth}/${document.documentElement.clientWidth}`));
await shot(page, 'shop-360-200pct');
await page.setViewportSize({ width: 768, height: 900 });
await page.goto(`${BASE}/shop/`);
await shot(page, 'shop-768');
await browser.close();
