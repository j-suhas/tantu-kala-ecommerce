// Probe 6 (tk-test-device, F-3): cart input focus, sticky header vs skip-link target, reduced motion,
// browser default font size (rem vs px), 200% zoom overflow, dark mode, 320 px floor.
// Run: node probe-misc.mjs [baseUrl]
import { chromium, webkit, devices } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4375';
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/cart/', '/contact/', '/about/', '/shipping-returns/', '/no-such-page/'];
const browser = await chromium.launch();
const ctxOpts = { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } };

// 1. cart: focus ring of each form field (programmatic focus after Tab so :focus-visible applies)
{
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.goto(base + '/products/pastel-rainbow-rakhi/');
  await page.locator('.add-to-cart').first().click();
  await page.goto(base + '/cart/');
  const names = ['name', 'phone', 'address', 'pincode', 'city'];
  for (const n of names) {
    const loc = page.locator(`[name="${n}"]`).first();
    await loc.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab'); // arrives by keyboard => :focus-visible
    const r = await loc.evaluate((e) => { const cs = getComputedStyle(e); const w = e.parentElement; const wc = getComputedStyle(w); return { focused: document.activeElement === e, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, wrapper: w.tagName + '.' + String(w.className).slice(0, 50), wrapperFocusWithinRing: wc.boxShadow + ' | ' + wc.outline, border: cs.borderTopColor + ' ' + cs.borderTopWidth }; });
    console.log('cart field', n, JSON.stringify(r));
  }
  await ctx.close();
}

// 2. sticky header vs skip-link target + first focus
{
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.goto(base + '/about/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const hdr = document.querySelector('header'); const hs = getComputedStyle(hdr);
    const h1 = document.querySelector('main h1'); const m = document.querySelector('main');
    return { headerPos: hs.position, headerBottom: Math.round(hdr.getBoundingClientRect().bottom), mainTop: Math.round(m.getBoundingClientRect().top), h1Top: h1 && Math.round(h1.getBoundingClientRect().top), scrollMarginTop: getComputedStyle(m).scrollMarginTop };
  });
  console.log('skip target vs sticky header', JSON.stringify(r));
  await ctx.close();
}

// 3. reduced motion: which animations/transitions still run?
for (const rm of ['no-preference', 'reduce']) {
  const ctx = await browser.newContext({ ...ctxOpts, reducedMotion: rm });
  const page = await ctx.newPage();
  await page.goto(base + '/products/pastel-rainbow-rakhi/');
  const r = await page.evaluate(() => {
    const t = [];
    for (const e of document.querySelectorAll('*')) { const cs = getComputedStyle(e); const dur = parseFloat(cs.transitionDuration) || 0; if (dur > 0 && cs.transitionProperty !== 'none') t.push(e.tagName.toLowerCase() + '.' + String(e.className).split(' ').slice(0, 2).join('.') + ' ' + cs.transitionProperty.slice(0, 30) + ' ' + cs.transitionDuration); }
    const uniq = [...new Set(t)];
    return { smooth: getComputedStyle(document.documentElement).scrollBehavior, transitions: uniq.length, sample: uniq.slice(0, 5), animations: [...document.getAnimations()].length };
  });
  console.log('reducedMotion=' + rm, JSON.stringify(r));
  await ctx.close();
}

// 4. browser default font size 32px (= user "font size: very large" / 200%): does text follow? (simulated by html font-size)
for (const pct of [100, 150, 200]) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.goto(base + '/products/pastel-rainbow-rakhi/');
  await page.addStyleTag({ content: `html{font-size:${pct}% !important}` });
  const r = await page.evaluate(() => {
    const px = (s) => Math.round(parseFloat(getComputedStyle(document.querySelector(s)).fontSize) * 10) / 10;
    return { body: px('body'), h1: px('main h1'), h3: document.querySelector('h3') ? px('h3') : null, smallTextSm: px('main .text-sm'), pRem: px('main p') };
  });
  console.log(`default font size ${pct}%`, JSON.stringify(r));
  await ctx.close();
}

// 5. 200% zoom (180 css px wide) and 320 px floor: horizontal overflow per page
for (const w of [320, 180]) {
  const ctx = await browser.newContext({ ...ctxOpts, viewport: { width: w, height: 700 } });
  const page = await ctx.newPage();
  for (const url of pages) {
    if (url === '/cart/') { await page.goto(base + '/products/pastel-rainbow-rakhi/'); await page.locator('.add-to-cart').first().click(); }
    await page.goto(base + url);
    const r = await page.evaluate(() => {
      const de = document.documentElement; const wide = [];
      for (const e of document.body.querySelectorAll('*')) { const b = e.getBoundingClientRect(); if (b.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && b.width > 0) wide.push(e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30) + ' right=' + Math.round(b.right)); }
      return { scrollW: de.scrollWidth, innerW: innerWidth, overflow: de.scrollWidth > innerWidth + 1, wide: wide.slice(0, 3) };
    });
    console.log(`width ${w}`, url, JSON.stringify(r));
  }
  await ctx.close();
}

// 6. dark mode: does the page react? (colour-scheme)
{
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto(base + '/cart/');
  const r = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, scheme: getComputedStyle(document.documentElement).colorScheme, darkMq: matchMedia('(prefers-color-scheme: dark)').matches }));
  console.log('dark mode', JSON.stringify(r));
  await ctx.close();
}
await browser.close();

// 7. iPhone WebKit: fonts, no console errors, skip link
{
  const wk = await webkit.launch();
  const ctx = await wk.newContext(devices['iPhone 14']);
  const page = await ctx.newPage();
  const msgs = []; const reqs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) msgs.push(m.text().slice(0, 200)); });
  page.on('response', (r) => reqs.push(r.url().replace(base, '')));
  await page.goto(base + '/');
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => ({ fonts: [...document.fonts].map((f) => f.family + ':' + f.status).join(' '), h1: getComputedStyle(document.querySelector('h1')).fontFamily, body: getComputedStyle(document.body).fontFamily }));
  console.log('iPhone WebKit /', JSON.stringify({ ...r, fontReqs: reqs.filter((u) => u.includes('/fonts/')), console: msgs }));
  await wk.close();
}
