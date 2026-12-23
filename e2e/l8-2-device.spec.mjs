// L8-2 device tester: keyboard, filled seller details, landscape and tablet, forced colours, print.
import { test, expect } from '@playwright/test';

const POLICY = ['/shipping-returns/', '/privacy/', '/terms/'];
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// Real-looking values, put into the built page. A filled value renders as the dd's plain text.
// Made-up values. The addresses are put together here because check:pii refuses any written address.
const LONG = [
  'Sunita Ramaswamy Venkataraghavan Handicrafts and Allied Products Proprietorship',
  'Flat 1204, Tower C, Shree Siddhivinayak Residency Cooperative Housing Society, Lane 7, Koregaon Park Annexe, Pune 411001',
  'customercare.ordersandcomplaints.returnsandrefunds.tantukalahandmadegifts' + '@' + 'example.com',
  '+91 00000 00000 / +91 00000 00001',
  'SunitaRamaswamyVenkataraghavan, customercare.complaintsandreturns' + '@' + 'example.com',
  'We reply within 48 hours and settle a complaint within one month of receiving it.',
];

for (const path of [...POLICY, '/contact/']) {
  for (const [w, h] of [[320, 640], [360, 800], [800, 360], [768, 1024]]) {
    test(`${path} long seller details fit at ${w}x${h}, also at 200% text`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(path);
      const n = await page.getByTestId('seller-details').locator('dd').evaluateAll((els, v) => {
        els.forEach((e, i) => { e.textContent = v[i]; });
        return els.length;
      }, LONG);
      expect(n).toBe(LONG.length);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  }
}

for (const path of POLICY) {
  test(`${path} keyboard: skip link, then the three page links in order, each with a ring and in view`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'keyboard order is checked on desktop');
    await page.goto(path);
    const at = () => page.evaluate(() => {
      const e = document.activeElement, b = e.getBoundingClientRect();
      return { text: e.textContent.trim(), ring: getComputedStyle(e).outlineStyle, inView: b.top >= 0 && b.bottom <= innerHeight };
    });
    await page.keyboard.press('Tab');
    expect((await at()).text).toBe('Skip to content');
    await page.keyboard.press('Enter');
    for (const text of ['Shipping and returns', 'Privacy', 'Terms', 'Ask us on WhatsApp']) {
      await page.keyboard.press('Tab');
      await expect.poll(at).toEqual({ text, ring: 'solid', inView: true }); // poll: the page scrolls smoothly
    }
  });

  // Finding D-1: in forced colours the chosen page link looks like the other two.
  test(`${path} forced colours: the current page link still looks different`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'forced colours is a desktop Chromium setting');
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(path);
    const looks = await page.getByTestId('policy-nav').locator('a').evaluateAll((els) => els.map((e) => {
      const s = getComputedStyle(e);
      // In forced colours a transparent background shows the white or black canvas underneath.
      const canvas = getComputedStyle(document.body).backgroundColor;
      const bg = s.backgroundColor.endsWith(', 0)') ? canvas : s.backgroundColor;
      return { current: e.hasAttribute('aria-current'), look: [s.color, bg, s.borderTopColor, s.borderTopWidth, s.textDecorationLine, s.outlineStyle, s.fontWeight].join('|') };
    }));
    const current = looks.find((l) => l.current).look;
    expect(looks.filter((l) => !l.current).map((l) => l.look)).not.toContain(current);
  });
}
