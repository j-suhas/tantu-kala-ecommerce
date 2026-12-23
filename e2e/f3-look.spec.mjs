// F-3 look findings (work/F-3/tests/look.md). Each test fails today and passes once the finding is fixed.
// Rules quoted: design-gates Floor 1 (contrast 4.5:1 body / 3:1 large, focus visible on every control),
// D-89 (brand terracotta and sage are not small text), docs/design/mockups/patterns.html note
// "Brand terracotta is not used as a button fill with 16 px text: it measures 4.05:1".
import { test, expect } from '@playwright/test';

const BAG = [{ slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti Crochet Bracelet Rakhi', price: 126, qty: 2, image: 'x' }];

test.beforeEach(async ({ page }) => {
  await page.addInitScript((b) => localStorage.setItem('tk_cart_v1', JSON.stringify(b)), BAG);
});

// Walk every visible text element and return those below WCAG AA for their size and weight.
const scan = (page) =>
  page.evaluate(() => {
    const parse = (c) => c.match(/[\d.]+/g).map(Number);
    const lum = ([r, g, b]) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const c = parse(getComputedStyle(e).backgroundColor);
        const a = c[3] ?? 1;
        if (a > 0) { layers.push(c); if (a >= 1) break; }
      }
      let base = [250, 243, 231];
      if (layers.length && (layers.at(-1)[3] ?? 1) >= 1) base = layers.pop().slice(0, 3);
      for (const l of layers.reverse()) { const a = l[3] ?? 1; base = base.map((v, i) => v * (1 - a) + l[i] * a); }
      return base;
    };
    const bad = [];
    const seen = new Set();
    document.querySelectorAll('body *').forEach((el) => {
      if (!([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))) return;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || el.getBoundingClientRect().width === 0) return;
      if (el.closest('[hidden], [disabled]') || el.disabled) return;
      const fg = parse(s.color); const a = fg[3] ?? 1; const bg = bgOf(el);
      const fgc = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
      const [hi, lo] = [lum(fgc), lum(bg)].sort((x, y) => y - x);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const px = parseFloat(s.fontSize); const bold = parseInt(s.fontWeight, 10) >= 700;
      const large = px >= 24 || (px >= 18.66 && bold);
      const key = el.className + ratio.toFixed(2);
      if (ratio < (large ? 3 : 4.5) && !seen.has(key)) {
        seen.add(key);
        bad.push(`${el.tagName}.${String(el.className).slice(0, 40)} "${el.textContent.trim().slice(0, 24)}" ${ratio.toFixed(2)}:1 at ${px}px`);
      }
    });
    return bad;
  });

for (const [name, url] of [
  ['home', '/'],
  ['product page', '/products/moti-bracelet-rakhi-terracotta/'],
  ['cart', '/cart/'],
  ['about', '/about/'],
  ['contact', '/contact/'],
  ['404', '/404.html'],
]) {
  test(`F3-LOOK-2 ${name}: every text meets WCAG AA (terracotta, sage and faded ink are not small text)`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
    await page.goto(url, { waitUntil: 'networkidle' });
    expect(await scan(page)).toEqual([]);
  });
}

test('F3-LOOK-1 footer links show a visible focus ring (ring colour differs from the footer fill)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  await page.goto('/', { waitUntil: 'networkidle' });
  // From the top, Shift+Tab wraps to the end of the page; press until focus is inside the footer.
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Shift+Tab');
    if (await page.evaluate(() => !!document.activeElement?.closest('footer'))) break;
  }
  const r = await page.evaluate(() => {
    const parse = (c) => c.match(/[\d.]+/g).map(Number);
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const e = document.activeElement;
    const inFooter = !!e.closest('footer');
    const ring = parse(getComputedStyle(e).outlineColor).slice(0, 3);
    const fill = parse(getComputedStyle(e.closest('footer') ?? document.body).backgroundColor).slice(0, 3);
    const [hi, lo] = [lum(ring), lum(fill)].sort((x, y) => y - x);
    return { inFooter, ratio: (hi + 0.05) / (lo + 0.05), ring: getComputedStyle(e).outlineColor, fill: getComputedStyle(e.closest('footer') ?? document.body).backgroundColor };
  });
  expect(r.inFooter).toBe(true);
  expect(r.ratio, `ring ${r.ring} on footer ${r.fill}`).toBeGreaterThanOrEqual(3);
});
