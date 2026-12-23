// F-3 device tester (tk-test-device): permanent tests for the Major findings of work/F-3/tests/device.md.
// Each test FAILS on task/F-3-lead and should pass once the finding is fixed. Names carry the finding id.
import { test, expect } from '@playwright/test';

// F3-DEV-1: font budget. Brief acceptance: "total font bytes shipped on the home page stay under 100 KB
// (latin files only, unless a character needs latin-ext)". The rupee sign is in the latin-ext unicode-range
// and is on every page (promo bar, every price), so latin-ext is fetched everywhere.
test('F3-DEV-1 home page ships under 100 KB of font files and does not fetch latin-ext', async ({ page }) => {
  const fonts = [];
  page.on('response', async (r) => {
    if (r.url().includes('/fonts/') && r.url().endsWith('.woff2')) fonts.push({ url: new URL(r.url()).pathname, bytes: (await r.body()).length });
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const total = fonts.reduce((a, f) => a + f.bytes, 0);
  expect(fonts.filter((f) => f.url.includes('latin-ext')).map((f) => f.url), 'latin-ext files fetched on a plain English page').toEqual([]);
  expect(total, `font bytes on home: ${JSON.stringify(fonts)}`).toBeLessThanOrEqual(100 * 1024);
});

// F3-DEV-2: the focus ring is the umber token; the footer background is also umber, so the ring is invisible
// (1:1) on every footer link of every page. WCAG 2.4.7 / 1.4.11 need 3:1.
test('F3-DEV-2 keyboard focus ring is visible (3:1) on every footer link', async ({ page }) => {
  await page.goto('/about/');
  const links = await page.locator('footer a').count();
  expect(links).toBeGreaterThan(0);
  const results = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || !a.closest('footer')) return null;
      const parse = (s) => { const p = s.match(/[\d.]+/g).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      let bg = null;
      for (let e = a.parentElement; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a === 1) { bg = c; break; } }
      const ring = parse(getComputedStyle(a).outlineColor);
      const [x, y] = [lum(ring), lum(bg)];
      return { text: a.textContent.trim().slice(0, 20), style: getComputedStyle(a).outlineStyle, cr: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) };
    });
    if (r) results.push(r);
  }
  expect(results.length, 'footer links reached by Tab').toBeGreaterThan(0);
  for (const r of results) expect(r.cr, `focus ring on footer link "${r.text}" vs footer background`).toBeGreaterThanOrEqual(3);
});

// F3-DEV-3: the skip link jumps to #main, but the sticky header (about 92 px) then covers the top of main,
// so the page title is hidden right after using it (WCAG 2.4.11 focus not obscured; the skip link is new in F-3).
test('F3-DEV-3 after the skip link the page title is not hidden behind the sticky header', async ({ page }) => {
  await page.goto('/about/');
  await page.keyboard.press('Tab');
  await expect(page.locator('a.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#main');
  await page.waitForTimeout(300);
  const pos = await page.evaluate(() => {
    const h = document.querySelector('main h1').getBoundingClientRect();
    const header = document.querySelector('header');
    const hb = getComputedStyle(header).position === 'sticky' || getComputedStyle(header).position === 'fixed' ? header.getBoundingClientRect().bottom : 0;
    return { headingTop: h.top, headerBottom: hb };
  });
  expect(pos.headingTop, `heading top ${pos.headingTop}px, sticky header bottom ${pos.headerBottom}px`).toBeGreaterThanOrEqual(pos.headerBottom);
});
