// F-4 look extras: footer crops, 200% zoom header, breadcrumb replica at 360, keyboard focus on header/footer/menu.
// Run: TK_UAT_SLOT=6 node work/F-4/tests/look-extra.mjs   (preview on 4391)
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = 'http://localhost:4391';
const OUT = 'work/F-4/tests/shots';
const browser = await chromium.launch();

// footer crops
for (const [n, w, h] of [['360', 360, 800], ['412', 412, 915], ['1366', 1366, 768]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/about/', { waitUntil: 'networkidle' });
  await p.locator('footer.site-footer').screenshot({ path: `${OUT}/footer-${n}.png` });
  await ctx.close();
}

// header at 200% (CSS zoom 2 on a doubled viewport == 360 at 200%) and root font 200%
for (const mode of ['zoom', 'rootfont']) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 700 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/about/', { waitUntil: 'networkidle' });
  if (mode === 'zoom') await p.evaluate(() => { document.documentElement.style.zoom = '2'; });
  else await p.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
  const m = await p.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
    const logo = q('.logo');
    return { zoom: getComputedStyle(document.documentElement).zoom, logo: r(logo), logoScroll: [logo.scrollWidth, logo.clientWidth], logoText: logo.textContent, menu: r(q('summary')), cart: r(q('#cart-link')), hdr: r(q('header.site-header')), ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth, logoFont: getComputedStyle(logo).fontSize };
  });
  console.log(mode, JSON.stringify(m));
  await p.screenshot({ path: `${OUT}/header-200-${mode}.png`, clip: { x: 0, y: 0, width: 360, height: 260 } });
  await ctx.close();
}

// breadcrumb replica: same CSS as Breadcrumbs.astro, real tokens, 360 px, long trail
const css = fs.readFileSync('src/styles/tokens.css', 'utf8');
const crumbCss = `
.crumbs { padding: 0 var(--s3); }
ol { display: flex; flex-wrap: wrap; align-items: center; margin: 0; padding: 0; list-style: none; }
li { display: inline-flex; align-items: center; min-width: 0; }
li:not(:last-child)::after { content: '/'; color: var(--muted); padding: 0 2px; flex: none; }
a, span { display: inline-flex; align-items: center; min-height: var(--tap); min-width: var(--tap); padding: 0 var(--s2); font-size: var(--text-small); overflow-wrap: anywhere; }
a { color: var(--text-terracotta); text-underline-offset: 3px; }
span { color: var(--charcoal); font-weight: 600; }`;
const trails = [
  ['short', ['Shop', 'Rakhis', 'Moti Crochet Bracelet Rakhi Terracotta']],
  ['long', ['Shop', 'Raksha Bandhan rakhis for brothers', 'Bhaiya Bhabhi Rakhi Set with a long product name']],
];
const html = (items) => `<!doctype html><meta name=viewport content="width=device-width"><style>${css}body{margin:0;background:var(--ivory);color:var(--charcoal);font:16px/1.6 Karla,sans-serif}${crumbCss}</style><nav class=crumbs><ol>${items.map((t, i) => `<li>${i < items.length - 1 ? `<a href="#">${t}</a>` : `<span aria-current=page>${t}</span>`}</li>`).join('')}</ol></nav>`;
const ctx = await browser.newContext({ viewport: { width: 360, height: 300 } });
for (const [n, items] of trails) {
  const p = await ctx.newPage();
  await p.setContent(html(items));
  const m = await p.evaluate(() => [...document.querySelectorAll('li')].map((li) => { const a = li.firstElementChild.getBoundingClientRect(); const af = getComputedStyle(li, '::after'); return { top: Math.round(a.top), left: Math.round(a.left), w: Math.round(a.width), h: Math.round(a.height), sep: af.content }; }));
  console.log('crumb', n, JSON.stringify(m));
  await p.screenshot({ path: `${OUT}/crumb-${n}-360.png` });
  await p.close();
}
await ctx.close();

// keyboard: tab order and focus ring inside header, open menu, footer
const kctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
const kp = await kctx.newPage();
await kp.goto(BASE + '/about/', { waitUntil: 'networkidle' });
const seq = [];
for (let i = 0; i < 7; i++) {
  await kp.keyboard.press('Tab');
  seq.push(await kp.evaluate(() => { const e = document.activeElement; const c = getComputedStyle(e); return `${e.tagName}:${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 14)}|${c.outlineStyle} ${c.outlineWidth} ${c.outlineColor}`; }));
  if (i === 2) { await kp.keyboard.press('Enter'); seq.push('--Enter on summary, open=' + await kp.evaluate(() => document.querySelector('details.menu').open)); }
}
console.log('KEYS', seq.join('\n'));
await kp.screenshot({ path: `${OUT}/menu-keyboard-360.png`, clip: { x: 0, y: 0, width: 360, height: 360 } });
await kctx.close();
await browser.close();
