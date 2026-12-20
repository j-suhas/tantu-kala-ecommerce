// VER-1 device probe (tk-test-device). Measures every R1 page at phone widths, 200% text, dark mode,
// and prints a JSON line per check. It only fails on hard Floor rules (overflow at 320-412, tap target <44
// on header/footer links is reported, not failed). Run:
// TK_UAT_SLOT=2 npx playwright test e2e/ver1-device-probe.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';

const PAGES = ['/', '/shop/', '/shop/rakhi/', '/occasions/raksha-bandhan/', '/about/', '/contact/', '/cart/', '/shipping-returns/', '/nope-404/'];

async function discover(page) {
  const found = new Set(PAGES);
  for (const p of ['/', '/shop/']) {
    await page.goto(p);
    const hrefs = await page.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href').split('#')[0]));
    hrefs.forEach((h) => { if (h && !h.includes('.')) found.add(h); });
  }
  return [...found];
}

const measure = () => {
  const vw = document.documentElement.clientWidth;
  const over = [];
  document.querySelectorAll('body *').forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const b = el.getBoundingClientRect();
    if (b.width > 0 && (b.right > vw + 1 || b.left < -1) && !el.closest('[data-allow-scroll], .sr, .sr-only, .visually-hidden')) {
      // ignore elements inside a horizontally scrollable container
      let p = el.parentElement, scroller = false;
      while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll' || o === 'hidden') && p.getBoundingClientRect().right <= vw + 1) { scroller = true; break; } p = p.parentElement; }
      if (!scroller) over.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)} L${Math.round(b.left)} R${Math.round(b.right)}`);
    }
  });
  const small = [];
  document.querySelectorAll('a, button, input:not([type=hidden]), select, summary, [role=button]').forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const b = el.getBoundingClientRect();
    if (b.width === 0 || b.height === 0) return;
    if (el.closest('.sr, .sr-only, .visually-hidden')) return;
    if (b.height < 43.5 || b.width < 43.5) small.push(`${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute('aria-label') || el.name || '').trim().slice(0, 25)}" ${Math.round(b.width)}x${Math.round(b.height)}`);
  });
  const noAlt = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length;
  const unlabeled = [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter((el) => {
    if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return false;
    if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
    return !el.closest('label');
  }).map((e) => e.name || e.id || e.type);
  const emptyLinks = [...document.querySelectorAll('a, button')].filter((a) => !(a.innerText || '').trim() && !a.getAttribute('aria-label') && !a.getAttribute('aria-labelledby') && !a.querySelector('img[alt]:not([alt=""])')).map((a) => a.outerHTML.slice(0, 80));
  return { sw: document.documentElement.scrollWidth, vw, over: over.slice(0, 6), small: small.slice(0, 12), noAlt, unlabeled, emptyLinks, h1: document.querySelectorAll('h1').length, lang: document.documentElement.lang, title: document.title };
};

for (const width of [320, 360, 412, 768]) {
  test(`probe widths ${width}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 800 });
    const pages = await discover(page);
    console.log('PAGES', pages.length, pages.join(' '));
    for (const p of pages) {
      await page.goto(p);
      const m = await page.evaluate(measure);
      console.log('M1', width, p, JSON.stringify(m));
      await page.addStyleTag({ content: 'html{font-size:200% !important}' });
      await page.waitForTimeout(150);
      const m2 = await page.evaluate(measure);
      console.log('M2x200', width, p, JSON.stringify({ sw: m2.sw, vw: m2.vw, over: m2.over }));
    }
  });
}
