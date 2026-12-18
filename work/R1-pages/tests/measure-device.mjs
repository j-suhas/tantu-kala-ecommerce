// Device tester helper: widths, tap targets, text sizes, broken images, 200% text.
// Usage: node work/R1-pages/tests/measure.mjs <baseURL> [scale]   (scale = 1 or 2)
import { chromium, devices } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:4375';
const scale = Number(process.argv[3] ?? 1);
const pages = [
  '/', '/shop/', '/shop/rakhis/', '/shop/jewellery/', '/shop/gifts-combos/',
  '/occasions/raksha-bandhan/', '/occasions/diwali/',
  '/products/evil-eye-flower-rakhi-blue/', '/products/pastel-flower-rakhi-blue/',
  '/about/', '/contact/', '/this-page-does-not-exist/',
];
const widths = scale === 2 ? [360] : [320, 360, 412, 768, 1280];

const browser = await chromium.launch();
const out = [];
for (const w of widths) {
  const ctx = await browser.newContext(
    w >= 1280
      ? { viewport: { width: w, height: 800 } }
      : { ...devices['Pixel 7'], viewport: { width: w, height: 800 } },
  );
  for (const p of pages) {
    const page = await ctx.newPage();
    await page.goto(base + p, { waitUntil: 'load' });
    if (scale === 2) await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    // scroll through so lazy images load
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(500);
    if (process.argv[4] === 'open') {
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => d.setAttribute('open', '')));
      await page.waitForTimeout(200);
    }
    const r = await page.evaluate(() => {
      const vis = (el) => {
        const cd = el.closest('details:not([open])');
        if (cd && !(el.closest('summary') && el.closest('summary').parentElement === cd)) return false;
        const cs = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        return cs.visibility !== 'hidden' && cs.display !== 'none' && b.width > 0 && b.height > 0;
      };
      const d = document.documentElement;
      const res = { sw: d.scrollWidth, cw: d.clientWidth, bodySw: document.body.scrollWidth };
      // tap targets
      const small = [];
      document.querySelectorAll('a[href], button, input, select, textarea, summary, [role=button], [tabindex="0"]').forEach((el) => {
        if (!vis(el)) return;
        if (el.closest('[hidden]')) return;
        const b = el.getBoundingClientRect();
        if (el.matches('a.skip-link, .skip')) return;
        if (b.height < 43.5 || b.width < 43.5) {
          small.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${(el.className || '').toString().split(' ')[0]} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(b.width)}x${Math.round(b.height)}`);
        }
      });
      res.small = small;
      // text sizes
      const tiny = new Map();
      const body = new Map();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const t = n.textContent.trim();
        if (!t) continue;
        const el = n.parentElement;
        if (!el || !vis(el) || el.closest('script,style,noscript,[hidden]')) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        const key = `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} ${fs}px`;
        if (fs < 12) tiny.set(key, (tiny.get(key) ?? t.slice(0, 20)));
        else if (fs < 16 && el.closest('p, li') && !el.closest('a, button, nav, footer, label, figcaption, .card, [class*=card]')) body.set(key, t.slice(0, 20));
      }
      res.under12 = [...tiny].map(([k, v]) => `${k} "${v}"`);
      res.bodyUnder16 = [...body].map(([k, v]) => `${k} "${v}"`);
      const inputs = [];
      document.querySelectorAll('input, select, textarea').forEach((el) => {
        if (!vis(el)) return;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 16) inputs.push(`${el.tagName.toLowerCase()}#${el.id} ${fs}px`);
      });
      res.inputUnder16 = inputs;
      // broken images
      res.imgs = document.images.length;
      res.brokenImgs = [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src);
      res.imgNoSize = [...document.images].filter((i) => !(i.getAttribute('width') && i.getAttribute('height')) && !getComputedStyle(i).aspectRatio.match(/\d/) ).map((i) => (i.getAttribute('src') || '').slice(-40));
      // header height
      const h = document.querySelector('header');
      res.headerH = h ? Math.round(h.getBoundingClientRect().height) : null;
      // overlaps among interactive elements
      const items = [...document.querySelectorAll('a[href], button, input, select')].filter((e) => vis(e) && !e.closest('[hidden]'));
      const over = [];
      for (let i = 0; i < items.length && over.length < 5; i++) {
        for (let j = i + 1; j < items.length; j++) {
          if (items[i].contains(items[j]) || items[j].contains(items[i])) continue;
          const a = items[i].getBoundingClientRect(), b = items[j].getBoundingClientRect();
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > 2 && oy > 2) over.push(`${(items[i].textContent || '').trim().slice(0, 15)} x ${(items[j].textContent || '').trim().slice(0, 15)} (${Math.round(ox)}x${Math.round(oy)})`);
        }
      }
      res.overlaps = over;
      return res;
    });
    out.push({ w, p, status: 'ok', ...r });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
for (const r of out) {
  const flags = [];
  if (r.sw > r.cw) flags.push(`OVERFLOW ${r.sw}>${r.cw}`);
  if (r.small.length) flags.push(`small(${r.small.length}): ${[...new Set(r.small)].slice(0, 6).join(' | ')}`);
  if (r.under12.length) flags.push(`<12px: ${r.under12.join(' | ')}`);
  if (r.bodyUnder16.length) flags.push(`body<16: ${r.bodyUnder16.join(' | ')}`);
  if (r.inputUnder16.length) flags.push(`input<16: ${r.inputUnder16.join(' | ')}`);
  if (r.brokenImgs.length) flags.push(`BROKEN IMG: ${r.brokenImgs.join(',')}`);
  if (r.imgNoSize.length) flags.push(`img no w/h/aspect: ${r.imgNoSize.length}`);
  if (r.overlaps.length) flags.push(`overlap: ${r.overlaps.join(' | ')}`);
  console.log(`[${r.w}] ${r.p} imgs=${r.imgs} header=${r.headerH} sw=${r.sw}/${r.cw} :: ${flags.join(' ;; ') || 'clean'}`);
}
