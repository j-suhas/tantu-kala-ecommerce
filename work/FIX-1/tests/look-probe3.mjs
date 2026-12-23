// look probe 3: clipping of the cart row at large text, contrast of new/changed text, empty-cart badge.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import crypto from 'node:crypto';

const BASE = 'http://localhost:4371';
const OUT = 'work/FIX-1/tests/shots';
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(2); };
const parse = (s) => s.match(/[\d.]+/g).map(Number);
const over = (fg, bg) => { const a = fg[3] ?? 1; return [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a))); };

const browser = await chromium.launch();
const res = { clip: [], contrast: {}, badge: {}, dark: {} };
for (const [w, h] of [[360, 800], [412, 915]]) {
  for (const pct of [100, 150, 200]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.addInitScript((b) => { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); }, [
      { slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti Crochet Bracelet Rakhi — Terracotta & Ivory', price: 126, qty: 3, image: 'x' }]);
    await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: `astro-dev-toolbar{display:none!important} html{font-size:${pct}%}` });
    const m = await page.evaluate(() => {
      const li = document.querySelector('#cart-items li');
      const card = li.getBoundingClientRect();
      const cs = getComputedStyle(li);
      const innerRight = card.right - parseFloat(cs.paddingRight);
      const info = li.querySelector('.flex-1');
      const ir = info.getBoundingClientRect();
      const nameP = info.querySelector('p');
      const range = document.createRange(); range.selectNodeContents(nameP);
      const lines = [...range.getClientRects()];
      const maxRight = Math.max(...lines.map((r) => r.right));
      return { cardRight: Math.round(card.right), innerRight: Math.round(innerRight), infoRight: Math.round(ir.right), textRight: Math.round(maxRight), vw: document.documentElement.clientWidth };
    });
    res.clip.push({ w, pct, ...m, clipped: m.textRight > m.cardRight - 1, intoPadding: m.textRight > m.innerRight + 1 });
    await ctx.close();
  }
}
// contrast in context
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  await page.addInitScript((b) => { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); }, [
    { slug: 'flower-rakhi-red-mustard', name: 'x', price: 100, qty: 1, image: 'x' }]);
  await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await page.locator('#submit-btn').click();
  const c = await page.evaluate(() => {
    const g = (el) => getComputedStyle(el);
    return {
      body: g(document.body).backgroundColor,
      card: g(document.querySelector('#checkout-form')).backgroundColor,
      noteCard: g(document.getElementById('cart-note')).backgroundColor,
      noteText: g(document.getElementById('cart-note')).color,
      err: g(document.getElementById('err-name')).color, errSize: g(document.getElementById('err-name')).fontSize,
      remove: g(document.querySelector('.remove')).color,
      rowCard: g(document.querySelector('#cart-items li')).backgroundColor,
      eachText: g(document.querySelector('#cart-items li p:nth-of-type(2)')).color,
    };
  });
  const body = parse(c.body); const card = over(parse(c.card), body); const rowCard = over(parse(c.rowCard), body);
  res.contrast = {
    raw: c,
    errOnFormCard: ratio(parse(c.err), card), removeOnRowCard: ratio(parse(c.remove), rowCard), noteTextOnNote: ratio(parse(c.noteText), over(parse(c.noteCard), body)),
    eachOnRow: ratio(parse(c.eachText), rowCard),
  };
  await ctx.close();
}
// empty cart badge on home
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'astro-dev-toolbar{display:none!important}' });
  res.badge = await page.evaluate(() => { const b = document.getElementById('cart-count'); const r = b.getBoundingClientRect(); return { hiddenAttr: b.hidden, display: getComputedStyle(b).display, w: r.width, text: b.innerText, label: document.getElementById('cart-link').getAttribute('aria-label') }; });
  await page.screenshot({ path: `${OUT}/home-empty-badge-360.png`, clip: { x: 0, y: 0, width: 360, height: 160 } });
  await ctx.close();
}
await browser.close();
const h = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
for (const s of [[360, 100], [360, 200], [412, 150]]) res.dark[s.join('@')] = h(`${OUT}/cart-${s[0]}-light-${s[1]}.png`) === h(`${OUT}/cart-${s[0]}-dark-${s[1]}.png`) ? 'dark identical to light' : 'differs';
console.log(JSON.stringify(res, null, 1));
fs.writeFileSync(`${OUT}/probe3.json`, JSON.stringify(res, null, 1));
