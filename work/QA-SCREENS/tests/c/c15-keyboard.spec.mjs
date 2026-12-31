// Only the keyboard, from the top of the page to the end screen.
import { test, expect, id } from './kit.mjs';
for (const p of ['custom', 'bulk']) test(`${p}, keyboard only`, async ({ page, s }) => {
  await page.goto(`/${p}-order/`); await expect(id(page, 'field-name')).toBeVisible();
  const T = { description: 'A blue peacock', pieces: '40 rakhis', quantity: '40', name: 'Asha Sample', phone: '9000000001' }; const seen = [];
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(450); // the site scrolls smoothly
    const at = await page.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(); const h = document.querySelector('header').getBoundingClientRect(); return { t: e.dataset.testid ?? '', w: (e.innerText || e.getAttribute('aria-label') || e.id || '').slice(0, 24), hidden: b.width > 2 && (b.bottom < h.bottom && !e.closest('header') || b.top > innerHeight), line: getComputedStyle(e).outlineStyle + getComputedStyle(e).boxShadow }; });
    seen.push(`${at.t || at.w}${at.hidden ? ' OUT OF SIGHT' : ''}`);
    const f = at.t.replace('field-', ''); if (at.t.startsWith('field-') && T[f]) await page.keyboard.type(T[f]);
    if (at.t === 'send') { await page.keyboard.press('Enter'); break; }
  }
  console.log(seen.join(' > ')); await expect(id(page, 'request-sent')).toBeVisible(); expect(seen.slice(1).join()).not.toContain('OUT OF SIGHT'); expect(s.rows('Requests')).toHaveLength(1);
});
