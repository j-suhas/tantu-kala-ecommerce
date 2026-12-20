// VER-1 look findings (work/VER-1/tests/look.md). Each test fails today and passes once the finding is fixed.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';

// VER1-LOOK-1 (Major): product pages show words the voice rules ban (docs/truth/VOICE-never.txt).
test('VER1-LOOK-1 (Major) no product page shows a word from VOICE-never.txt', async ({ page, request }) => {
  const never = fs
    .readFileSync('docs/truth/VOICE-never.txt', 'utf8')
    .split('\n')
    .map((l) => l.trim().toLowerCase())
    .filter((l) => l && !l.startsWith('#'));
  const pricing = await (await request.get('/pricing.json')).json();
  const hits = [];
  for (const p of pricing.products) {
    await page.goto(`/products/${p.slug}/`);
    const text = (await page.locator('main').innerText()).toLowerCase();
    for (const w of never) if (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text)) hits.push(`${p.slug}: "${w}"`);
  }
  expect(hits, 'banned words on product pages').toEqual([]);
});

// VER1-LOOK-2 (Minor): promo bar says "over ₹500" but the rule and the cart nudge use "₹500 or more".
test('VER1-LOOK-2 (Minor) the promo bar wording matches the real threshold (500 or more)', async ({ page, request }) => {
  const pricing = await (await request.get('/pricing.json')).json();
  const tier = pricing.coupons.autoOrderValue[0];
  await page.goto('/');
  const bar = (await page.locator('body').innerText()).split('\n').find((l) => /Extra \d+% OFF/i.test(l)) ?? '';
  expect(tier.minSubtotal).toBe(500);
  expect(bar, 'promo bar').not.toMatch(/over ₹500/);
});

// VER1-LOOK-3 (Minor): on desktop the header and footer sit 12 px from the window edge, the page content sits on a centred column.
test('VER1-LOOK-3 (Minor) desktop header logo lines up with the page content column, not the window edge', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/about/');
  const logoX = await page.locator('header a').first().evaluate((a) => a.getBoundingClientRect().left);
  expect(logoX, 'logo x at 1366 px (mockup pads the header 32 px at 768 px and up)').toBeGreaterThanOrEqual(32);
});
