// Probe 3 (tk-test-device, F-4): footer/header/menu ring vs own surroundings (waits for smooth scroll),
// skip link at 200 % zoom layout (180 px), Space/Escape on the menu, header text under root font 200 %,
// bfcache/back with menu open.
import { chromium } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4379';
const browser = await chromium.launch();
const out = {};
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const nums = (s) => s.match(/[\d.]+/g).map(Number);

// A. ring vs the background of the nearest opaque ancestor, for every header/menu/footer stop (menu open)
for (const w of [360, 1366]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base + '/about/');
  const rows = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(i < 8 ? 60 : 500);
    const s = await page.evaluate(() => {
      const a = document.activeElement; if (a === document.body) return null;
      const cs = getComputedStyle(a);
      let bg = null; for (let e = a.parentElement; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/rgba\(.*, 0\)|transparent/.test(c)) { bg = c; break; } }
      const r = a.getBoundingClientRect();
      return { area: a.closest('footer') ? 'footer' : a.closest('.menu-panel') ? 'menu' : a.closest('header') ? 'header' : a.className.includes('skip') ? 'skip' : 'main', text: (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 20), style: cs.outlineStyle, w: cs.outlineWidth, color: cs.outlineColor, off: cs.outlineOffset, bg, visible: r.top >= 0 && r.bottom <= innerHeight, ownBg: cs.backgroundColor };
    });
    if (!s) break;
    if (i === 2) { await page.keyboard.press('Enter'); } // open menu on the summary
    rows.push(s);
  }
  out['ring' + w] = rows.filter((r) => r.area !== 'main').map((r) => `${r.area} "${r.text}" ${r.style} ${r.w} off ${r.off} ring ${r.color} on ${r.bg} => ${ratio(nums(r.color), nums(r.bg)).toFixed(2)}:1 inViewport=${r.visible}`);
  await ctx.close();
}

// B. skip link at 180x400 (= 360x800 at 200 % browser zoom) and 160x400
for (const w of [180, 160]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 400 } });
  const page = await ctx.newPage();
  for (const url of ['/about/', '/contact/']) {
    await page.goto(base + url);
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    out[`skip${w}${url}`] = await page.evaluate(() => { const h = document.querySelector('main h1'); const hd = document.querySelector('header').getBoundingClientRect(); return { h1top: +h.getBoundingClientRect().top.toFixed(1), headerBottom: +hd.bottom.toFixed(1), headerH: +hd.height.toFixed(1), shareOfViewport: +(hd.height / innerHeight * 100).toFixed(0) + '%', scrollMargin: getComputedStyle(document.querySelector('main')).scrollMarginTop }; });
  }
  await ctx.close();
}

// C. keyboard on the menu: Space toggles, Escape does nothing, focus after close
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base + '/about/');
  await page.locator('summary').focus();
  await page.keyboard.press('Space');
  const a = await page.evaluate(() => document.querySelector('details.menu').open);
  await page.keyboard.press('Escape');
  const b = await page.evaluate(() => document.querySelector('details.menu').open);
  await page.keyboard.press('Space');
  const c = await page.evaluate(() => document.querySelector('details.menu').open);
  // tap outside (on page body) with menu open
  await page.keyboard.press('Space');
  await page.mouse.click(180, 600);
  const d = await page.evaluate(() => document.querySelector('details.menu').open);
  // aria: does the summary expose expanded state? role?
  const aria = await page.evaluate(() => { const s = document.querySelector('summary'); return { role: s.getAttribute('role'), label: s.getAttribute('aria-label'), text: s.innerText, accName: s.textContent.replace(/\s+/g, ' ').trim(), nav: document.querySelector('.menu-panel').getAttribute('aria-label') }; });
  out.keyboard = { openAfterSpace: a, openAfterEscape: b, closedAfterSecondSpace: !c, openAfterOutsideClick: d, aria };
  // current page link marked
  await page.goto(base + '/about/');
  out.ariaCurrent = await page.evaluate(() => [...document.querySelectorAll('.menu-panel a')].map((a) => a.textContent + ':' + a.getAttribute('aria-current')));
  // menu state after navigating via link and Back
  await page.locator('summary').click();
  await page.locator('.menu-panel a', { hasText: 'Contact' }).click();
  await page.waitForLoadState();
  await page.goBack();
  out.afterBack = await page.evaluate(() => ({ url: location.pathname, menuOpen: document.querySelector('details.menu').open }));
  await ctx.close();
}

// D. header text under root font 200 % (browsers whose default-size setting moves rem)
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base + '/about/');
  const get = () => page.evaluate(() => ({ logo: getComputedStyle(document.querySelector('.logo')).fontSize, btn: getComputedStyle(document.querySelector('summary')).fontSize, menuLink: (document.querySelector('details.menu').open = true, getComputedStyle(document.querySelector('.menu-panel a')).fontSize), footerLink: getComputedStyle(document.querySelector('footer a')).fontSize, footerH2: getComputedStyle(document.querySelector('footer h2')).fontSize, body: getComputedStyle(document.body).fontSize, hdrH: document.querySelector('header').getBoundingClientRect().height }));
  out.fontNormal = await get();
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  out.font200 = await get();
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
