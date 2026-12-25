// R1-pages device tester (tk-test-device): customer conditions on the combined page pass.
// Findings are named R1D-n; R1D-1 and R1D-2 fail until fixed. The order path
// is in core-order.
// Run: TK_UAT_SLOT=5 npx playwright test e2e/r1-pages-device.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';

// R1D-1 (Major): at 200% text ProductCard (home grid, "More rakhis")
// pushes its text and list price past the card edge, where the card cuts them off.
// Expected: WCAG 2.1 1.4.4 Resize text (no loss of content at 200%); docs/design/DESIGN-SYSTEM.md
// and the L8-1 / L1-2 handoffs claim "nothing cut off at 200%".
for (const [width, path] of [
  [360, '/'],
  [412, '/'],
  [360, '/products/evil-eye-flower-rakhi-blue/'],
]) {
  test(`R1D-1 ProductCard text stays inside the card at 200% text (${width} px, ${path})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(path);
    await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    await page.waitForTimeout(200);
    const out = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('.sh-card').forEach((card, i) => {
        const cb = card.getBoundingClientRect();
        card.querySelectorAll('a, button, span, p, h3').forEach((el) => {
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
          if (el.closest('.sr, .sr-only')) return;
          const b = el.getBoundingClientRect();
          if (b.width > 1 && b.right > cb.right + 1) bad.push(`card ${i}: ${el.className || el.tagName} "${el.textContent.trim().slice(0, 20)}" right ${Math.round(b.right)} > card ${Math.round(cb.right)}`);
        });
      });
      return bad;
    });
    expect(out, out.slice(0, 5).join('\n')).toEqual([]);
  });
}

// R1D-2 (Minor): with prefers-reduced-motion: reduce the toast (BaseLayout) and the cart sticky bar
// still run a 0.3 s transition. Expected: CLAUDE.md hard rule 4 "respect reduced motion".
test('R1D-2 no moving transition of 0.2 s or more is left under prefers-reduced-motion: reduce', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 360, height: 800 }, baseURL });
  const page = await ctx.newPage();
  for (const path of ['/', '/shop/', '/cart/']) {
    await page.goto(path);
    const slow = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('*').forEach((e) => {
        const cs = getComputedStyle(e);
        // Colour-only fades are not motion; anything that can move or resize is.
        const durations = cs.transitionDuration.split(',').map((d) => parseFloat(d));
        const props = cs.transitionProperty.split(',').map((s) => s.trim());
        const moves = props.some((pr, i) => /^(all|transform|translate|scale|rotate|top|left|right|bottom|margin.*|width|height|inset.*)$/.test(pr) && (durations[i % durations.length] ?? 0) > 0.2);
        if (moves) out.push(`${e.tagName.toLowerCase()}.${(e.className || '').toString().slice(0, 40)} ${cs.transitionProperty} ${cs.transitionDuration}`);
      });
      return out;
    });
    expect(slow, `${path}: ${slow.join(' | ')}`).toEqual([]);
  }
  await ctx.close();
});
