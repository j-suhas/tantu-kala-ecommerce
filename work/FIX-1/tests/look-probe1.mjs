// look probe 1: stale bag note, rows at large text, tap targets, dark/light. Slot 5: site 4371.
// Run: TK_UAT_SLOT=5 node work/FIX-1/tests/look-probe1.mjs   (server: node scripts/uat/uat.mjs --ci --offline)
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const BASE = 'http://localhost:4371';
const OUT = 'work/FIX-1/tests/shots';
fs.mkdirSync(OUT, { recursive: true });

const bag = [
  { slug: 'flower-rakhi-red-mustard', name: 'Classic Flower Rakhi — Deep Red & Mustard', price: 100, qty: 2, image: 'x' },
  { slug: 'pastel-flower-rakhi-blue', name: 'Pastel Flower Rakhi — Blue & White', price: 99, qty: 1, image: 'x' },
  { slug: 'ghost-rakhi', name: 'Ghost Rakhi', price: 50, qty: 1, image: 'x' },
  { slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti Crochet Bracelet Rakhi — Terracotta & Ivory', price: 139, qty: 3, image: 'x' },
];

const browser = await chromium.launch();
const report = [];
for (const [w, h] of [[360, 800], [412, 915]]) {
  for (const scheme of ['light', 'dark']) {
    for (const pct of [100, 150, 200]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
      await page.addInitScript((b) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); sessionStorage.setItem('seeded', '1'); } }, bag);
      await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: `astro-dev-toolbar{display:none!important} html{font-size:${pct}%}` });
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const note = document.getElementById('cart-note');
        const rows = [...document.querySelectorAll('#cart-items > li')].map((li) => {
          const card = li.getBoundingClientRect();
          const q = li.querySelector('.qty').getBoundingClientRect();
          const r = li.querySelector('.remove').getBoundingClientRect();
          return { card: [Math.round(card.left), Math.round(card.right)], qtyBox: [Math.round(q.width), Math.round(q.height)], qtyRight: Math.round(q.right), remove: [Math.round(r.width), Math.round(r.height)], removeRight: Math.round(r.right), removeTop: Math.round(r.top - card.top) };
        });
        const cs = getComputedStyle(note);
        return {
          noteText: note.innerText,
          noteHidden: note.classList.contains('hidden'),
          noteBox: note.getBoundingClientRect().toJSON(),
          noteColor: cs.color, noteBg: cs.backgroundColor, noteFont: cs.fontSize,
          rows,
          hScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      report.push({ w, scheme, pct, ...m });
      await page.screenshot({ path: `${OUT}/cart-${w}-${scheme}-${pct}.png`, fullPage: false });
      await ctx.close();
    }
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/probe1.json`, JSON.stringify(report, null, 1));
for (const r of report) console.log(r.w, r.scheme, r.pct, 'hScroll', r.hScroll, 'rows', JSON.stringify(r.rows.map((x) => ({ qty: x.qtyBox, rm: x.remove, rmRight: x.removeRight, top: x.removeTop }))));
console.log(report[0].noteText);
console.log(report[0].noteColor, report[0].noteBg, report[0].noteFont);
