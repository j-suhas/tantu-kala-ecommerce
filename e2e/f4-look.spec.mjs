// F-4 look findings (work/F-4/tests/look.md). Each test fails today and passes once the finding is fixed.
// F4-LOOK-1 is a Major (design-gates Floor 1: "focus not visible on every control"). The others are Minor and
// are included so the lead can promote them cheaply.
import { test, expect } from '@playwright/test';

const lum = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);

test('F4-LOOK-1 footer links show a visible focus ring on the sand footer', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Tab does not stop at links in Safari, unless its owner asks for it');
  await page.goto('/about/');
  const seen = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Shift+Tab'); // from the top this walks backwards from the last footer link
    seen.push(await page.evaluate(() => {
      const e = document.activeElement;
      return { name: e.textContent.trim(), inFooter: !!e.closest('footer'), ring: getComputedStyle(e).outlineColor, w: parseFloat(getComputedStyle(e).outlineWidth), bg: getComputedStyle(document.querySelector('footer.site-footer')).backgroundColor };
    }));
  }
  const links = seen.filter((s) => s.inFooter);
  expect(links.length).toBeGreaterThanOrEqual(8);
  for (const s of links) {
    // WCAG 1.4.11 non-text contrast: 3:1 between the ring and what it sits on
    expect(ratio(rgb(s.ring), rgb(s.bg)), `${s.name}: ring ${s.ring} on footer ${s.bg}`).toBeGreaterThanOrEqual(3);
  }
});

test('F4-LOOK-2 (Minor) the footer email is not broken in the middle of the address at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/about/');
  const lines = await page.evaluate(() => {
    const a = [...document.querySelectorAll('footer.site-footer a')].find((x) => x.href.startsWith('mailto:'));
    const r = document.createRange();
    r.selectNodeContents(a);
    return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size;
  });
  expect(lines, 'email address wraps onto more than one line').toBe(1);
});

test('F4-LOOK-3 (Minor) header and footer text follow the browser text size like the page body', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/about/');
  const size = () => page.evaluate(() => ({ logo: parseFloat(getComputedStyle(document.querySelector('.logo')).fontSize), foot: parseFloat(getComputedStyle(document.querySelector('footer.site-footer a')).fontSize), body: parseFloat(getComputedStyle(document.querySelector('main p, main h1')).fontSize) }));
  const before = await size();
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; }); // 200% of the 16 px default
  const after = await size();
  expect(after.body, 'page body scales').toBeGreaterThan(before.body);
  expect(after.logo, 'logo size at 200% text').toBeGreaterThan(before.logo);
  expect(after.foot, 'footer link size at 200% text').toBeGreaterThan(before.foot);
});
