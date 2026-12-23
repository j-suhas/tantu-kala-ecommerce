// Probe 1+4 (tk-test-device, F-4): menu with JS off and on, five widths, 7 pages.
// Measures: header position/height, tap targets (header, menu, footer), menu panel stacking, content jump,
// keyboard (Tab order, Enter, Space, Escape), sticky while scrolled, horizontal overflow.
// Run: node probe-menu.mjs [baseUrl]   (static server: node ../../../F-3/tests/probes/server.mjs dist 4379)
import { chromium } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4379';
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/about/', '/cart/', '/contact/', '/shipping-returns/', '/no-such-page/'];
const widths = [320, 360, 412, 768, 1366];
const browser = await chromium.launch();
const out = { small: [], overflow: [], menu: [], kbd: [], sticky: [], jump: [] };

for (const js of [false, true]) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, javaScriptEnabled: js, hasTouch: w < 800, isMobile: w < 800 });
    const page = await ctx.newPage();
    for (const url of pages) {
      await page.goto(base + url);
      const tag = `js=${js ? 'on' : 'off'} w=${w} ${url}`;
      const m = await page.evaluate(() => {
        const q = (s) => [...document.querySelectorAll(s)];
        const box = (e) => { const r = e.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), t: +r.top.toFixed(1), l: +r.left.toFixed(1), b: +r.bottom.toFixed(1) }; };
        const hdr = document.querySelector('header.site-header, header');
        const small = [];
        for (const e of q('header a, header summary, header button, footer a')) {
          const r = e.getBoundingClientRect();
          if (r.width === 0) continue;
          if (r.height < 44 || r.width < 44) small.push(`${e.tagName.toLowerCase()} "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20)}" ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
        }
        return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, hdr: box(hdr), pos: getComputedStyle(hdr).position, small, headers: q('header').length, footers: q('footer').length, mainTop: box(document.querySelector('main')).t };
      });
      if (m.small.length) out.small.push({ tag, small: m.small });
      if (m.sw > m.cw) out.overflow.push({ tag, sw: m.sw, cw: m.cw });
      if (m.headers !== 1 || m.footers !== 1) out.overflow.push({ tag, headers: m.headers, footers: m.footers });
      // open the menu by tap/click on the summary
      await page.locator('summary').first().click();
      const o = await page.evaluate(() => {
        const d = document.querySelector('details.menu');
        const panel = d.querySelector('.menu-panel');
        const pr = panel.getBoundingClientRect();
        const links = [...panel.querySelectorAll('a')].map((a) => {
          const r = a.getBoundingClientRect();
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const hit = document.elementFromPoint(cx, cy);
          return { t: a.textContent.trim(), w: +r.width.toFixed(1), h: +r.height.toFixed(1), top: +r.top.toFixed(1), reach: hit === a || a.contains(hit), inView: r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0 };
        });
        return { open: d.open, panel: { l: +pr.left.toFixed(1), r: +pr.right.toFixed(1), t: +pr.top.toFixed(1), b: +pr.bottom.toFixed(1), z: getComputedStyle(panel).zIndex }, links, mainTop: document.querySelector('main').getBoundingClientRect().top, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, hdrH: document.querySelector('header').getBoundingClientRect().height };
      });
      const bad = o.links.filter((l) => !l.reach || l.h < 44 || !l.inView);
      out.menu.push({ tag, open: o.open, links: o.links.length, panelW: +(o.panel.r - o.panel.l).toFixed(1), bad });
      if (Math.abs(o.mainTop - m.mainTop) > 0.5) out.jump.push({ tag, before: m.mainTop, after: o.mainTop });
      if (o.sw > o.cw) out.overflow.push({ tag: tag + ' (menu open)', sw: o.sw, cw: o.cw });
      // close it again by tapping summary
      await page.locator('summary').first().click();
      const closed = await page.evaluate(() => !document.querySelector('details.menu').open);
      if (!closed) out.menu.push({ tag, FAIL: 'menu did not close on second tap' });
    }
    await ctx.close();
  }
}

// Keyboard, JS off and on, 360 px, home: Tab order, Enter, Space, Escape, Tab into links
for (const js of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, javaScriptEnabled: js });
  const page = await ctx.newPage();
  await page.goto(base + '/about/');
  const stops = async (n) => { const a = []; for (let i = 0; i < n; i++) { await page.keyboard.press('Tab'); a.push(await page.evaluate(() => { const e = document.activeElement; return (e.className && String(e.className).split(' ')[0] || e.tagName.toLowerCase()) + ':' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 14); })); } return a; };
  const order1 = await stops(4);
  // focus is now at 4th stop; go back to summary
  await page.goto(base + '/about/');
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); // skip, logo, summary
  const onSummary = await page.evaluate(() => document.activeElement.tagName);
  await page.keyboard.press('Enter');
  const afterEnter = await page.evaluate(() => document.querySelector('details.menu').open);
  await page.keyboard.press('Tab'); // first menu link
  const firstLink = await page.evaluate(() => document.activeElement.textContent.trim());
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  const thirdLink = await page.evaluate(() => document.activeElement.textContent.trim());
  await page.keyboard.press('Tab');
  const afterMenu = await page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim());
  await page.keyboard.press('Escape');
  const afterEsc = await page.evaluate(() => document.querySelector('details.menu').open);
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab');
  const back = await page.evaluate(() => document.activeElement.tagName + ':' + document.activeElement.textContent.trim().slice(0, 10));
  await page.keyboard.press('Space');
  const afterSpace = await page.evaluate(() => document.querySelector('details.menu').open);
  out.kbd.push({ js, order1, onSummary, afterEnterOpen: afterEnter, firstLink, thirdLink, afterMenu, openAfterEscape: afterEsc, backOn: back, openAfterSpaceOnSummary: afterSpace });
  await ctx.close();
}

// Sticky while scrolled; menu open while scrolled; over content
for (const w of [360, 1366]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base + '/products/pastel-rainbow-rakhi/');
  await page.evaluate(() => window.scrollTo(0, 700));
  await page.waitForTimeout(200);
  const s1 = await page.evaluate(() => ({ y: scrollY, hdrTop: document.querySelector('header').getBoundingClientRect().top }));
  await page.locator('summary').first().click();
  const s2 = await page.evaluate(() => { const d = document.querySelector('details.menu'); const a = d.querySelector('.menu-panel a'); const r = a.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + 10, r.top + r.height / 2); return { y: scrollY, open: d.open, linkReach: hit === a || a.contains(hit), panelBottom: d.querySelector('.menu-panel').getBoundingClientRect().bottom }; });
  // click a link in the open menu at scrolled position -> navigates
  await page.locator('.menu-panel a', { hasText: 'About' }).click();
  await page.waitForLoadState();
  const s3 = page.url();
  out.sticky.push({ w, scrolled: s1, menuOpenScrolled: s2, navigatedTo: s3 });
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
