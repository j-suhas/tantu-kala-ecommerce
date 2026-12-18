// Device tester: dark mode (prefers-color-scheme) and reduced motion on the page set. Usage: node modes.mjs <baseURL>
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const pages = ['/', '/shop/', '/shop/jewellery/', '/occasions/diwali/', '/products/evil-eye-flower-rakhi-blue/', '/products/pastel-flower-rakhi-blue/', '/about/', '/contact/', '/cart/', '/this-page-does-not-exist/'];
const b = await chromium.launch();

const probe = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
  const lum = ([r, g, bl]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl); };
  const bgOf = (el) => {
    let acc = [255, 255, 255];
    const stack = [];
    for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } }
    for (const c of stack.reverse()) acc = acc.map((v, i) => c[i] * c[3] + v * (1 - c[3]));
    return acc;
  };
  let min = 99, worst = '';
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    if (el.closest('script,style,noscript,[hidden],.sr,.sr-only,details:not([open]) > :not(summary)')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const fg = parse(cs.color);
    const bg = bgOf(el);
    const a = fg[3];
    const f2 = [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a));
    const L1 = lum(f2), L2 = lum(bg);
    const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (cr < min) { min = cr; worst = `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} "${t.slice(0, 20)}" fg=${cs.color} bg=rgb(${bg.map(Math.round)})`; }
  }
  const body = getComputedStyle(document.body);
  return { min: Math.round(min * 100) / 100, worst, bodyBg: body.backgroundColor, bodyFg: body.color, scheme: getComputedStyle(document.documentElement).colorScheme };
};

console.log('=== color scheme: light vs dark');
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, colorScheme: scheme });
  for (const p of pages) {
    const page = await ctx.newPage();
    await page.goto(base + p);
    await page.waitForTimeout(300);
    const r = await page.evaluate(probe);
    console.log(`${scheme} ${p} min=${r.min} bodyBg=${r.bodyBg} fg=${r.bodyFg} color-scheme=${r.scheme} worst=${r.worst}`);
    await page.close();
  }
  await ctx.close();
}

console.log('=== reduced motion: running animations, smooth scroll, transitions');
for (const rm of ['no-preference', 'reduce']) {
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, reducedMotion: rm });
  for (const p of pages) {
    const page = await ctx.newPage();
    await page.goto(base + p);
    await page.waitForTimeout(500);
    // hover/focus-free: count animations and long transitions, and smooth scrolling
    const r = await page.evaluate(() => {
      const anims = document.getAnimations().filter((a) => a.playState === 'running').map((a) => (a.animationName || a.transitionProperty || 'x'));
      const sb = getComputedStyle(document.documentElement).scrollBehavior;
      let trans = 0;
      document.querySelectorAll('*').forEach((e) => { const d = getComputedStyle(e).transitionDuration; if (d && d.split(',').some((x) => parseFloat(x) > 0)) trans++; });
      return { anims: [...new Set(anims)].join(','), sb, trans };
    });
    console.log(`${rm} ${p} runningAnimations=[${r.anims}] scroll-behavior=${r.sb} elementsWithTransition=${r.trans}`);
    await page.close();
  }
  await ctx.close();
}
await b.close();
