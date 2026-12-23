// L8-2 look: measures the built policy pages against the approved mockup at 390 and 1280 px.
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
const BASE = process.env.BASE ?? 'http://localhost:4481';
const mock = pathToFileURL('docs/design/mockups/policies.html').href;
const probe = () => {
  const root = document.querySelector('main .prose');
  const s = (el, extra = []) => {
    if (!el) return null;
    const c = getComputedStyle(el), r = el.getBoundingClientRect(), o = root.getBoundingClientRect();
    const out = `x${Math.round(r.x)} w${Math.round(r.width)} h${Math.round(r.height)} ${c.fontSize}/${c.lineHeight} ${c.fontWeight} ${c.fontFamily.split(',')[0]} col ${c.color} bg ${c.backgroundColor}`;
    return out + extra.map((k) => ` ${k}=${c[k]}`).join('');
  };
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  const q = (x) => root.querySelector(x);
  const h1 = q('h1'), h2s = root.querySelectorAll(':scope > h2'), upd = h1.nextElementSibling, seller = q('.seller'), ask = seller.nextElementSibling;
  return {
    prose: s(root), pill: s(q('.pnav a'), ['borderTopWidth', 'borderRadius', 'paddingLeft']), pillCur: s(q('.pnav a[aria-current]')),
    h1: s(h1), updated: s(upd), h2: s(h2s[0]), p: s(h2s[0]?.nextElementSibling), owner: s(q('.owner'), ['borderTopStyle', 'paddingLeft']),
    seller: s(seller, ['paddingTop', 'borderRadius']), sellerH2: s(q('.seller h2')), dt: s(q('.seller dt')), dd: s(q('.seller dd')),
    ask: s(ask, ['borderTopWidth', 'borderRadius']),
    gaps: { topToNav: Math.round(q('.pnav').getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().bottom), navH1: gap(q('nav[aria-label="Policies"]'), h1), h1Upd: gap(h1, upd), updH2: gap(upd, h2s[0]), h2P: gap(h2s[0], h2s[0]?.nextElementSibling), pH2: gap(h2s[1]?.previousElementSibling, h2s[1]), bodySeller: gap(seller.previousElementSibling, seller), sellerAsk: gap(seller, ask), pillGap: (() => { const a = root.querySelectorAll('.pnav a'); return Math.round(a[1].getBoundingClientRect().left - a[0].getBoundingClientRect().right); })() },
  };
};
const browser = await chromium.launch();
for (const width of [390, 1280]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(mock); await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(probe);
  await page.goto(`${BASE}/shipping-returns/`); await page.evaluate(() => document.fonts.ready);
  const b = await page.evaluate(probe);
  console.log(`\n=== ${width}`);
  for (const k of Object.keys(m)) if (k !== 'gaps') console.log(m[k] === b[k] ? `${k} SAME ${m[k]}` : `${k}\n  mock  ${m[k]}\n  built ${b[k]}`);
  console.log('gaps mock ', JSON.stringify(m.gaps)); console.log('gaps built', JSON.stringify(b.gaps));
  // shared parts, line breaks of the markers, head tags
  for (const path of ['/shipping-returns/', '/privacy/', '/terms/', '/contact/', '/about/']) {
    const res = await page.goto(BASE + path); await page.evaluate(() => document.fonts.ready);
    const info = await page.evaluate(() => {
      const hash = (t) => { let h = 0; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; };
      const meta = (n) => document.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.content;
      return {
        header: hash(document.querySelector('header').innerText), footer: hash(document.querySelector('footer').innerHTML),
        title: document.title, desc: meta('description'), ogT: meta('og:title'), ogD: meta('og:description'), ogU: meta('og:url'), ogI: meta('og:image'), tw: meta('twitter:card'), canon: document.querySelector('link[rel=canonical]')?.href, robots: meta('robots'),
        owners: [...document.querySelectorAll('main .owner')].map((e) => `${e.getClientRects().length}L w${Math.round(Math.max(...[...e.getClientRects()].map((r) => r.right)))}`).join(' '),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    console.log(path, res.status(), JSON.stringify(info));
    if (width === 390 || path === '/terms/') await page.screenshot({ path: `test-results/l8-2-look/${path.replaceAll('/', '')}-${width}.png`, fullPage: true });
  }
  if (width === 390) { await page.goto(mock); await page.screenshot({ path: 'test-results/l8-2-look/mock-390.png', clip: { x: 0, y: 0, width: 390, height: 1400 }, fullPage: true }); }
  await page.close();
}
await browser.close();
