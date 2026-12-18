// F-3 focus, skip link, images, reduced motion, sticky bars. TK_UAT_SLOT=6 node work/F-3/tests/look-focus.mjs <outDir>
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = 'http://localhost:4381';
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const parse = (c) => c.match(/[\d.]+/g).map(Number);
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return +((h + 0.05) / (l + 0.05)).toFixed(2); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: false });
const page = await ctx.newPage();
await page.goto(BASE + '/', { waitUntil: 'networkidle' });

// 1. skip link: first Tab
await page.keyboard.press('Tab');
const skip = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return { text: e.textContent, top: r.top, left: r.left, bg: s.backgroundColor, color: s.color, outline: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor }; });
console.log('skip', JSON.stringify(skip));
await page.screenshot({ path: out + '/focus-skip.png', clip: { x: 0, y: 0, width: 360, height: 200 } });

// 2. tab through every focusable; for each, compare outline colour to the actual surrounding background
const rows = [];
for (let i = 0; i < 80; i++) {
  await page.keyboard.press('Tab');
  const r = await page.evaluate(() => {
    const e = document.activeElement; if (!e || e === document.body) return null;
    const s = getComputedStyle(e);
    const parse = (c) => c.match(/[\d.]+/g).map(Number);
    let bg = [250, 243, 231];
    for (let p = e.parentElement; p; p = p.parentElement) { const c = parse(getComputedStyle(p).backgroundColor); if ((c[3] ?? 1) >= 1 && c.length >= 3 && !(c[0] === 0 && c[1] === 0 && c[2] === 0 && c[3] === 0)) { bg = c.slice(0, 3); break; } }
    const rect = e.getBoundingClientRect();
    return { tag: e.tagName, text: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 22), outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} off ${s.outlineOffset}`, ocolor: s.outlineColor, bg, y: Math.round(rect.top + scrollY), cls: String(e.className).slice(0, 30) };
  });
  if (!r) break;
  const oc = parse(r.ocolor).slice(0, 3);
  r.contrast = ratio(oc, r.bg);
  rows.push(r);
}
const bad = rows.filter((r) => r.contrast < 3);
console.log('focusables', rows.length, 'ring contrast <3:', bad.length);
bad.forEach((r) => console.log('  BAD', JSON.stringify(r)));
console.log('sample', JSON.stringify(rows[2]), JSON.stringify(rows[Math.floor(rows.length / 2)]));
// screenshot one footer link focus
await page.evaluate(() => document.querySelector('footer a').focus());
await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
const fa = await page.locator('footer a').first();
await fa.scrollIntoViewIfNeeded();
await page.screenshot({ path: out + '/focus-footer.png' });

// 2b. footer links: keyboard-focus each (Shift+Tab from the top wraps to the end) and compare ring to footer background
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
const fr = [];
for (let i = 0; i < 12; i++) {
  await page.keyboard.press('Shift+Tab');
  const r = await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); const inFooter = !!e.closest('footer'); const fb = inFooter ? getComputedStyle(e.closest('footer')).backgroundColor : null; return { inFooter, text: e.textContent.trim().slice(0, 20), outline: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor, footerBg: fb }; });
  fr.push(r);
}
const ff = fr.filter((r) => r.inFooter);
console.log('footer focus rows', ff.length, JSON.stringify(ff.slice(0, 3)));
if (ff.length) console.log('footer ring contrast vs footer bg', ratio(parse(ff[0].outline.split(/ (?=rgb)/)[1]).slice(0, 3), parse(ff[0].footerBg).slice(0, 3)));
await page.screenshot({ path: out + '/focus-footer-kbd.png' });

// 3. images: any broken after scrolling the full page?
await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
await page.waitForTimeout(800);
const imgs = await page.evaluate(() => [...document.images].map((i) => ({ src: i.currentSrc.split('/').slice(-2).join('/'), ok: i.complete && i.naturalWidth > 0, alt: i.alt })));
console.log('images', imgs.length, 'broken', JSON.stringify(imgs.filter((i) => !i.ok)));
console.log('empty alt', imgs.filter((i) => !i.alt).length);

// 4. hover/link states on product page
await page.goto(BASE + '/products/moti-bracelet-rakhi-terracotta/', { waitUntil: 'networkidle' });
const link = page.locator('a', { hasText: 'Go to cart' });
const before = await link.evaluate((e) => getComputedStyle(e).color);
await link.hover();
const after = await link.evaluate((e) => getComputedStyle(e).color);
console.log('link', before, '->hover', after, 'underline', await link.evaluate((e) => getComputedStyle(e).textDecorationLine));
const navA = page.locator('header nav a:visible').first();
const nb = await navA.evaluate((e) => getComputedStyle(e).color); await navA.hover(); const na = await navA.evaluate((e) => getComputedStyle(e).color);
console.log('nav', nb, '->', na, 'underline', await navA.evaluate((e) => getComputedStyle(e).textDecorationLine));
const btn = page.locator('.btn-accent.add-to-cart').first();
await btn.hover(); await page.screenshot({ path: out + '/hover-btn.png', clip: { x: 0, y: 700, width: 360, height: 100 } });
await btn.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
console.log('btn focus', await btn.evaluate((e) => { const s = getComputedStyle(e); return s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor + ' ' + s.outlineOffset; }));
await page.screenshot({ path: out + '/focus-btn.png' });

// 5. sticky bars on product page at viewport scroll: count fixed elements and overlap
const fixed = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().height > 0).map((e) => ({ id: e.id, cls: String(e.className).slice(0, 40), h: Math.round(e.getBoundingClientRect().height), top: Math.round(e.getBoundingClientRect().top) })));
console.log('fixed product', JSON.stringify(fixed));

// 6. reduced motion: transitions/animations
const rm = await browser.newContext({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' });
const rp = await rm.newPage();
await rp.goto(BASE + '/', { waitUntil: 'networkidle' });
console.log('reduced: scroll-behavior', await rp.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior));
console.log('no-pref: scroll-behavior', await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior));

// 7. cart page pay bar vs inputs (real viewport, scrolled)
const cp = await ctx.newPage();
await cp.addInitScript(() => localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti', price: 126, qty: 2, image: 'x' }])));
await cp.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
await cp.locator('input[name="phone"], #phone').first().focus().catch(() => {});
await cp.keyboard.press('Tab'); await cp.keyboard.press('Tab'); await cp.keyboard.press('Tab');
await cp.screenshot({ path: out + '/cart-tabbed.png' });
const covered = await cp.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { active: e.name || e.id || e.tagName, y: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, topEl: top && (top.id || top.className.toString().slice(0, 30) || top.tagName), isSelf: top === e }; });
console.log('cart focus', JSON.stringify(covered));
await browser.close();
