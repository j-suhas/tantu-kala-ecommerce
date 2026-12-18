// F-4 measurement script. Run: node work/F-4/measure.mjs (needs `npx astro preview --port 4391` serving dist).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const out = 'work/F-4/shots/';
mkdirSync(out, { recursive: true });
const base = 'http://127.0.0.1:4391';
const browser = await chromium.launch();
const pages = ['/', '/about/', '/cart/', '/contact/', '/shipping-returns/', '/products/pearl-shell-rakhi/', '/404.html'];
const res = [];
for (const w of [320, 360, 412, 768]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 700 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  for (const u of pages) {
    await page.goto(base + u);
    const closed = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    await page.click('summary.hdr-btn');
    const open = await page.evaluate(() => {
      const links = [...document.querySelectorAll('.menu-panel a, #cart-link, summary.hdr-btn, footer a')].map((a) => { const r = a.getBoundingClientRect(); return [a.textContent.trim().slice(0, 12), Math.round(r.height), Math.round(r.width)]; });
      const panel = document.querySelector('.menu-panel').getBoundingClientRect();
      const visible = [...document.querySelectorAll('.menu-panel a')].every((a) => a.getBoundingClientRect().height > 0);
      return { sw: document.documentElement.scrollWidth, small: links.filter((l) => l[1] < 44), panelW: Math.round(panel.width), visible, header: Math.round(document.querySelector('header').getBoundingClientRect().height) };
    });
    res.push({ w, u, closed, open });
    if (u === '/' && (w === 360 || w === 320)) await page.screenshot({ path: `${out}menu-open-${w}.png` });
  }
  await page.goto(base + '/');
  await page.screenshot({ path: `${out}home-${w}.png`, fullPage: true });
  await ctx.close();
}
for (const r of res) console.log(r.w, r.u, 'closed sw/cw', r.closed.sw, r.closed.cw, '| open sw', r.open.sw, 'panelW', r.open.panelW, 'linksVisible', r.open.visible, 'header h', r.open.header, '<44:', JSON.stringify(r.open.small));

for (const mode of ['rootfont', 'zoom']) {
  for (const w of [320, 360]) {
    const ctx = await browser.newContext({ viewport: { width: mode === 'zoom' ? w * 2 : w, height: 700 } });
    const page = await ctx.newPage();
    for (const u of ['/', '/cart/', '/about/']) {
      await page.goto(base + u);
      await page.addStyleTag({ content: mode === 'rootfont' ? 'html{font-size:200% !important}' : 'html{zoom:2}' });
      await page.evaluate(() => { const c = document.querySelector('#cart-count'); c.hidden = false; c.textContent = '12'; });
      const m = await page.evaluate(() => {
        const q = (s) => document.querySelector(s).getBoundingClientRect();
        const logo = q('.logo'), act = q('.hdr-actions'), menu = q('summary.hdr-btn'), cart = q('#cart-link');
        const logoEl = document.querySelector('.logo');
        const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, logoCut: logoEl.scrollWidth > logoEl.clientWidth, logoW: Math.round(logo.width), logoVsActions: overlap(logo, act), menuVsCart: overlap(menu, cart), headerH: Math.round(q('header').height) };
      });
      console.log('200%', mode, w, u, JSON.stringify(m));
      if (u === '/' && w === 320) await page.screenshot({ path: `${out}zoom200-${mode}-${w}.png` });
    }
    await ctx.close();
  }
}
await browser.close();
