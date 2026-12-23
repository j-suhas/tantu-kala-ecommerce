// L8-2 look (tk-test-look): an "[OWNER: …]" note that wraps keeps its dashed box whole on every line.
// Minor finding L1 in work/L8-2/tests/look.md. Marked as an expected failure until it is fixed:
// then remove the test.fail line.
import { test, expect } from '@playwright/test';

test('L1: an owner note broken over two lines is boxed on each line, not cut open', async ({ page }) => {
  test.fail(true, 'L1: .owner has box-decoration-break: slice, so the wrapped box is open at the line ends');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/terms/');
  const wrapped = await page.locator('main .owner').evaluateAll((els) =>
    els.filter((e) => e.getClientRects().length > 1)
      .map((e) => getComputedStyle(e).boxDecorationBreak || getComputedStyle(e).webkitBoxDecorationBreak));
  expect(wrapped.length, 'at least one note wraps at 390 px').toBeGreaterThan(0);
  expect(wrapped.filter((v) => v !== 'clone')).toEqual([]);
});
